import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import type { FollowTargetType } from '../types/sports';
import { toSafeDocId } from './cloudSync';
import { db, handleFirestoreError, OperationType } from './firebase';

export function buildFollowTargetKey(targetType: FollowTargetType, targetId: string): string {
  return `${targetType}_${toSafeDocId(targetId)}`.slice(0, 120);
}

export interface PublicFollowSnapshot {
  /** Counts keyed by targetKey (e.g. "team_slb", "coach_uid123", "user_uid123") */
  counts: Record<string, number>;
  /** Target IDs followed by the current user, grouped by type */
  myTeamIds: string[];
  myCoachIds: string[];
  myUserIds: string[];
}

/**
 * Fetches public follow edges in a single bounded query to compute accurate
 * follower counts for clubs, national teams, coaches, and profiles.
 */
export async function fetchAllPublicFollows(currentUid?: string | null): Promise<PublicFollowSnapshot> {
  const counts: Record<string, number> = {};
  const myTeamIds: string[] = [];
  const myCoachIds: string[] = [];
  const myUserIds: string[] = [];

  try {
    const q = query(
      collection(db, 'public_follows'),
      where('targetKey', '!=', ''),
      limit(1000)
    );
    const snap = await getDocs(q);
    snap.forEach((d) => {
      const data = d.data();
      const targetKey = typeof data.targetKey === 'string' ? data.targetKey : '';
      const targetType = data.targetType as FollowTargetType | undefined;
      const targetId = typeof data.targetId === 'string' ? data.targetId : '';
      const followerUid = typeof data.followerUid === 'string' ? data.followerUid : '';
      if (!targetKey || !targetType || !targetId) return;

      counts[targetKey] = (counts[targetKey] ?? 0) + 1;

      if (currentUid && followerUid === currentUid) {
        if (targetType === 'team' && !myTeamIds.includes(targetId)) myTeamIds.push(targetId);
        if (targetType === 'coach' && !myCoachIds.includes(targetId)) myCoachIds.push(targetId);
        if (targetType === 'user' && !myUserIds.includes(targetId)) myUserIds.push(targetId);
      }
    });
  } catch {
    // Non-fatal when offline or before rules deploy
  }

  return { counts, myTeamIds, myCoachIds, myUserIds };
}

export async function addPublicFollow(params: {
  followerUid: string;
  targetType: FollowTargetType;
  targetId: string;
}): Promise<string> {
  const safeUid = toSafeDocId(params.followerUid);
  const safeTargetId = params.targetId.trim().slice(0, 128);
  const targetKey = buildFollowTargetKey(params.targetType, safeTargetId);
  const followDocId = `${safeUid}__${targetKey}`.slice(0, 128);
  const path = `public_follows/${followDocId}`;

  try {
    await setDoc(doc(db, 'public_follows', followDocId), {
      followerUid: safeUid,
      targetKey,
      targetType: params.targetType,
      targetId: safeTargetId,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
  return targetKey;
}

export async function removePublicFollow(params: {
  followerUid: string;
  targetType: FollowTargetType;
  targetId: string;
}): Promise<string> {
  const safeUid = toSafeDocId(params.followerUid);
  const safeTargetId = params.targetId.trim().slice(0, 128);
  const targetKey = buildFollowTargetKey(params.targetType, safeTargetId);
  const followDocId = `${safeUid}__${targetKey}`.slice(0, 128);
  const path = `public_follows/${followDocId}`;

  try {
    await deleteDoc(doc(db, 'public_follows', followDocId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
  return targetKey;
}
