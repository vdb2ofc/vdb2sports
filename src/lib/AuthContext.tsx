import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { CoachApplication, UserProfileData } from '../types/sports';
import { fetchMyCoachApplication } from './coachSync';
import {
  checkIsModerator,
  ensureUserProfile,
  fetchCloudWorldMeta,
  fetchPublicProfile,
  fetchPublicWorldMeta,
  fetchUserFollows,
  followTeamInCloud,
  savePublicProfile,
  unfollowTeamInCloud,
  type CloudWorldMeta,
  type PublicWorldMeta,
} from './cloudSync';
import { auth, googleProvider } from './firebase';

interface AuthContextValue {
  user: User | null;
  userProfile: UserProfileData | null;
  authReady: boolean;
  isModerator: boolean;
  coachApp: CoachApplication | null;
  isApprovedCoach: boolean;
  refreshCoachApp: () => Promise<CoachApplication | null>;
  cloudMeta: CloudWorldMeta | null;
  publicMeta: PublicWorldMeta | null;
  followedTeamIds: string[];
  toggleFollowTeam: (teamId: string) => Promise<boolean>;
  refreshCloudMeta: () => Promise<CloudWorldMeta | null>;
  refreshPublicMeta: () => Promise<PublicWorldMeta | null>;
  refreshProfile: () => Promise<UserProfileData | null>;
  saveProfile: (
    next: Omit<UserProfileData, 'uid' | 'updatedAtIso'>
  ) => Promise<UserProfileData>;
  refreshUser: () => Promise<User | null>;
  setCloudMeta: (meta: CloudWorldMeta | null) => void;
  setPublicMeta: (meta: PublicWorldMeta | null) => void;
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
  const [userProfile, setUserProfile] = useState<UserProfileData | null>(null);
  const [userRev, setUserRev] = useState(0);
  const [authReady, setAuthReady] = useState(false);
  const [isModerator, setIsModerator] = useState(false);
  const [coachApp, setCoachApp] = useState<CoachApplication | null>(null);
  const [cloudMeta, setCloudMeta] = useState<CloudWorldMeta | null>(null);
  const [publicMeta, setPublicMeta] = useState<PublicWorldMeta | null>(null);
  const [followedTeamIds, setFollowedTeamIds] = useState<string[]>([]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        const [metaResult, followsResult, modResult, pubResult, profResult, coachResult] =
          await Promise.allSettled([
            fetchCloudWorldMeta(nextUser.uid),
            fetchUserFollows(nextUser.uid),
            checkIsModerator(nextUser),
            fetchPublicWorldMeta(),
            fetchPublicProfile(nextUser.uid),
            fetchMyCoachApplication(nextUser.uid),
          ]);
        setCloudMeta(metaResult.status === 'fulfilled' ? metaResult.value : null);
        setFollowedTeamIds(followsResult.status === 'fulfilled' ? followsResult.value : []);
        setIsModerator(modResult.status === 'fulfilled' ? modResult.value : false);
        setPublicMeta(pubResult.status === 'fulfilled' ? pubResult.value : null);
        setUserProfile(profResult.status === 'fulfilled' ? profResult.value : null);
        setCoachApp(coachResult.status === 'fulfilled' ? coachResult.value : null);
      } else {
        setCloudMeta(null);
        setFollowedTeamIds([]);
        setIsModerator(false);
        setCoachApp(null);
        setUserProfile(null);
        fetchPublicWorldMeta()
          .then((meta) => setPublicMeta(meta))
          .catch(() => setPublicMeta(null));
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

  const refreshPublicMeta = async (): Promise<PublicWorldMeta | null> => {
    try {
      const meta = await fetchPublicWorldMeta();
      setPublicMeta(meta);
      return meta;
    } catch {
      return null;
    }
  };

  const refreshProfile = async (): Promise<UserProfileData | null> => {
    if (!auth.currentUser) return null;
    const prof = await fetchPublicProfile(auth.currentUser.uid);
    setUserProfile(prof);
    return prof;
  };

  const refreshCoachApp = async (): Promise<CoachApplication | null> => {
    if (!auth.currentUser) return null;
    const app = await fetchMyCoachApplication(auth.currentUser.uid);
    setCoachApp(app);
    return app;
  };

  const saveProfile = async (
    next: Omit<UserProfileData, 'uid' | 'updatedAtIso'>
  ): Promise<UserProfileData> => {
    const current = auth.currentUser;
    if (!current) throw new Error('AUTH_REQUIRED');
    const saved = await savePublicProfile(current.uid, next);
    setUserProfile(saved);
    try {
      const safePhoto =
        saved.photoURL && /^https?:\/\//i.test(saved.photoURL) && saved.photoURL.length <= 500
          ? saved.photoURL
          : undefined;
      await updateProfile(current, {
        displayName: saved.displayName,
        ...(safePhoto ? { photoURL: safePhoto } : {}),
      });
      setUserRev((n) => n + 1);
    } catch {
      // Profile is already persisted in Firestore
    }
    return saved;
  };

  const refreshUser = async (): Promise<User | null> => {
    const current = auth.currentUser;
    if (!current) return null;
    await reload(current);
    await current.getIdToken(true);
    setUser(auth.currentUser);
    setUserRev((n) => n + 1);
    const mod = await checkIsModerator(auth.currentUser);
    setIsModerator(mod);
    return auth.currentUser;
  };

  const safeEnsureProfile = async (target: User, preferredDisplayName?: string): Promise<void> => {
    try {
      await ensureUserProfile(target, preferredDisplayName);
    } catch {
      // Keep authentication usable even if profile sync hits a transient network/rules issue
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
    await safeEnsureProfile(cred.user);
    const [mod, , , prof] = await Promise.all([
      checkIsModerator(cred.user),
      refreshCloudMeta(),
      refreshPublicMeta(),
      fetchPublicProfile(cred.user.uid),
    ]);
    setIsModerator(mod);
    setUserProfile(prof);
    setUser(cred.user);
    setUserRev((n) => n + 1);
    return cred.user;
  };

  const signInEmail = async (email: string, password: string): Promise<User> => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    await safeEnsureProfile(cred.user);
    const [mod, , , prof] = await Promise.all([
      checkIsModerator(cred.user),
      refreshCloudMeta(),
      refreshPublicMeta(),
      fetchPublicProfile(cred.user.uid),
    ]);
    setIsModerator(mod);
    setUserProfile(prof);
    setUser(cred.user);
    setUserRev((n) => n + 1);
    return cred.user;
  };

  const registerEmail = async (
    name: string,
    email: string,
    password: string
  ): Promise<User> => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    const cleanName = name.trim() || email.split('@')[0];
    try {
      await updateProfile(cred.user, { displayName: cleanName });
    } catch {
      // Non-fatal if profile displayName update fails
    }
    await safeEnsureProfile(cred.user, cleanName);
    try {
      await sendEmailVerification(cred.user);
    } catch {
      // Verification email is optional if provider settings restrict it
    }
    const [mod, , , prof] = await Promise.all([
      checkIsModerator(cred.user),
      refreshCloudMeta(),
      refreshPublicMeta(),
      fetchPublicProfile(cred.user.uid),
    ]);
    setIsModerator(mod);
    setUserProfile(prof);
    setUser(cred.user);
    setUserRev((n) => n + 1);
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
    setIsModerator(false);
    setCoachApp(null);
    setUserProfile(null);
    setUserRev((n) => n + 1);
  };

  void userRev;

  const isApprovedCoach = coachApp?.status === 'approved';

  return (
    <AuthContext.Provider
      value={{
        user,
        userProfile,
        authReady,
        isModerator,
        coachApp,
        isApprovedCoach,
        refreshCoachApp,
        cloudMeta,
        publicMeta,
        followedTeamIds,
        toggleFollowTeam,
        refreshCloudMeta,
        refreshPublicMeta,
        refreshProfile,
        saveProfile,
        refreshUser,
        setCloudMeta,
        setPublicMeta,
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
