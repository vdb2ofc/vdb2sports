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
  updateDoc,
  where,
  type DocumentData,
} from 'firebase/firestore';
import {
  buildCoachEmailAddress,
  normalizeLicenseLevel,
  VDB2_OFFICIAL_EMAIL,
} from '../simulation/clubPhilosophy';
import type {
  ClubPhilosophy,
  CoachApplication,
  CoachDirectoryEntry,
  CoachDocument,
  CoachEvaluationBreakdown,
  CoachLicenseLevel,
  CoachMailCategory,
  CoachMailDecision,
  CoachMailDirection,
  CoachMailMessage,
  FormationId,
  PhilosophyStyle,
  TeamTactics,
  WorkHistoryItem,
} from '../types/sports';
import { toSafeDocId } from './cloudSync';
import { db, handleFirestoreError, OperationType } from './firebase';

function toIso(raw: unknown): string | null {
  if (raw && typeof (raw as { toDate?: () => Date }).toDate === 'function') {
    return (raw as { toDate: () => Date }).toDate().toISOString();
  }
  return null;
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    Object.entries(value as Record<string, unknown>).forEach(([k, v]) => {
      if (v !== undefined) out[k] = stripUndefined(v);
    });
    return out as T;
  }
  return value;
}

export function isValidExternalDocUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function sanitizeDocuments(docs: CoachDocument[]): CoachDocument[] {
  return docs
    .filter((d) => d && d.label.trim() && isValidExternalDocUrl(d.url))
    .slice(0, 10)
    .map((d, i) => ({
      id: toSafeDocId(d.id || `doc_${i}`),
      label: d.label.trim().slice(0, 100),
      type: d.type,
      url: d.url.trim().slice(0, 600),
    }));
}

function mapCoachApp(data: DocumentData, fallbackUid: string): CoachApplication {
  return {
    uid: String(data.uid ?? fallbackUid),
    displayName: String(data.displayName ?? 'Treinador'),
    email: typeof data.email === 'string' ? data.email : undefined,
    coachEmail: typeof data.coachEmail === 'string' ? data.coachEmail : undefined,
    nationality: typeof data.nationality === 'string' ? data.nationality : '',
    licenseLevel: normalizeLicenseLevel(data.licenseLevel),
    experienceYears: Number(data.experienceYears ?? 0),
    preferredPhilosophy: (data.preferredPhilosophy as PhilosophyStyle) ?? 'balanced',
    preferredFormation: (data.preferredFormation as FormationId) ?? '2-2-2',
    bio: typeof data.bio === 'string' ? data.bio : '',
    documents: Array.isArray(data.documents) ? (data.documents as CoachDocument[]) : [],
    status: (data.status as CoachApplication['status']) ?? 'pending',
    reviewNote: typeof data.reviewNote === 'string' ? data.reviewNote : undefined,
    assignedTeamId: typeof data.assignedTeamId === 'string' ? data.assignedTeamId : undefined,
    acceptedOfferId: typeof data.acceptedOfferId === 'string' ? data.acceptedOfferId : undefined,
    wins: Number(data.wins ?? 0),
    draws: Number(data.draws ?? 0),
    losses: Number(data.losses ?? 0),
    titles: Number(data.titles ?? 0),
    createdAtIso: toIso(data.createdAt),
    updatedAtIso: toIso(data.updatedAt),
  };
}

export async function fetchMyCoachApplication(uid: string): Promise<CoachApplication | null> {
  const safeUid = toSafeDocId(uid);
  try {
    const snap = await getDoc(doc(db, 'coach_applications', safeUid));
    if (!snap.exists()) return null;
    return mapCoachApp(snap.data(), safeUid);
  } catch {
    return null;
  }
}

