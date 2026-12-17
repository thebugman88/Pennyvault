import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { BackendSessionInfo, verifyBackendSession } from '../lib/apiClient';
import { auth, googleProvider } from '../lib/firebase';
import {
  checkAdminAccess,
  ensureUserProfile,
  subscribeUserLedgerEntries,
  subscribeUserProfile,
  subscribeUserSubmissions,
  subscribeUserTransactions,
} from '../lib/firestoreService';
import {
  LedgerEntryRecord,
  PointTransaction,
  TradeInSubmission,
  UserProfile,
} from '../types/pennyvault';

interface AuthContextValue {
  authReady: boolean;
  user: User | null;
  profile: UserProfile | null;
  submissions: TradeInSubmission[];
  transactions: PointTransaction[];
  ledgerEntries: LedgerEntryRecord[];
  backendSession: BackendSessionInfo | null;
  isAdmin: boolean;
  loadingData: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [submissions, setSubmissions] = useState<TradeInSubmission[]>([]);
  const [transactions, setTransactions] = useState<PointTransaction[]>([]);
  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntryRecord[]>([]);
  const [backendSession, setBackendSession] = useState<BackendSessionInfo | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setProfile(null);
        setSubmissions([]);
        setTransactions([]);
        setLedgerEntries([]);
        setBackendSession(null);
        setIsAdmin(false);
        setLoadingData(false);
        setAuthReady(true);
        return;
      }

      setLoadingData(true);
      try {
        const [ensuredProfile, claimsAdminFlag, sessionOutcome] = await Promise.all([
          ensureUserProfile(nextUser),
          checkAdminAccess(nextUser),
          verifyBackendSession().catch(() => null),
        ]);
        setProfile(ensuredProfile);
        setBackendSession(sessionOutcome);
        // Server session is authoritative when reachable; claims-only check never elevates via /admins fallback.
        const effectiveAdmin = sessionOutcome
          ? sessionOutcome.isAdmin && claimsAdminFlag
          : claimsAdminFlag;
        setIsAdmin(effectiveAdmin);
      } catch (error) {
        setAuthError(
          error instanceof Error ? error.message : 'Unable to load your PennyVault account.'
        );
      } finally {
        setLoadingData(false);
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  const uid = user?.uid;

  useEffect(() => {
    if (!authReady || !uid) return;
    const unsubProfile = subscribeUserProfile(uid, (nextProfile) => {
      if (nextProfile) setProfile(nextProfile);
    });
    const unsubSubs = subscribeUserSubmissions(uid, (items) => {
      setSubmissions(items);
    });
    const unsubTx = subscribeUserTransactions(uid, (items) => {
      setTransactions(items);
    });
    const unsubLedger = subscribeUserLedgerEntries(uid, (items) => {
      setLedgerEntries(items);
    });
    return () => {
      unsubProfile();
      unsubSubs();
      unsubTx();
      unsubLedger();
    };
  }, [authReady, uid]);

  async function signInWithGoogle() {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Google sign-in failed.';
      if (!message.includes('popup-closed-by-user')) {
        setAuthError(message);
      }
    }
  }

  async function signOutUser() {
    setAuthError(null);
    await signOut(auth);
  }

  return (
    <AuthContext.Provider
      value={{
        authReady,
        user,
        profile,
        submissions,
        transactions,
        ledgerEntries,
        backendSession,
        isAdmin,
        loadingData,
        authError,
        signInWithGoogle,
        signOutUser,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return ctx;
}
