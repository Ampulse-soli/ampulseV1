"use client";

import React, { useState } from 'react';
import { useAuthContext } from '../../contexts/AuthContext';
import { useUserManagement, ManagedUser, ALL_MODULES, PERMISSION_ACTIONS } from '../../hooks/useUserManagement';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Card, CardContent } from '../ui/card';
import { Badge } from '../ui/badge';
import {
  UserPlus,
  Edit,
  Trash2,
  CheckCircle,
  XCircle,
  Clock,
  Mail,
  Phone,
  Save,
  X,
  AlertCircle,
  Search,
  Lock,
  Unlock,
  Shield,
  Eye,
  PenLine,
  Download,
  Plus,
  Minus
} from 'lucide-react';

interface PermissionRow {
  module: string;
  can_view: boolean;
  can_create: boolean;
  can_update: boolean;
  can_delete: boolean;
  can_export: boolean;
}

function getDefaultPermissions(): PermissionRow[] {
  return ALL_MODULES.map(m => ({
    module: m.id,
    can_view: false,
    can_create: false,
    can_update: false,
    can_delete: false,
    can_export: false,
  }));
}

function permissionsFromUser(user: ManagedUser): PermissionRow[] {
  return ALL_MODULES.map(m => {
    const existing = user.permissions?.find(p => p.module === m.id);
    return {
      module: m.id,
      can_view: existing?.can_view ?? false,
      can_create: existing?.can_create ?? false,
      can_update: existing?.can_update ?? false,
      can_delete: existing?.can_delete ?? false,
      can_export: existing?.can_export ?? false,
    };
  });
}

