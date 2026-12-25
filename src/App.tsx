/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState, useCallback } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Award, X } from 'lucide-react';
import { Navbar } from './components/Navbar';
import { EntryLoginScreen } from './components/EntryLoginScreen';
import { LivingWorldCanvas } from './components/LivingWorldCanvas';
import { PhysicsCanvas } from './components/PhysicsCanvas';
import { WorldMapOverlay } from './components/WorldMapOverlay';
import { GuildAndArmyOverlay } from './components/GuildAndArmyOverlay';
import { AuctionHouseOverlay } from './components/AuctionHouseOverlay';
import { BossDialogModal, StoryPreviewModal } from './components/StoryAndBossModal';
import { LeaderboardView } from './components/LeaderboardView';
import { TrophiesView } from './components/TrophiesAndShopView';
import { LoadoutView } from './components/LoadoutView';
import { ShopView, EventsAndPetsView } from './components/ShopAndEventsView';
import { DailyStreakModal } from './components/DailyStreakModal';
import { AuthModal } from './components/AuthModal';
import { PWAInstallModal } from './components/PWAInstallModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  MISSIONS,
  TROPHIES,
  DAILY_REWARDS,
  AGENT_RANKS,
  WINTER_MILESTONES,
} from './data/missions';
import { buildMissionForStage, calculateArmyPower, HQ_STYLES } from './data/worldData';
import {
  auth,
  testConnection,
  signInWithGoogle,
  signOutAgent,
  loadOrCreateAgentProfile,
  saveAgentProgress,
} from './firebase';
import { synth } from './audio/synthEngine';
import type {
  AgentProfile,
  AppOverlay,
  AuctionListing,
  DeviceMode,
  HQStyleId,
  MissionDef,
  QuarterId,
  ThemeMode,
  WorldMode,
} from './types/game';

const STORAGE_KEY = 'sektion_null_agent_profile_v3';
const VAULT_STORAGE_KEY = 'sektion_null_vault_v3';

function getTodayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

function getYesterdayDateString(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

function defaultProfile(): AgentProfile {
  return {
    uid: 'local_agent',
    usernameHash: '',
    passwordHash: '',
    displayName: 'Neuling',
    isAdmin: false,
    worldMode: 'solo_npc',
    highScore: 0,
    credits: 120,
    gold: 180,
    gems: 3,
    streak: 0,
    lostStreak: 0,
    streakLostForSeason: false,
    seasonPassUnlocked: false,
    lastClaimDate: '',
    seasonalTrees: 0,
    claimedEventTiers: [],
    dimension: 1,
    currentSector: 0,
    sectorProgress: {},
    trainingCompleted: false,
    hasTeleportArmband: false,
    hqStyle: 'basic',
    activeQuarter: 'hq',
    clanId: '',
    clanName: '',
    arenaWins: 0,
    storyChapter: 1,
    isCaptured: false,
    ownsOwnGuild: false,
    isBossOfGuild: false,
    superBossDefeated: false,
    allianceCompleted: false,
    bossMood: 'neutral',
    armyUnits: { recruits: 0, snipers: 0, drones: 0, shadows: 0 },
    guildWorkers: 0,
    lastPassiveCollectAt: Date.now() - 120000,
    friends: [],
    rivalVictories: 0,
    discoveredSecrets: [],
    rescuedCount: 0,
    completedLevels: [],
    stealthMissions: [],
    trophies: [],
    unlockedCharacters: ['char_leo', 'char_nova'],
    equippedCharacter: 'char_leo',
    unlockedArmors: [],
    equippedArmor: '',
    unlockedWeapons: [],
    equippedWeapon: '',
    unlockedPowers: [],
    equippedPower: '',
    unlockedGadgets: [],
    unlockedPets: [],
    equippedPet: '',
    totalDronesDefeated: 0,
    totalSteals: 0,
    preferredTheme: 'neon',
    preferredDevice: typeof window !== 'undefined' && window.innerWidth < 768 ? 'mobile' : 'pc',
  };
}

function normalizeProfile(parsed: Partial<AgentProfile>): AgentProfile {
  const base = defaultProfile();
  return {
    ...base,
    ...parsed,
    dimension: parsed.dimension === 3 ? 3 : parsed.dimension === 2 ? 2 : 1,
    clanId: typeof parsed.clanId === 'string' ? parsed.clanId : '',
    clanName: typeof parsed.clanName === 'string' ? parsed.clanName : '',
    arenaWins: typeof parsed.arenaWins === 'number' ? parsed.arenaWins : 0,
    armyUnits: parsed.armyUnits ? { ...base.armyUnits, ...parsed.armyUnits } : base.armyUnits,
    sectorProgress: parsed.sectorProgress && typeof parsed.sectorProgress === 'object' ? parsed.sectorProgress : {},
    friends: Array.isArray(parsed.friends) ? parsed.friends : [],
    discoveredSecrets: Array.isArray(parsed.discoveredSecrets) ? parsed.discoveredSecrets : [],
    unlockedCharacters:
      Array.isArray(parsed.unlockedCharacters) && parsed.unlockedCharacters.length > 0
        ? parsed.unlockedCharacters
        : base.unlockedCharacters,
    unlockedArmors: Array.isArray(parsed.unlockedArmors) ? parsed.unlockedArmors : [],
    unlockedWeapons: Array.isArray(parsed.unlockedWeapons) ? parsed.unlockedWeapons : [],
    unlockedPowers: Array.isArray(parsed.unlockedPowers) ? parsed.unlockedPowers : [],
    unlockedGadgets: Array.isArray(parsed.unlockedGadgets) ? parsed.unlockedGadgets : [],
    unlockedPets: Array.isArray(parsed.unlockedPets) ? parsed.unlockedPets : [],
    completedLevels: Array.isArray(parsed.completedLevels) ? parsed.completedLevels : [],
    stealthMissions: Array.isArray(parsed.stealthMissions) ? parsed.stealthMissions : [],
    claimedEventTiers: Array.isArray(parsed.claimedEventTiers) ? parsed.claimedEventTiers : [],
    trophies: Array.isArray(parsed.trophies) ? parsed.trophies : [],
    preferredTheme: parsed.preferredTheme === 'colorful' ? 'colorful' : 'neon',
    preferredDevice:
      parsed.preferredDevice === 'mobile'
        ? 'mobile'
        : parsed.preferredDevice === 'pc'
        ? 'pc'
        : base.preferredDevice,
  };
}

function loadLocalProfile(): AgentProfile {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ||
      localStorage.getItem('sektion_null_agent_profile_v2') ||
      localStorage.getItem('sektion_null_agent_profile_v1');
    if (raw) {
      return normalizeProfile(JSON.parse(raw) as Partial<AgentProfile>);
    }
  } catch {
    // Fallback
  }
  return defaultProfile();
}

