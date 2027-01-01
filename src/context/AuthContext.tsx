import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { createId } from '@/lib/utils';
import type { AccentTheme, AudioQuality, AuthState, Profile } from '@/types/music';

interface AuthContextValue extends AuthState {
  signUp: (email: string, password: string, displayName: string) => Promise<{ error: string | null; needsConfirmation?: boolean }>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error: string | null }>;
  updateProfile: (updates: Partial<Pick<Profile, 'display_name' | 'avatar_url' | 'audio_quality' | 'autoplay' | 'crossfade_seconds' | 'accent_theme'>>) => Promise<{ error: string | null }>;
  enterLocalPreview: (displayName?: string) => void;
  clearError: () => void;
}

const LOCAL_PROFILE_KEY = 'vybora_local_profile_v1';

const AuthContext = createContext<AuthContextValue | null>(null);

function buildDefaultProfile(id: string, email: string, displayName: string): Profile {
  const now = new Date().toISOString();
  return {
    id,
    email,
    display_name: displayName.trim() || 'Listener',
    avatar_url: null,
    role: 'user',
    audio_quality: 'high',
    autoplay: true,
    crossfade_seconds: 0,
    accent_theme: 'violet',
    created_at: now,
    updated_at: now,
  };
}

function applyAccentTheme(theme: AccentTheme) {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.accent = theme;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AuthState>({
    user: null,
    isAuthenticated: false,
    isLoading: true,
    mode: isSupabaseConfigured ? 'supabase' : 'local-preview',
    error: null,
  });

  const loadSupabaseProfile = useCallback(async (userId: string, email: string, fallbackName?: string) => {
    if (!supabase) return null;
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      console.error('Failed to fetch profile:', error.message);
      return buildDefaultProfile(userId, email, fallbackName ?? email.split('@')[0]);
    }
    if (data) return data as Profile;
    return buildDefaultProfile(userId, email, fallbackName ?? email.split('@')[0]);
  }, []);

  useEffect(() => {
    let active = true;

    async function init() {
      if (isSupabaseConfigured && supabase) {
        try {
          const { data: { session } } = await supabase.auth.getSession();
          if (session?.user && active) {
            const profile = await loadSupabaseProfile(
              session.user.id,
              session.user.email ?? '',
              session.user.user_metadata?.display_name
            );
            if (profile) applyAccentTheme(profile.accent_theme);
            setState({
              user: profile,
              isAuthenticated: !!profile,
              isLoading: false,
              mode: 'supabase',
              error: null,
            });
            return;
          }
        } catch (err) {
          console.error('Auth init error:', err);
        }
        if (active) {
          setState((prev) => ({ ...prev, isLoading: false, mode: 'supabase' }));
        }
        return;
      }

      // Local preview fallback when Supabase env vars are not configured yet
      try {
        const stored = localStorage.getItem(LOCAL_PROFILE_KEY);
        if (stored && active) {
          const profile = { ...(JSON.parse(stored) as Profile), role: 'user' as const };
          localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(profile));
          applyAccentTheme(profile.accent_theme);
          setState({
            user: profile,
            isAuthenticated: true,
            isLoading: false,
            mode: 'local-preview',
            error: null,
          });
          return;
        }
      } catch {
        // ignore corrupted local storage
      }
      if (active) {
        setState((prev) => ({ ...prev, isLoading: false, mode: 'local-preview' }));
      }
    }

    init();

    if (isSupabaseConfigured && supabase) {
      const { data: subscription } = supabase.auth.onAuthStateChange(async (_event, session) => {
        if (!active) return;
        if (session?.user) {
          const profile = await loadSupabaseProfile(
            session.user.id,
            session.user.email ?? '',
            session.user.user_metadata?.display_name
          );
          if (profile) applyAccentTheme(profile.accent_theme);
          setState({
            user: profile,
            isAuthenticated: !!profile,
            isLoading: false,
            mode: 'supabase',
            error: null,
          });
        } else {
          setState({
            user: null,
            isAuthenticated: false,
            isLoading: false,
            mode: 'supabase',
            error: null,
          });
        }
      });

      return () => {
        active = false;
        subscription.subscription.unsubscribe();
      };
    }

    return () => {
      active = false;
    };
  }, [loadSupabaseProfile]);

  const signUp = useCallback(async (email: string, password: string, displayName: string) => {
    setState((prev) => ({ ...prev, error: null }));
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { display_name: displayName.trim() },
        },
      });
      if (error) {
        setState((prev) => ({ ...prev, error: error.message }));
        return { error: error.message };
      }
      if (!data.session) {
        return { error: null, needsConfirmation: true };
      }
      return { error: null, needsConfirmation: false };
    }

    // Local preview account creation (explicitly marked as local-only)
    const profile: Profile = {
      ...buildDefaultProfile(createId('local'), email.trim(), displayName),
    };
    localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(profile));
    applyAccentTheme(profile.accent_theme);
    setState({
      user: profile,
      isAuthenticated: true,
      isLoading: false,
      mode: 'local-preview',
      error: null,
    });
    return { error: null, needsConfirmation: false };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    setState((prev) => ({ ...prev, error: null }));
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setState((prev) => ({ ...prev, error: error.message }));
        return { error: error.message };
      }
      return { error: null };
    }

    // Local preview sign in
    const existingRaw = localStorage.getItem(LOCAL_PROFILE_KEY);
    const existing = existingRaw ? (JSON.parse(existingRaw) as Profile) : null;
    const profile: Profile = existing
      ? { ...existing, role: 'user' }
      : buildDefaultProfile('local-owner', email.trim(), email.split('@')[0] || 'Friend');
    localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(profile));
    applyAccentTheme(profile.accent_theme);
    setState({
      user: profile,
      isAuthenticated: true,
      isLoading: false,
      mode: 'local-preview',
      error: null,
    });
    return { error: null };
  }, []);

  const signOut = useCallback(async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    } else {
      localStorage.removeItem(LOCAL_PROFILE_KEY);
    }
    setState((prev) => ({
      ...prev,
      user: null,
      isAuthenticated: false,
      error: null,
    }));
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    if (!isSupabaseConfigured || !supabase) {
      return { error: 'Password reset requires Supabase Authentication to be configured.' };
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: window.location.origin,
    });
    return { error: error ? error.message : null };
  }, []);

  const updateProfile = useCallback(
    async (
      updates: Partial<
        Pick<
          Profile,
          'display_name' | 'avatar_url' | 'audio_quality' | 'autoplay' | 'crossfade_seconds' | 'accent_theme'
        >
      >
    ) => {
      if (!state.user) return { error: 'Not signed in.' };

      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase
          .from('profiles')
          .update(updates)
          .eq('id', state.user.id)
          .select('*')
          .single();

        if (error) return { error: error.message };
        const updated = data as Profile;
        applyAccentTheme(updated.accent_theme);
        setState((prev) => ({ ...prev, user: updated }));
        return { error: null };
      }

      const updated: Profile = {
        ...state.user,
        ...updates,
        audio_quality: (updates.audio_quality ?? state.user.audio_quality) as AudioQuality,
        accent_theme: (updates.accent_theme ?? state.user.accent_theme) as AccentTheme,
        updated_at: new Date().toISOString(),
      };
      localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(updated));
      applyAccentTheme(updated.accent_theme);
      setState((prev) => ({ ...prev, user: updated }));
      return { error: null };
    },
    [state.user]
  );

  const enterLocalPreview = useCallback((displayName = 'Circle Owner') => {
    const profile: Profile = {
      ...buildDefaultProfile('local-owner', 'owner@vybora.local', displayName),
    };
    localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(profile));
    applyAccentTheme(profile.accent_theme);
    setState({
      user: profile,
      isAuthenticated: true,
      isLoading: false,
      mode: 'local-preview',
      error: null,
    });
  }, []);

  const clearError = useCallback(() => {
    setState((prev) => ({ ...prev, error: null }));
  }, []);

  return (
    <AuthContext.Provider
      value={{
        ...state,
        signUp,
        signIn,
        signOut,
        resetPassword,
        updateProfile,
        enterLocalPreview,
        clearError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
