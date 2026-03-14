'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { User, Session } from '@supabase/supabase-js';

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

  // Permission helpers
  hasPermission: (module: string, action: 'view' | 'create' | 'update' | 'delete' | 'export') => boolean;
  isOwner: () => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [permissions, setPermissions] = useState<UserPermission[]>([]);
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

      // Fetch permissions
      const { data: permsData } = await supabase
        .from('user_permissions')
        .select('*')
        .eq('profile_id', userId);

      if (permsData) {
        setPermissions(permsData);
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
          setTimeout(() => reject(new Error('Auth session timeout')), 5000)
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
    } catch (err: any) {
      setError(err.message);
      throw err;
    }
  };

  const resetPassword = async (email: string) => {
    try {
      setError(null);
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${typeof window !== 'undefined' ? window.location.origin : ''}/auth/callback`,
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

  const hasPermission = (module: string, action: 'view' | 'create' | 'update' | 'delete' | 'export'): boolean => {
    // Owner always has all permissions
    if (profile?.is_owner) return true;

    // Check inactive user
    if (profile?.statut === 'inactif') return false;

    const perm = permissions.find(p => p.module === module);
    if (!perm) return false;

    switch (action) {
      case 'view': return perm.can_view;
      case 'create': return perm.can_create;
      case 'update': return perm.can_update;
      case 'delete': return perm.can_delete;
      case 'export': return perm.can_export;
      default: return false;
    }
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
