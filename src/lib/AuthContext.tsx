import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  ensureUserProfile,
  fetchCloudWorldMeta,
  fetchUserFollows,
  followTeamInCloud,
  unfollowTeamInCloud,
  type CloudWorldMeta,
} from './cloudSync';
import { auth, googleProvider } from './firebase';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  cloudMeta: CloudWorldMeta | null;
  followedTeamIds: string[];
  toggleFollowTeam: (teamId: string) => Promise<boolean>;
  refreshCloudMeta: () => Promise<CloudWorldMeta | null>;
  setCloudMeta: (meta: CloudWorldMeta | null) => void;
  signInGoogle: () => Promise<User>;
  signInEmail: (email: string, password: string) => Promise<User>;
  registerEmail: (name: string, email: string, password: string) => Promise<User>;
  resetPassword: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  logOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudMeta, setCloudMeta] = useState<CloudWorldMeta | null>(null);
  const [followedTeamIds, setFollowedTeamIds] = useState<string[]>([]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        const [metaResult, followsResult] = await Promise.allSettled([
          fetchCloudWorldMeta(nextUser.uid),
          fetchUserFollows(nextUser.uid),
        ]);
        setCloudMeta(metaResult.status === 'fulfilled' ? metaResult.value : null);
        setFollowedTeamIds(followsResult.status === 'fulfilled' ? followsResult.value : []);
      } else {
        setCloudMeta(null);
        setFollowedTeamIds([]);
      }
    });
    return unsubscribe;
  }, []);

  const refreshCloudMeta = async (): Promise<CloudWorldMeta | null> => {
    if (!auth.currentUser) return null;
    try {
      const meta = await fetchCloudWorldMeta(auth.currentUser.uid);
      setCloudMeta(meta);
      return meta;
    } catch {
      return null;
    }
  };

  /** Toggles follow state for a signed-in user. Returns true if now following, false if unfollowed. */
  const toggleFollowTeam = async (teamId: string): Promise<boolean> => {
    const current = auth.currentUser;
    if (!current) throw new Error('AUTH_REQUIRED');
    const isFollowing = followedTeamIds.includes(teamId);
    if (isFollowing) {
      setFollowedTeamIds((prev) => prev.filter((id) => id !== teamId));
      try {
        await unfollowTeamInCloud(current.uid, teamId);
      } catch (err) {
        setFollowedTeamIds((prev) => (prev.includes(teamId) ? prev : [...prev, teamId]));
        throw err;
      }
      return false;
    }
    setFollowedTeamIds((prev) => (prev.includes(teamId) ? prev : [...prev, teamId]));
    try {
      await followTeamInCloud(current.uid, teamId);
    } catch (err) {
      setFollowedTeamIds((prev) => prev.filter((id) => id !== teamId));
      throw err;
    }
    return true;
  };

  const signInGoogle = async (): Promise<User> => {
    const cred = await signInWithPopup(auth, googleProvider);
    await ensureUserProfile(cred.user);
    await refreshCloudMeta();
    return cred.user;
  };

  const signInEmail = async (email: string, password: string): Promise<User> => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    await ensureUserProfile(cred.user);
    await refreshCloudMeta();
    return cred.user;
  };

  const registerEmail = async (
    name: string,
    email: string,
    password: string
  ): Promise<User> => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    const cleanName = name.trim() || email.split('@')[0];
    await updateProfile(cred.user, { displayName: cleanName });
    await ensureUserProfile(cred.user, cleanName);
    try {
      await sendEmailVerification(cred.user);
    } catch {
      // Verification email is optional if provider settings restrict it
    }
    await refreshCloudMeta();
    return cred.user;
  };

  const resetPassword = async (email: string): Promise<void> => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const resendVerification = async (): Promise<void> => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  };

  const logOut = async (): Promise<void> => {
    await signOut(auth);
    setCloudMeta(null);
    setFollowedTeamIds([]);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        cloudMeta,
        followedTeamIds,
        toggleFollowTeam,
        refreshCloudMeta,
        setCloudMeta,
        signInGoogle,
        signInEmail,
        registerEmail,
        resetPassword,
        resendVerification,
        logOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
