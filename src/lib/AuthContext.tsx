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
import type { CoachApplication, FollowTargetType, UserProfileData } from '../types/sports';
import { fetchMyCoachApplication, syncCoachPublicProfileExtras } from './coachSync';
import {
  addPublicFollow,
  buildFollowTargetKey,
  fetchAllPublicFollows,
  removePublicFollow,
} from './followSync';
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
  followedCoachIds: string[];
  followedUserIds: string[];
  followCounts: Record<string, number>;
  getFollowerCount: (type: FollowTargetType, id: string) => number;
  toggleFollowTeam: (teamId: string) => Promise<boolean>;
  toggleFollowEntity: (type: FollowTargetType, id: string) => Promise<boolean>;
  refreshFollowCounts: () => Promise<void>;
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
  const [followedCoachIds, setFollowedCoachIds] = useState<string[]>([]);
  const [followedUserIds, setFollowedUserIds] = useState<string[]>([]);
  const [followCounts, setFollowCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        const [metaResult, followsResult, pubFollowsResult, modResult, pubResult, profResult, coachResult] =
          await Promise.allSettled([
            fetchCloudWorldMeta(nextUser.uid),
            fetchUserFollows(nextUser.uid),
            fetchAllPublicFollows(nextUser.uid),
            checkIsModerator(nextUser),
            fetchPublicWorldMeta(),
            fetchPublicProfile(nextUser.uid),
            fetchMyCoachApplication(nextUser.uid),
          ]);
        setCloudMeta(metaResult.status === 'fulfilled' ? metaResult.value : null);
        const privTeams = followsResult.status === 'fulfilled' ? followsResult.value : [];
        const pubSnap = pubFollowsResult.status === 'fulfilled' ? pubFollowsResult.value : null;
        if (pubSnap) {
          setFollowCounts(pubSnap.counts);
          setFollowedCoachIds(pubSnap.myCoachIds);
          setFollowedUserIds(pubSnap.myUserIds);
          setFollowedTeamIds(Array.from(new Set([...privTeams, ...pubSnap.myTeamIds])));
        } else {
          setFollowedTeamIds(privTeams);
        }
        setIsModerator(modResult.status === 'fulfilled' ? modResult.value : false);
        setPublicMeta(pubResult.status === 'fulfilled' ? pubResult.value : null);
        setUserProfile(profResult.status === 'fulfilled' ? profResult.value : null);
        setCoachApp(coachResult.status === 'fulfilled' ? coachResult.value : null);
      } else {
        setCloudMeta(null);
        setFollowedTeamIds([]);
        setFollowedCoachIds([]);
        setFollowedUserIds([]);
        setIsModerator(false);
        setCoachApp(null);
        setUserProfile(null);
        fetchAllPublicFollows(null)
          .then((snap) => setFollowCounts(snap.counts))
          .catch(() => {});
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
    if (coachApp?.status === 'approved') {
      syncCoachPublicProfileExtras(current.uid, {
        photoURL: saved.photoURL || '',
        bio: saved.bio || '',
        workHistory: saved.workHistory ?? [],
      }).catch(() => {});
    }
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

  const getFollowerCount = (type: FollowTargetType, id: string): number => {
    if (!id) return 0;
    return followCounts[buildFollowTargetKey(type, id)] ?? 0;
  };

  const refreshFollowCounts = async (): Promise<void> => {
    const snap = await fetchAllPublicFollows(auth.currentUser?.uid ?? null);
    setFollowCounts(snap.counts);
    if (auth.currentUser) {
      setFollowedCoachIds(snap.myCoachIds);
      setFollowedUserIds(snap.myUserIds);
      setFollowedTeamIds((prev) => Array.from(new Set([...prev, ...snap.myTeamIds])));
    }
  };

  const toggleFollowEntity = async (type: FollowTargetType, id: string): Promise<boolean> => {
    const current = auth.currentUser;
    if (!current) throw new Error('AUTH_REQUIRED');
    const key = buildFollowTargetKey(type, id);
    const list =
      type === 'team' ? followedTeamIds : type === 'coach' ? followedCoachIds : followedUserIds;
    const isFollowing = list.includes(id);

    const setList = (updater: (prev: string[]) => string[]) => {
      if (type === 'team') setFollowedTeamIds(updater);
      else if (type === 'coach') setFollowedCoachIds(updater);
      else setFollowedUserIds(updater);
    };

    if (isFollowing) {
      const nextList = list.filter((x) => x !== id);
      setList(() => nextList);
      setFollowCounts((prev) => ({ ...prev, [key]: Math.max(0, (prev[key] ?? 1) - 1) }));
      try {
        await removePublicFollow({ followerUid: current.uid, targetType: type, targetId: id });
        if (type === 'team') {
          unfollowTeamInCloud(current.uid, id).catch(() => {});
        }
        if (coachApp?.status === 'approved' && (type === 'team' || type === 'coach')) {
          syncCoachPublicProfileExtras(current.uid, {
            ...(type === 'team' ? { followedTeamIds: nextList } : { followedCoachIds: nextList }),
          }).catch(() => {});
        }
      } catch (err) {
        setList((prev) => (prev.includes(id) ? prev : [...prev, id]));
        setFollowCounts((prev) => ({ ...prev, [key]: (prev[key] ?? 0) + 1 }));
        throw err;
      }
      return false;
    }

    const nextList = list.includes(id) ? list : [...list, id];
    setList(() => nextList);
    setFollowCounts((prev) => ({ ...prev, [key]: (prev[key] ?? 0) + 1 }));
    try {
      await addPublicFollow({ followerUid: current.uid, targetType: type, targetId: id });
      if (type === 'team') {
        followTeamInCloud(current.uid, id).catch(() => {});
      }
      if (coachApp?.status === 'approved' && (type === 'team' || type === 'coach')) {
        syncCoachPublicProfileExtras(current.uid, {
          ...(type === 'team' ? { followedTeamIds: nextList } : { followedCoachIds: nextList }),
        }).catch(() => {});
      }
    } catch (err) {
      setList((prev) => prev.filter((x) => x !== id));
      setFollowCounts((prev) => ({ ...prev, [key]: Math.max(0, (prev[key] ?? 1) - 1) }));
      throw err;
    }
    return true;
  };

  /** Toggles follow state for a team (club or national team). */
  const toggleFollowTeam = async (teamId: string): Promise<boolean> => {
    return toggleFollowEntity('team', teamId);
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
    setFollowedCoachIds([]);
    setFollowedUserIds([]);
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
        followedCoachIds,
        followedUserIds,
        followCounts,
        getFollowerCount,
        toggleFollowTeam,
        toggleFollowEntity,
        refreshFollowCounts,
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
