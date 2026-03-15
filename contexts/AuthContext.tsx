'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { User, Session } from '@supabase/supabase-js';
import { getBaseUrl } from '../lib/utils';

// Types
export interface UserProfile {
  id: string;
  account_id: string;
  email: string;
  nom: string;
  prenom: string;
  telephone: string | null;
  is_owner: boolean;
  statut: 'actif' | 'inactif';
  created_at: string;
  updated_at: string;
  derniere_connexion: string | null;
}

export interface UserPermission {
  id: number;
  profile_id: string;
  module: string;
  can_view: boolean;
  can_create: boolean;
  can_update: boolean;
  can_delete: boolean;
  can_export: boolean;
}

export interface Account {
  id: string;
  nom: string;
  plan: string;
  created_at: string;
  updated_at: string;
}

interface AuthContextType {
  // Auth state
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  account: Account | null;
  permissions: UserPermission[];
  grantedPermissions: Set<string>;
  loading: boolean;
  error: string | null;

  // Auth actions
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, nom: string, prenom: string) => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  clearError: () => void;

  // Profile actions
  refreshProfile: () => Promise<void>;

  // Permission helpers — supports both new (single key) and legacy (module+action) calls
  hasPermission: (permissionKeyOrModule: string, action?: 'view' | 'create' | 'update' | 'delete' | 'export') => boolean;
  isOwner: () => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [permissions, setPermissions] = useState<UserPermission[]>([]);
  const [grantedPermissions, setGrantedPermissions] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch profile and permissions for current user
  const fetchProfileData = useCallback(async (userId: string) => {
    try {
      // Fetch profile
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (profileError) {
        console.error('Error fetching profile:', profileError);
        // Profile might not exist yet (race condition with trigger)
        return;
      }

      setProfile(profileData);

      // Fetch account
      if (profileData?.account_id) {
        const { data: accountData } = await supabase
          .from('accounts')
          .select('*')
          .eq('id', profileData.account_id)
          .single();

        if (accountData) {
          setAccount(accountData);
        }
      }

      // Fetch legacy permissions (kept for compatibility)
      const { data: permsData } = await supabase
        .from('user_permissions')
        .select('*')
        .eq('profile_id', userId);

      if (permsData) {
        setPermissions(permsData);
      }

      // Fetch granular permissions (new system)
      const { data: granularData } = await supabase
        .from('user_granular_permissions')
        .select('permission_key')
        .eq('profile_id', userId);

      if (granularData) {
        setGrantedPermissions(new Set(granularData.map(p => p.permission_key)));
      }

      // Update last connection
      await supabase
        .from('profiles')
        .update({ derniere_connexion: new Date().toISOString() })
        .eq('id', userId);

    } catch (err) {
      console.error('Error fetching profile data:', err);
    }
  }, []);

  // Initialize auth state
  useEffect(() => {
    const initAuth = async () => {
      try {
        // Add timeout to prevent hanging on invalid/expired sessions
        const sessionPromise = supabase.auth.getSession();
        const timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Auth session timeout')), 15000)
        );

        const { data: { session: currentSession } } = await Promise.race([sessionPromise, timeoutPromise]);

        if (currentSession?.user) {
          setUser(currentSession.user);
          setSession(currentSession);
          await fetchProfileData(currentSession.user.id);
        }
      } catch (err) {
        console.error('Auth init error:', err);
        // Clear potentially corrupt session from localStorage only (no signOut to avoid redirect loops)
        try { localStorage.removeItem('sb-127-auth-token'); } catch {}
      } finally {
        setLoading(false);
      }
    };

    initAuth();

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, newSession) => {
        setUser(newSession?.user ?? null);
        setSession(newSession);

        if (newSession?.user) {
          // Small delay to let the trigger create the profile
          if (event === 'SIGNED_IN') {
            setTimeout(() => fetchProfileData(newSession.user.id), 500);
          } else {
            await fetchProfileData(newSession.user.id);
          }
        } else {
          setProfile(null);
          setAccount(null);
          setPermissions([]);
          setGrantedPermissions(new Set());
        }

        if (event === 'SIGNED_OUT') {
          setLoading(false);
        }
      }
    );

    return () => subscription.unsubscribe();
  }, [fetchProfileData]);

  const signIn = async (email: string, password: string) => {
    try {
      setError(null);
      setLoading(true);

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) {
        setError(signInError.message);
        throw signInError;
      }
    } catch (err: any) {
      setError(err.message || 'Erreur de connexion');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const signUp = async (email: string, password: string, nom: string, prenom: string) => {
    try {
      setError(null);
      setLoading(true);

      const { error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { nom, prenom }
        }
      });

      if (signUpError) {
        setError(signUpError.message);
        throw signUpError;
      }
    } catch (err: any) {
      setError(err.message || "Erreur lors de l'inscription");
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const signOut = async () => {
    try {
      setError(null);
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) throw signOutError;

      setProfile(null);
      setAccount(null);
      setPermissions([]);
      setGrantedPermissions(new Set());
    } catch (err: any) {
      setError(err.message);
      throw err;
    }
  };

  const resetPassword = async (email: string) => {
    try {
      setError(null);
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${getBaseUrl()}/auth/callback`,
      });
      if (resetError) throw resetError;
    } catch (err: any) {
      setError(err.message);
      throw err;
    }
  };

  const clearError = () => setError(null);

  const refreshProfile = async () => {
    if (user) {
      await fetchProfileData(user.id);
    }
  };

  // Legacy module→permission mapping for backwards compatibility
  const LEGACY_VIEW_MAP: Record<string, string> = {
    'reservations_disponibilite': 'reserver.voir',
    'reservations': 'reservations.voir_liste',
    'maintenance': 'maintenance.voir',
    'tableau_de_bord': 'analyses.voir',
    'comptabilite': 'comptabilite.voir',
    'clients': 'clients.voir',
    'etablissements': 'etablissements.voir',
    'parametres': 'parametres.voir',
    'utilisateurs': 'utilisateurs.voir',
    'documents': 'documents.voir',
  };

  const hasPermission = (permissionKeyOrModule: string, action?: 'view' | 'create' | 'update' | 'delete' | 'export'): boolean => {
    // Owner always has all permissions
    if (profile?.is_owner) return true;

    // Check inactive user
    if (profile?.statut === 'inactif') return false;

    // New granular call: hasPermission('reserver.voir')
    if (!action) {
      return grantedPermissions.has(permissionKeyOrModule);
    }

    // Legacy call: hasPermission('module', 'view') — map to new key
    if (action === 'view') {
      const newKey = LEGACY_VIEW_MAP[permissionKeyOrModule];
      if (newKey) return grantedPermissions.has(newKey);
    }

    // Fallback: check any permission in this section
    const prefix = permissionKeyOrModule + '.';
    const permArray = Array.from(grantedPermissions);
    for (let i = 0; i < permArray.length; i++) {
      if (permArray[i].startsWith(prefix)) return true;
    }
    return false;
  };

  const isOwner = () => profile?.is_owner ?? false;

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        account,
        permissions,
        grantedPermissions,
        loading,
        error,
        signIn,
        signUp,
        signOut,
        resetPassword,
        clearError,
        refreshProfile,
        hasPermission,
        isOwner,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthContext() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuthContext must be used within an AuthProvider');
  }
  return context;
}
