/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  onSnapshot,
  serverTimestamp,
  writeBatch,
  increment,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { isOwnerAdminEmail, isReservedAdminName } from './utils/crypto';
import type {
  AgentProfile,
  AuctionListing,
  ClanDoc,
  ClanMemberDoc,
  ClanMessageDoc,
  ClanRequestDoc,
  HQStyleId,
  LeaderboardEntry,
  QuarterId,
  ThemeMode,
  DeviceMode,
  WorldMode,
  WorldSpeechDoc,
  BossMood,
} from './types/game';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
    return false;
  }
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutAgent(): Promise<void> {
  await signOut(auth);
}

function sanitizeDisplayName(raw: string | null | undefined, isAdmin: boolean): string {
  if (isAdmin) return 'admin';
  const clean = (raw || 'Agent Nova').trim().slice(0, 40);
  if (!clean || isReservedAdminName(clean)) {
    return 'Agent Nova';
  }
  return clean;
}

function sanitizeBoundedArray(arr: unknown, maxLen: number, fallback: string[] = []): string[] {
  if (!Array.isArray(arr)) return fallback;
  const cleaned = arr
    .filter((item): item is string => typeof item === 'string' && item.length <= 64)
    .slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : fallback;
}

function clampInt(val: unknown, max: number, fallback = 0): number {
  if (typeof val !== 'number' || Number.isNaN(val)) return fallback;
  return Math.min(max, Math.max(0, Math.round(val)));
}

function sanitizeSectorProgress(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, number> = {};
  Object.entries(raw as Record<string, unknown>)
    .slice(0, 40)
    .forEach(([k, v]) => {
      if (k.length <= 16 && typeof v === 'number' && !Number.isNaN(v)) {
        out[k] = Math.min(10, Math.max(0, Math.round(v)));
      }
    });
  return out;
}

function buildCoreProfileFields(p: AgentProfile, isAdmin: boolean) {
  return {
    usernameHash: p.usernameHash.slice(0, 64),
    passwordHash: p.passwordHash.slice(0, 64),
    displayName: sanitizeDisplayName(p.displayName, isAdmin),
    isAdmin,
    highScore: clampInt(p.highScore, 10000000),
    credits: clampInt(p.credits, 10000000),
    gems: clampInt(p.gems, 1000000),
    streak: clampInt(p.streak, 10000),
    lostStreak: clampInt(p.lostStreak, 10000),
    streakLostForSeason: Boolean(p.streakLostForSeason),
    seasonPassUnlocked: Boolean(p.seasonPassUnlocked),
    lastClaimDate: p.lastClaimDate.slice(0, 20),
    seasonalTrees: clampInt(p.seasonalTrees, 1000),
    claimedEventTiers: sanitizeBoundedArray(p.claimedEventTiers, 10),
    completedLevels: sanitizeBoundedArray(p.completedLevels, 25),
    stealthMissions: sanitizeBoundedArray(p.stealthMissions, 25),
    trophies: sanitizeBoundedArray(p.trophies, 30),
    unlockedCharacters: sanitizeBoundedArray(p.unlockedCharacters, 15, ['char_leo', 'char_nova']),
    equippedCharacter: p.equippedCharacter.slice(0, 40),
    unlockedArmors: sanitizeBoundedArray(p.unlockedArmors, 15, []),
    equippedArmor: p.equippedArmor.slice(0, 40),
    unlockedWeapons: sanitizeBoundedArray(p.unlockedWeapons, 15, []),
    equippedWeapon: p.equippedWeapon.slice(0, 40),
    unlockedPowers: sanitizeBoundedArray(p.unlockedPowers, 15),
    equippedPower: p.equippedPower.slice(0, 40),
    unlockedGadgets: sanitizeBoundedArray(p.unlockedGadgets, 15),
    unlockedPets: sanitizeBoundedArray(p.unlockedPets, 15),
    equippedPet: p.equippedPet.slice(0, 40),
    totalDronesDefeated: clampInt(p.totalDronesDefeated, 1000000),
    totalSteals: clampInt(p.totalSteals, 1000000),
    preferredTheme: (p.preferredTheme === 'colorful' ? 'colorful' : 'neon') as ThemeMode,
    preferredDevice: (p.preferredDevice === 'mobile' ? 'mobile' : 'pc') as DeviceMode,
  };
}

