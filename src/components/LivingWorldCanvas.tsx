/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  MessageSquare,
  Sparkles,
  KeyRound,
  Compass,
  MapPin,
  Coins,
  Gem,
  Shield,
  Crosshair,
  AlertTriangle,
  Volume2,
  VolumeX,
  Send,
  Clock,
  CloudRain,
  Sun,
  Snowflake,
  CloudFog,
  Gavel,
} from 'lucide-react';
import {
  COUNCIL_MEMBERS,
  HQ_STYLES,
  QUARTERS,
  SEASONS,
  getRealSeasonId,
  getRealTimeAndWeather,
} from '../data/worldData';
import { CHARACTERS, PETS, AGENT_RANKS } from '../data/missions';
import { synth } from '../audio/synthEngine';
import { auth, sendWorldSpeechCloud, subscribeWorldSpeech } from '../firebase';
import type {
  AgentProfile,
  AppOverlay,
  QuarterId,
  WorldSpeechDoc,
} from '../types/game';

interface LivingWorldCanvasProps {
  profile: AgentProfile;
  onOpenOverlay: (overlay: AppOverlay) => void;
  onDiscoverSecret: (secretId: string, bonusGold: number, bonusGems: number) => void;
  onStealLoot?: (label: string, bonusCredits: number, bonusGold: number) => void;
  onCompleteTraining: () => void;
  onStartNextMission: () => void;
  onStartEscapeMission: () => void;
  onChangeQuarter: (q: QuarterId) => void;
  onEnterDimension2: () => void;
}

interface FloorSpec {
  id: number;
  label: string;
  y: number;
}

interface LivingNpc {
  id: string;
  name: string;
  role: string;
  floor: number;
  x: number;
  minX: number;
  maxX: number;
  dir: number;
  speed: number;
  color: string;
  accent: string;
  bubble: string;
  isBoss?: boolean;
  isCouncil?: boolean;
  isGuard?: boolean;
  action?:
    | 'boss'
    | 'training'
    | 'shop'
    | 'loadout'
    | 'guild'
    | 'portal'
    | 'escape'
    | 'auction'
    | 'mission';
}

interface StealSpot {
  id: string;
  x: number;
  y: number;
  label: string;
  gold: number;
  credits: number;
}

const WORLD_W = 1200;
const WORLD_H = 660;
const ELEV_X = 600;
const ELEV_W = 86;
const ELEV_H = 118;
const OUTDOOR_GROUND_Y = 560;

const FLOORS: FloorSpec[] = [
  { id: 3, label: '2. OG · Chef-Büro & Taktik', y: 158 },
  { id: 2, label: '1. OG · Training & Spind', y: 318 },
  { id: 1, label: 'EG · Halle & Bibliothek', y: 478 },
  { id: 0, label: 'UG · Kellergewölbe', y: 632 },
];