export async function fetchAllCoachApplications(): Promise<CoachApplication[]> {
  const path = 'coach_applications';
  try {
    const q = query(collection(db, 'coach_applications'), limit(200));
    const snap = await getDocs(q);
    const out: CoachApplication[] = [];
    snap.forEach((d) => out.push(mapCoachApp(d.data(), d.id)));
    return out.sort((a, b) => {
      const order: Record<string, number> = { pending: 0, approved: 1, rejected: 2 };
      const diff = (order[a.status] ?? 9) - (order[b.status] ?? 9);
      if (diff !== 0) return diff;
      return (b.updatedAtIso || '').localeCompare(a.updatedAtIso || '');
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitCoachApplication(params: {
  uid: string;
  displayName: string;
  email?: string;
  nationality: string;
  experienceYears: number;
  preferredPhilosophy: PhilosophyStyle;
  preferredFormation: FormationId;
  bio: string;
  documents: CoachDocument[];
}): Promise<CoachApplication> {
  const safeUid = toSafeDocId(params.uid);
  const path = `coach_applications/${safeUid}`;
  const ref = doc(db, 'coach_applications', safeUid);
  const cleanDocs = sanitizeDocuments(params.documents);

  const baseData: DocumentData = {
    displayName: params.displayName.trim().slice(0, 100) || 'Treinador',
    nationality: params.nationality.trim().slice(0, 80),
    experienceYears: Math.max(0, Math.min(60, Math.round(params.experienceYears || 0))),
    preferredPhilosophy: params.preferredPhilosophy,
    preferredFormation: params.preferredFormation,
    bio: params.bio.trim().slice(0, 1000),
    documents: cleanDocs,
    status: 'pending',
    updatedAt: serverTimestamp(),
  };

  let keptLicense: CoachLicenseLevel = 'Amador';
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      const createPayload: DocumentData = {
        uid: safeUid,
        ...baseData,
        licenseLevel: 'Amador',
        ...(params.email ? { email: params.email.trim().slice(0, 200) } : {}),
        createdAt: serverTimestamp(),
      };
      await setDoc(ref, createPayload);
    } else {
      keptLicense = normalizeLicenseLevel(existing.data()?.licenseLevel);
      await updateDoc(ref, {
        ...baseData,
        ...(params.email ? { email: params.email.trim().slice(0, 200) } : {}),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }

  return {
    uid: safeUid,
    displayName: baseData.displayName,
    email: params.email,
    nationality: baseData.nationality,
    licenseLevel: keptLicense,
    experienceYears: baseData.experienceYears,
    preferredPhilosophy: baseData.preferredPhilosophy,
    preferredFormation: baseData.preferredFormation,
    bio: baseData.bio,
    documents: cleanDocs,
    status: 'pending',
    updatedAtIso: new Date().toISOString(),
  };
}

export async function reviewCoachApplication(params: {
  app: CoachApplication;
  decision: 'approved' | 'rejected';
  reviewNote: string;
  licenseLevel?: CoachLicenseLevel;
  assignedTeamId?: string;
  customCoachEmail?: string;
  wins?: number;
  draws?: number;
  losses?: number;
  titles?: number;
}): Promise<CoachApplication> {
  const safeUid = toSafeDocId(params.app.uid);
  const appPath = `coach_applications/${safeUid}`;
  const finalLicense = normalizeLicenseLevel(params.licenseLevel ?? params.app.licenseLevel);
  const coachEmail =
    params.decision === 'approved'
      ? (params.customCoachEmail?.trim() ||
          params.app.coachEmail ||
          buildCoachEmailAddress(params.app.displayName, safeUid)
        ).slice(0, 160)
      : params.app.coachEmail || '';

  const updateData: DocumentData = {
    status: params.decision,
    licenseLevel: finalLicense,
    reviewNote: params.reviewNote.trim().slice(0, 500),
    wins: Math.max(0, Math.min(5000, Math.round(params.wins ?? params.app.wins ?? 0))),
    draws: Math.max(0, Math.min(5000, Math.round(params.draws ?? params.app.draws ?? 0))),
    losses: Math.max(0, Math.min(5000, Math.round(params.losses ?? params.app.losses ?? 0))),
    titles: Math.max(0, Math.min(500, Math.round(params.titles ?? params.app.titles ?? 0))),
    updatedAt: serverTimestamp(),
  };
  if (coachEmail) updateData.coachEmail = coachEmail;
  if (params.assignedTeamId !== undefined) {
    updateData.assignedTeamId = params.assignedTeamId.trim().slice(0, 128);
  }

  try {
    await updateDoc(doc(db, 'coach_applications', safeUid), updateData);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, appPath);
  }

  // Keep non-PII public coach directory synchronized (preserving profile photo / followed lists if present)
  const dirRef = doc(db, 'coach_directory', safeUid);
  if (params.decision === 'approved') {
    const dirPayload: DocumentData = {
      uid: safeUid,
      displayName: params.app.displayName.slice(0, 100),
      coachEmail: coachEmail || buildCoachEmailAddress(params.app.displayName, safeUid),
      licenseLevel: finalLicense,
      experienceYears: Math.max(0, Math.min(60, Math.round(params.app.experienceYears || 0))),
      preferredPhilosophy: params.app.preferredPhilosophy,
      preferredFormation: params.app.preferredFormation,
      assignedTeamId: (params.assignedTeamId ?? params.app.assignedTeamId ?? '').slice(0, 128),
      nationality: (params.app.nationality || '').slice(0, 80),
      bio: (params.app.bio || '').slice(0, 1000),
      wins: updateData.wins,
      draws: updateData.draws,
      losses: updateData.losses,
      titles: updateData.titles,
      status: 'approved',
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(dirRef, dirPayload, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `coach_directory/${safeUid}`);
    }

    // Send welcome system email on fresh approval
    if (params.app.status !== 'approved') {
      await createCoachMailMessage({
        coachUid: safeUid,
        direction: 'inbox',
        category: 'system',
        fromAddress: VDB2_OFFICIAL_EMAIL,
        fromName: 'VDB2 Sports · Oficial',
        toAddress: dirPayload.coachEmail,
        toName: params.app.displayName,
        subject: 'Conta de Treinador Aprovada!',
        body:
          `Parabéns ${params.app.displayName}!\n\n` +
          `A equipa VDB2 Sports analisou os seus documentos e aprovou oficialmente a sua licença de treinador (${finalLicense}).\n\n` +
          `O seu email oficial de treinador está agora ativo:\n${dirPayload.coachEmail}\n\n` +
          (params.reviewNote.trim() ? `Nota do Moderador:\n${params.reviewNote.trim()}\n\n` : '') +
          `A partir de agora pode:\n` +
          `• Enviar candidaturas por email a qualquer clube ou seleção\n` +
          `• Receber propostas e avisos oficiais diretamente na sua caixa de entrada\n` +
          `• Personalizar integralmente as táticas e posicionamentos da sua equipa!`,
        decision: 'none',
        sentByModerator: true,
      });
    }
  } else {
    try {
      await deleteDoc(dirRef);
    } catch {
      // Directory entry may not exist yet
    }
  }

  return {
    ...params.app,
    status: params.decision,
    licenseLevel: finalLicense,
    reviewNote: updateData.reviewNote,
    coachEmail: coachEmail || undefined,
    assignedTeamId: params.assignedTeamId !== undefined ? params.assignedTeamId : params.app.assignedTeamId,
    wins: updateData.wins,
    draws: updateData.draws,
    losses: updateData.losses,
    titles: updateData.titles,
    updatedAtIso: new Date().toISOString(),
  };
}

export async function assignCoachTeamByModerator(
  app: CoachApplication,
  teamId: string
): Promise<void> {
  const safeUid = toSafeDocId(app.uid);
  const cleanTeam = teamId.trim().slice(0, 128);
  try {
    await updateDoc(doc(db, 'coach_applications', safeUid), {
      assignedTeamId: cleanTeam,
      updatedAt: serverTimestamp(),
    });
    if (app.status === 'approved') {
      await updateDoc(doc(db, 'coach_directory', safeUid), {
        assignedTeamId: cleanTeam,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `coach_applications/${safeUid}`);
  }
}

export async function acceptJobOfferAsCoach(params: {
  coachUid: string;
  offerMailId: string;
  teamId: string;
}): Promise<void> {
  const safeUid = toSafeDocId(params.coachUid);
  const safeMailId = toSafeDocId(params.offerMailId);
  const cleanTeamId = params.teamId.trim().slice(0, 128);
  try {
    // 1. Mark the mail offer as 'hired' FIRST so firestore.rules isValidCoachOfferAccept() passes
    await updateDoc(doc(db, 'coach_mail', safeMailId), {
      decision: 'hired',
      read: true,
      updatedAt: serverTimestamp(),
    });
    // 2. Assign the team on coach_applications
    await updateDoc(doc(db, 'coach_applications', safeUid), {
      assignedTeamId: cleanTeamId,
      acceptedOfferId: safeMailId,
      updatedAt: serverTimestamp(),
    });
    // 3. Mirror assignedTeamId onto the public coach_directory profile
    try {
      await updateDoc(doc(db, 'coach_directory', safeUid), {
        assignedTeamId: cleanTeamId,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Directory entry sync is best-effort if doc does not exist yet
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `coach_applications/${safeUid}`);
  }
}

export async function declineJobOfferAsCoach(mailId: string): Promise<void> {
  const safeMailId = toSafeDocId(mailId);
  try {
    await updateDoc(doc(db, 'coach_mail', safeMailId), {
      decision: 'declined',
      read: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `coach_mail/${safeMailId}`);
  }
}

export async function syncCoachPublicProfileExtras(
  uid: string,
  patch: {
    photoURL?: string;
    nationality?: string;
    bio?: string;
    workHistory?: WorkHistoryItem[];
    followedTeamIds?: string[];
    followedCoachIds?: string[];
  }
): Promise<void> {
  const safeUid = toSafeDocId(uid);
  const updateData: DocumentData = { updatedAt: serverTimestamp() };
  if (patch.photoURL !== undefined) updateData.photoURL = patch.photoURL.slice(0, 195_000);
  if (patch.nationality !== undefined) updateData.nationality = patch.nationality.slice(0, 80);
  if (patch.bio !== undefined) updateData.bio = patch.bio.slice(0, 1000);
  if (patch.workHistory !== undefined) updateData.workHistory = patch.workHistory.slice(0, 25);
  if (patch.followedTeamIds !== undefined) updateData.followedTeamIds = patch.followedTeamIds.slice(0, 200);
  if (patch.followedCoachIds !== undefined) updateData.followedCoachIds = patch.followedCoachIds.slice(0, 100);
  try {
    await updateDoc(doc(db, 'coach_directory', safeUid), updateData);
  } catch {
    // User might not be an approved coach yet; silently skip
  }
}

export async function fetchApprovedCoachesDirectory(): Promise<CoachDirectoryEntry[]> {
  try {
    const q = query(
      collection(db, 'coach_directory'),
      where('status', '==', 'approved'),
      limit(200)
    );
    const snap = await getDocs(q);
    const out: CoachDirectoryEntry[] = [];
    snap.forEach((d) => {
      const data = d.data();
      out.push({
        uid: String(data.uid ?? d.id),
        displayName: String(data.displayName ?? 'Treinador'),
        coachEmail: String(data.coachEmail ?? ''),
        licenseLevel: normalizeLicenseLevel(data.licenseLevel),
        experienceYears: Number(data.experienceYears ?? 0),
        preferredPhilosophy: (data.preferredPhilosophy as PhilosophyStyle) ?? 'balanced',
        preferredFormation: (data.preferredFormation as FormationId) ?? '2-2-2',
        assignedTeamId: typeof data.assignedTeamId === 'string' && data.assignedTeamId ? data.assignedTeamId : undefined,
        photoURL: typeof data.photoURL === 'string' && data.photoURL ? data.photoURL : undefined,
        nationality: typeof data.nationality === 'string' && data.nationality ? data.nationality : undefined,
        bio: typeof data.bio === 'string' && data.bio ? data.bio : undefined,
        workHistory: Array.isArray(data.workHistory) ? (data.workHistory as WorkHistoryItem[]) : [],
        followedTeamIds: Array.isArray(data.followedTeamIds) ? (data.followedTeamIds as string[]) : [],
        followedCoachIds: Array.isArray(data.followedCoachIds) ? (data.followedCoachIds as string[]) : [],
        wins: Number(data.wins ?? 0),
        draws: Number(data.draws ?? 0),
        losses: Number(data.losses ?? 0),
        titles: Number(data.titles ?? 0),
        status: 'approved',
        updatedAtIso: toIso(data.updatedAt),
      });
    });
    return out;
  } catch {
    return [];
  }
}

// === Coach Mail System ===

function mapMail(data: DocumentData, id: string): CoachMailMessage {
  return {
    id: String(data.id ?? id),
    coachUid: String(data.coachUid ?? ''),
    direction: (data.direction as CoachMailDirection) ?? 'inbox',
    category: (data.category as CoachMailCategory) ?? 'reply',
    fromAddress: String(data.fromAddress ?? ''),
    fromName: String(data.fromName ?? ''),
    toAddress: String(data.toAddress ?? ''),
    toName: String(data.toName ?? ''),
    teamId: typeof data.teamId === 'string' && data.teamId ? data.teamId : undefined,
    subject: String(data.subject ?? ''),
    body: String(data.body ?? ''),
    read: Boolean(data.read),
    decision: (data.decision as CoachMailDecision) ?? 'none',
    evaluation: data.evaluation as CoachEvaluationBreakdown | undefined,
    sentByModerator: Boolean(data.sentByModerator),
    createdAtIso: toIso(data.createdAt),
    updatedAtIso: toIso(data.updatedAt),
  };
}

export async function fetchCoachMail(coachUid: string): Promise<CoachMailMessage[]> {
  const safeUid = toSafeDocId(coachUid);
  try {
    const q = query(
      collection(db, 'coach_mail'),
      where('coachUid', '==', safeUid),
      limit(150)
    );
    const snap = await getDocs(q);
    const out: CoachMailMessage[] = [];
    snap.forEach((d) => out.push(mapMail(d.data(), d.id)));
    return out.sort((a, b) => (b.createdAtIso || '').localeCompare(a.createdAtIso || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'coach_mail');
  }
}

export async function fetchAllCoachMailForModerator(): Promise<CoachMailMessage[]> {
  try {
    const q = query(collection(db, 'coach_mail'), limit(300));
    const snap = await getDocs(q);
    const out: CoachMailMessage[] = [];
    snap.forEach((d) => out.push(mapMail(d.data(), d.id)));
    return out.sort((a, b) => (b.createdAtIso || '').localeCompare(a.createdAtIso || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'coach_mail');
  }
}

export async function createCoachMailMessage(params: {
  coachUid: string;
  direction: CoachMailDirection;
  category: CoachMailCategory;
  fromAddress: string;
  fromName: string;
  toAddress: string;
  toName: string;
  teamId?: string;
  subject: string;
  body: string;
  decision?: CoachMailDecision;
  evaluation?: CoachEvaluationBreakdown;
  sentByModerator?: boolean;
}): Promise<CoachMailMessage> {
  const safeUid = toSafeDocId(params.coachUid);
  const mailId = `mail_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const payload: DocumentData = {
    id: mailId,
    coachUid: safeUid,
    direction: params.direction,
    category: params.category,
    fromAddress: params.fromAddress.trim().slice(0, 160),
    fromName: params.fromName.trim().slice(0, 120),
    toAddress: params.toAddress.trim().slice(0, 160),
    toName: params.toName.trim().slice(0, 120),
    subject: params.subject.trim().slice(0, 160) || '(Sem assunto)',
    body: params.body.trim().slice(0, 4000),
    read: params.direction === 'sent',
    decision: params.decision ?? 'none',
    sentByModerator: Boolean(params.sentByModerator),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.teamId) payload.teamId = params.teamId.trim().slice(0, 128);
  if (params.evaluation) payload.evaluation = stripUndefined(params.evaluation);

  try {
    await setDoc(doc(db, 'coach_mail', mailId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `coach_mail/${mailId}`);
  }

  return {
    id: mailId,
    coachUid: safeUid,
    direction: params.direction,
    category: params.category,
    fromAddress: payload.fromAddress,
    fromName: payload.fromName,
    toAddress: payload.toAddress,
    toName: payload.toName,
    teamId: params.teamId,
    subject: payload.subject,
    body: payload.body,
    read: payload.read,
    decision: payload.decision,
    evaluation: params.evaluation,
    sentByModerator: payload.sentByModerator,
    createdAtIso: new Date().toISOString(),
    updatedAtIso: new Date().toISOString(),
  };
}

export async function markCoachMailRead(mailId: string): Promise<void> {
  const safeId = toSafeDocId(mailId);
  try {
    await updateDoc(doc(db, 'coach_mail', safeId), {
      read: true,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal
  }
}

export async function deleteCoachMail(mailId: string): Promise<void> {
  const safeId = toSafeDocId(mailId);
  try {
    await deleteDoc(doc(db, 'coach_mail', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `coach_mail/${safeId}`);
  }
}

// === Shared Team Tactics (Saved by Assigned Coach or Moderator) ===

export async function fetchAllTeamTacticsOverrides(): Promise<Record<string, TeamTactics>> {
  try {
    const q = query(
      collection(db, 'team_tactics'),
      where('teamId', '!=', ''),
      limit(500)
    );
    const snap = await getDocs(q);
    const map: Record<string, TeamTactics> = {};
    snap.forEach((d) => {
      const data = d.data();
      if (data && typeof data.teamId === 'string' && data.tactics && typeof data.tactics === 'object') {
        map[data.teamId] = data.tactics as TeamTactics;
      }
    });
    return map;
  } catch {
    return {};
  }
}

export async function saveTeamTacticsToCloud(params: {
  teamId: string;
  tactics: TeamTactics;
  updatedByUid: string;
  updatedByName: string;
}): Promise<void> {
  const docId = toSafeDocId(params.teamId);
  const path = `team_tactics/${docId}`;
  try {
    await setDoc(doc(db, 'team_tactics', docId), {
      teamId: params.teamId.trim().slice(0, 128),
      tactics: stripUndefined(params.tactics),
      updatedByUid: toSafeDocId(params.updatedByUid),
      updatedByName: params.updatedByName.trim().slice(0, 120) || 'Treinador',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// === Shared Team Philosophies (Editable by Principal Moderator VDB2 Sports) ===

export async function fetchAllTeamPhilosophies(): Promise<Record<string, ClubPhilosophy>> {
  try {
    const q = query(
      collection(db, 'team_philosophies'),
      where('teamId', '!=', ''),
      limit(500)
    );
    const snap = await getDocs(q);
    const map: Record<string, ClubPhilosophy> = {};
    snap.forEach((d) => {
      const data = d.data();
      if (data && typeof data.teamId === 'string' && data.philosophy && typeof data.philosophy === 'object') {
        const rawPhil = data.philosophy as ClubPhilosophy;
        map[data.teamId] = {
          ...rawPhil,
          minLicense: normalizeLicenseLevel(rawPhil.minLicense),
        };
      }
    });
    return map;
  } catch {
    return {};
  }
}

export async function saveTeamPhilosophyToCloud(params: {
  teamId: string;
  philosophy: ClubPhilosophy;
  updatedByUid: string;
}): Promise<void> {
  const docId = toSafeDocId(params.teamId);
  const path = `team_philosophies/${docId}`;
  try {
    await setDoc(doc(db, 'team_philosophies', docId), {
      teamId: params.teamId.trim().slice(0, 128),
      philosophy: stripUndefined({
        ...params.philosophy,
        minLicense: normalizeLicenseLevel(params.philosophy.minLicense),
      }),
      updatedByUid: toSafeDocId(params.updatedByUid),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
