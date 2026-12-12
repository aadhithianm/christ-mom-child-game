import { useCallback, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { AuthContext, type AuthSessionStatus } from './authContext';
import { fetchMyStudentProfile, type StudentProfile } from './studentApi';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';

export function AuthProvider({ children }: { children: ReactNode }) {
  const configured = isSupabaseConfigured();
  const [status, setStatus] = useState<AuthSessionStatus>(configured ? 'loading' : 'unconfigured');
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<StudentProfile | null>(null);

  const loadSessionProfile = useCallback(
    async (activeSession: Session | null): Promise<StudentProfile | null> => {
      if (!configured) {
        setStatus('unconfigured');
        setSession(null);
        setProfile(null);
        return null;
      }

      if (!activeSession) {
        setStatus('unauthenticated');
        setSession(null);
        setProfile(null);
        return null;
      }

      setSession(activeSession);
      const studentProfile = await fetchMyStudentProfile();
      setProfile(studentProfile);

      if (!studentProfile || !studentProfile.emailVerified) {
        setStatus('unverified');
        return studentProfile;
      }

      setStatus('authenticated');
      return studentProfile;
    },
    [configured],
  );

  const refreshProfile = useCallback(async (): Promise<StudentProfile | null> => {
    const client = getSupabaseClient();
    if (!client) {
      setStatus('unconfigured');
      return null;
    }

    const { data } = await client.auth.getSession();
    return loadSessionProfile(data.session);
  }, [loadSessionProfile]);

  const signOut = useCallback(async (): Promise<void> => {
    const client = getSupabaseClient();
    try {
      window.sessionStorage.removeItem('cc_registration_status_v1');
    } catch {
      // Ignore storage errors
    }

    if (client) {
      await client.auth.signOut();
    }

    setSession(null);
    setProfile(null);
    setStatus(configured ? 'unauthenticated' : 'unconfigured');
  }, [configured]);

  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) {
      return;
    }

    let active = true;

    void client.auth.getSession().then(({ data }) => {
      if (active) {
        void loadSessionProfile(data.session);
      }
    });

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, nextSession) => {
      if (active) {
        void loadSessionProfile(nextSession);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadSessionProfile]);

  return (
    <AuthContext.Provider
      value={{
        status,
        session,
        profile,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