function saveToLocalVault(profile: AgentProfile) {
  if (!profile.usernameHash || !profile.passwordHash) return;
  try {
    const raw = localStorage.getItem(VAULT_STORAGE_KEY);
    const vault = raw ? (JSON.parse(raw) as Record<string, AgentProfile>) : {};
    vault[profile.usernameHash] = profile;
    localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(vault));
  } catch {
    // Ignore storage issues
  }
}

function lookupLocalVault(usernameHash: string, passwordHash: string): AgentProfile | null {
  try {
    const raw = localStorage.getItem(VAULT_STORAGE_KEY) || localStorage.getItem('sektion_null_vault_v2');
    if (!raw) return null;
    const vault = JSON.parse(raw) as Record<string, AgentProfile>;
    const entry = vault[usernameHash];
    if (entry && entry.passwordHash === passwordHash) {
      return normalizeProfile(entry);
    }
  } catch {
    // Ignore
  }
  return null;
}

function GameAppInner() {
  const [profile, setProfile] = useState<AgentProfile>(() => loadLocalProfile());
  const [enteredWorld, setEnteredWorld] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [activeOverlay, setActiveOverlay] = useState<AppOverlay>(null);
  const [activeMission, setActiveMission] = useState<MissionDef | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 4500);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (profile.preferredTheme === 'neon') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    synth.setTheme(profile.preferredTheme);
  }, [profile.preferredTheme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
      saveToLocalVault(profile);
    } catch {
      // Ignore quota
    }
  }, [profile]);

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (user) {
        try {
          const loaded = await loadOrCreateAgentProfile(user, loadLocalProfile());
          setProfile(loaded);
        } catch {
          // Offline or transient
        }
      }
    });
    return () => unsub();
  }, []);

  const persistProfile = useCallback(
    (updater: (prev: AgentProfile) => AgentProfile) => {
      setProfile((prev) => {
        const next = updater(prev);
        if (authReady && auth.currentUser) {
          saveAgentProgress({ ...next, uid: auth.currentUser.uid }).catch(() => {});
        }
        return next;
      });
    },
    [authReady]
  );

  const applyTrophyEvaluation = useCallback(
    (draft: AgentProfile, lastMissionCores?: number, lastUndetected?: boolean): AgentProfile => {
      const nextTrophies = [...draft.trophies];
      let bonusCredits = 0;
      const newlyUnlocked: string[] = [];

      const unlock = (id: string) => {
        if (!nextTrophies.includes(id)) {
          nextTrophies.push(id);
          const def = TROPHIES.find((t) => t.id === id);
          if (def) {
            bonusCredits += def.bonusCredits;
            newlyUnlocked.push(def.title);
          }
        }
      };

      if (draft.completedLevels.length >= 1) unlock('first_mission');
      if (lastUndetected || draft.stealthMissions.length >= 1) unlock('stealth_ghost');
      if (draft.totalDronesDefeated >= 5) unlock('drone_hunter');
      if (draft.completedLevels.includes('mission_4') || draft.completedLevels.length >= 4) {
        unlock('gravity_master');
      }
      if (lastMissionCores && lastMissionCores >= 3) unlock('perfectionist');
      if (draft.streak >= 3) unlock('streak_3');
      if (
        draft.unlockedGadgets.length >= 1 ||
        draft.unlockedArmors.length > 1 ||
        draft.unlockedWeapons.length > 1
      ) {
        unlock('gadget_owner');
      }
      if (draft.completedLevels.length >= 10) unlock('city_hero');

      if (newlyUnlocked.length > 0) {
        showToast(`Neue Trophäe: ${newlyUnlocked[0]} (+${bonusCredits} Credits)`);
      }

      return {
        ...draft,
        trophies: nextTrophies,
        credits: draft.credits + bonusCredits,
      };
    },
    [showToast]
  );

  const todayStr = getTodayDateString();
  const yesterdayStr = getYesterdayDateString();
  const isStreakMissed =
    profile.streak > 0 &&
    profile.lastClaimDate !== '' &&
    profile.lastClaimDate < yesterdayStr &&
    !profile.streakLostForSeason;
  const canClaimDaily =
    !isStreakMissed && !profile.streakLostForSeason && profile.lastClaimDate !== todayStr;

  const handleClaimDaily = () => {
    if (!canClaimDaily) return;
    persistProfile((prev) => {
      const nextStreak =
        prev.lastClaimDate === yesterdayStr || prev.streak === 0 ? prev.streak + 1 : 1;
      const maxCycle = prev.seasonPassUnlocked ? DAILY_REWARDS.length : 7;
      const rewardDef = DAILY_REWARDS[(nextStreak - 1) % maxCycle];
      const updated: AgentProfile = {
        ...prev,
        streak: nextStreak,
        lostStreak: 0,
        lastClaimDate: todayStr,
        credits: prev.credits + rewardDef.credits,
        gems: prev.gems + (rewardDef.gems || 0),
        gold: prev.gold + 40,
      };
      return applyTrophyEvaluation(updated);
    });
    setActiveOverlay(null);
    showToast('Tagesbelohnung abgeholt! (+40 Gold Bonus)');
  };

  const handleUnlockSeasonPass = (costType: 'gems' | 'credits' | 'code') => {
    persistProfile((prev) => {
      if (prev.seasonPassUnlocked) return prev;
      if (costType === 'credits') {
        if (prev.credits < 500) return prev;
        return { ...prev, credits: prev.credits - 500, seasonPassUnlocked: true };
      }
      if (costType === 'gems') {
        if (prev.gems < 5) return prev;
        return { ...prev, gems: prev.gems - 5, seasonPassUnlocked: true };
      }
      return { ...prev, seasonPassUnlocked: true };
    });
    showToast('Saison-Unendlichserie freigeschaltet!');
  };

  const handleRestartWithGems = () => {
    persistProfile((prev) => {
      if (prev.gems < 3) return prev;
      return {
        ...prev,
        gems: prev.gems - 3,
        streak: 0,
        lostStreak: 0,
        streakLostForSeason: false,
        lastClaimDate: '',
      };
    });
    showToast('Mit 3 Edelsteinen neu gestartet!');
  };

  const handleForfeitForSeason = () => {
    persistProfile((prev) => ({
      ...prev,
      lostStreak: Math.max(prev.lostStreak, prev.streak),
      streak: 0,
      streakLostForSeason: true,
    }));
    showToast('Tagesserie für diese Saison beendet.');
  };

  const handleRecoverStreak = () => {
    persistProfile((prev) => {
      const restored = Math.max(1, prev.lostStreak, prev.streak);
      return {
        ...prev,
        streak: restored,
        lostStreak: 0,
        streakLostForSeason: false,
        lastClaimDate: yesterdayStr,
      };
    });
    showToast('Tagesserie exakt am vorherigen Punkt wiederhergestellt!');
  };

  // Start missions cleanly
  const handleStartStage = (
    dimension: 1 | 2 | 3,
    sectorIndex: number,
    subLevel: number,
    enduranceMode?: boolean
  ) => {
    const mission = buildMissionForStage(dimension, sectorIndex, subLevel, { enduranceMode });
    setActiveMission(mission);
    setActiveOverlay(null);
  };

  const handleStartNextMission = () => {
    const key = `d${profile.dimension}_s${profile.currentSector}`;
    const done = profile.sectorProgress[key] || 0;
    const nextLevel = Math.min(10, done + 1);
    handleStartStage(profile.dimension, profile.currentSector, nextLevel);
  };

  const handleStartEscapeMission = () => {
    setActiveMission(buildMissionForStage(1, 3, 1, { isEscapeMission: true }));
    setActiveOverlay(null);
  };

  const handleStartRevengeBoss = () => {
    setActiveMission(buildMissionForStage(1, 3, 10, { isSuperBossFight: true }));
    setActiveOverlay(null);
  };

  const handleCompleteTraining = () => {
    persistProfile((prev) => {
      const weapons = prev.unlockedWeapons.includes('emp_pistol')
        ? prev.unlockedWeapons
        : [...prev.unlockedWeapons, 'emp_pistol'];
      const armors = prev.unlockedArmors.includes('armor_standard')
        ? prev.unlockedArmors
        : [...prev.unlockedArmors, 'armor_standard'];
      return {
        ...prev,
        trainingCompleted: true,
        storyChapter: Math.max(prev.storyChapter, 2),
        unlockedWeapons: weapons,
        equippedWeapon: prev.equippedWeapon || 'emp_pistol',
        unlockedArmors: armors,
        equippedArmor: prev.equippedArmor || 'armor_standard',
        armyUnits: {
          ...prev.armyUnits,
          recruits: Math.max(1, prev.armyUnits.recruits),
        },
        credits: prev.credits + 150,
        gold: prev.gold + 100,
        bossMood: 'proud',
      };
    });
    showToast('Training bestanden! Erste EMP-Pistole, Standard-Weste & +100 Gold erhalten.');
  };

  const handleMissionComplete = useCallback(
    (result: {
      missionId: string;
      scoreEarned: number;
      coresCollected: number;
      dronesDefeated: number;
      stealsCount: number;
      gemsFound: number;
      treesFound: number;
      undetected: boolean;
      timeSeconds: number;
    }) => {
      const m = activeMission;
      const baseCredits = m ? m.rewardCredits : 150;
      const baseGold = m?.rewardGold || 55;

      persistProfile((prev) => {
        const rank =
          [...AGENT_RANKS].reverse().find((r) => prev.completedLevels.length >= r.minMissions) ||
          AGENT_RANKS[0];
        const petBonus = prev.equippedPet === 'pet_aether' ? 1.2 : 1.0;
        const earnedSalary = Math.round(baseCredits * rank.salaryMultiplier * petBonus);

        const nextCompleted = prev.completedLevels.includes(result.missionId)
          ? prev.completedLevels
          : [...prev.completedLevels, result.missionId];

        const nextStealth =
          result.undetected && !prev.stealthMissions.includes(result.missionId)
            ? [...prev.stealthMissions, result.missionId]
            : prev.stealthMissions;

        // Multi-layer sector progress (10 levels per sector!)
        const nextProgress = { ...prev.sectorProgress };
        let nextSector = prev.currentSector;
        let nextDim = prev.dimension;
        let nextStory = prev.storyChapter;
        let nextCaptured = prev.isCaptured;
        let nextOwnsGuild = prev.ownsOwnGuild;
        let nextIsBoss = prev.isBossOfGuild;
        let nextSuperBossDefeated = prev.superBossDefeated;
        let nextBossMood: AgentProfile['bossMood'] = 'proud';

        let nextUnlockedWeapons = prev.unlockedWeapons;
        let nextEquippedWeapon = prev.equippedWeapon;

        if (m?.isEscapeMission) {
          nextCaptured = false;
          nextOwnsGuild = true;
          nextStory = Math.max(nextStory, 5);
          if (!nextUnlockedWeapons.includes('emp_pistol')) {
            nextUnlockedWeapons = [...nextUnlockedWeapons, 'emp_pistol'];
          }
          if (!nextEquippedWeapon) nextEquippedWeapon = 'emp_pistol';
          showToast('Ausbruch geglückt! Du gründest jetzt dein eigenes Quartier & deine Gilde.');
        } else if (m?.isSuperBossFight) {
          nextSuperBossDefeated = true;
          nextIsBoss = true;
          nextOwnsGuild = true;
          nextStory = Math.max(nextStory, 6);
          showToast('Sieg über Eisen-Titan Kael! Du bist ab sofort selbst der Chef!');
        } else if (m && m.sectorIndex !== undefined && m.subLevelIndex !== undefined) {
          const dim = m.dimension || 1;
          const key = `d${dim}_s${m.sectorIndex}`;
          const prevSub = nextProgress[key] || 0;
          if (m.subLevelIndex > prevSub) {
            nextProgress[key] = m.subLevelIndex;
          }
          if (m.isMonsterKing && m.monsterBoss) {
            showToast(
              `Monster-König ${m.monsterBoss.name} besiegt! Handgebaute Boss-Arena gemeistert (+${baseGold} Gold).`
            );
          }
          // Unlock next sector only when all 10 levels in current sector are finished
          if (nextProgress[key] >= 10 && m.sectorIndex === prev.currentSector) {
            if (dim === 1 && m.sectorIndex >= 20) {
              nextDim = 2;
              nextSector = 1;
              nextStory = Math.max(nextStory, 7);
              showToast('Sektion 20 komplett gemeistert! 2. Sektion 1 ist jetzt freigeschaltet!');
            } else if (dim === 2 && m.sectorIndex >= 20) {
              nextDim = 3;
              nextSector = 1;
              showToast('2. Sektion 20 abgeschlossen! 3. Sektion 1 ist jetzt offen!');
            } else if (dim === 3 && m.sectorIndex >= 10) {
              nextSector = 10;
              showToast('3. Sektion 10 gemeistert! Du bist Äther-Champion!');
            } else {
              nextSector = m.sectorIndex + 1;
              if (dim === 1 && nextSector === 3) {
                nextCaptured = true;
                nextBossMood = 'alert';
                nextStory = Math.max(nextStory, 4);
                showToast('ALARM! Eisen-Titan Kael greift Sektion 3 an — du wurdest gefangen!');
              } else if (dim === 1 && nextSector === 1) {
                showToast('Sektion Null komplett geschafft! HQ-Umbau & Sektion 1 freigeschaltet.');
              } else {
                showToast(`Alle 10 Ebenen geschafft! Nächste Sektion freigeschaltet.`);
              }
            }
          }
        }

        // Unlock Teleport Armband at Rank 3 (3+ missions)
        const hasArmband = prev.hasTeleportArmband || nextCompleted.length >= 3;
        if (!prev.hasTeleportArmband && hasArmband) {
          nextStory = Math.max(nextStory, 3);
          showToast('Der Hohe Rat überreicht dir das Teleport-Armband!');
        }

        const nextTotalDrones = prev.totalDronesDefeated + result.dronesDefeated;
        const nextPets = [...prev.unlockedPets];
        if (nextTotalDrones >= 5 && !nextPets.includes('pet_spark')) {
          nextPets.push('pet_spark');
          showToast('Neues Haustier freigeschaltet: Mini-Drohne Spark!');
        }
        if (result.undetected && !nextPets.includes('pet_nyx')) {
          nextPets.push('pet_nyx');
          showToast('Neues Haustier freigeschaltet: Schatten-Katze Nyx!');
        }
        if (result.coresCollected >= 3 && !nextPets.includes('pet_aether')) {
          nextPets.push('pet_aether');
          showToast('Neues Haustier freigeschaltet: Kristall-Eule Aether!');
        }

        const updated: AgentProfile = {
          ...prev,
          highScore: Math.max(prev.highScore, result.scoreEarned + nextCompleted.length * 400),
          credits: prev.credits + earnedSalary,
          gold: prev.gold + baseGold,
          gems: prev.gems + result.gemsFound,
          seasonalTrees: prev.seasonalTrees + result.treesFound,
          completedLevels: nextCompleted,
          stealthMissions: nextStealth,
          sectorProgress: nextProgress,
          currentSector: nextSector,
          dimension: nextDim,
          storyChapter: nextStory,
          isCaptured: nextCaptured,
          ownsOwnGuild: nextOwnsGuild,
          isBossOfGuild: nextIsBoss,
          superBossDefeated: nextSuperBossDefeated,
          hasTeleportArmband: hasArmband,
          bossMood: nextBossMood,
          unlockedWeapons: nextUnlockedWeapons,
          equippedWeapon: nextEquippedWeapon,
          unlockedPets: nextPets,
          equippedPet: prev.equippedPet || nextPets[0] || '',
          totalDronesDefeated: nextTotalDrones,
          totalSteals: prev.totalSteals + result.stealsCount,
        };
        return applyTrophyEvaluation(updated, result.coresCollected, result.undetected);
      });
    },
    [activeMission, persistProfile, applyTrophyEvaluation, showToast]
  );

  // Secret passages inside the living HQ
  const handleDiscoverSecret = (secretId: string, bonusGold: number, bonusGems: number) => {
    persistProfile((prev) => {
      if (prev.discoveredSecrets.includes(secretId)) return prev;
      return {
        ...prev,
        discoveredSecrets: [...prev.discoveredSecrets, secretId],
        gold: prev.gold + bonusGold,
        gems: prev.gems + bonusGems,
      };
    });
    synth.playGem();
    showToast(`Geheimraum entdeckt! +${bonusGold} Gold & +${bonusGems} Edelsteine!`);
  };

  // Outdoor quarter stealth theft loot
  const handleStealLoot = (label: string, bonusCredits: number, bonusGold: number) => {
    persistProfile((prev) => ({
      ...prev,
      credits: prev.credits + bonusCredits,
      gold: prev.gold + bonusGold,
      totalSteals: prev.totalSteals + 1,
    }));
    showToast(`Beute gesichert (${label}): +${bonusCredits} Credits & +${bonusGold} Gold!`);
  };

  // Guild & Army handlers (gated HQ renovation!)
  const handleUpgradeHqStyle = (styleId: HQStyleId, costGold: number) => {
    const canRenovate =
      profile.currentSector >= 1 || (profile.sectorProgress['d1_s0'] || 0) >= 10 || profile.isAdmin;
    if (!canRenovate) {
      showToast('Gesperrt: Schließe erst Sektion Null ab, bevor du das HQ umbauen darfst!');
      return;
    }
    if (profile.gold < costGold) {
      showToast('Nicht genug Gold für diesen Umbau.');
      return;
    }
    persistProfile((prev) => {
      if (prev.gold < costGold) return prev;
      return { ...prev, gold: prev.gold - costGold, hqStyle: styleId };
    });
    synth.playRewardClaim();
    showToast('Hauptquartier sichtbar ausgebaut!');
  };

  const handleRecruitUnit = (
    unit: 'recruits' | 'snipers' | 'drones' | 'shadows',
    costGold: number
  ) => {
    persistProfile((prev) => {
      if (prev.gold < costGold) return prev;
      return {
        ...prev,
        gold: prev.gold - costGold,
        armyUnits: { ...prev.armyUnits, [unit]: prev.armyUnits[unit] + 1 },
      };
    });
    showToast('Neue Einheit deiner Armee beigetreten!');
  };

  const handleHireWorker = () => {
    persistProfile((prev) => {
      if (prev.gold < 120) return prev;
      return { ...prev, gold: prev.gold - 120, guildWorkers: prev.guildWorkers + 1 };
    });
    showToast('Neuer Agent arbeitet jetzt für dich und sammelt Gold!');
  };

  const handleCollectPassiveGold = () => {
    persistProfile((prev) => {
      const style = HQ_STYLES.find((s) => s.id === prev.hqStyle) || HQ_STYLES[0];
      const earned = Math.max(
        0,
        Math.floor(
          ((Date.now() - prev.lastPassiveCollectAt) / 60000) *
            (12 + prev.guildWorkers * 18) *
            style.passiveBonus
        )
      );
      if (earned <= 0) return prev;
      showToast(`+${earned} Gold von deinen Gilden-Arbeitern eingesammelt!`);
      return { ...prev, gold: prev.gold + earned, lastPassiveCollectAt: Date.now() };
    });
  };

  const handleAttackGuild = (guildId: string, enemyPower: number, rewardGold: number) => {
    const myPower = calculateArmyPower(profile);
    if (myPower >= enemyPower) {
      synth.playRewardClaim();
      persistProfile((prev) => ({
        ...prev,
        gold: prev.gold + rewardGold,
        rivalVictories: prev.rivalVictories + 1,
        bossMood: 'proud',
      }));
      showToast(`Sieg im Gefecht! Deine Armee (${myPower}) gewinnt +${rewardGold} Gold.`);
    } else {
      synth.playExplosion();
      persistProfile((prev) => ({
        ...prev,
        bossMood: 'angry',
        rescuedCount: prev.rescuedCount + 1,
      }));
      showToast(
        profile.equippedPet
          ? 'Verletzt im Gefecht — dein treues Haustier hat dich gerettet!'
          : 'Zurückgeschlagen! Die Gilde hat einen Rettungstrupp geschickt. (Chef ist sauer)'
      );
    }
    void guildId;
  };

  const handleBefriendGuild = (guildId: string) => {
    persistProfile((prev) => {
      if (prev.friends.includes(guildId)) return prev;
      return { ...prev, friends: [...prev.friends, guildId], gold: prev.gold + 40 };
    });
    showToast('Bündnis geschlossen! (+40 Gold)');
  };

  // Clan, Arena & Auction Handlers
  const handleJoinOrCreateClan = (clanId: string, clanName: string, isLeader: boolean) => {
    persistProfile((prev) => ({
      ...prev,
      clanId,
      clanName,
      ownsOwnGuild: isLeader ? true : prev.ownsOwnGuild,
      isBossOfGuild: isLeader ? true : prev.isBossOfGuild,
    }));
    showToast(isLeader ? `Clan „${clanName}“ gegründet!` : `Clan „${clanName}“ beigetreten!`);
  };

  const handleLeaveClan = () => {
    persistProfile((prev) => ({ ...prev, clanId: '', clanName: '' }));
    showToast('Clan verlassen.');
  };

  const handleArenaBattle = (tierLabel: string, rewardGold: number, isTraining: boolean) => {
    persistProfile((prev) => ({
      ...prev,
      gold: prev.gold + rewardGold,
      credits: prev.credits + (isTraining ? 30 : 75),
      arenaWins: prev.arenaWins + 1,
    }));
    showToast(
      isTraining
        ? `${tierLabel}: Fairer Trainingskampf ohne Verletzte! +${rewardGold} Gold.`
        : `${tierLabel} gewonnen! +${rewardGold} Gold & Arena-Ruhm.`
    );
  };

  const handleBuyoutAuction = (listing: AuctionListing, paidGold: number) => {
    persistProfile((prev) => {
      if (prev.gold < paidGold) return prev;
      const next: AgentProfile = { ...prev, gold: prev.gold - paidGold };
      if (listing.itemKind === 'weapon') {
        if (!next.unlockedWeapons.includes(listing.itemId)) {
          next.unlockedWeapons = [...next.unlockedWeapons, listing.itemId];
        }
        next.equippedWeapon = listing.itemId;
      } else if (listing.itemKind === 'armor') {
        if (!next.unlockedArmors.includes(listing.itemId)) {
          next.unlockedArmors = [...next.unlockedArmors, listing.itemId];
        }
        next.equippedArmor = listing.itemId;
      } else if (listing.itemKind === 'power') {
        if (!next.unlockedPowers.includes(listing.itemId)) {
          next.unlockedPowers = [...next.unlockedPowers, listing.itemId];
        }
        next.equippedPower = listing.itemId;
      } else if (listing.itemKind === 'character') {
        if (!next.unlockedCharacters.includes(listing.itemId)) {
          next.unlockedCharacters = [...next.unlockedCharacters, listing.itemId];
        }
        next.equippedCharacter = listing.itemId;
      }
      return next;
    });
    showToast(`Ersteigert: ${listing.itemTitle} (-${paidGold} Gold)!`);
  };

  const handleSpendGoldBid = (goldCost: number, itemTitle: string) => {
    persistProfile((prev) => {
      if (prev.gold < goldCost) return prev;
      return { ...prev, gold: prev.gold - goldCost };
    });
    showToast(`Gebot von ${goldCost} Gold auf „${itemTitle}“ abgegeben!`);
  };

  const handleListGearForAuction = (
    kind: AuctionListing['itemKind'],
    itemId: string,
    itemTitle: string,
    _rarity: AuctionListing['rarity'],
    buyoutGold: number
  ) => {
    const advanceGold = Math.max(15, Math.round(buyoutGold * 0.15));
    persistProfile((prev) => {
      const next: AgentProfile = { ...prev, gold: prev.gold + advanceGold };
      if (kind === 'weapon') {
        next.unlockedWeapons = prev.unlockedWeapons.filter((id) => id !== itemId);
        if (prev.equippedWeapon === itemId) next.equippedWeapon = next.unlockedWeapons[0] || '';
      } else if (kind === 'armor') {
        next.unlockedArmors = prev.unlockedArmors.filter((id) => id !== itemId);
        if (prev.equippedArmor === itemId) next.equippedArmor = next.unlockedArmors[0] || '';
      } else if (kind === 'power') {
        next.unlockedPowers = prev.unlockedPowers.filter((id) => id !== itemId);
        if (prev.equippedPower === itemId) next.equippedPower = next.unlockedPowers[0] || '';
      }
      return next;
    });
    showToast(`${itemTitle} im Auktionshaus eingestellt (+${advanceGold} Gold Vorschuss)!`);
  };

  // Shop handlers
  const handleBuyCharacter = (id: string, gemCost: number) => {
    persistProfile((prev) => {
      if (prev.gems < gemCost || prev.unlockedCharacters.includes(id)) return prev;
      return {
        ...prev,
        gems: prev.gems - gemCost,
        unlockedCharacters: [...prev.unlockedCharacters, id],
        equippedCharacter: id,
      };
    });
    showToast('Neue Figur freigeschaltet und angelegt!');
  };

  const handleBuyArmor = (id: string, creditCost: number) => {
    persistProfile((prev) => {
      if (prev.credits < creditCost || prev.unlockedArmors.includes(id)) return prev;
      return applyTrophyEvaluation({
        ...prev,
        credits: prev.credits - creditCost,
        unlockedArmors: [...prev.unlockedArmors, id],
        equippedArmor: id,
      });
    });
    showToast('Neue Rüstung gekauft!');
  };

  const handleBuyWeapon = (id: string, creditCost: number) => {
    persistProfile((prev) => {
      if (prev.credits < creditCost || prev.unlockedWeapons.includes(id)) return prev;
      return applyTrophyEvaluation({
        ...prev,
        credits: prev.credits - creditCost,
        unlockedWeapons: [...prev.unlockedWeapons, id],
        equippedWeapon: id,
      });
    });
    showToast('Neue Pistole gekauft!');
  };

  const handleBuyPower = (id: string, creditCost: number) => {
    persistProfile((prev) => {
      if (prev.credits < creditCost || prev.unlockedPowers.includes(id)) return prev;
      return {
        ...prev,
        credits: prev.credits - creditCost,
        unlockedPowers: [...prev.unlockedPowers, id],
        equippedPower: id,
      };
    });
    showToast('X-24 Zauberkraft freigeschaltet!');
  };

  const handleBuyGadget = (id: string, creditCost: number) => {
    persistProfile((prev) => {
      if (prev.credits < creditCost || prev.unlockedGadgets.includes(id)) return prev;
      return applyTrophyEvaluation({
        ...prev,
        credits: prev.credits - creditCost,
        unlockedGadgets: [...prev.unlockedGadgets, id],
      });
    });
    showToast('Physik-Gadget aktiviert!');
  };

  const handleBuyGems = (amount: number) => {
    persistProfile((prev) => ({ ...prev, gems: prev.gems + amount }));
    showToast(`+${amount} Edelsteine gutgeschrieben!`);
  };

  const handleClaimWinterTier = (tierId: string) => {
    const tier = WINTER_MILESTONES.find((t) => t.id === tierId);
    if (!tier) return;
    persistProfile((prev) => {
      if (prev.claimedEventTiers.includes(tierId) || prev.seasonalTrees < tier.treesRequired) {
        return prev;
      }
      return {
        ...prev,
        credits: prev.credits + (tier.credits || 0),
        gems: prev.gems + (tier.gems || 0),
        claimedEventTiers: [...prev.claimedEventTiers, tierId],
        unlockedPets:
          tier.unlockPetId && !prev.unlockedPets.includes(tier.unlockPetId)
            ? [...prev.unlockedPets, tier.unlockPetId]
            : prev.unlockedPets,
        unlockedWeapons:
          tier.unlockWeaponId && !prev.unlockedWeapons.includes(tier.unlockWeaponId)
            ? [...prev.unlockedWeapons, tier.unlockWeaponId]
            : prev.unlockedWeapons,
        unlockedCharacters:
          tier.unlockCharId && !prev.unlockedCharacters.includes(tier.unlockCharId)
            ? [...prev.unlockedCharacters, tier.unlockCharId]
            : prev.unlockedCharacters,
      };
    });
    showToast(`Saison-Belohnung erhalten: ${tier.title}`);
  };

  // Auth Handlers
  const handleGoogleSignIn = async () => {
    const user = await signInWithGoogle();
    const loaded = await loadOrCreateAgentProfile(user, profile);
    setProfile(loaded);
    setEnteredWorld(true);
    showToast(`Willkommen, ${loaded.isAdmin ? 'Admin' : loaded.displayName}!`);
  };

  const handleDetachGoogleKeepCloud = async () => {
    if (auth.currentUser) {
      await saveAgentProgress({ ...profile, uid: auth.currentUser.uid }).catch(() => {});
    }
    saveToLocalVault(profile);
    await signOutAgent();
    setProfile((prev) => ({ ...prev, uid: 'local_agent' }));
    showToast('Google auf diesem Gerät automatisch abgemeldet — Cloud-Daten bleiben erhalten.');
  };

  const handleSetCredentials = (
    username: string,
    usernameHash: string,
    passwordHash: string
  ) => {
    persistProfile((prev) => ({
      ...prev,
      displayName: prev.isAdmin ? 'admin' : username,
      usernameHash,
      passwordHash,
    }));
  };

  const handleLoginLocalVault = (usernameHash: string, passwordHash: string): boolean => {
    const found = lookupLocalVault(usernameHash, passwordHash);
    if (!found) return false;
    setProfile(found);
    setEnteredWorld(true);
    showToast(`Willkommen zurück, ${found.isAdmin ? 'Admin' : found.displayName}!`);
    return true;
  };

  const handleEnterDimension2 = () => {
    const goDim3 = profile.dimension === 3 || (profile.sectorProgress['d2_s20'] || 0) >= 10;
    if (goDim3) {
      persistProfile((prev) => ({
        ...prev,
        dimension: 3,
        currentSector: 1,
        activeQuarter: 'portal',
        storyChapter: Math.max(prev.storyChapter, 7),
      }));
      handleStartStage(3, 1, 1);
      showToast('Du betrittst 3. Sektion 1! Die Äther-Zitadelle erwartet dich.');
      return;
    }
    persistProfile((prev) => ({
      ...prev,
      dimension: 2,
      currentSector: 1,
      activeQuarter: 'portal',
      storyChapter: Math.max(prev.storyChapter, 7),
    }));
    handleStartStage(2, 1, 1);
    showToast('Du betrittst 2. Sektion 1! Handgebaute Monster-König Boss-Arenen erwarten dich.');
  };

  // === ENTRY LOGIN SCREEN (Before entering the living world!) ===
  if (!enteredWorld) {
    return (
      <EntryLoginScreen
        onGoogleLogin={handleGoogleSignIn}
        onVaultLogin={handleLoginLocalVault}
        onStartAsRecruit={(name) => {
          persistProfile((prev) => ({
            ...defaultProfile(),
            displayName: name,
            preferredTheme: prev.preferredTheme,
            preferredDevice: prev.preferredDevice,
          }));
          setEnteredWorld(true);
          setActiveOverlay('story');
        }}
      />
    );
  }

  // === LIVING WORLD APP SHELL ===
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <Navbar
        activeOverlay={activeOverlay}
        isPlayingMission={Boolean(activeMission)}
        onSelectOverlay={(ov) => {
          setActiveMission(null);
          setActiveOverlay(ov);
        }}
        onQuickPlay={() => {
          if (activeMission) {
            setActiveMission(null);
            setActiveOverlay(null);
          } else {
            handleStartNextMission();
          }
        }}
      />

      {/* Toast Notifications */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white border border-indigo-500/70 px-4 py-3 rounded-xl shadow-2xl flex items-center gap-3 text-xs font-semibold max-w-sm">
          <Award className="w-5 h-5 text-amber-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main Viewport: Either Active Physics Mission OR Living Multi-Floor HQ World */}
      {activeMission ? (
        <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4">
          <PhysicsCanvas
            mission={activeMission}
            profile={profile}
            themeMode={profile.preferredTheme}
            deviceMode={profile.preferredDevice}
            onMissionComplete={handleMissionComplete}
            onBackToHub={() => setActiveMission(null)}
          />
        </main>
      ) : (
        <LivingWorldCanvas
          profile={profile}
          onOpenOverlay={(ov) => setActiveOverlay(ov)}
          onDiscoverSecret={handleDiscoverSecret}
          onStealLoot={handleStealLoot}
          onCompleteTraining={handleCompleteTraining}
          onStartNextMission={handleStartNextMission}
          onStartEscapeMission={handleStartEscapeMission}
          onChangeQuarter={(q: QuarterId) =>
            persistProfile((prev) => ({ ...prev, activeQuarter: q }))
          }
          onEnterDimension2={handleEnterDimension2}
        />
      )}

      {/* === FOCUSED OVERLAYS OPENED FROM TOP BAR OR BOSS SPEECH BUBBLE === */}
      {activeOverlay === 'map' && (
        <WorldMapOverlay
          profile={profile}
          onSelectQuarter={(q) => persistProfile((prev) => ({ ...prev, activeQuarter: q }))}
          onStartStage={handleStartStage}
          onStartEscapeMission={handleStartEscapeMission}
          onStartRevengeBoss={handleStartRevengeBoss}
          onOpenStoryPreview={() => setActiveOverlay('story')}
          onClose={() => setActiveOverlay(null)}
        />
      )}

      {activeOverlay === 'guild' && (
        <GuildAndArmyOverlay
          profile={profile}
          onChangeWorldMode={(mode: WorldMode) =>
            persistProfile((prev) => ({ ...prev, worldMode: mode }))
          }
          onUpgradeHqStyle={handleUpgradeHqStyle}
          onRecruitUnit={handleRecruitUnit}
          onHireWorker={handleHireWorker}
          onCollectPassiveGold={handleCollectPassiveGold}
          onAttackGuild={handleAttackGuild}
          onBefriendGuild={handleBefriendGuild}
          onJoinOrCreateClan={handleJoinOrCreateClan}
          onLeaveClan={handleLeaveClan}
          onArenaBattle={handleArenaBattle}
          onOpenAuction={() => setActiveOverlay('auction')}
          onClose={() => setActiveOverlay(null)}
        />
      )}

      {activeOverlay === 'auction' && (
        <AuctionHouseOverlay
          profile={profile}
          onBuyoutItem={handleBuyoutAuction}
          onSpendGoldBid={handleSpendGoldBid}
          onListGearForAuction={handleListGearForAuction}
          onClose={() => setActiveOverlay(null)}
        />
      )}

      {activeOverlay === 'boss_dialog' && (
        <BossDialogModal
          profile={profile}
          canClaimDaily={canClaimDaily}
          onStartNextMission={handleStartNextMission}
          onCompleteTraining={handleCompleteTraining}
          onSelectDevice={(mode: DeviceMode) =>
            persistProfile((prev) => ({ ...prev, preferredDevice: mode }))
          }
          onSelectTheme={(mode: ThemeMode) =>
            persistProfile((prev) => ({ ...prev, preferredTheme: mode }))
          }
          onOpenOverlay={(ov) => setActiveOverlay(ov)}
          onClose={() => setActiveOverlay(null)}
        />
      )}

      {activeOverlay === 'story' && (
        <StoryPreviewModal
          currentChapter={profile.storyChapter}
          onClose={() => setActiveOverlay(null)}
        />
      )}

      {activeOverlay === 'loadout' && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="relative w-full max-w-5xl max-h-[92vh] overflow-y-auto rounded-2xl bg-slate-100 dark:bg-slate-950 p-4 sm:p-6 border border-slate-700 shadow-2xl">
            <button
              onClick={() => setActiveOverlay(null)}
              className="absolute top-3 right-3 p-2 rounded-lg bg-slate-800 text-white hover:bg-slate-700 cursor-pointer z-10"
              aria-label="Schließen"
            >
              <X className="w-4 h-4" />
            </button>
            <LoadoutView
              profile={profile}
              onEquipCharacter={(id) =>
                persistProfile((prev) =>
                  prev.unlockedCharacters.includes(id) ? { ...prev, equippedCharacter: id } : prev
                )
              }
              onEquipArmor={(id) =>
                persistProfile((prev) =>
                  prev.unlockedArmors.includes(id) ? { ...prev, equippedArmor: id } : prev
                )
              }
              onEquipWeapon={(id) =>
                persistProfile((prev) =>
                  prev.unlockedWeapons.includes(id) ? { ...prev, equippedWeapon: id } : prev
                )
              }
              onEquipPower={(id) =>
                persistProfile((prev) =>
                  prev.unlockedPowers.includes(id) ? { ...prev, equippedPower: id } : prev
                )
              }
              onEquipPet={(id) =>
                persistProfile((prev) =>
                  id === '' || prev.unlockedPets.includes(id) ? { ...prev, equippedPet: id } : prev
                )
              }
              onGoToShop={() => setActiveOverlay('shop')}
            />
          </div>
        </div>
      )}

      {activeOverlay === 'shop' && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="relative w-full max-w-5xl max-h-[92vh] overflow-y-auto rounded-2xl bg-slate-100 dark:bg-slate-950 p-4 sm:p-6 border border-slate-700 shadow-2xl">
            <button
              onClick={() => setActiveOverlay(null)}
              className="absolute top-3 right-3 p-2 rounded-lg bg-slate-800 text-white hover:bg-slate-700 cursor-pointer z-10"
              aria-label="Schließen"
            >
              <X className="w-4 h-4" />
            </button>
            <ShopView
              profile={profile}
              onBuyCharacter={handleBuyCharacter}
              onBuyArmor={handleBuyArmor}
              onBuyWeapon={handleBuyWeapon}
              onBuyPower={handleBuyPower}
              onBuyGadget={handleBuyGadget}
              onBuyGems={handleBuyGems}
              onOpenAuction={() => setActiveOverlay('auction')}
            />
          </div>
        </div>
      )}

      {activeOverlay === 'events' && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="relative w-full max-w-5xl max-h-[92vh] overflow-y-auto rounded-2xl bg-slate-100 dark:bg-slate-950 p-4 sm:p-6 border border-slate-700 shadow-2xl">
            <button
              onClick={() => setActiveOverlay(null)}
              className="absolute top-3 right-3 p-2 rounded-lg bg-slate-800 text-white hover:bg-slate-700 cursor-pointer z-10"
              aria-label="Schließen"
            >
              <X className="w-4 h-4" />
            </button>
            <EventsAndPetsView
              profile={profile}
              onClaimWinterTier={handleClaimWinterTier}
              onEquipPet={(id) =>
                persistProfile((prev) =>
                  id === '' || prev.unlockedPets.includes(id) ? { ...prev, equippedPet: id } : prev
                )
              }
            />
          </div>
        </div>
      )}

      {activeOverlay === 'trophies' && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="relative w-full max-w-5xl max-h-[92vh] overflow-y-auto rounded-2xl bg-slate-100 dark:bg-slate-950 p-4 sm:p-6 border border-slate-700 shadow-2xl">
            <button
              onClick={() => setActiveOverlay(null)}
              className="absolute top-3 right-3 p-2 rounded-lg bg-slate-800 text-white hover:bg-slate-700 cursor-pointer z-10"
              aria-label="Schließen"
            >
              <X className="w-4 h-4" />
            </button>
            <TrophiesView profile={profile} />
          </div>
        </div>
      )}

      {activeOverlay === 'leaderboard' && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="relative w-full max-w-5xl max-h-[92vh] overflow-y-auto rounded-2xl bg-slate-100 dark:bg-slate-950 p-4 sm:p-6 border border-slate-700 shadow-2xl">
            <button
              onClick={() => setActiveOverlay(null)}
              className="absolute top-3 right-3 p-2 rounded-lg bg-slate-800 text-white hover:bg-slate-700 cursor-pointer z-10"
              aria-label="Schließen"
            >
              <X className="w-4 h-4" />
            </button>
            <LeaderboardView
              profile={profile}
              isSignedIn={Boolean(authUser)}
              onSignIn={handleGoogleSignIn}
            />
          </div>
        </div>
      )}

      {activeOverlay === 'daily' && (
        <DailyStreakModal
          streak={profile.streak}
          lostStreak={Math.max(profile.lostStreak, isStreakMissed ? profile.streak : 0)}
          gems={profile.gems}
          credits={profile.credits}
          seasonPassUnlocked={profile.seasonPassUnlocked}
          streakLostForSeason={profile.streakLostForSeason}
          isStreakMissed={isStreakMissed}
          canClaimToday={canClaimDaily}
          onClaim={handleClaimDaily}
          onUnlockSeasonPass={handleUnlockSeasonPass}
          onRestartWithGems={handleRestartWithGems}
          onForfeitForSeason={handleForfeitForSeason}
          onRecoverStreak={handleRecoverStreak}
          onClose={() => setActiveOverlay(null)}
        />
      )}

      {activeOverlay === 'auth' && (
        <AuthModal
          profile={profile}
          isGoogleSignedIn={Boolean(authUser)}
          googleEmail={authUser?.email || null}
          onGoogleSignIn={handleGoogleSignIn}
          onDetachGoogleKeepCloud={handleDetachGoogleKeepCloud}
          onSetCredentials={handleSetCredentials}
          onLoginLocalVault={handleLoginLocalVault}
          onClose={() => setActiveOverlay(null)}
        />
      )}

      {activeOverlay === 'install' && (
        <PWAInstallModal onClose={() => setActiveOverlay(null)} />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <GameAppInner />
    </ErrorBoundary>
  );
}