export async function loadOrCreateAgentProfile(
  user: User,
  localFallback: AgentProfile
): Promise<AgentProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const adminFlag = isOwnerAdminEmail(user.email) && user.emailVerified;

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        ...localFallback,
        uid: user.uid,
        usernameHash: typeof data.usernameHash === 'string' ? data.usernameHash.slice(0, 64) : '',
        passwordHash: typeof data.passwordHash === 'string' ? data.passwordHash.slice(0, 64) : '',
        displayName: sanitizeDisplayName(data.displayName, adminFlag),
        isAdmin: adminFlag,
        highScore: clampInt(data.highScore, 10000000),
        credits: clampInt(data.credits, 10000000),
        gems: clampInt(data.gems, 1000000),
        streak: clampInt(data.streak, 10000),
        lostStreak: clampInt(data.lostStreak, 10000),
        streakLostForSeason: Boolean(data.streakLostForSeason),
        seasonPassUnlocked: Boolean(data.seasonPassUnlocked),
        lastClaimDate: typeof data.lastClaimDate === 'string' ? data.lastClaimDate.slice(0, 20) : '',
        seasonalTrees: clampInt(data.seasonalTrees, 1000),
        claimedEventTiers: sanitizeBoundedArray(data.claimedEventTiers, 10),
        completedLevels: sanitizeBoundedArray(data.completedLevels, 25),
        stealthMissions: sanitizeBoundedArray(data.stealthMissions, 25),
        trophies: sanitizeBoundedArray(data.trophies, 30),
        unlockedCharacters: sanitizeBoundedArray(data.unlockedCharacters, 15, ['char_leo', 'char_nova']),
        equippedCharacter:
          typeof data.equippedCharacter === 'string' ? data.equippedCharacter.slice(0, 40) : 'char_nova',
        unlockedArmors: sanitizeBoundedArray(data.unlockedArmors, 15, []),
        equippedArmor:
          typeof data.equippedArmor === 'string' ? data.equippedArmor.slice(0, 40) : '',
        unlockedWeapons: sanitizeBoundedArray(data.unlockedWeapons, 15, []),
        equippedWeapon:
          typeof data.equippedWeapon === 'string' ? data.equippedWeapon.slice(0, 40) : '',
        unlockedPowers: sanitizeBoundedArray(data.unlockedPowers, 15),
        equippedPower:
          typeof data.equippedPower === 'string' ? data.equippedPower.slice(0, 40) : '',
        unlockedGadgets: sanitizeBoundedArray(data.unlockedGadgets, 15),
        unlockedPets: sanitizeBoundedArray(data.unlockedPets, 15),
        equippedPet: typeof data.equippedPet === 'string' ? data.equippedPet.slice(0, 40) : '',
        totalDronesDefeated: clampInt(data.totalDronesDefeated, 1000000),
        totalSteals: clampInt(data.totalSteals, 1000000),
        preferredTheme: data.preferredTheme === 'colorful' ? 'colorful' : 'neon',
        preferredDevice: data.preferredDevice === 'mobile' ? 'mobile' : 'pc',
        gold: typeof data.gold === 'number' ? clampInt(data.gold, 10000000) : localFallback.gold,
        worldMode: (data.worldMode === 'shared_world' ? 'shared_world' : localFallback.worldMode) as WorldMode,
        hqStyle: (['basic', 'steel', 'cyber', 'royal'].includes(data.hqStyle)
          ? data.hqStyle
          : localFallback.hqStyle) as HQStyleId,
        activeQuarter: (['hq', 'harbor', 'training', 'council', 'bunker', 'portal'].includes(
          data.activeQuarter
        )
          ? data.activeQuarter
          : localFallback.activeQuarter) as QuarterId,
        bossMood: (['proud', 'neutral', 'angry', 'alert'].includes(data.bossMood)
          ? data.bossMood
          : localFallback.bossMood) as BossMood,
        sectorProgress: data.sectorProgress
          ? sanitizeSectorProgress(data.sectorProgress)
          : localFallback.sectorProgress,
      };
    }

    const merged: AgentProfile = {
      ...localFallback,
      uid: user.uid,
      isAdmin: adminFlag,
      displayName: sanitizeDisplayName(
        adminFlag ? 'admin' : localFallback.displayName || user.displayName,
        adminFlag
      ),
    };

    const core = buildCoreProfileFields(merged, adminFlag);
    await setDoc(ref, {
      uid: user.uid,
      ...core,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await syncLeaderboardEntry(merged);
    return merged;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveAgentProgress(profile: AgentProfile): Promise<void> {
  const user = auth.currentUser;
  if (!user || user.uid !== profile.uid) return;

  const adminFlag = isOwnerAdminEmail(user.email) && user.emailVerified;
  const userPath = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const core = buildCoreProfileFields(profile, adminFlag);

  try {
    await updateDoc(ref, {
      ...core,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }

  await syncLeaderboardEntry({ ...profile, ...core, isAdmin: adminFlag });
}

export async function syncLeaderboardEntry(profile: AgentProfile): Promise<void> {
  const user = auth.currentUser;
  if (!user || user.uid !== profile.uid) return;

  const adminFlag = isOwnerAdminEmail(user.email) && user.emailVerified;
  const lbPath = `leaderboard/${user.uid}`;
  const lbRef = doc(db, 'leaderboard', user.uid);

  try {
    await setDoc(lbRef, {
      uid: user.uid,
      agentName: sanitizeDisplayName(profile.displayName, adminFlag),
      score: clampInt(profile.highScore, 10000000),
      trophiesCount: Math.min(100, Math.max(0, profile.trophies.length)),
      streak: clampInt(profile.streak, 10000),
      deviceMode: (profile.preferredDevice === 'mobile' ? 'mobile' : 'pc') as DeviceMode,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, lbPath);
  }
}

export async function fetchLeaderboard(): Promise<LeaderboardEntry[]> {
  const path = 'leaderboard';
  try {
    const q = query(collection(db, path), orderBy('score', 'desc'), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid || d.id),
        agentName: typeof data.agentName === 'string' ? data.agentName : 'Agent',
        score: typeof data.score === 'number' ? data.score : 0,
        trophiesCount: typeof data.trophiesCount === 'number' ? data.trophiesCount : 0,
        streak: typeof data.streak === 'number' ? data.streak : 0,
        deviceMode: data.deviceMode === 'mobile' ? 'mobile' : 'pc',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function safeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_');
}

// =========================================================================
// CLANS / GILDEN (Brawl-Stars Style + Join Requests + Live Chat)
// =========================================================================

export async function fetchClans(): Promise<ClanDoc[]> {
  const path = 'clans';
  try {
    const q = query(collection(db, path), orderBy('power', 'desc'), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const x = d.data();
      return {
        id: String(x.id || d.id),
        name: String(x.name || 'Clan'),
        tag: String(x.tag || 'CLAN'),
        leaderUid: String(x.leaderUid || ''),
        leaderName: String(x.leaderName || 'Anführer'),
        description: String(x.description || ''),
        minRankIndex: typeof x.minRankIndex === 'number' ? x.minRankIndex : 0,
        isOpen: Boolean(x.isOpen),
        memberCount: typeof x.memberCount === 'number' ? x.memberCount : 1,
        power: typeof x.power === 'number' ? x.power : 0,
        isKingAlliance: Boolean(x.isKingAlliance),
        kingName: String(x.kingName || ''),
      };
    });
  } catch (error) {
    console.warn('fetchClans fallback:', error);
    return [];
  }
}

export async function createClanCloud(
  profile: AgentProfile,
  name: string,
  tag: string,
  description: string,
  isOpen: boolean,
  minRankIndex: number,
  rankTitle: string,
  rankIndex: number
): Promise<ClanDoc | null> {
  const user = auth.currentUser;
  if (!user) return null;
  const clanId = safeId('clan');
  const adminFlag = isOwnerAdminEmail(user.email) && user.emailVerified;
  const leaderName = sanitizeDisplayName(profile.displayName, adminFlag);
  const clanDoc: ClanDoc = {
    id: clanId,
    name: name.trim().slice(0, 40) || 'Schatten-Clan',
    tag: tag.trim().toUpperCase().slice(0, 8) || 'S0',
    leaderUid: user.uid,
    leaderName,
    description: description.trim().slice(0, 200),
    minRankIndex: Math.max(0, Math.min(10, minRankIndex)),
    isOpen,
    memberCount: 1,
    power: Math.max(50, profile.highScore + 100),
    isKingAlliance: false,
    kingName: '',
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'clans', clanId), {
      ...clanDoc,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'clans', clanId, 'members', user.uid), {
      uid: user.uid,
      agentName: leaderName,
      rankTitle: rankTitle.slice(0, 40),
      rankIndex,
      role: 'leader',
      joinedAt: serverTimestamp(),
    });
    await batch.commit();
    return clanDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `clans/${clanId}`);
  }
}

export async function joinOpenClanCloud(
  clanId: string,
  profile: AgentProfile,
  rankTitle: string,
  rankIndex: number
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const adminFlag = isOwnerAdminEmail(user.email) && user.emailVerified;
  const agentName = sanitizeDisplayName(profile.displayName, adminFlag);
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'clans', clanId, 'members', user.uid), {
      uid: user.uid,
      agentName,
      rankTitle: rankTitle.slice(0, 40),
      rankIndex,
      role: 'member',
      joinedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'clans', clanId), {
      memberCount: increment(1),
      power: increment(Math.max(25, Math.round(profile.highScore / 10))),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `clans/${clanId}/members/${user.uid}`);
  }
}