export const LivingWorldCanvas: React.FC<LivingWorldCanvasProps> = ({
  profile,
  onOpenOverlay,
  onDiscoverSecret,
  onStealLoot,
  onCompleteTraining,
  onStartNextMission,
  onStartEscapeMission,
  onChangeQuarter,
  onEnterDimension2,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const touchMoveRef = useRef<{ left: boolean; right: boolean }>({
    left: false,
    right: false,
  });

  const [speechInput, setSpeechInput] = useState('');
  const [loudspeakerOn, setLoudspeakerOn] = useState(true);
  const [stolenSpots, setStolenSpots] = useState<string[]>([]);
  const [worldBubbles, setWorldBubbles] = useState<WorldSpeechDoc[]>([]);
  const seenSpeechIdsRef = useRef<Set<string>>(new Set());
  const ownSpeechRef = useRef<{ text: string; until: number } | null>(null);

  const simRef = useRef({
    px: 260,
    py: FLOORS[2].y,
    pvx: 0,
    facing: 1,
    currentFloor: 1,
    inElevator: false,
    elevFloor: 1,
    elevTargetFloor: 1,
    elevY: FLOORS[2].y,
    doorOpen: 1,
    secretOpen: false,
    petX: 210,
    petY: FLOORS[2].y - 42,
    walkPhase: 0,
    lightningAlpha: 0,
    particles: Array.from({ length: 75 }, () => ({
      x: Math.random() * WORLD_W,
      y: Math.random() * WORLD_H,
      vy: 1.0 + Math.random() * 2.2,
      vx: -0.4 + Math.random() * 0.8,
      r: 1.4 + Math.random() * 2.4,
    })),
    npcs: [] as LivingNpc[],
    stealSpots: [] as StealSpot[],
  });

  const [hudState, setHudState] = useState({
    floor: 1,
    elevFloor: 1,
    nearbyPrompt: null as null | { label: string; kind: string; text: string },
    secretOpen: false,
    teleportOpen: false,
  });

  const season = SEASONS[getRealSeasonId()];
  const timeWeather = getRealTimeAndWeather(season.id);
  const hqStyle = HQ_STYLES.find((s) => s.id === profile.hqStyle) || HQ_STYLES[0];
  const quarter = QUARTERS.find((q) => q.id === profile.activeQuarter) || QUARTERS[0];
  const activeChar =
    CHARACTERS.find((c) => c.id === profile.equippedCharacter) || CHARACTERS[0];
  const activePet = PETS.find((p) => p.id === profile.equippedPet) || null;
  const completedCount = profile.completedLevels.length;
  const currentRank =
    [...AGENT_RANKS].reverse().find((r) => completedCount >= r.minMissions) || AGENT_RANKS[0];

  const getBossBubbleText = () => {
    if (profile.isCaptured) {
      return 'Kael hält dich gefangen! Drücke E für den Ausbruch!';
    }
    if (!profile.trainingCompleted) {
      return 'Neuling! Geh ins 1. OG zum Ausbilder, noch hast du keine Waffe!';
    }
    if (profile.isBossOfGuild) {
      return 'Willkommen, Chef! Dein Rat & deine Agenten warten auf Befehle.';
    }
    if (profile.bossMood === 'angry') {
      return 'Das war ungenügend! Streng dich beim nächsten Einsatz an!';
    }
    if (profile.bossMood === 'alert') {
      return 'Achtung! Kael greift Sektion 3 an — halte deine Ausrüstung bereit!';
    }
    if (profile.bossMood === 'proud') {
      return 'Starke Arbeit! Hol dir deinen Sold & die nächste Sektion ab.';
    }
    const secPrefix =
      profile.dimension === 3
        ? `3. Sektion ${profile.currentSector}`
        : profile.dimension === 2
        ? `2. Sektion ${profile.currentSector}`
        : `Sektion ${profile.currentSector}`;
    return `Bereit für ${secPrefix}? Sprich mich an!`;
  };

  // Subscribe to proximity speech bubbles in the current quarter
  useEffect(() => {
    const unsub = subscribeWorldSpeech(profile.activeQuarter, (items) => {
      setWorldBubbles(items);
      // Play physical acoustic sound for newly arrived speech from others
      const s = simRef.current;
      for (const item of items) {
        if (!seenSpeechIdsRef.current.has(item.id)) {
          seenSpeechIdsRef.current.add(item.id);
          if (item.uid !== auth.currentUser?.uid) {
            const sameFloor = profile.activeQuarter !== 'hq' || item.floor === s.currentFloor;
            const dist = Math.abs(item.x - s.px) + (sameFloor ? 0 : 450);
            if (dist < 950) {
              synth.speakWithAcoustics(item.text, dist / 950, loudspeakerOn);
            }
          }
        }
      }
    });
    return () => unsub();
  }, [profile.activeQuarter, loudspeakerOn]);

  // Reset player position when switching quarter
  useEffect(() => {
    const s = simRef.current;
    if (profile.activeQuarter === 'hq') {
      s.currentFloor = 1;
      s.elevFloor = 1;
      s.elevTargetFloor = 1;
      s.elevY = FLOORS[2].y;
      s.py = FLOORS[2].y;
      s.px = 260;
    } else {
      s.currentFloor = 1;
      s.py = OUTDOOR_GROUND_Y;
      s.px = 180;
    }
    setStolenSpots([]);
  }, [profile.activeQuarter]);

  // Build NPCs & Steal Spots specific to the active Quarter
  useEffect(() => {
    const s = simRef.current;
    if (profile.activeQuarter === 'hq') {
      const npcList: LivingNpc[] = [
        {
          id: 'npc_boss',
          name: profile.isBossOfGuild ? 'Stellvertreter Vance' : 'Direktor Vance (Chef)',
          role: profile.isBossOfGuild ? 'Dein Vize-Chef' : 'Leiter Sektion Null',
          floor: 3,
          x: 910,
          minX: 790,
          maxX: 1030,
          dir: -1,
          speed: 0.25,
          color: profile.bossMood === 'angry' ? '#dc2626' : '#f59e0b',
          accent: '#fef3c7',
          bubble: getBossBubbleText(),
          isBoss: true,
          action: 'boss',
        },
        {
          id: 'npc_council',
          name: 'Bote des Rates',
          role: 'Hoher Rat',
          floor: 3,
          x: 240,
          minX: 110,
          maxX: 500,
          dir: 1,
          speed: 0.45,
          color: '#a855f7',
          accent: '#e9d5ff',
          bubble: profile.hasTeleportArmband
            ? 'Dein Teleport-Armband ist aktiv!'
            : 'Erreiche Rang 3 (40 Level) für das Teleport-Armband.',
          isCouncil: true,
          action: 'guild',
        },
        {
          id: 'npc_trainer',
          name: 'Ausbilder Torben',
          role: 'Trainingsraum',
          floor: 2,
          x: 260,
          minX: 120,
          maxX: 500,
          dir: 1,
          speed: 0.5,
          color: '#10b981',
          accent: '#a7f3d0',
          bubble: profile.trainingCompleted
            ? 'Bereit! Trainiere oder starte deinen nächsten Einsatz.'
            : 'Schließe erst das Training ab, um deine erste Waffe zu erhalten!',
          action: 'training',
        },
        {
          id: 'npc_armory',
          name: 'Taktikerin Mira',
          role: 'Spind & Auktionshaus',
          floor: 2,
          x: 900,
          minX: 710,
          maxX: 1020,
          dir: -1,
          speed: 0.4,
          color: '#38bdf8',
          accent: '#bae6fd',
          bubble: 'Rüstung, Waffen & Haustiere wechselst du hier im Spind!',
          action: 'loadout',
        },
        {
          id: 'npc_recruit',
          name: 'Rekrut Timo',
          role: profile.guildWorkers > 0 ? 'Arbeitet für dich' : 'Clan-Kamerad',
          floor: 1,
          x: 360,
          minX: 130,
          maxX: 510,
          dir: 1,
          speed: 0.72,
          color: '#6366f1',
          accent: '#c7d2fe',
          bubble:
            'Man sagt, dieses alte HQ hat irgendwo geheime Gänge und versteckte Tresore...',
          action: 'guild',
        },
      ];
      if (profile.worldMode === 'solo_npc') {
        npcList.push({
          id: 'npc_guard',
          name: 'Wächterin Elena',
          role: 'NPC-Kriegerin',
          floor: 0,
          x: 360,
          minX: 250,
          maxX: 510,
          dir: 1,
          speed: 0.5,
          color: '#fb923c',
          accent: '#fed7aa',
          bubble: 'Alle Ebenen ruhig. Ich trainiere später mit dir in der Arena!',
          action: 'shop',
        });
      }
      s.npcs = npcList;
      s.stealSpots = [];
    } else if (profile.activeQuarter === 'harbor') {
      s.npcs = [
        {
          id: 'harbor_guard_1',
          name: 'Hafen-Wache',
          role: 'Patrouille',
          floor: 1,
          x: 520,
          minX: 340,
          maxX: 760,
          dir: 1,
          speed: 0.9,
          color: '#ef4444',
          accent: '#fecaca',
          bubble: 'Unbefugter Zutritt verboten! Augen auf nach Dieben!',
          isGuard: true,
          action: 'mission',
        },
        {
          id: 'harbor_broker',
          name: 'Händler Kian',
          role: 'Auktions-Makler',
          floor: 1,
          x: 240,
          minX: 140,
          maxX: 320,
          dir: -1,
          speed: 0.3,
          color: '#f59e0b',
          accent: '#fef3c7',
          bubble: 'Seltene Fundstücke? Schau im Auktionshaus vorbei!',
          action: 'auction',
        },
      ];
      s.stealSpots = [
        { id: 'harbor_crate_1', x: 430, y: OUTDOOR_GROUND_Y, label: 'Verschlossene Frachtkiste', gold: 35, credits: 90 },
        { id: 'harbor_crate_2', x: 820, y: OUTDOOR_GROUND_Y, label: 'Schmuggler-Chip-Terminal', gold: 50, credits: 140 },
        { id: 'harbor_crate_3', x: 1040, y: OUTDOOR_GROUND_Y, label: 'Kran-Tresorbox', gold: 75, credits: 180 },
      ];
    } else if (profile.activeQuarter === 'training') {
      s.npcs = [
        {
          id: 'camp_torben',
          name: 'Ausbilder Torben',
          role: 'Feld-Training',
          floor: 1,
          x: 420,
          minX: 280,
          maxX: 560,
          dir: 1,
          speed: 0.45,
          color: '#10b981',
          accent: '#a7f3d0',
          bubble: 'Übe hier oder betritt die Clan-Trainingsarena!',
          action: 'training',
        },
        {
          id: 'camp_warrior',
          name: 'NPC-Krieger Falk',
          role: 'Arena-Partner',
          floor: 1,
          x: 780,
          minX: 650,
          maxX: 980,
          dir: -1,
          speed: 0.65,
          color: '#38bdf8',
          accent: '#bae6fd',
          bubble: 'Bereit für ein Gilden-Trainingsduell auf gleichem Rang?',
          action: 'guild',
        },
      ];
      s.stealSpots = [
        { id: 'train_supply', x: 930, y: OUTDOOR_GROUND_Y, label: 'Übungs-Munitionskiste', gold: 20, credits: 60 },
      ];
    } else if (profile.activeQuarter === 'bunker') {
      s.npcs = [
        {
          id: 'bunker_auctioneer',
          name: 'Auktionatorin Lyra',
          role: 'Schatten-Auktionshaus',
          floor: 1,
          x: 450,
          minX: 360,
          maxX: 560,
          dir: 1,
          speed: 0.35,
          color: '#a855f7',
          accent: '#e9d5ff',
          bubble: 'Willkommen im Auktionshaus für seltene Ausrüstung!',
          action: 'auction',
        },
        {
          id: 'bunker_guard',
          name: 'Syndikats-Späher',
          role: 'Wache',
          floor: 1,
          x: 820,
          minX: 680,
          maxX: 980,
          dir: -1,
          speed: 0.8,
          color: '#f43f5e',
          accent: '#fecdd3',
          bubble: 'Fass nichts an, was dem Rat nicht gehört...',
          isGuard: true,
          action: 'mission',
        },
      ];
      s.stealSpots = [
        { id: 'bunker_safe_1', x: 710, y: OUTDOOR_GROUND_Y, label: 'Versteckter Nachtsafe', gold: 65, credits: 160 },
        { id: 'bunker_safe_2', x: 1030, y: OUTDOOR_GROUND_Y, label: 'Schwarzmarkt-Datenkern', gold: 90, credits: 210 },
      ];
    } else if (profile.activeQuarter === 'council') {
      s.npcs = COUNCIL_MEMBERS.map((m, idx) => ({
        id: `council_${idx}`,
        name: m.name,
        role: m.role,
        floor: 1,
        x: 340 + idx * 240,
        minX: 280 + idx * 200,
        maxX: 430 + idx * 220,
        dir: idx % 2 === 0 ? 1 : -1,
        speed: 0.28,
        color: '#a855f7',
        accent: '#f3e8ff',
        bubble: m.note,
        isCouncil: true,
        action: 'guild',
      }));
      s.stealSpots = [];
    } else {
      // 'portal'
      s.npcs = [
        {
          id: 'portal_keeper',
          name: 'Portal-Hüter Arion',
          role: 'Dimensions-Wächter',
          floor: 1,
          x: 470,
          minX: 350,
          maxX: 600,
          dir: 1,
          speed: 0.3,
          color: '#38bdf8',
          accent: '#e0f2fe',
          bubble: 'Hinter dem Riss warten 2. Sektion 1–5 mit Monster-Königen!',
          action: 'portal',
        },
      ];
      s.stealSpots = [
        { id: 'portal_crystal', x: 260, y: OUTDOOR_GROUND_Y, label: 'Äther-Splitter', gold: 80, credits: 200 },
      ];
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    profile.activeQuarter,
    profile.bossMood,
    profile.trainingCompleted,
    profile.isCaptured,
    profile.isBossOfGuild,
    profile.hasTeleportArmband,
    profile.guildWorkers,
    profile.currentSector,
    profile.dimension,
    profile.worldMode,
  ]);

  // Image cache
  const imgsRef = useRef<Record<string, HTMLImageElement>>({});
  useEffect(() => {
    const urls = [
      '/src/assets/images/hq_interior_bg_1798196728630.jpg',
      '/src/assets/images/council_chamber_bg_1798196728721.jpg',
      '/src/assets/images/dimension_portal_bg_1798196728322.jpg',
      '/src/assets/images/event_winter_city_1798189736453.jpg',
      '/src/assets/images/city_neon_backdrop_1798187606446.jpg',
      '/src/assets/images/city_colorful_backdrop_1798187606604.jpg',
      activeChar.portraitUrl,
    ];
    urls.forEach((url) => {
      if (!imgsRef.current[url]) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.src = url;
        imgsRef.current[url] = img;
      }
    });
  }, [activeChar.portraitUrl]);

  // Keyboard listeners (ignore while typing in speech input!)
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) {
        e.preventDefault();
      }
      const k = e.key.toLowerCase();
      keysRef.current.add(k);

      if (k === 'e' || k === 'enter') {
        triggerNearbyInteraction();
      }
      if (profile.activeQuarter === 'hq') {
        if (k === 'w' || k === 'arrowup') {
          callElevatorToFloor(Math.min(3, simRef.current.elevFloor + 1));
        }
        if (k === 's' || k === 'arrowdown') {
          callElevatorToFloor(Math.max(0, simRef.current.elevFloor - 1));
        }
      }
    };
    const onUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    profile.activeQuarter,
    profile.trainingCompleted,
    profile.isCaptured,
    profile.discoveredSecrets,
    profile.currentSector,
    stolenSpots,
  ]);

  const callElevatorToFloor = (targetFloorId: number) => {
    if (profile.activeQuarter !== 'hq') return;
    const s = simRef.current;
    const clamped = Math.max(0, Math.min(3, targetFloorId));
    const nearShaft = Math.abs(s.px - ELEV_X) < 75;
    if (nearShaft && Math.abs(s.elevY - FLOORS.find((f) => f.id === s.currentFloor)!.y) < 12) {
      s.inElevator = true;
    }
    if (s.elevTargetFloor !== clamped) {
      synth.playClick();
      s.elevTargetFloor = clamped;
    }
  };

  const teleportToFloor = (targetFloorId: number, x = ELEV_X - 85) => {
    const f = FLOORS.find((fl) => fl.id === targetFloorId);
    if (!f) return;
    synth.playMagic();
    const s = simRef.current;
    s.currentFloor = targetFloorId;
    s.elevFloor = targetFloorId;
    s.elevTargetFloor = targetFloorId;
    s.elevY = f.y;
    s.py = f.y;
    s.px = x;
    s.inElevator = false;
    setHudState((prev) => ({ ...prev, teleportOpen: false, floor: targetFloorId }));
  };

  const handleSpeakSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = speechInput.trim().slice(0, 140);
    if (!text) return;
    setSpeechInput('');

    const s = simRef.current;
    ownSpeechRef.current = { text, until: performance.now() + 6500 };

    // Physical acoustics for our own spoken voice!
    synth.speakWithAcoustics(text, 0.05, loudspeakerOn);

    // Send to Firestore so everyone in this quarter sees & hears it
    await sendWorldSpeechCloud(profile, profile.activeQuarter, s.currentFloor, s.px, text);

    // Reactive NPC response if standing near an NPC!
    const nearNpc = s.npcs.find(
      (n) =>
        (profile.activeQuarter !== 'hq' || n.floor === s.currentFloor) &&
        Math.abs(n.x - s.px) < 180
    );
    if (nearNpc) {
      const lower = text.toLowerCase();
      let reply = `Verstanden, ${profile.displayName}! Bleib wachsam.`;
      if (lower.includes('hallo') || lower.includes('hi')) {
        reply = `Hallo ${profile.displayName}! Wie läuft dein Einsatz?`;
      } else if (lower.includes('mission') || lower.includes('einsatz')) {
        reply = 'Klick auf mich oder das Taktik-Menü, um einen Einsatz zu starten!';
      } else if (lower.includes('geheim') || lower.includes('tresor')) {
        reply = 'Untersuche Wände & Regale genau mit [E] — manches ist gut getarnt.';
      } else if (lower.includes('clan') || lower.includes('gilde')) {
        reply = 'Öffne Gilde & Arenen, um neue Spieler aufzunehmen oder zu trainieren!';
      }
      nearNpc.bubble = reply;
      if (loudspeakerOn) {
        const distNorm = Math.min(1, Math.abs(nearNpc.x - s.px) / 700);
        setTimeout(() => synth.speakWithAcoustics(reply, distNorm, loudspeakerOn), 700);
      }
    }
  };

  const triggerNearbyInteraction = () => {
    const s = simRef.current;

    if (profile.activeQuarter === 'hq') {
      // Secret bookshelf passage in EG (x > 960)
      if (s.currentFloor === 1 && s.px > 960) {
        s.secretOpen = !s.secretOpen;
        synth.playGravityFlip();
        if (s.secretOpen && !profile.discoveredSecrets.includes('hq_bookshelf')) {
          onDiscoverSecret('hq_bookshelf', 180, 2);
        }
        setHudState((prev) => ({ ...prev, secretOpen: s.secretOpen }));
        return;
      }
      // Dimension Portal in UG (x > 950)
      if (s.currentFloor === 0 && s.px > 950) {
        if (profile.currentSector >= 20 || profile.dimension >= 2 || profile.isAdmin) {
          onEnterDimension2();
        } else {
          onOpenOverlay('map');
        }
        return;
      }
      // Secret basement vault in UG (x < 210)
      if (s.currentFloor === 0 && s.px < 210) {
        if (!profile.discoveredSecrets.includes('ug_gold_vault')) {
          synth.playGem();
          onDiscoverSecret('ug_gold_vault', 260, 1);
        } else {
          onOpenOverlay('shop');
        }
        return;
      }
    } else {
      // Outer Quarter HQ Return Shuttle Door (left edge x < 120)
      if (s.px < 120) {
        synth.playClick();
        onChangeQuarter('hq');
        return;
      }

      // Steal spots in Harbor / Bunker / Training / Portal
      for (const spot of s.stealSpots) {
        if (!stolenSpots.includes(spot.id) && Math.abs(spot.x - s.px) < 76) {
          synth.playSteal();
          setStolenSpots((prev) => [...prev, spot.id]);
          onStealLoot?.(spot.label, spot.credits, spot.gold);
          return;
        }
      }

      // Dimension Portal in Portal Quarter (x > 920)
      if (profile.activeQuarter === 'portal' && s.px > 900) {
        onEnterDimension2();
        return;
      }
    }

    // Nearby NPCs
    for (const npc of s.npcs) {
      const sameFloor = profile.activeQuarter !== 'hq' || npc.floor === s.currentFloor;
      if (sameFloor && Math.abs(npc.x - s.px) < 92) {
        synth.playClick();
        if (npc.action === 'boss') {
          if (profile.isCaptured) onStartEscapeMission();
          else onOpenOverlay('boss_dialog');
        } else if (npc.action === 'training') {
          if (!profile.trainingCompleted) onCompleteTraining();
          else onStartNextMission();
        } else if (npc.action === 'loadout') {
          onOpenOverlay('loadout');
        } else if (npc.action === 'guild') {
          onOpenOverlay('guild');
        } else if (npc.action === 'shop') {
          onOpenOverlay('shop');
        } else if (npc.action === 'auction') {
          onOpenOverlay('auction');
        } else if (npc.action === 'portal') {
          onEnterDimension2();
        } else if (npc.action === 'mission') {
          onStartNextMission();
        }
        return;
      }
    }
  };

  // Main 60fps animation loop
  useEffect(() => {
    let rafId = 0;
    let lastUiSync = 0;

    const tick = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const s = simRef.current;
      const moveLeft =
        keysRef.current.has('a') || keysRef.current.has('arrowleft') || touchMoveRef.current.left;
      const moveRight =
        keysRef.current.has('d') || keysRef.current.has('arrowright') || touchMoveRef.current.right;

      const speed = (profile.trainingCompleted ? 4.4 : 3.6) * activeChar.speedBonus;
      if (moveLeft && !moveRight) {
        s.pvx = -speed;
        s.facing = -1;
        s.walkPhase += 0.22;
      } else if (moveRight && !moveLeft) {
        s.pvx = speed;
        s.facing = 1;
        s.walkPhase += 0.22;
      } else {
        s.pvx *= 0.72;
        if (Math.abs(s.pvx) < 0.08) s.pvx = 0;
      }

      const maxX =
        profile.activeQuarter === 'hq' && s.currentFloor === 1 && s.secretOpen ? 1155 : 1090;
      s.px = Math.max(60, Math.min(maxX, s.px + s.pvx));

      if (profile.activeQuarter === 'hq') {
        const targetY = FLOORS.find((f) => f.id === s.elevTargetFloor)?.y ?? FLOORS[2].y;
        const elevSpeed = profile.hqStyle === 'cyber' || profile.hqStyle === 'royal' ? 4.2 : 2.8;
        if (Math.abs(s.elevY - targetY) > 1.5) {
          s.doorOpen = Math.max(0, s.doorOpen - 0.14);
          if (s.doorOpen < 0.15) {
            s.elevY += Math.sign(targetY - s.elevY) * Math.min(elevSpeed, Math.abs(targetY - s.elevY));
          }
          if (s.inElevator) {
            s.py = s.elevY;
            s.px = Math.max(ELEV_X - 24, Math.min(ELEV_X + 24, s.px));
          }
        } else {
          s.elevY = targetY;
          s.elevFloor = s.elevTargetFloor;
          s.doorOpen = Math.min(1, s.doorOpen + 0.09);
          if (s.inElevator) {
            s.currentFloor = s.elevFloor;
            s.py = targetY;
            if (Math.abs(s.px - ELEV_X) > 48) {
              s.inElevator = false;
            }
          }
        }
      } else {
        s.py = OUTDOOR_GROUND_Y;
      }

      // Pet follow
      const targetPetX = s.px - s.facing * 42;
      const targetPetY = s.py - 38 + Math.sin(now * 0.006) * 5;
      s.petX += (targetPetX - s.petX) * 0.08;
      s.petY += (targetPetY - s.petY) * 0.08;

      // NPC autonomous patrol
      for (const npc of s.npcs) {
        npc.x += npc.dir * npc.speed;
        if (npc.x <= npc.minX) npc.dir = 1;
        if (npc.x >= npc.maxX) npc.dir = -1;
      }

      // Real-time weather particle physics
      const wType = timeWeather.weather;
      if (wType === 'storm' && Math.random() < 0.004) {
        s.lightningAlpha = 0.45;
      } else {
        s.lightningAlpha *= 0.88;
      }
      for (const p of s.particles) {
        if (wType === 'rain' || wType === 'storm') {
          p.y += p.vy * 4.5;
          p.x -= 1.8;
        } else if (wType === 'snow') {
          p.y += p.vy * 0.8;
          p.x += Math.sin(now * 0.002 + p.r) * 0.6;
        } else if (wType === 'fog') {
          p.x += 0.5;
          p.y += Math.sin(now * 0.001 + p.r) * 0.15;
        } else {
          p.y += p.vy * 0.45;
          p.x += p.vx;
        }
        if (p.y > WORLD_H) {
          p.y = -8;
          p.x = Math.random() * WORLD_W;
        }
        if (p.x < 0) p.x = WORLD_W;
        if (p.x > WORLD_W) p.x = 0;
      }

      // === RENDER ===
      ctx.clearRect(0, 0, WORLD_W, WORLD_H);

      const bgUrl =
        profile.activeQuarter === 'council'
          ? '/src/assets/images/council_chamber_bg_1798196728721.jpg'
          : profile.activeQuarter === 'portal'
          ? '/src/assets/images/dimension_portal_bg_1798196728322.jpg'
          : quarter.bgUrl;
      const bgImg = imgsRef.current[bgUrl];
      if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
        ctx.drawImage(bgImg, 0, 0, WORLD_W, WORLD_H);
      } else {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      }

      // Real-time Clock Sky Tint (dawn/day/dusk/night)
      ctx.fillStyle = timeWeather.skyTint;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      // Night stars if outdoor at night
      if (timeWeather.timeOfDay === 'night' && profile.activeQuarter !== 'hq') {
        ctx.fillStyle = 'rgba(248, 250, 252, 0.7)';
        for (let i = 0; i < 24; i++) {
          const sx = (i * 197 + 40) % WORLD_W;
          const sy = (i * 83 + 25) % 240;
          ctx.fillRect(sx, sy, 2, 2);
        }
      }

      // Lightning flash during storm
      if (s.lightningAlpha > 0.02) {
        ctx.fillStyle = `rgba(224, 242, 254, ${s.lightningAlpha})`;
        ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      }

      // Architectural overlay tint inside HQ
      if (profile.activeQuarter === 'hq') {
        ctx.fillStyle = hqStyle.wallTint;
        ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      }

      let nearestPrompt: null | { label: string; kind: string; text: string } = null;

      if (profile.activeQuarter === 'hq') {
        // === HQ 4-STORY INTERIOR ===
        const buildingX = 40;
        const buildingW = WORLD_W - 80;
        ctx.strokeStyle = hqStyle.floorTrim;
        ctx.lineWidth = 3;
        ctx.strokeRect(buildingX, 22, buildingW, WORLD_H - 40);

        FLOORS.forEach((floor) => {
          ctx.fillStyle =
            floor.id === 0
              ? 'rgba(2, 6, 23, 0.80)'
              : profile.hqStyle === 'royal'
              ? 'rgba(41, 37, 36, 0.72)'
              : 'rgba(15, 23, 42, 0.68)';
          ctx.fillRect(buildingX + 2, floor.y - 134, buildingW - 4, 134);

          const slabGrad = ctx.createLinearGradient(0, floor.y, 0, floor.y + 18);
          slabGrad.addColorStop(0, hqStyle.floorTrim);
          slabGrad.addColorStop(0.25, '#1e293b');
          slabGrad.addColorStop(1, '#020617');
          ctx.fillStyle = slabGrad;
          ctx.fillRect(buildingX, floor.y, buildingW, 18);

          for (let lx = 120; lx < WORLD_W - 100; lx += 210) {
            if (Math.abs(lx - ELEV_X) < 70) continue;
            ctx.fillStyle = profile.hqStyle === 'royal' ? '#fbbf24' : '#e0f2fe';
            ctx.fillRect(lx, floor.y - 128, 56, 4);
          }

          ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
          ctx.font = '600 12px "JetBrains Mono", monospace';
          ctx.fillText(floor.label, 62, floor.y - 110);
        });

        // 2. OG Desk
        ctx.fillStyle = profile.hqStyle === 'royal' ? '#78350f' : '#334155';
        ctx.fillRect(860, FLOORS[0].y - 34, 150, 34);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(890, FLOORS[0].y - 54, 48, 20);

        // 1. OG Dummy & Rack
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(160, FLOORS[1].y - 90, 22, 90);
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(171, FLOORS[1].y - 60, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(960, FLOORS[1].y - 92, 110, 92);

        // EG Secret Bookcase (HIDDEN until discovered!)
        const bookDiscovered = profile.discoveredSecrets.includes('hq_bookshelf');
        const bookX = s.secretOpen ? 1138 : 1030;
        ctx.fillStyle = '#451a03';
        ctx.fillRect(1030, FLOORS[2].y - 108, 120, 108);
        if (s.secretOpen) {
          ctx.fillStyle = 'rgba(251,191,36,0.28)';
          ctx.fillRect(1030, FLOORS[2].y - 108, 110, 108);
          ctx.fillStyle = '#fef08a';
          ctx.font = 'bold 12px "Plus Jakarta Sans", sans-serif';
          ctx.fillText('GEHEIMRAUM', 1038, FLOORS[2].y - 62);
        } else {
          ctx.fillStyle = '#78350f';
          ctx.fillRect(bookX, FLOORS[2].y - 104, 72, 104);
          ctx.fillStyle = '#b45309';
          for (let row = 0; row < 4; row++) {
            ctx.fillRect(bookX + 8, FLOORS[2].y - 92 + row * 22, 56, 10);
          }
          // Only label it once discovered!
          if (bookDiscovered) {
            ctx.fillStyle = 'rgba(251,191,36,0.85)';
            ctx.font = 'bold 10px "JetBrains Mono", monospace';
            ctx.fillText('GEHEIMGANG [E]', bookX - 6, FLOORS[2].y - 110);
          }
        }

        // UG Secret Vault (HIDDEN behind stone crates until discovered!)
        const vaultDiscovered = profile.discoveredSecrets.includes('ug_gold_vault');
        if (vaultDiscovered) {
          ctx.fillStyle = '#1e293b';
          ctx.beginPath();
          ctx.arc(130, FLOORS[3].y - 52, 42, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 4;
          ctx.stroke();
          ctx.fillStyle = '#fbbf24';
          ctx.font = 'bold 11px "JetBrains Mono", monospace';
          ctx.fillText('TRESOR', 105, FLOORS[3].y - 48);
        } else {
          // Looks like ordinary storage masonry & crates
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(82, FLOORS[3].y - 84, 92, 84);
          ctx.fillStyle = '#334155';
          ctx.fillRect(92, FLOORS[3].y - 42, 34, 42);
          ctx.fillRect(132, FLOORS[3].y - 58, 36, 58);
        }

        // UG Dimension Portal
        const portalUnlocked =
          profile.currentSector >= 20 || profile.dimension >= 2 || profile.isAdmin;
        const pGrad = ctx.createRadialGradient(
          1040,
          FLOORS[3].y - 60,
          8,
          1040,
          FLOORS[3].y - 60,
          54
        );
        if (portalUnlocked) {
          pGrad.addColorStop(0, '#ffffff');
          pGrad.addColorStop(0.4, '#38bdf8');
          pGrad.addColorStop(0.8, '#a855f7');
          pGrad.addColorStop(1, 'rgba(0,0,0,0)');
        } else {
          pGrad.addColorStop(0, '#475569');
          pGrad.addColorStop(1, 'rgba(0,0,0,0)');
        }
        ctx.fillStyle = pGrad;
        ctx.beginPath();
        ctx.arc(1040, FLOORS[3].y - 60, 54, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = portalUnlocked ? '#e0f2fe' : '#94a3b8';
        ctx.font = 'bold 10px "JetBrains Mono", monospace';
        ctx.fillText(portalUnlocked ? '2. SEKTION 1' : 'PORTAL (SEK 20)', 992, FLOORS[3].y - 116);

        // Moving Glass Elevator
        ctx.fillStyle = 'rgba(2, 6, 23, 0.75)';
        ctx.fillRect(ELEV_X - ELEV_W / 2, 24, ELEV_W, WORLD_H - 42);
        ctx.strokeStyle = hqStyle.elevatorColor;
        ctx.lineWidth = 2;
        ctx.strokeRect(ELEV_X - ELEV_W / 2, 24, ELEV_W, WORLD_H - 42);

        ctx.strokeStyle = '#94a3b8';
        ctx.beginPath();
        ctx.moveTo(ELEV_X - 18, 24);
        ctx.lineTo(ELEV_X - 18, s.elevY - ELEV_H);
        ctx.moveTo(ELEV_X + 18, 24);
        ctx.lineTo(ELEV_X + 18, s.elevY - ELEV_H);
        ctx.stroke();

        const cabTop = s.elevY - ELEV_H;
        ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
        ctx.fillRect(ELEV_X - ELEV_W / 2 + 4, cabTop, ELEV_W - 8, ELEV_H);
        ctx.strokeStyle = hqStyle.elevatorColor;
        ctx.lineWidth = 3;
        ctx.strokeRect(ELEV_X - ELEV_W / 2 + 4, cabTop, ELEV_W - 8, ELEV_H);
        const doorW = ((ELEV_W - 14) / 2) * (1 - s.doorOpen * 0.85);
        ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.fillRect(ELEV_X - ELEV_W / 2 + 6, cabTop + 10, doorW, ELEV_H - 12);
        ctx.fillRect(ELEV_X + ELEV_W / 2 - 6 - doorW, cabTop + 10, doorW, ELEV_H - 12);

        // Subtle secret discovery prompts ONLY when literally right next to them!
        if (s.currentFloor === 1 && s.px > 965) {
          nearestPrompt = {
            label: bookDiscovered ? 'Geheimer Gang' : 'Altes Bücherregal',
            kind: 'secret',
            text: s.secretOpen
              ? 'Geheimgang schließen [E]'
              : bookDiscovered
              ? 'Geheimgang öffnen [E]'
              : 'Bücherregal untersuchen [E]',
          };
        } else if (s.currentFloor === 0 && s.px > 950) {
          nearestPrompt = {
            label: 'Dimensions-Portal',
            kind: 'portal',
            text: portalUnlocked ? 'Zu 2. Sektion 1 reisen [E]' : 'Portal-Status ansehen [E]',
          };
        } else if (s.currentFloor === 0 && s.px < 200) {
          nearestPrompt = {
            label: vaultDiscovered ? 'Gold-Tresor' : 'Kellerwand',
            kind: 'vault',
            text: vaultDiscovered ? 'Shop öffnen [E]' : 'Mauerwerk prüfen [E]',
          };
        }
      } else {
        // === WALKABLE OUTER QUARTERS (Harbor, Training, Bunker, Council, Portal) ===
        // Ground & Architectural Horizon
        const gGrad = ctx.createLinearGradient(0, OUTDOOR_GROUND_Y, 0, WORLD_H);
        gGrad.addColorStop(0, '#334155');
        gGrad.addColorStop(0.15, '#1e293b');
        gGrad.addColorStop(1, '#020617');
        ctx.fillStyle = gGrad;
        ctx.fillRect(0, OUTDOOR_GROUND_Y, WORLD_W, WORLD_H - OUTDOOR_GROUND_Y);

        ctx.strokeStyle = season.accentColor;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, OUTDOOR_GROUND_Y);
        ctx.lineTo(WORLD_W, OUTDOOR_GROUND_Y);
        ctx.stroke();

        // Quarter-specific props
        if (profile.activeQuarter === 'harbor') {
          // Harbor Crane & Containers
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(740, OUTDOOR_GROUND_Y);
          ctx.lineTo(740, 210);
          ctx.lineTo(960, 210);
          ctx.stroke();
          ctx.fillStyle = '#0f766e';
          ctx.fillRect(360, OUTDOOR_GROUND_Y - 78, 130, 78);
          ctx.fillStyle = '#1d4ed8';
          ctx.fillRect(790, OUTDOOR_GROUND_Y - 82, 145, 82);
        } else if (profile.activeQuarter === 'bunker') {
          // Neon Shadow Market Stalls
          ctx.fillStyle = 'rgba(88, 28, 135, 0.55)';
          ctx.fillRect(340, OUTDOOR_GROUND_Y - 120, 210, 120);
          ctx.strokeStyle = '#c084fc';
          ctx.lineWidth = 2;
          ctx.strokeRect(340, OUTDOOR_GROUND_Y - 120, 210, 120);
          ctx.fillStyle = '#f5d0fe';
          ctx.font = 'bold 12px "JetBrains Mono", monospace';
          ctx.fillText('SCHATTEN-AUKTIONSHAUS', 355, OUTDOOR_GROUND_Y - 96);
        } else if (profile.activeQuarter === 'training') {
          ctx.fillStyle = '#065f46';
          ctx.fillRect(580, OUTDOOR_GROUND_Y - 96, 28, 96);
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(594, OUTDOOR_GROUND_Y - 74, 22, 0, Math.PI * 2);
          ctx.fill();
        } else if (profile.activeQuarter === 'portal') {
          const pGrad = ctx.createRadialGradient(1020, OUTDOOR_GROUND_Y - 120, 12, 1020, OUTDOOR_GROUND_Y - 120, 96);
          pGrad.addColorStop(0, '#ffffff');
          pGrad.addColorStop(0.4, '#38bdf8');
          pGrad.addColorStop(0.85, '#7e22ce');
          pGrad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = pGrad;
          ctx.beginPath();
          ctx.arc(1020, OUTDOOR_GROUND_Y - 120, 96, 0, Math.PI * 2);
          ctx.fill();
        }

        // HQ Return Gate on the left
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(36, OUTDOOR_GROUND_Y - 118, 72, 118);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 3;
        ctx.strokeRect(36, OUTDOOR_GROUND_Y - 118, 72, 118);
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 10px "JetBrains Mono", monospace';
        ctx.fillText('ZUM HQ [E]', 40, OUTDOOR_GROUND_Y - 126);

        if (s.px < 120) {
          nearestPrompt = {
            label: 'HQ-Rückkehr',
            kind: 'hq',
            text: 'Zurück zum Hauptquartier [E]',
          };
        }

        // Steal Spots
        for (const spot of s.stealSpots) {
          const stolen = stolenSpots.includes(spot.id);
          ctx.fillStyle = stolen ? '#334155' : '#b45309';
          ctx.fillRect(spot.x - 22, spot.y - 38, 44, 38);
          ctx.strokeStyle = stolen ? '#475569' : '#fbbf24';
          ctx.lineWidth = 2;
          ctx.strokeRect(spot.x - 22, spot.y - 38, 44, 38);

          if (!stolen) {
            ctx.fillStyle = '#fef08a';
            ctx.font = 'bold 10px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText('BEUTE', spot.x, spot.y - 46);
            ctx.textAlign = 'left';
            if (!nearestPrompt && Math.abs(spot.x - s.px) < 76) {
              nearestPrompt = {
                label: spot.label,
                kind: 'secret',
                text: `${spot.label} stehlen [E]`,
              };
            }
          }
        }
      }

      // === DRAW WEATHER PARTICLES OVER SCENE ===
      if (wType === 'rain' || wType === 'storm') {
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
        ctx.lineWidth = 1.5;
        for (const p of s.particles) {
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - 4, p.y + 12);
          ctx.stroke();
        }
      } else if (wType === 'fog') {
        ctx.fillStyle = 'rgba(203, 213, 225, 0.14)';
        for (let i = 0; i < 6; i++) {
          const fx = ((now * 0.02 + i * 240) % (WORLD_W + 300)) - 150;
          ctx.beginPath();
          ctx.ellipse(fx, 180 + i * 85, 220, 46, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.fillStyle = season.particleColor;
        for (const p of s.particles) {
          ctx.globalAlpha = wType === 'snow' ? 0.8 : 0.35;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      // === DRAW LIVING NPCs ===
      for (const npc of s.npcs) {
        const ny =
          profile.activeQuarter === 'hq'
            ? FLOORS.find((f) => f.id === npc.floor)?.y ?? FLOORS[2].y
            : OUTDOOR_GROUND_Y;
        const sameFloor = profile.activeQuarter !== 'hq' || npc.floor === s.currentFloor;
        const dist = sameFloor ? Math.abs(npc.x - s.px) : 999;

        // Guard flashlight vision cone
        if (npc.isGuard) {
          ctx.fillStyle = 'rgba(239, 68, 68, 0.18)';
          ctx.beginPath();
          ctx.moveTo(npc.x, ny - 38);
          ctx.lineTo(npc.x + npc.dir * 130, ny - 65);
          ctx.lineTo(npc.x + npc.dir * 130, ny);
          ctx.closePath();
          ctx.fill();
        }

        ctx.fillStyle = npc.color;
        ctx.fillRect(npc.x - 13, ny - 46, 26, 36);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(npc.x - 11, ny - 10, 8, 10);
        ctx.fillRect(npc.x + 3, ny - 10, 8, 10);
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(npc.x, ny - 56, 12, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = npc.isBoss ? '#fbbf24' : '#e2e8f0';
        ctx.font = 'bold 11px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(npc.name, npc.x, ny - 75);

        if (dist < 145 || (npc.isBoss && s.currentFloor === 3)) {
          const text = npc.bubble;
          ctx.font = '500 11px "Plus Jakarta Sans", sans-serif';
          const tw = Math.min(280, ctx.measureText(text).width + 20);
          const bx = Math.max(55, Math.min(WORLD_W - 55 - tw, npc.x - tw / 2));
          const by = ny - 118;

          ctx.fillStyle = '#f8fafc';
          ctx.strokeStyle = npc.color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(bx, by, tw, 30, 8);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#0f172a';
          ctx.fillText(text, bx + tw / 2, by + 19, tw - 14);
        }

        if (!nearestPrompt && dist < 92) {
          nearestPrompt = {
            label: npc.name,
            kind: npc.action || 'info',
            text:
              npc.action === 'boss'
                ? 'Mit Chef sprechen [E]'
                : npc.action === 'training'
                ? profile.trainingCompleted
                  ? 'Einsatz starten [E]'
                  : 'Training abschließen [E]'
                : npc.action === 'loadout'
                ? 'Spind öffnen [E]'
                : npc.action === 'shop'
                ? 'Shop öffnen [E]'
                : npc.action === 'auction'
                ? 'Auktionshaus öffnen [E]'
                : npc.action === 'mission'
                ? 'Schleich-Einsatz starten [E]'
                : 'Gilde & Arenen [E]',
          };
        }
      }
      ctx.textAlign = 'left';

      // === DRAW REMOTE LIVE SPEECH BUBBLES (from Firestore speakers) ===
      for (const sp of worldBubbles) {
        if (sp.uid === auth.currentUser?.uid) continue;
        const sy =
          profile.activeQuarter === 'hq'
            ? FLOORS.find((f) => f.id === sp.floor)?.y ?? FLOORS[2].y
            : OUTDOOR_GROUND_Y;
        // Draw remote speaker silhouette + live speech bubble
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(sp.x - 10, sy - 42, 20, 32);
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(sp.x, sy - 50, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '500 11px "Plus Jakarta Sans", sans-serif';
        const tw = Math.min(250, ctx.measureText(sp.text).width + 20);
        const bx = Math.max(55, Math.min(WORLD_W - 55 - tw, sp.x - tw / 2));
        const by = sy - 108;
        ctx.fillStyle = '#ecfeff';
        ctx.strokeStyle = '#06b6d4';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(bx, by, tw, 28, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#083344';
        ctx.textAlign = 'center';
        ctx.fillText(`${sp.senderName}: ${sp.text}`, bx + tw / 2, by + 18, tw - 12);
        ctx.textAlign = 'left';
      }

      // === DRAW PLAYER & OWN LIVE SPEECH BUBBLE ===
      const legSwing = Math.sin(s.walkPhase) * 5;
      ctx.fillStyle = activeChar.colorPrimary;
      ctx.fillRect(s.px - 13, s.py - 46, 26, 36);
      if (profile.hasTeleportArmband) {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(s.px + (s.facing > 0 ? 9 : -15), s.py - 30, 6, 5);
      }
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(s.px - 10 + legSwing * 0.4, s.py - 10, 8, 10);
      ctx.fillRect(s.px + 2 - legSwing * 0.4, s.py - 10, 8, 10);
      ctx.fillStyle = activeChar.colorAccent;
      ctx.beginPath();
      ctx.arc(s.px, s.py - 56, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(profile.isAdmin ? 'Admin' : profile.displayName, s.px, s.py - 74);

      if (ownSpeechRef.current && now < ownSpeechRef.current.until) {
        const text = ownSpeechRef.current.text;
        ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
        const tw = Math.min(280, ctx.measureText(text).width + 22);
        const bx = Math.max(55, Math.min(WORLD_W - 55 - tw, s.px - tw / 2));
        const by = s.py - 122;
        ctx.fillStyle = '#fefce8';
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(bx, by, tw, 30, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#451a03';
        ctx.fillText(text, bx + tw / 2, by + 19, tw - 14);
      }

      if (activePet) {
        ctx.fillStyle = activePet.color;
        ctx.beginPath();
        ctx.arc(s.petX, s.petY, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 9px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(activePet.name.split(' ')[0], s.petX, s.petY - 14);
      }
      ctx.textAlign = 'left';

      // === DIRECTIONAL WAYPOINT ARROW ===
      let targetObj: { x: number; y: number; text: string } | null = null;
      if (profile.isCaptured && profile.activeQuarter === 'hq') {
        targetObj = { x: 910, y: FLOORS[0].y - 80, text: 'AUSBRUCH!' };
      } else if (!profile.trainingCompleted && profile.activeQuarter === 'hq') {
        if (s.currentFloor === 1)
          targetObj = { x: ELEV_X, y: FLOORS[2].y - 80, text: 'Aufzug -> 1. OG' };
        else if (s.currentFloor === 2)
          targetObj = { x: 260, y: FLOORS[1].y - 90, text: 'Training!' };
      } else if (profile.activeQuarter !== 'hq') {
        targetObj = { x: 72, y: OUTDOOR_GROUND_Y - 80, text: 'Pfeil zum HQ' };
      }

      if (targetObj) {
        const dx = targetObj.x - s.px;
        const dy = targetObj.y - (s.py - 40);
        const angle = Math.atan2(dy, dx);
        const arrowX = s.px + Math.cos(angle) * 58;
        const arrowY = s.py - 45 + Math.sin(angle) * 44;

        ctx.save();
        ctx.translate(arrowX, arrowY);
        ctx.rotate(angle);
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.moveTo(14, 0);
        ctx.lineTo(-8, -8);
        ctx.lineTo(-4, 0);
        ctx.lineTo(-8, 8);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(targetObj.text, arrowX, arrowY - 12);
        ctx.textAlign = 'left';
      }

      if (now - lastUiSync > 120) {
        lastUiSync = now;
        setHudState((prev) => ({
          ...prev,
          floor: s.currentFloor,
          elevFloor: s.elevFloor,
          nearbyPrompt: nearestPrompt,
          secretOpen: s.secretOpen,
        }));
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [activeChar, activePet, hqStyle, profile, quarter, season, stolenSpots, timeWeather, worldBubbles]);

  return (
    <div className="relative w-full h-[calc(100vh-4rem)] bg-slate-950 overflow-hidden select-none">
      <canvas
        ref={canvasRef}
        width={WORLD_W}
        height={WORLD_H}
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const cx = ((e.clientX - rect.left) / rect.width) * WORLD_W;
          const cy = ((e.clientY - rect.top) / rect.height) * WORLD_H;
          if (profile.activeQuarter === 'hq' && Math.abs(cx - ELEV_X) < 55) {
            const closestFloor = FLOORS.reduce((best, fl) =>
              Math.abs(fl.y - 60 - cy) < Math.abs(best.y - 60 - cy) ? fl : best
            );
            callElevatorToFloor(closestFloor.id);
          } else {
            const clickedNpc = simRef.current.npcs.find((n) => {
              const fy =
                profile.activeQuarter === 'hq'
                  ? FLOORS.find((f) => f.id === n.floor)?.y || 0
                  : OUTDOOR_GROUND_Y;
              return Math.abs(n.x - cx) < 52 && Math.abs(fy - 45 - cy) < 60;
            });
            if (clickedNpc) {
              if (clickedNpc.action === 'boss') {
                if (profile.isCaptured) onStartEscapeMission();
                else onOpenOverlay('boss_dialog');
              } else if (clickedNpc.action === 'training') {
                if (!profile.trainingCompleted) onCompleteTraining();
                else onStartNextMission();
              } else if (clickedNpc.action === 'loadout') {
                onOpenOverlay('loadout');
              } else if (clickedNpc.action === 'guild') {
                onOpenOverlay('guild');
              } else if (clickedNpc.action === 'shop') {
                onOpenOverlay('shop');
              } else if (clickedNpc.action === 'auction') {
                onOpenOverlay('auction');
              } else if (clickedNpc.action === 'portal') {
                onEnterDimension2();
              } else if (clickedNpc.action === 'mission') {
                onStartNextMission();
              }
            }
          }
        }}
        className="w-full h-full object-contain cursor-pointer"
      />

      {/* Top-Left World HUD with Clock & Weather */}
      <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2 bg-slate-950/82 backdrop-blur-md border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-100">
        <span className="font-semibold text-white flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-indigo-400" />
          {quarter.name}
        </span>
        <span className="text-slate-600">·</span>
        <span className="font-mono text-amber-400 flex items-center gap-1 tabular-nums">
          <Coins className="w-3.5 h-3.5" /> {profile.gold} Gold
        </span>
        <span className="text-slate-600">·</span>
        <span className="font-mono text-sky-300 tabular-nums">{profile.credits} Cr</span>
        <span className="text-slate-600">·</span>
        <span className="font-mono text-pink-400 flex items-center gap-1 tabular-nums">
          <Gem className="w-3.5 h-3.5" /> {profile.gems}
        </span>
        <span className="text-slate-600 hidden md:inline">·</span>
        <span className="hidden md:flex items-center gap-1 text-slate-300 font-mono tabular-nums">
          <Clock className="w-3.5 h-3.5 text-sky-400" />
          {timeWeather.timeStr} ({timeWeather.timeLabel})
        </span>
        <span className="hidden lg:flex items-center gap-1 text-slate-300">
          {timeWeather.weather === 'snow' ? (
            <Snowflake className="w-3.5 h-3.5 text-sky-300" />
          ) : timeWeather.weather === 'rain' || timeWeather.weather === 'storm' ? (
            <CloudRain className="w-3.5 h-3.5 text-sky-400" />
          ) : timeWeather.weather === 'fog' ? (
            <CloudFog className="w-3.5 h-3.5 text-slate-400" />
          ) : (
            <Sun className="w-3.5 h-3.5 text-amber-300" />
          )}
          {timeWeather.weatherLabel} · {currentRank.title}
        </span>
      </div>

      {/* Top-Right Elevator, HQ Return & Auction Shortcut */}
      <div className="absolute top-3 right-3 flex items-center gap-2">
        <button
          onClick={() => {
            synth.playClick();
            onOpenOverlay('auction');
          }}
          className="px-3 py-2 rounded-xl bg-slate-950/85 hover:bg-slate-800 border border-amber-500/40 text-amber-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          title="Auktionshaus für seltene Ausrüstung"
        >
          <Gavel className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Auktionshaus</span>
        </button>

        {profile.activeQuarter !== 'hq' && (
          <button
            onClick={() => {
              synth.playClick();
              onChangeQuarter('hq');
            }}
            className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-md"
          >
            <Compass className="w-3.5 h-3.5" /> Pfeil zum HQ
          </button>
        )}

        {profile.activeQuarter === 'hq' && (
          <div className="flex items-center gap-1 bg-slate-950/85 backdrop-blur-md border border-slate-700/80 rounded-xl p-1">
            <span className="px-1.5 text-[10px] font-mono text-slate-400 hidden sm:inline">
              Aufzug:
            </span>
            {[3, 2, 1, 0].map((fid) => (
              <button
                key={fid}
                onClick={() => callElevatorToFloor(fid)}
                className={`px-2 py-1 rounded-lg text-xs font-mono font-semibold cursor-pointer ${
                  hudState.elevFloor === fid
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                {fid === 0 ? 'UG' : fid === 1 ? 'EG' : `${fid - 1}.OG`}
              </button>
            ))}
          </div>
        )}

        {profile.hasTeleportArmband && profile.activeQuarter === 'hq' && (
          <button
            onClick={() => setHudState((prev) => ({ ...prev, teleportOpen: !prev.teleportOpen }))}
            className="px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-md"
          >
            <Sparkles className="w-3.5 h-3.5" /> Teleport
          </button>
        )}
      </div>

      {hudState.teleportOpen && (
        <div className="absolute top-14 right-3 w-56 bg-slate-900/95 border border-sky-500/60 rounded-xl p-3 space-y-1.5 shadow-2xl z-20">
          <div className="text-[11px] font-mono text-sky-300 font-semibold pb-1 border-b border-slate-800">
            Teleport-Armband aktiv
          </div>
          {FLOORS.map((f) => (
            <button
              key={f.id}
              onClick={() => teleportToFloor(f.id, f.id === 3 ? 820 : f.id === 2 ? 320 : 280)}
              className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-sky-600/30 cursor-pointer"
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      {profile.isCaptured && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 bg-rose-950/95 border border-rose-500 px-5 py-3 rounded-xl flex items-center gap-3 shadow-2xl z-20">
          <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
          <div className="text-xs text-white">
            <strong>Gefangen!</strong> Kael hat das HQ gestürmt.
          </div>
          <button
            onClick={onStartEscapeMission}
            className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-lg cursor-pointer whitespace-nowrap"
          >
            Ausbruch starten
          </button>
        </div>
      )}

      {hudState.nearbyPrompt && (
        <button
          onClick={triggerNearbyInteraction}
          className="absolute bottom-16 left-1/2 -translate-x-1/2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 shadow-2xl border border-indigo-300/60 cursor-pointer z-20"
        >
          {hudState.nearbyPrompt.kind === 'boss' ? (
            <MessageSquare className="w-4 h-4" />
          ) : hudState.nearbyPrompt.kind === 'secret' ? (
            <KeyRound className="w-4 h-4" />
          ) : hudState.nearbyPrompt.kind === 'loadout' ? (
            <Shield className="w-4 h-4" />
          ) : hudState.nearbyPrompt.kind === 'training' ? (
            <Crosshair className="w-4 h-4" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          <span>{hudState.nearbyPrompt.text}</span>
        </button>
      )}

      {/* Live Custom Speech Bubble Input + Physical Loudspeaker Toggle */}
      <form
        onSubmit={handleSpeakSubmit}
        className="absolute bottom-3 right-3 flex items-center gap-1.5 bg-slate-950/90 backdrop-blur-md border border-slate-700/80 rounded-xl p-1.5 shadow-xl z-20"
      >
        <button
          type="button"
          onClick={() => setLoudspeakerOn((v) => !v)}
          className={`p-2 rounded-lg cursor-pointer transition-colors ${
            loudspeakerOn
              ? 'bg-emerald-600/25 text-emerald-300'
              : 'bg-slate-800 text-slate-500'
          }`}
          title={
            loudspeakerOn
              ? 'Akustik-Lautsprecher AN (Entfernungs-Physik aktiv)'
              : 'Akustik-Lautsprecher AUS'
          }
        >
          {loudspeakerOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>
        <input
          type="text"
          value={speechInput}
          onChange={(e) => setSpeechInput(e.target.value)}
          maxLength={140}
          placeholder="Eigene Sprechblase eingeben..."
          className="w-44 sm:w-56 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-indigo-500"
        />
        <button
          type="submit"
          className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
          title="Sprechen"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>

      {/* Compact PC Controls Hint */}
      {profile.preferredDevice === 'pc' && (
        <div className="hidden md:flex absolute bottom-3 left-3 bg-slate-950/75 border border-slate-800 rounded-lg px-3 py-1.5 text-[11px] font-mono text-slate-300 gap-3">
          <span>A/D: Laufen</span>
          {profile.activeQuarter === 'hq' && <span>W/S: Aufzug</span>}
          <span>E: Interagieren / Untersuchen</span>
        </div>
      )}

      {/* Mobile Touch Controls */}
      {profile.preferredDevice === 'mobile' && (
        <div className="absolute bottom-16 left-3 right-3 flex items-center justify-between pointer-events-none z-10">
          <div className="flex gap-2 pointer-events-auto">
            <button
              onTouchStart={() => (touchMoveRef.current.left = true)}
              onTouchEnd={() => (touchMoveRef.current.left = false)}
              onMouseDown={() => (touchMoveRef.current.left = true)}
              onMouseUp={() => (touchMoveRef.current.left = false)}
              className="w-12 h-12 rounded-xl bg-slate-900/85 border border-slate-600 text-white flex items-center justify-center"
              aria-label="Links"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <button
              onTouchStart={() => (touchMoveRef.current.right = true)}
              onTouchEnd={() => (touchMoveRef.current.right = false)}
              onMouseDown={() => (touchMoveRef.current.right = true)}
              onMouseUp={() => (touchMoveRef.current.right = false)}
              className="w-12 h-12 rounded-xl bg-slate-900/85 border border-slate-600 text-white flex items-center justify-center"
              aria-label="Rechts"
            >
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
          {profile.activeQuarter === 'hq' && (
            <div className="flex gap-2 pointer-events-auto">
              <button
                onClick={() => callElevatorToFloor(Math.min(3, simRef.current.elevFloor + 1))}
                className="w-12 h-12 rounded-xl bg-slate-900/85 border border-slate-600 text-white flex items-center justify-center"
                aria-label="Aufzug hoch"
              >
                <ArrowUp className="w-5 h-5" />
              </button>
              <button
                onClick={() => callElevatorToFloor(Math.max(0, simRef.current.elevFloor - 1))}
                className="w-12 h-12 rounded-xl bg-slate-900/85 border border-slate-600 text-white flex items-center justify-center"
                aria-label="Aufzug runter"
              >
                <ArrowDown className="w-5 h-5" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
