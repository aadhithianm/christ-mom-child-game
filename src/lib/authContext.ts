import { createContext, useContext } from 'react';
import type { Session } from '@supabase/supabase-js';
import type { StudentProfile } from './studentApi';

export type AuthSessionStatus =
  'loading' | 'unconfigured' | 'unauthenticated' | 'unverified' | 'authenticated';

export interface AuthContextValue {
  status: AuthSessionStatus;
  session: Session | null;
  profile: StudentProfile | null;
  refreshProfile: () => Promise<StudentProfile | null>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

const FALLBACK_UNCONFIGURED: AuthContextValue = {
  status: 'unconfigured',
  session: null,
  profile: null,
  refreshProfile: () => Promise.resolve(null),
  signOut: () => Promise.resolve(),
};

export function useAuth(): AuthContextValue {
  return useContext(AuthContext) ?? FALLBACK_UNCONFIGURED;
}