export async function requestJoinClanCloud(
  clanId: string,
  profile: AgentProfile,
  rankTitle: string,
  rankIndex: number
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const adminFlag = isOwnerAdminEmail(user.email) && user.emailVerified;
  try {
    await setDoc(doc(db, 'clans', clanId, 'requests', user.uid), {
      uid: user.uid,
      agentName: sanitizeDisplayName(profile.displayName, adminFlag),
      rankTitle: rankTitle.slice(0, 40),
      rankIndex,
      status: 'pending',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `clans/${clanId}/requests/${user.uid}`);
  }
}

export async function approveClanRequestCloud(
  clanId: string,
  req: ClanRequestDoc
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'clans', clanId, 'members', req.uid), {
      uid: req.uid,
      agentName: req.agentName.slice(0, 40),
      rankTitle: req.rankTitle.slice(0, 40),
      rankIndex: req.rankIndex,
      role: 'member',
      joinedAt: serverTimestamp(),
    });
    batch.delete(doc(db, 'clans', clanId, 'requests', req.uid));
    batch.update(doc(db, 'clans', clanId), {
      memberCount: increment(1),
      power: increment(100),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `clans/${clanId}/requests/${req.uid}`);
  }
}

export async function rejectClanRequestCloud(clanId: string, reqUid: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  try {
    await deleteDoc(doc(db, 'clans', clanId, 'requests', reqUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `clans/${clanId}/requests/${reqUid}`);
  }
}

export async function fetchClanMembersAndRequests(clanId: string): Promise<{
  members: ClanMemberDoc[];
  requests: ClanRequestDoc[];
}> {
  const members: ClanMemberDoc[] = [];
  const requests: ClanRequestDoc[] = [];
  try {
    const mSnap = await getDocs(query(collection(db, 'clans', clanId, 'members'), limit(30)));
    mSnap.forEach((d) => {
      const x = d.data();
      members.push({
        uid: String(x.uid || d.id),
        agentName: String(x.agentName || 'Mitglied'),
        rankTitle: String(x.rankTitle || 'Rekrut'),
        rankIndex: typeof x.rankIndex === 'number' ? x.rankIndex : 0,
        role: x.role === 'leader' || x.role === 'officer' ? x.role : 'member',
      });
    });
  } catch {
    // Ignore if unauthenticated
  }
  if (auth.currentUser) {
    try {
      const rSnap = await getDocs(query(collection(db, 'clans', clanId, 'requests'), limit(20)));
      rSnap.forEach((d) => {
        const x = d.data();
        requests.push({
          uid: String(x.uid || d.id),
          agentName: String(x.agentName || 'Bewerber'),
          rankTitle: String(x.rankTitle || 'Rekrut'),
          rankIndex: typeof x.rankIndex === 'number' ? x.rankIndex : 0,
          status: 'pending',
        });
      });
    } catch {
      // Only leader or requester can list requests
    }
  }
  return { members, requests };
}

export function subscribeClanMessages(
  clanId: string,
  onMessages: (msgs: ClanMessageDoc[]) => void
): Unsubscribe {
  if (!auth.currentUser || !clanId) {
    onMessages([]);
    return () => {};
  }
  const q = query(
    collection(db, 'clans', clanId, 'messages'),
    orderBy('createdAt', 'desc'),
    limit(25)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: ClanMessageDoc[] = snap.docs
        .map((d) => {
          const x = d.data();
          return {
            id: String(x.id || d.id),
            uid: String(x.uid || ''),
            senderName: String(x.senderName || 'Agent'),
            text: String(x.text || ''),
            floor: typeof x.floor === 'number' ? x.floor : 0,
            x: typeof x.x === 'number' ? x.x : 400,
          };
        })
        .reverse();
      onMessages(list);
    },
    (err) => {
      console.warn('Clan chat listener skipped:', err.message);
    }
  );
}

