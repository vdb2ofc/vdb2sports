import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import type {
  Competition,
  CustomNewsItem,
  ProfileSocialLink,
  StoredEdition,
  Team,
  UniverseData,
  UserProfileData,
  WorkHistoryItem,
} from '../types/sports';
import { db, handleFirestoreError, OperationType } from './firebase';

const DEFAULT_WORLD_ID = 'default';
const PUBLIC_WORLD_ID = 'main';
const MAX_LOGO_BYTES = 240_000;
const MAX_PROFILE_IMAGE_BYTES = 195_000;
export const PRINCIPAL_MODERATOR_EMAIL = 'vdb2sports1@gmail.com';
export const MODERATOR_EMAILS = [PRINCIPAL_MODERATOR_EMAIL] as const;

export interface CloudWorldMeta {
  worldId: string;
  name: string;
  siteName?: string;
  compCount: number;
  teamCount: number;
  editionCount: number;
  newsCount: number;
  updatedAtIso: string | null;
}

export interface PublicWorldMeta extends CloudWorldMeta {
  publishedBy?: string;
}

export function isEmailModerator(user: User | null): boolean {
  if (!user || !user.emailVerified || !user.email) return false;
  return MODERATOR_EMAILS.includes(
    user.email.trim().toLowerCase() as (typeof MODERATOR_EMAILS)[number]
  );
}

export function toSafeDocId(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/:/g, '__')
    .replace(/[^a-zA-Z0-9_\-]/g, '_');
  const safe = cleaned || 'item';
  return safe.slice(0, 128);
}

/** Recursively removes undefined values so Firestore writes never fail on optional fields. */
function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    Object.entries(value as Record<string, unknown>).forEach(([k, v]) => {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    });
    return out as T;
  }
  return value;
}

function clampLogo(url?: string): string | undefined {
  if (!url) return undefined;
  return url.length <= MAX_LOGO_BYTES ? url : undefined;
}

