import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type { Session } from '@supabase/supabase-js';
import { apiRequest } from '../services/api';
import { getSupabaseClient, isClientSupabaseConfigured } from '../services/supabaseClient';
import type { Profile } from '../types';

interface RegisterPayload {
  full_name: string;
  email: string;
  password: string;
  role: 'student' | 'faculty';
  institutional_id: string;
  department: string;
  semester?: number | null;
}

interface AuthContextValue {
  session: Session | null;
  user: Profile | null;
  loading: boolean;
  authError: string | null;
  isConfigured: boolean;
  unreadCount: number;
  refreshUnreadCount: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<Profile>;
  signUp: (payload: RegisterPayload) => Promise<{ needsEmailConfirmation: boolean }>;
  signOut: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<Profile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState<number>(0);

  const refreshUnreadCount = useCallback(async () => {
    if (!isClientSupabaseConfigured) return;
    const supabase = getSupabaseClient();
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      setUnreadCount(0);
      return;
    }
    try {
      const res = await apiRequest<{ unread_count: number }>('/api/notifications');
      setUnreadCount(res.unread_count);
    } catch {
      // Ignore transient errors while polling badge
    }
  }, []);

  const fetchProfile = useCallback(async () => {
    if (!isClientSupabaseConfigured) {
      setLoading(false);
      return;
    }
    try {
      setAuthError(null);
      const res = await apiRequest<{ user: Profile }>('/api/auth/me');
      setUser(res.user);
      await refreshUnreadCount();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to load user profile';
      setAuthError(message);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [refreshUnreadCount]);

  useEffect(() => {
    if (!isClientSupabaseConfigured) {
      setLoading(false);
      return;
    }

    const supabase = getSupabaseClient();

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (data.session) {
        fetchProfile();
      } else {
        setLoading(false);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession) {
        fetchProfile();
      } else {
        setUser(null);
        setUnreadCount(0);
        setLoading(false);
      }
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, [fetchProfile]);

  const signIn = async (email: string, password: string): Promise<Profile> => {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error || !data.session) {
      throw new Error(error?.message || 'Invalid email or password');
    }
    setSession(data.session);
    const res = await apiRequest<{ user: Profile }>('/api/auth/me');
    setUser(res.user);
    await refreshUnreadCount();
    return res.user;
  };

  const signUp = async (
    payload: RegisterPayload
  ): Promise<{ needsEmailConfirmation: boolean }> => {
    const supabase = getSupabaseClient();
    const safeRole = payload.role === 'faculty' ? 'faculty' : 'student';

    const { data, error } = await supabase.auth.signUp({
      email: payload.email.trim().toLowerCase(),
      password: payload.password,
      options: {
        emailRedirectTo: `${window.location.origin}/login`,
        data: {
          full_name: payload.full_name.trim(),
          role: safeRole,
          institutional_id: payload.institutional_id.trim(),
          department: payload.department.trim(),
          semester: safeRole === 'student' ? payload.semester ?? 1 : null,
        },
      },
    });

    if (error) {
      throw new Error(error.message);
    }

    if (data.session) {
      setSession(data.session);
      await fetchProfile();
      return { needsEmailConfirmation: false };
    }

    return { needsEmailConfirmation: true };
  };

  const signOut = async () => {
    if (!isClientSupabaseConfigured) return;
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Proceed with local Supabase signOut even if backend logout fails
    }
    const supabase = getSupabaseClient();
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setUnreadCount(0);
  };

  const requestPasswordReset = async (email: string) => {
    const supabase = getSupabaseClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/profile`,
    });
    if (error) throw new Error(error.message);
  };

  const updatePassword = async (newPassword: string) => {
    const supabase = getSupabaseClient();
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw new Error(error.message);
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        loading,
        authError,
        isConfigured: isClientSupabaseConfigured,
        unreadCount,
        refreshUnreadCount,
        refreshProfile: fetchProfile,
        signIn,
        signUp,
        signOut,
        requestPasswordReset,
        updatePassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