export async function sendClanMessageCloud(
  clanId: string,
  profile: AgentProfile,
  text: string,
  floor = 0,
  x = 400
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !clanId || !text.trim()) return;
  const adminFlag = isOwnerAdminEmail(user.email) && user.emailVerified;
  const msgId = safeId('msg');
  try {
    await setDoc(doc(db, 'clans', clanId, 'messages', msgId), {
      id: msgId,
      uid: user.uid,
      senderName: sanitizeDisplayName(profile.displayName, adminFlag),
      text: text.trim().slice(0, 160),
      floor,
      x: Math.max(0, Math.min(5000, Math.round(x))),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `clans/${clanId}/messages/${msgId}`);
  }
}

// =========================================================================
// LIVING WORLD PROXIMITY SPEECH (Sprechblasen + Lautsprecher)
// =========================================================================

export async function sendWorldSpeechCloud(
  profile: AgentProfile,
  quarter: QuarterId,
  floor: number,
  x: number,
  text: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !text.trim()) return;
  const adminFlag = isOwnerAdminEmail(user.email) && user.emailVerified;
  const msgId = safeId('sp');
  try {
    await setDoc(doc(db, 'world_speech', msgId), {
      id: msgId,
      uid: user.uid,
      senderName: sanitizeDisplayName(profile.displayName, adminFlag),
      quarter,
      floor,
      x: Math.max(0, Math.min(5000, Math.round(x))),
      text: text.trim().slice(0, 140),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('sendWorldSpeechCloud failed (offline/unverified):', error);
  }
}

export function subscribeWorldSpeech(
  quarter: QuarterId,
  onSpeech: (items: WorldSpeechDoc[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'world_speech'),
    where('quarter', '==', quarter),
    orderBy('createdAt', 'desc'),
    limit(10)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: WorldSpeechDoc[] = snap.docs.map((d) => {
        const x = d.data();
        return {
          id: String(x.id || d.id),
          uid: String(x.uid || ''),
          senderName: String(x.senderName || 'Agent'),
          quarter: (x.quarter as QuarterId) || quarter,
          floor: typeof x.floor === 'number' ? x.floor : 0,
          x: typeof x.x === 'number' ? x.x : 400,
          text: String(x.text || ''),
        };
      });
      onSpeech(items);
    },
    (err) => {
      console.warn('World speech listener fallback:', err.message);
    }
  );
}

