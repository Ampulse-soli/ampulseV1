import { useState, useEffect, useCallback } from 'react';
import { useAuthContext, UserProfile, UserPermission } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { logAuditEvent } from './useAuditLog';

export interface ManagedUser extends UserProfile {
  permissions: UserPermission[];
  granularPermissions: string[];
}

export interface CreateUserData {
  email: string;
  password: string;
  nom: string;
  prenom: string;
  telephone?: string;
  granularPermissions?: string[];
  permissions?: Array<{
    module: string;
    can_view: boolean;
    can_create: boolean;
    can_update: boolean;
    can_delete: boolean;
    can_export: boolean;
  }>;
}

export interface UpdateUserData {
  userId: string;
  nom?: string;
  prenom?: string;
  telephone?: string;
  statut?: 'actif' | 'inactif';
  granularPermissions?: string[];
  permissions?: Array<{
    module: string;
    can_view: boolean;
    can_create: boolean;
    can_update: boolean;
    can_delete: boolean;
    can_export: boolean;
  }>;
}

// All available modules for the permission checklist
export const ALL_MODULES = [
  { id: 'reservations_disponibilite', label: 'Réserver' },
  { id: 'tableau_de_bord', label: 'Analyses de données' },
  { id: 'etablissements', label: 'Établissements' },
  { id: 'chambres', label: 'Chambres' },
  { id: 'reservations', label: 'Réservations (Calendrier + Liste)' },
  { id: 'clients', label: 'Clients' },
  { id: 'prescripteurs', label: 'Prescripteurs' },
  { id: 'conventions_prix', label: 'Conventions de prix' },
  { id: 'maintenance', label: 'Maintenance' },
  { id: 'comptabilite', label: 'Comptabilité' },
  { id: 'documents', label: 'Documents / Exports' },
  { id: 'parametres', label: 'Paramètres' },
  { id: 'utilisateurs', label: 'Utilisateurs' },
] as const;

export const PERMISSION_ACTIONS = [
  { id: 'can_view', label: 'Voir' },
  { id: 'can_create', label: 'Créer' },
  { id: 'can_update', label: 'Modifier' },
  { id: 'can_delete', label: 'Supprimer' },
  { id: 'can_export', label: 'Exporter' },
] as const;

async function getAuthToken(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token || null;
}

export function useUserManagement() {
  const { user, isOwner, refreshProfile } = useAuthContext();
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchUsers = useCallback(async () => {
    if (!user) return;

    try {
      setLoading(true);
      setError(null);

      const token = await getAuthToken();
      if (!token) throw new Error('Non authentifié');

      const response = await fetch('/api/users', {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Erreur lors du chargement des utilisateurs');
      }

      setUsers(result.data || []);
    } catch (err: any) {
      setError(err.message);
      console.error('Error fetching users:', err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const createUser = async (data: CreateUserData): Promise<ManagedUser | null> => {
    if (!isOwner()) {
      setError('Seul le propriétaire peut créer des utilisateurs');
      return null;
    }

    try {
      setError(null);
      const token = await getAuthToken();
      if (!token) throw new Error('Non authentifié');

      const response = await fetch('/api/users', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(data)
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Erreur lors de la création');
      }

      await fetchUsers();
      logAuditEvent({
        action: 'create',
        module: 'utilisateur',
        description: `Création de l'utilisateur "${data.prenom} ${data.nom}" (${data.email})`,
        entity_id: result.data?.id,
        entity_label: `${data.prenom} ${data.nom}`,
      });
      return result.data;
    } catch (err: any) {
      setError(err.message);
      return null;
    }
  };

  const updateUser = async (data: UpdateUserData): Promise<boolean> => {
    if (!isOwner()) {
      setError('Seul le propriétaire peut modifier des utilisateurs');
      return false;
    }

    try {
      setError(null);
      const token = await getAuthToken();
      if (!token) throw new Error('Non authentifié');

      const response = await fetch('/api/users', {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(data)
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Erreur lors de la mise à jour');
      }

      await fetchUsers();
      const changedFields = Object.keys(data).filter(k => k !== 'userId');
      logAuditEvent({
        action: 'update',
        module: 'utilisateur',
        description: `Modification de l'utilisateur #${data.userId.slice(0, 8)}`,
        details: `Champs modifiés : ${changedFields.join(', ')}`,
        entity_id: data.userId,
      });
      return true;
    } catch (err: any) {
      setError(err.message);
      return false;
    }
  };

  const deleteUser = async (userId: string): Promise<boolean> => {
    if (!isOwner()) {
      setError('Seul le propriétaire peut supprimer des utilisateurs');
      return false;
    }

    try {
      setError(null);
      const token = await getAuthToken();
      if (!token) throw new Error('Non authentifié');

      const response = await fetch(`/api/users?userId=${userId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Erreur lors de la suppression');
      }

      await fetchUsers();
      const deletedUser = users.find(u => u.id === userId);
      logAuditEvent({
        action: 'delete',
        module: 'utilisateur',
        description: `Suppression de l'utilisateur "${deletedUser ? deletedUser.prenom + ' ' + deletedUser.nom : userId.slice(0, 8)}"`,
        entity_id: userId,
        entity_label: deletedUser ? `${deletedUser.prenom} ${deletedUser.nom}` : undefined,
      });
      return true;
    } catch (err: any) {
      setError(err.message);
      return false;
    }
  };

  const toggleUserStatus = async (userId: string): Promise<boolean> => {
    const targetUser = users.find(u => u.id === userId);
    if (!targetUser) return false;

    const newStatus = targetUser.statut === 'actif' ? 'inactif' : 'actif';
    return updateUser({ userId, statut: newStatus });
  };

  return {
    users,
    loading,
    error,
    fetchUsers,
    createUser,
    updateUser,
    deleteUser,
    toggleUserStatus,
  };
}