export default function UsersManagement() {
  const { isOwner, profile } = useAuthContext();
  const { users, loading, error: apiError, createUser, updateUser, deleteUser, toggleUserStatus } = useUserManagement();

  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);

  // Create form
  const [isCreating, setIsCreating] = useState(false);
  const [createForm, setCreateForm] = useState({
    nom: '', prenom: '', email: '', telephone: '', password: '',
  });
  const [createPerms, setCreatePerms] = useState<PermissionRow[]>(getDefaultPermissions());
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  // Edit form
  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null);
  const [editForm, setEditForm] = useState({ nom: '', prenom: '', telephone: '' });
  const [editPerms, setEditPerms] = useState<PermissionRow[]>([]);
  const [editError, setEditError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const filteredUsers = users.filter(user => {
    const matchesSearch =
      user.nom.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.prenom.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email.toLowerCase().includes(searchTerm.toLowerCase());
    if (filterStatus !== 'all' && user.statut !== filterStatus) return false;
    return matchesSearch;
  });

  const handleCreate = async () => {
    setCreateError(null);
    if (!createForm.nom || !createForm.prenom || !createForm.email || !createForm.password) {
      setCreateError('Tous les champs marqués * sont obligatoires');
      return;
    }
    if (createForm.password.length < 6) {
      setCreateError('Le mot de passe doit contenir au moins 6 caractères');
      return;
    }

    setCreating(true);
    const result = await createUser({
      ...createForm,
      permissions: createPerms,
    });
    setCreating(false);

    if (result) {
      setIsCreating(false);
      setCreateForm({ nom: '', prenom: '', email: '', telephone: '', password: '' });
      setCreatePerms(getDefaultPermissions());
    } else {
      setCreateError('Erreur lors de la création. Vérifiez que l\'email n\'est pas déjà utilisé.');
    }
  };

  const handleStartEdit = (user: ManagedUser) => {
    setEditingUser(user);
    setEditForm({ nom: user.nom, prenom: user.prenom, telephone: user.telephone || '' });
    setEditPerms(permissionsFromUser(user));
    setEditError(null);
  };

  const handleSaveEdit = async () => {
    if (!editingUser) return;
    setEditError(null);
    setSaving(true);

    const success = await updateUser({
      userId: editingUser.id,
      nom: editForm.nom,
      prenom: editForm.prenom,
      telephone: editForm.telephone,
      permissions: editPerms,
    });

    setSaving(false);
    if (success) {
      setEditingUser(null);
    } else {
      setEditError('Erreur lors de la sauvegarde');
    }
  };

  const handleDelete = async (userId: string) => {
    await deleteUser(userId);
    setShowDeleteConfirm(null);
  };

  const togglePermission = (
    perms: PermissionRow[],
    setPerms: (p: PermissionRow[]) => void,
    moduleId: string,
    action: string
  ) => {
    setPerms(perms.map(p => {
      if (p.module !== moduleId) return p;
      return { ...p, [action]: !(p as any)[action] };
    }));
  };

  const toggleAllForModule = (
    perms: PermissionRow[],
    setPerms: (p: PermissionRow[]) => void,
    moduleId: string,
    value: boolean
  ) => {
    setPerms(perms.map(p => {
      if (p.module !== moduleId) return p;
      return { ...p, can_view: value, can_create: value, can_update: value, can_delete: value, can_export: value };
    }));
  };

  const getModuleLabel = (moduleId: string) => {
    return ALL_MODULES.find(m => m.id === moduleId)?.label || moduleId;
  };

  const countActivePermissions = (user: ManagedUser) => {
    if (user.is_owner) return 'Tous les droits';
    const total = (user.permissions || []).reduce((sum, p) => {
      return sum + (p.can_view ? 1 : 0) + (p.can_create ? 1 : 0) +
        (p.can_update ? 1 : 0) + (p.can_delete ? 1 : 0) + (p.can_export ? 1 : 0);
    }, 0);
    return `${total} permission${total > 1 ? 's' : ''}`;
  };

  // Permission checklist component
  const PermissionChecklist = ({
    perms,
    setPerms,
    disabled = false
  }: {
    perms: PermissionRow[];
    setPerms: (p: PermissionRow[]) => void;
    disabled?: boolean;
  }) => (
    <div className="border rounded-lg overflow-hidden">
      {/* Header */}
      <div className="grid grid-cols-7 gap-0 bg-gray-100 text-xs font-semibold text-gray-600 border-b">
        <div className="col-span-2 px-3 py-2">Module</div>
        <div className="px-2 py-2 text-center">Voir</div>
        <div className="px-2 py-2 text-center">Créer</div>
        <div className="px-2 py-2 text-center">Modifier</div>
        <div className="px-2 py-2 text-center">Supprimer</div>
        <div className="px-2 py-2 text-center">Exporter</div>
      </div>
      {/* Rows */}
      {perms.map((perm, idx) => {
        const allChecked = perm.can_view && perm.can_create && perm.can_update && perm.can_delete && perm.can_export;
        return (
          <div key={perm.module} className={`grid grid-cols-7 gap-0 items-center border-b last:border-b-0 ${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}>
            <div className="col-span-2 px-3 py-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => toggleAllForModule(perms, setPerms, perm.module, !allChecked)}
                disabled={disabled}
                className="text-xs text-blue-600 hover:text-blue-800 disabled:opacity-50"
                title={allChecked ? 'Tout décocher' : 'Tout cocher'}
              >
                {allChecked ? <Minus className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
              </button>
              <span className="text-sm font-medium">{getModuleLabel(perm.module)}</span>
            </div>
            {(['can_view', 'can_create', 'can_update', 'can_delete', 'can_export'] as const).map(action => (
              <div key={action} className="px-2 py-2 flex justify-center">
                <input
                  type="checkbox"
                  checked={(perm as any)[action]}
                  onChange={() => togglePermission(perms, setPerms, perm.module, action)}
                  disabled={disabled}
                  className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 disabled:opacity-50"
                />
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div />
        {isOwner() && (
          <Button onClick={() => setIsCreating(true)} className="flex items-center gap-2">
            <UserPlus className="w-4 h-4" />
            Nouvel utilisateur
          </Button>
        )}
      </div>

      {apiError && (
        <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
          <AlertCircle className="h-4 w-4" />
          <span>{apiError}</span>
        </div>
      )}

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Rechercher un utilisateur..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="p-2 border border-gray-300 rounded-md"
            >
              <option value="all">Tous les statuts</option>
              <option value="actif">Actif</option>
              <option value="inactif">Inactif</option>
            </select>
            <div className="flex items-center">
              <span className="text-sm text-gray-600">
                {filteredUsers.length} utilisateur{filteredUsers.length > 1 ? 's' : ''}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* User list */}
      <div className="grid gap-4">
        {filteredUsers.map(user => (
          <Card key={user.id} className="hover:shadow-md transition-shadow">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                    {user.is_owner ? (
                      <Shield className="h-5 w-5 text-blue-600" />
                    ) : (
                      <span className="text-blue-600 font-semibold text-sm">
                        {user.prenom?.[0]}{user.nom?.[0]}
                      </span>
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold">{user.prenom} {user.nom}</h3>
                      {user.statut === 'actif' ? (
                        <CheckCircle className="w-4 h-4 text-green-500" />
                      ) : (
                        <XCircle className="w-4 h-4 text-red-500" />
                      )}
                    </div>
                    <p className="text-sm text-gray-600 flex items-center gap-1">
                      <Mail className="h-3 w-3" /> {user.email}
                    </p>
                    {user.telephone && (
                      <p className="text-sm text-gray-600 flex items-center gap-1">
                        <Phone className="h-3 w-3" /> {user.telephone}
                      </p>
                    )}
                    <div className="flex items-center gap-2 mt-2">
                      {user.is_owner ? (
                        <Badge className="bg-blue-600">Propriétaire</Badge>
                      ) : (
                        <Badge variant="secondary">Utilisateur</Badge>
                      )}
                      <Badge variant="outline">{countActivePermissions(user)}</Badge>
                    </div>
                  </div>
                </div>

                {isOwner() && !user.is_owner && (
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={() => handleStartEdit(user)} title="Modifier">
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => toggleUserStatus(user.id)}
                      title={user.statut === 'actif' ? 'Désactiver' : 'Activer'}
                    >
                      {user.statut === 'actif' ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowDeleteConfirm(user.id)}
                      className="text-red-600 hover:text-red-700"
                      title="Supprimer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                )}
              </div>
              <div className="mt-3 text-xs text-gray-500">
                <div className="flex items-center gap-4">
                  <span>Créé le {new Date(user.created_at).toLocaleDateString('fr-FR')}</span>
                  {user.derniere_connexion && (
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      Dernière connexion : {new Date(user.derniere_connexion).toLocaleDateString('fr-FR')}
                    </span>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}

        {filteredUsers.length === 0 && !loading && (
          <div className="text-center py-8 text-gray-500">
            Aucun utilisateur trouvé
          </div>
        )}
      </div>

      {/* Create user modal */}
      {isCreating && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 overflow-y-auto py-8">
          <div className="bg-white p-6 rounded-lg w-full max-w-2xl mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold">Nouvel utilisateur</h2>
              <Button variant="ghost" size="sm" onClick={() => setIsCreating(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>

            {createError && (
              <div className="flex items-center gap-2 p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                <AlertCircle className="h-4 w-4" />
                <span>{createError}</span>
              </div>
            )}

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Prénom *</Label>
                  <Input
                    value={createForm.prenom}
                    onChange={(e) => setCreateForm({ ...createForm, prenom: e.target.value })}
                    placeholder="Prénom"
                  />
                </div>
                <div>
                  <Label>Nom *</Label>
                  <Input
                    value={createForm.nom}
                    onChange={(e) => setCreateForm({ ...createForm, nom: e.target.value })}
                    placeholder="Nom"
                  />
                </div>
              </div>

              <div>
                <Label>Email *</Label>
                <Input
                  type="email"
                  value={createForm.email}
                  onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                  placeholder="email@exemple.com"
                />
              </div>

              <div>
                <Label>Mot de passe *</Label>
                <Input
                  type="password"
                  value={createForm.password}
                  onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                  placeholder="Minimum 6 caractères"
                />
              </div>

              <div>
                <Label>Téléphone</Label>
                <Input
                  value={createForm.telephone}
                  onChange={(e) => setCreateForm({ ...createForm, telephone: e.target.value })}
                  placeholder="06 12 34 56 78"
                />
              </div>

              <div>
                <Label className="text-base font-semibold">Permissions</Label>
                <p className="text-sm text-gray-500 mb-2">Cochez les droits à attribuer à cet utilisateur</p>
                <PermissionChecklist perms={createPerms} setPerms={setCreatePerms} />
              </div>
            </div>

            <div className="flex justify-end space-x-2 mt-6">
              <Button variant="outline" onClick={() => setIsCreating(false)}>Annuler</Button>
              <Button onClick={handleCreate} disabled={creating}>
                {creating ? (
                  <div className="flex items-center gap-2">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                    Création...
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <Save className="h-4 w-4" />
                    Créer
                  </div>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Edit user modal */}
      {editingUser && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 overflow-y-auto py-8">
          <div className="bg-white p-6 rounded-lg w-full max-w-2xl mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold">Modifier {editingUser.prenom} {editingUser.nom}</h2>
              <Button variant="ghost" size="sm" onClick={() => setEditingUser(null)}>
                <X className="h-4 w-4" />
              </Button>
            </div>

            {editError && (
              <div className="flex items-center gap-2 p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                <AlertCircle className="h-4 w-4" />
                <span>{editError}</span>
              </div>
            )}

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Prénom</Label>
                  <Input
                    value={editForm.prenom}
                    onChange={(e) => setEditForm({ ...editForm, prenom: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Nom</Label>
                  <Input
                    value={editForm.nom}
                    onChange={(e) => setEditForm({ ...editForm, nom: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <Label>Email</Label>
                <Input value={editingUser.email} disabled className="bg-gray-50" />
                <p className="text-xs text-gray-400 mt-1">L'email ne peut pas être modifié</p>
              </div>

              <div>
                <Label>Téléphone</Label>
                <Input
                  value={editForm.telephone}
                  onChange={(e) => setEditForm({ ...editForm, telephone: e.target.value })}
                />
              </div>

              <div>
                <Label className="text-base font-semibold">Permissions</Label>
                <p className="text-sm text-gray-500 mb-2">Cochez les droits à attribuer à cet utilisateur</p>
                <PermissionChecklist perms={editPerms} setPerms={setEditPerms} />
              </div>
            </div>

            <div className="flex justify-end space-x-2 mt-6">
              <Button variant="outline" onClick={() => setEditingUser(null)}>Annuler</Button>
              <Button onClick={handleSaveEdit} disabled={saving}>
                {saving ? (
                  <div className="flex items-center gap-2">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                    Sauvegarde...
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <Save className="h-4 w-4" />
                    Sauvegarder
                  </div>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirmation modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg w-full max-w-md">
            <div className="flex items-center gap-3 mb-4">
              <AlertCircle className="h-6 w-6 text-red-600" />
              <h2 className="text-xl font-bold">Confirmer la suppression</h2>
            </div>
            <p className="text-gray-600 mb-6">
              Êtes-vous sûr de vouloir supprimer cet utilisateur ? Cette action est irréversible.
              L'utilisateur ne pourra plus se connecter.
            </p>
            <div className="flex justify-end space-x-2">
              <Button variant="outline" onClick={() => setShowDeleteConfirm(null)}>Annuler</Button>
              <Button variant="destructive" onClick={() => handleDelete(showDeleteConfirm)}>
                <Trash2 className="h-4 w-4 mr-2" />
                Supprimer
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