// =========================================================================
// AUCTION HOUSE (Auktionshaus für seltene Ausrüstung)
// =========================================================================

export async function fetchOpenAuctions(): Promise<AuctionListing[]> {
  try {
    const q = query(
      collection(db, 'auctions'),
      where('status', '==', 'open'),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const x = d.data();
      return {
        id: String(x.id || d.id),
        sellerUid: String(x.sellerUid || ''),
        sellerName: String(x.sellerName || 'Agent'),
        itemKind: x.itemKind || 'artifact',
        itemId: String(x.itemId || ''),
        itemTitle: String(x.itemTitle || 'Seltenes Artefakt'),
        rarity: x.rarity || 'Selten',
        priceGold: typeof x.priceGold === 'number' ? x.priceGold : 50,
        highestBidGold: typeof x.highestBidGold === 'number' ? x.highestBidGold : 0,
        highestBidderUid: String(x.highestBidderUid || ''),
        highestBidderName: String(x.highestBidderName || ''),
        status: x.status || 'open',
      };
    });
  } catch (error) {
    console.warn('fetchOpenAuctions fallback:', error);
    return [];
  }
}

export async function createAuctionListingCloud(
  profile: AgentProfile,
  itemKind: AuctionListing['itemKind'],
  itemId: string,
  itemTitle: string,
  rarity: AuctionListing['rarity'],
  priceGold: number
): Promise<AuctionListing | null> {
  const user = auth.currentUser;
  if (!user) return null;
  const adminFlag = isOwnerAdminEmail(user.email) && user.emailVerified;
  const id = safeId('auc');
  const listing: AuctionListing = {
    id,
    sellerUid: user.uid,
    sellerName: sanitizeDisplayName(profile.displayName, adminFlag),
    itemKind,
    itemId: itemId.slice(0, 40),
    itemTitle: itemTitle.slice(0, 60),
    rarity,
    priceGold: Math.max(10, Math.min(1000000, Math.round(priceGold))),
    highestBidGold: 0,
    highestBidderUid: '',
    highestBidderName: '',
    status: 'open',
  };
  try {
    await setDoc(doc(db, 'auctions', id), {
      ...listing,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return listing;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `auctions/${id}`);
  }
}

export async function buyoutAuctionCloud(
  listingId: string,
  profile: AgentProfile,
  priceGold: number
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const adminFlag = isOwnerAdminEmail(user.email) && user.emailVerified;
  try {
    await updateDoc(doc(db, 'auctions', listingId), {
      highestBidGold: Math.max(1, Math.round(priceGold)),
      highestBidderUid: user.uid,
      highestBidderName: sanitizeDisplayName(profile.displayName, adminFlag),
      status: 'sold',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `auctions/${listingId}`);
  }
}

export async function bidAuctionCloud(
  listingId: string,
  profile: AgentProfile,
  bidGold: number
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const adminFlag = isOwnerAdminEmail(user.email) && user.emailVerified;
  try {
    await updateDoc(doc(db, 'auctions', listingId), {
      highestBidGold: Math.max(1, Math.round(bidGold)),
      highestBidderUid: user.uid,
      highestBidderName: sanitizeDisplayName(profile.displayName, adminFlag),
      status: 'open',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `auctions/${listingId}`);
  }
}