export async function ensureUserProfile(user: User, preferredDisplayName?: string): Promise<void> {
  const uid = user.uid;
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const rawProvider = user.providerData?.[0]?.providerId;
  const provider =
    rawProvider === 'google.com' || rawProvider === 'password' ? rawProvider : 'other';
  const displayName = (preferredDisplayName || user.displayName || user.email?.split('@')[0] || 'Utilizador').slice(0, 100);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const payload: DocumentData = {
        uid,
        displayName,
        provider,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (user.email) payload.email = user.email.slice(0, 200);
      if (user.photoURL && user.photoURL.length <= 500) payload.photoURL = user.photoURL;
      await setDoc(ref, payload);
    } else {
      const payload: DocumentData = {
        displayName,
        provider,
        updatedAt: serverTimestamp(),
      };
      if (user.email) payload.email = user.email.slice(0, 200);
      if (user.photoURL && user.photoURL.length <= 500) payload.photoURL = user.photoURL;
      await setDoc(ref, payload, { merge: true });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchCloudWorldMeta(uid: string): Promise<CloudWorldMeta | null> {
  const path = `users/${uid}/worlds/${DEFAULT_WORLD_ID}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'worlds', DEFAULT_WORLD_ID));
    if (!snap.exists()) return null;
    const data = snap.data();
    const updatedRaw = data.updatedAt;
    const updatedAtIso =
      updatedRaw && typeof updatedRaw.toDate === 'function'
        ? updatedRaw.toDate().toISOString()
        : null;
    return {
      worldId: String(data.worldId ?? DEFAULT_WORLD_ID),
      name: String(data.name ?? 'Mundo Desportivo'),
      siteName: typeof data.siteName === 'string' ? data.siteName : undefined,
      compCount: Number(data.compCount ?? 0),
      teamCount: Number(data.teamCount ?? 0),
      editionCount: Number(data.editionCount ?? 0),
      newsCount: Number(data.newsCount ?? 0),
      updatedAtIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

async function commitSubcollectionSync(
  uid: string,
  subName: 'competitions' | 'teams' | 'editions' | 'news',
  items: { rawId: string; payload: Record<string, unknown> }[]
): Promise<void> {
  const colPath = `users/${uid}/worlds/${DEFAULT_WORLD_ID}/${subName}`;
  const colRef = collection(db, 'users', uid, 'worlds', DEFAULT_WORLD_ID, subName);

  // Fetch existing doc IDs to clean up removed records
  let existingIds = new Set<string>();
  try {
    const q = query(colRef, where('ownerId', '==', uid), limit(1000));
    const snap = await getDocs(q);
    snap.forEach((d) => existingIds.add(d.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }

  const nextIds = new Set<string>();
  const ops: { type: 'set' | 'delete'; docId: string; data?: Record<string, unknown> }[] = [];

  for (const item of items) {
    const docId = toSafeDocId(item.rawId);
    nextIds.add(docId);
    ops.push({
      type: 'set',
      docId,
      data: {
        ownerId: uid,
        id: item.rawId.slice(0, 128),
        payload: stripUndefined(item.payload),
        updatedAt: serverTimestamp(),
      },
    });
  }

  existingIds.forEach((oldId) => {
    if (!nextIds.has(oldId)) {
      ops.push({ type: 'delete', docId: oldId });
    }
  });

  // Commit in chunks of 350 to stay safely below Firestore's 500-op batch limit
  for (let i = 0; i < ops.length; i += 350) {
    const chunk = ops.slice(i, i + 350);
    const batch = writeBatch(db);
    for (const op of chunk) {
      const ref = doc(colRef, op.docId);
      if (op.type === 'set' && op.data) {
        batch.set(ref, op.data);
      } else {
        batch.delete(ref);
      }
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, colPath);
    }
  }
}

export async function saveUniverseToCloud(
  uid: string,
  universe: UniverseData
): Promise<{ skippedLogos: number; meta: CloudWorldMeta }> {
  const worldPath = `users/${uid}/worlds/${DEFAULT_WORLD_ID}`;
  const worldRef = doc(db, 'users', uid, 'worlds', DEFAULT_WORLD_ID);
  let skippedLogos = 0;

  const siteLogo = clampLogo(universe.branding?.siteLogoUrl);
  if (universe.branding?.siteLogoUrl && !siteLogo) skippedLogos++;

  // Step 1: Create or update parent world doc FIRST so ownsParentWorld() passes for all subcollections
  try {
    const snap = await getDoc(worldRef);
    const baseData: DocumentData = {
      name: (universe.branding?.siteName || 'Mundo Desportivo').slice(0, 120),
      siteName: (universe.branding?.siteName || 'Mundo Desportivo').slice(0, 120),
      disableAutoNews: Boolean(universe.disableAutoNews),
      hiddenAutoNewsIds: (universe.hiddenAutoNewsIds ?? []).slice(0, 200),
      compCount: universe.competitions.length,
      teamCount: universe.teams.length,
      editionCount: Object.keys(universe.editions).length,
      newsCount: universe.customNews.length,
      updatedAt: serverTimestamp(),
    };
    if (siteLogo) baseData.siteLogoUrl = siteLogo;

    if (!snap.exists()) {
      await setDoc(worldRef, {
        ownerId: uid,
        worldId: DEFAULT_WORLD_ID,
        ...baseData,
        createdAt: serverTimestamp(),
      });
    } else {
      await setDoc(worldRef, baseData, { merge: true });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, worldPath);
  }

  // Step 2: Sync subcollections in parallel batches
  const compItems = universe.competitions.map((c) => {
    const logoUrl = clampLogo(c.logoUrl);
    if (c.logoUrl && !logoUrl) skippedLogos++;
    return {
      rawId: c.id,
      payload: { ...c, logoUrl } as unknown as Record<string, unknown>,
    };
  });

  const teamItems = universe.teams.map((t) => {
    const logoUrl = clampLogo(t.logoUrl);
    if (t.logoUrl && !logoUrl) skippedLogos++;
    return {
      rawId: t.id,
      payload: { ...t, logoUrl } as unknown as Record<string, unknown>,
    };
  });

  const editionItems = Object.entries(universe.editions).map(([k, ed]) => ({
    rawId: k,
    payload: ed as unknown as Record<string, unknown>,
  }));

  const newsItems = universe.customNews.map((n) => {
    const imageUrl = clampLogo(n.imageUrl);
    if (n.imageUrl && !imageUrl) skippedLogos++;
    return {
      rawId: n.id,
      payload: { ...n, imageUrl } as unknown as Record<string, unknown>,
    };
  });

  await Promise.all([
    commitSubcollectionSync(uid, 'competitions', compItems),
    commitSubcollectionSync(uid, 'teams', teamItems),
    commitSubcollectionSync(uid, 'editions', editionItems),
    commitSubcollectionSync(uid, 'news', newsItems),
  ]);

  return {
    skippedLogos,
    meta: {
      worldId: DEFAULT_WORLD_ID,
      name: (universe.branding?.siteName || 'Mundo Desportivo').slice(0, 120),
      siteName: universe.branding?.siteName,
      compCount: universe.competitions.length,
      teamCount: universe.teams.length,
      editionCount: Object.keys(universe.editions).length,
      newsCount: universe.customNews.length,
      updatedAtIso: new Date().toISOString(),
    },
  };
}

export async function loadUniverseFromCloud(uid: string): Promise<UniverseData | null> {
  const worldPath = `users/${uid}/worlds/${DEFAULT_WORLD_ID}`;
  const worldRef = doc(db, 'users', uid, 'worlds', DEFAULT_WORLD_ID);

  let worldSnap;
  try {
    worldSnap = await getDoc(worldRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, worldPath);
  }
  if (!worldSnap.exists()) return null;
  const worldData = worldSnap.data();

  const readSub = async <T,>(
    subName: 'competitions' | 'teams' | 'editions' | 'news',
    maxItems: number
  ): Promise<{ id: string; payload: T }[]> => {
    const path = `${worldPath}/${subName}`;
    try {
      const q = query(
        collection(db, 'users', uid, 'worlds', DEFAULT_WORLD_ID, subName),
        where('ownerId', '==', uid),
        limit(maxItems)
      );
      const snap = await getDocs(q);
      const out: { id: string; payload: T }[] = [];
      snap.forEach((d) => {
        const row = d.data();
        if (row && typeof row.id === 'string' && row.payload && typeof row.payload === 'object') {
          out.push({ id: row.id, payload: row.payload as T });
        }
      });
      return out;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  };

  const [comps, teams, editionsArr, news] = await Promise.all([
    readSub<Competition>('competitions', 500),
    readSub<Team>('teams', 1000),
    readSub<StoredEdition>('editions', 1000),
    readSub<CustomNewsItem>('news', 500),
  ]);

  const editions: Record<string, StoredEdition> = {};
  editionsArr.forEach(({ id, payload }) => {
    editions[id] = payload;
  });

  const updatedRaw = worldData.updatedAt;
  const updatedAt =
    updatedRaw && typeof updatedRaw.toDate === 'function'
      ? updatedRaw.toDate().toISOString()
      : new Date().toISOString();

  return {
    version: 1,
    updatedAt,
    competitions: comps.map((c) => c.payload),
    teams: teams.map((t) => t.payload),
    editions,
    customNews: news
      .map((n) => n.payload)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
    hiddenAutoNewsIds: Array.isArray(worldData.hiddenAutoNewsIds)
      ? worldData.hiddenAutoNewsIds
      : [],
    disableAutoNews: Boolean(worldData.disableAutoNews),
    branding: {
      siteName:
        typeof worldData.siteName === 'string' ? worldData.siteName : 'Mundo Desportivo',
      siteLogoUrl: typeof worldData.siteLogoUrl === 'string' ? worldData.siteLogoUrl : undefined,
    },
  };
}

export async function fetchUserFollows(uid: string): Promise<string[]> {
  const path = `users/${uid}/follows`;
  try {
    const q = query(
      collection(db, 'users', uid, 'follows'),
      where('ownerId', '==', uid),
      limit(500)
    );
    const snap = await getDocs(q);
    const ids: string[] = [];
    snap.forEach((d) => {
      const row = d.data();
      if (row && typeof row.teamId === 'string' && row.teamId.length > 0) {
        ids.push(row.teamId);
      }
    });
    return ids;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function followTeamInCloud(uid: string, teamId: string): Promise<void> {
  const docId = toSafeDocId(teamId);
  const path = `users/${uid}/follows/${docId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'follows', docId), {
      ownerId: uid,
      teamId: teamId.slice(0, 128),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function unfollowTeamInCloud(uid: string, teamId: string): Promise<void> {
  const docId = toSafeDocId(teamId);
  const path = `users/${uid}/follows/${docId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'follows', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function checkIsModerator(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  return isEmailModerator(user);
}

function clampProfileImage(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  return trimmed.length <= MAX_PROFILE_IMAGE_BYTES ? trimmed : undefined;
}

export async function fetchPublicProfile(uid: string): Promise<UserProfileData | null> {
  const safeUid = toSafeDocId(uid);
  try {
    const snap = await getDoc(doc(db, 'profiles', safeUid));
    if (!snap.exists()) return null;
    const data = snap.data();
    const updatedRaw = data.updatedAt;
    const updatedAtIso =
      updatedRaw && typeof updatedRaw.toDate === 'function'
        ? updatedRaw.toDate().toISOString()
        : null;
    return {
      uid: String(data.uid ?? safeUid),
      displayName: String(data.displayName ?? 'Utilizador'),
      handle: typeof data.handle === 'string' ? data.handle : undefined,
      photoURL: typeof data.photoURL === 'string' ? data.photoURL : undefined,
      bannerURL: typeof data.bannerURL === 'string' ? data.bannerURL : undefined,
      specialty: typeof data.specialty === 'string' ? data.specialty : undefined,
      location: typeof data.location === 'string' ? data.location : undefined,
      bio: typeof data.bio === 'string' ? data.bio : undefined,
      socialLinks: Array.isArray(data.socialLinks)
        ? (data.socialLinks as ProfileSocialLink[])
        : [],
      workHistory: Array.isArray(data.workHistory)
        ? (data.workHistory as WorkHistoryItem[])
        : [],
      updatedAtIso,
    };
  } catch {
    return null;
  }
}

export async function savePublicProfile(
  uid: string,
  profile: Omit<UserProfileData, 'uid' | 'updatedAtIso'>
): Promise<UserProfileData> {
  const safeUid = toSafeDocId(uid);
  const path = `profiles/${safeUid}`;
  const ref = doc(db, 'profiles', safeUid);

  const displayName = (profile.displayName || 'Utilizador').trim().slice(0, 100) || 'Utilizador';
  const handle = profile.handle?.trim().slice(0, 40) || undefined;
  const specialty = profile.specialty?.trim().slice(0, 80) || undefined;
  const location = profile.location?.trim().slice(0, 80) || undefined;
  const bio = profile.bio?.trim().slice(0, 800) || undefined;
  const photoURL = clampProfileImage(profile.photoURL);
  const bannerURL = clampProfileImage(profile.bannerURL);

  const socialLinks: ProfileSocialLink[] = (profile.socialLinks ?? [])
    .filter((l) => l && l.label.trim() && l.url.trim())
    .slice(0, 6)
    .map((l) => ({
      id: toSafeDocId(l.id || l.label),
      label: l.label.trim().slice(0, 40),
      url: l.url.trim().slice(0, 300),
    }));

  const workHistory: WorkHistoryItem[] = (profile.workHistory ?? [])
    .filter((w) => w && w.role.trim())
    .slice(0, 25)
    .map((w) => ({
      id: toSafeDocId(w.id || w.role),
      role: w.role.trim().slice(0, 100),
      organization: (w.organization || '').trim().slice(0, 100),
      period: (w.period || '').trim().slice(0, 60),
      ...(w.description?.trim() ? { description: w.description.trim().slice(0, 400) } : {}),
    }));

  const payload: DocumentData = {
    uid: safeUid,
    displayName,
    socialLinks,
    workHistory,
    updatedAt: serverTimestamp(),
  };
  if (handle !== undefined) payload.handle = handle;
  else payload.handle = '';
  if (specialty !== undefined) payload.specialty = specialty;
  else payload.specialty = '';
  if (location !== undefined) payload.location = location;
  else payload.location = '';
  if (bio !== undefined) payload.bio = bio;
  else payload.bio = '';
  if (photoURL !== undefined) payload.photoURL = photoURL;
  else payload.photoURL = '';
  if (bannerURL !== undefined) payload.bannerURL = bannerURL;
  else payload.bannerURL = '';

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        ref,
        {
          displayName: payload.displayName,
          handle: payload.handle,
          photoURL: payload.photoURL,
          bannerURL: payload.bannerURL,
          specialty: payload.specialty,
          location: payload.location,
          bio: payload.bio,
          socialLinks: payload.socialLinks,
          workHistory: payload.workHistory,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }

  return {
    uid: safeUid,
    displayName,
    handle: handle || undefined,
    photoURL: photoURL || undefined,
    bannerURL: bannerURL || undefined,
    specialty: specialty || undefined,
    location: location || undefined,
    bio: bio || undefined,
    socialLinks,
    workHistory,
    updatedAtIso: new Date().toISOString(),
  };
}

export async function fetchPublicWorldMeta(): Promise<PublicWorldMeta | null> {
  const path = `public_world/${PUBLIC_WORLD_ID}`;
  try {
    const snap = await getDoc(doc(db, 'public_world', PUBLIC_WORLD_ID));
    if (!snap.exists()) return null;
    const data = snap.data();
    const updatedRaw = data.updatedAt;
    const updatedAtIso =
      updatedRaw && typeof updatedRaw.toDate === 'function'
        ? updatedRaw.toDate().toISOString()
        : null;
    return {
      worldId: String(data.worldId ?? PUBLIC_WORLD_ID),
      name: String(data.name ?? 'VDB2 Sports'),
      siteName: typeof data.siteName === 'string' ? data.siteName : undefined,
      compCount: Number(data.compCount ?? 0),
      teamCount: Number(data.teamCount ?? 0),
      editionCount: Number(data.editionCount ?? 0),
      newsCount: Number(data.newsCount ?? 0),
      publishedBy: typeof data.publishedBy === 'string' ? data.publishedBy : undefined,
      updatedAtIso,
    };
  } catch {
    return null;
  }
}

async function commitPublicSubcollectionSync(
  uid: string,
  subName: 'competitions' | 'teams' | 'editions' | 'news',
  items: { rawId: string; payload: Record<string, unknown> }[]
): Promise<void> {
  const colPath = `public_world/${PUBLIC_WORLD_ID}/${subName}`;
  const colRef = collection(db, 'public_world', PUBLIC_WORLD_ID, subName);

  const existingIds = new Set<string>();
  try {
    const q = query(colRef, limit(1000));
    const snap = await getDocs(q);
    snap.forEach((d) => existingIds.add(d.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }

  const nextIds = new Set<string>();
  const ops: { type: 'set' | 'delete'; docId: string; data?: Record<string, unknown> }[] = [];

  for (const item of items) {
    const docId = toSafeDocId(item.rawId);
    nextIds.add(docId);
    ops.push({
      type: 'set',
      docId,
      data: {
        id: item.rawId.slice(0, 128),
        payload: stripUndefined(item.payload),
        publishedBy: uid,
        updatedAt: serverTimestamp(),
      },
    });
  }

  existingIds.forEach((oldId) => {
    if (!nextIds.has(oldId)) {
      ops.push({ type: 'delete', docId: oldId });
    }
  });

  for (let i = 0; i < ops.length; i += 350) {
    const chunk = ops.slice(i, i + 350);
    const batch = writeBatch(db);
    for (const op of chunk) {
      const ref = doc(colRef, op.docId);
      if (op.type === 'set' && op.data) {
        batch.set(ref, op.data);
      } else {
        batch.delete(ref);
      }
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, colPath);
    }
  }
}

export async function publishPublicWorld(
  uid: string,
  universe: UniverseData
): Promise<{ skippedLogos: number; meta: PublicWorldMeta }> {
  const worldPath = `public_world/${PUBLIC_WORLD_ID}`;
  const worldRef = doc(db, 'public_world', PUBLIC_WORLD_ID);
  let skippedLogos = 0;

  const siteLogo = clampLogo(universe.branding?.siteLogoUrl);
  if (universe.branding?.siteLogoUrl && !siteLogo) skippedLogos++;

  try {
    const snap = await getDoc(worldRef);
    const baseData: DocumentData = {
      name: (universe.branding?.siteName || 'VDB2 Sports').slice(0, 120),
      siteName: (universe.branding?.siteName || 'VDB2 Sports').slice(0, 120),
      disableAutoNews: Boolean(universe.disableAutoNews),
      hiddenAutoNewsIds: (universe.hiddenAutoNewsIds ?? []).slice(0, 200),
      compCount: universe.competitions.length,
      teamCount: universe.teams.length,
      editionCount: Object.keys(universe.editions).length,
      newsCount: universe.customNews.length,
      publishedBy: uid,
      updatedAt: serverTimestamp(),
    };
    if (siteLogo) baseData.siteLogoUrl = siteLogo;

    if (!snap.exists()) {
      await setDoc(worldRef, {
        worldId: PUBLIC_WORLD_ID,
        ...baseData,
        createdAt: serverTimestamp(),
      });
    } else {
      await setDoc(worldRef, baseData, { merge: true });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, worldPath);
  }

  const compItems = universe.competitions.map((c) => {
    const logoUrl = clampLogo(c.logoUrl);
    if (c.logoUrl && !logoUrl) skippedLogos++;
    return {
      rawId: c.id,
      payload: { ...c, logoUrl } as unknown as Record<string, unknown>,
    };
  });

  const teamItems = universe.teams.map((t) => {
    const logoUrl = clampLogo(t.logoUrl);
    if (t.logoUrl && !logoUrl) skippedLogos++;
    return {
      rawId: t.id,
      payload: { ...t, logoUrl } as unknown as Record<string, unknown>,
    };
  });

  const editionItems = Object.entries(universe.editions).map(([k, ed]) => ({
    rawId: k,
    payload: ed as unknown as Record<string, unknown>,
  }));

  const newsItems = universe.customNews.map((n) => {
    const imageUrl = clampLogo(n.imageUrl);
    if (n.imageUrl && !imageUrl) skippedLogos++;
    return {
      rawId: n.id,
      payload: { ...n, imageUrl } as unknown as Record<string, unknown>,
    };
  });

  await Promise.all([
    commitPublicSubcollectionSync(uid, 'competitions', compItems),
    commitPublicSubcollectionSync(uid, 'teams', teamItems),
    commitPublicSubcollectionSync(uid, 'editions', editionItems),
    commitPublicSubcollectionSync(uid, 'news', newsItems),
  ]);

  return {
    skippedLogos,
    meta: {
      worldId: PUBLIC_WORLD_ID,
      name: (universe.branding?.siteName || 'VDB2 Sports').slice(0, 120),
      siteName: universe.branding?.siteName,
      compCount: universe.competitions.length,
      teamCount: universe.teams.length,
      editionCount: Object.keys(universe.editions).length,
      newsCount: universe.customNews.length,
      publishedBy: uid,
      updatedAtIso: new Date().toISOString(),
    },
  };
}

/** Loads the moderator-published public world, preserving oversized local logos that Firestore skips. */
export async function loadPublicWorld(fallback?: UniverseData): Promise<UniverseData | null> {
  const worldRef = doc(db, 'public_world', PUBLIC_WORLD_ID);
  let worldSnap;
  try {
    worldSnap = await getDoc(worldRef);
  } catch {
    return null;
  }
  if (!worldSnap.exists()) return null;
  const worldData = worldSnap.data();

  const readPublicSub = async <T,>(
    subName: 'competitions' | 'teams' | 'editions' | 'news',
    maxItems: number
  ): Promise<{ id: string; payload: T }[]> => {
    const q = query(
      collection(db, 'public_world', PUBLIC_WORLD_ID, subName),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    const out: { id: string; payload: T }[] = [];
    snap.forEach((d) => {
      const row = d.data();
      if (row && typeof row.id === 'string' && row.payload && typeof row.payload === 'object') {
        out.push({ id: row.id, payload: row.payload as T });
      }
    });
    return out;
  };

  try {
    const [comps, teams, editionsArr, news] = await Promise.all([
      readPublicSub<Competition>('competitions', 500),
      readPublicSub<Team>('teams', 1000),
      readPublicSub<StoredEdition>('editions', 1000),
      readPublicSub<CustomNewsItem>('news', 500),
    ]);

    const fallbackCompLogos = new Map<string, string>();
    const fallbackTeamLogos = new Map<string, string>();
    const fallbackNewsImages = new Map<string, string>();
    fallback?.competitions.forEach((c) => {
      if (c.logoUrl) fallbackCompLogos.set(c.id, c.logoUrl);
    });
    fallback?.teams.forEach((t) => {
      if (t.logoUrl) fallbackTeamLogos.set(t.id, t.logoUrl);
    });
    fallback?.customNews.forEach((n) => {
      if (n.imageUrl) fallbackNewsImages.set(n.id, n.imageUrl);
    });

    const editions: Record<string, StoredEdition> = {};
    editionsArr.forEach(({ id, payload }) => {
      editions[id] = payload;
    });

    const updatedRaw = worldData.updatedAt;
    const updatedAt =
      updatedRaw && typeof updatedRaw.toDate === 'function'
        ? updatedRaw.toDate().toISOString()
        : new Date().toISOString();

    return {
      version: 1,
      updatedAt,
      competitions: comps.map((c) => ({
        ...c.payload,
        logoUrl: c.payload.logoUrl || fallbackCompLogos.get(c.payload.id),
      })),
      teams: teams.map((t) => ({
        ...t.payload,
        logoUrl: t.payload.logoUrl || fallbackTeamLogos.get(t.payload.id),
      })),
      editions,
      customNews: news
        .map((n) => ({
          ...n.payload,
          imageUrl: n.payload.imageUrl || fallbackNewsImages.get(n.payload.id),
        }))
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
      hiddenAutoNewsIds: Array.isArray(worldData.hiddenAutoNewsIds)
        ? worldData.hiddenAutoNewsIds
        : [],
      disableAutoNews: Boolean(worldData.disableAutoNews),
      branding: {
        siteName:
          typeof worldData.siteName === 'string'
            ? worldData.siteName
            : fallback?.branding?.siteName || 'VDB2 Sports',
        siteLogoUrl:
          (typeof worldData.siteLogoUrl === 'string' ? worldData.siteLogoUrl : undefined) ||
          fallback?.branding?.siteLogoUrl,
      },
    };
  } catch {
    return null;
  }
}
