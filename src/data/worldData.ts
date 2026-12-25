/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type {
  AgentProfile,
  AuctionListing,
  HQStyleId,
  MissionDef,
  MonsterBossDef,
  QuarterDef,
  SeasonConfig,
  SeasonId,
  StoryChapterDef,
  TimeOfDayId,
  WeatherId,
} from '../types/game';
import { MISSIONS, AGENT_RANKS } from './missions';

export function getRealSeasonId(monthIndex = new Date().getMonth()): SeasonId {
  if (monthIndex === 11 || monthIndex <= 1) return 'winter';
  if (monthIndex >= 2 && monthIndex <= 4) return 'spring';
  if (monthIndex >= 5 && monthIndex <= 7) return 'summer';
  return 'autumn';
}

export function getRealTimeAndWeather(seasonId: SeasonId): {
  hour: number;
  timeStr: string;
  timeOfDay: TimeOfDayId;
  timeLabel: string;
  weather: WeatherId;
  weatherLabel: string;
  skyTint: string;
} {
  const now = new Date();
  const hour = now.getHours();
  const min = String(now.getMinutes()).padStart(2, '0');
  const timeStr = `${String(hour).padStart(2, '0')}:${min}`;

  let timeOfDay: TimeOfDayId = 'day';
  let timeLabel = 'Tag';
  let skyTint = 'rgba(15, 23, 42, 0.25)';

  if (hour >= 5 && hour < 8) {
    timeOfDay = 'dawn';
    timeLabel = 'Morgenrot';
    skyTint = 'rgba(124, 45, 18, 0.35)';
  } else if (hour >= 8 && hour < 17) {
    timeOfDay = 'day';
    timeLabel = 'Tag';
    skyTint = 'rgba(14, 116, 144, 0.18)';
  } else if (hour >= 17 && hour < 20) {
    timeOfDay = 'dusk';
    timeLabel = 'Abenddämmerung';
    skyTint = 'rgba(88, 28, 135, 0.40)';
  } else {
    timeOfDay = 'night';
    timeLabel = 'Nacht';
    skyTint = 'rgba(2, 6, 23, 0.68)';
  }

  // Deterministic yet changing weather based on 15-minute slot + season
  const slot = Math.floor(now.getMinutes() / 15) + hour;
  let weather: WeatherId = 'clear';
  let weatherLabel = 'Klar';

  if (seasonId === 'winter') {
    weather = slot % 3 === 0 ? 'clear' : 'snow';
    weatherLabel = weather === 'snow' ? 'Schneefall' : 'Frostig & Klar';
  } else if (seasonId === 'autumn') {
    weather = slot % 3 === 0 ? 'fog' : slot % 3 === 1 ? 'rain' : 'clear';
    weatherLabel = weather === 'fog' ? 'Dichter Nebel' : weather === 'rain' ? 'Herbstregen' : 'Windig';
  } else if (seasonId === 'spring') {
    weather = slot % 4 === 0 ? 'rain' : 'clear';
    weatherLabel = weather === 'rain' ? 'Frühlingsregen' : 'Mild & Klar';
  } else {
    weather = slot % 5 === 0 ? 'storm' : slot % 5 === 2 ? 'rain' : 'clear';
    weatherLabel =
      weather === 'storm' ? 'Sommergewitter' : weather === 'rain' ? 'Sommerregen' : 'Sonnig';
  }

  return { hour, timeStr, timeOfDay, timeLabel, weather, weatherLabel, skyTint };
}

export const SEASONS: Record<SeasonId, SeasonConfig> = {
  winter: {
    id: 'winter',
    name: 'Winter',
    eventTitle: 'Frost-Metropole: Tannenbaum-Jagd',
    collectiblePlural: 'Tannenbäume',
    collectibleSingular: 'Tannenbaum',
    description:
      'Nur im Winter aktiv: Sammle versteckte Tannenbäume in verschneiten Sektoren und sichere dir exklusive Frost-Belohnungen.',
    accentColor: '#10b981',
    particleColor: '#e0f2fe',
    bannerUrl: '/src/assets/images/event_winter_city_1798189736453.jpg',
  },
  spring: {
    id: 'spring',
    name: 'Frühling',
    eventTitle: 'Blüten-Infiltration: Kirschblüten-Fest',
    collectiblePlural: 'Kirschblüten',
    collectibleSingular: 'Kirschblüte',
    description:
      'Nur im Frühling aktiv: Die Metropole blüht auf. Sammle seltene Kirschblüten-Kapseln auf den Dächern und in Geheimräumen.',
    accentColor: '#ec4899',
    particleColor: '#fbcfe8',
    bannerUrl: '/src/assets/images/city_colorful_backdrop_1798187606604.jpg',
  },
  summer: {
    id: 'summer',
    name: 'Sommer',
    eventTitle: 'Sommer-Festival: Sonnenkerne',
    collectiblePlural: 'Sonnenkerne',
    collectibleSingular: 'Sonnenkern',
    description:
      'Kein Winter-Event im Sommer! Sammle strahlende Sonnenkerne in den Hafen- und Rooftop-Einsätzen für starke Sommer-Boni.',
    accentColor: '#f59e0b',
    particleColor: '#fde68a',
    bannerUrl: '/src/assets/images/city_colorful_backdrop_1798187606604.jpg',
  },
  autumn: {
    id: 'autumn',
    name: 'Herbst',
    eventTitle: 'Nebel-Operation: Goldene Blätter',
    collectiblePlural: 'Goldene Blätter',
    collectibleSingular: 'Goldenes Blatt',
    description:
      'Nur im Herbst aktiv: Schleiche durch den Nebel der Metropole und finde goldene Herbst-Siegel für deinen Rang.',
    accentColor: '#ea580c',
    particleColor: '#fed7aa',
    bannerUrl: '/src/assets/images/hq_interior_bg_1798196728630.jpg',
  },
};

export const HQ_STYLES: {
  id: HQStyleId;
  name: string;
  costGold: number;
  description: string;
  wallTint: string;
  floorTrim: string;
  elevatorColor: string;
  passiveBonus: number;
}[] = [
  {
    id: 'basic',
    name: 'Rohbau & Basis',
    costGold: 0,
    description: 'Einfache Beton- & Holzebenen. Hier startest du als junger Neuling.',
    wallTint: 'rgba(15, 23, 42, 0.72)',
    floorTrim: '#64748b',
    elevatorColor: '#94a3b8',
    passiveBonus: 1.0,
  },
  {
    id: 'steel',
    name: 'Taktik-Stahl',
    costGold: 450,
    description: 'Verstärkte Stahlträger, gedämpfte Beleuchtung und schnellere Aufzüge.',
    wallTint: 'rgba(15, 23, 42, 0.65)',
    floorTrim: '#38bdf8',
    elevatorColor: '#60a5fa',
    passiveBonus: 1.25,
  },
  {
    id: 'cyber',
    name: 'Cyber-Zitadelle',
    costGold: 1100,
    description: 'Leuchtende Glasfronten, holografische Konsolen und Sicherheitslaser.',
    wallTint: 'rgba(17, 24, 39, 0.60)',
    floorTrim: '#a855f7',
    elevatorColor: '#c084fc',
    passiveBonus: 1.6,
  },
  {
    id: 'royal',
    name: 'Prunkvoll (Gold & Marmor)',
    costGold: 2400,
    description: 'Goldverzierter Marmor, Kronleuchter, VIP-Aufzug — eines Chefs würdig!',
    wallTint: 'rgba(28, 25, 23, 0.56)',
    floorTrim: '#f59e0b',
    elevatorColor: '#fbbf24',
    passiveBonus: 2.2,
  },
];

export const QUARTERS: QuarterDef[] = [
  {
    id: 'hq',
    name: 'Hauptquartier',
    subtitle: '4 Ebenen + verborgene Geheimräume',
    xPercent: 48,
    yPercent: 48,
    bgUrl: '/src/assets/images/hq_interior_bg_1798196728630.jpg',
    description: 'Dein Zuhause mit fahrendem Aufzug, Büro von Direktor Vance und geheimen Gängen.',
  },
  {
    id: 'training',
    name: 'Schatten-Trainingslager',
    subtitle: 'Begehbares Außen-Gelände',
    xPercent: 22,
    yPercent: 64,
    bgUrl: '/src/assets/images/hq_interior_bg_1798196728630.jpg',
    description: 'Draußen im Hof lernst du Schleichen, Zielscheiben treffen & Kisten stehlen.',
  },
  {
    id: 'harbor',
    name: 'Hafen-Depot (Außen-Pier)',
    subtitle: 'Frachtkräne, Diebstahl & Schmuggel',
    xPercent: 76,
    yPercent: 66,
    bgUrl: '/src/assets/images/city_neon_backdrop_1798187606446.jpg',
    description: 'Begehbares Hafenviertel: Schleiche an Wachen vorbei und stiehl geheime Fracht.',
  },
  {
    id: 'council',
    name: 'Rats-Zitadelle',
    subtitle: 'Sitz des Hohen Rates',
    xPercent: 50,
    yPercent: 18,
    bgUrl: '/src/assets/images/council_chamber_bg_1798196728721.jpg',
    description: 'Über Direktor Vance wacht der Hohe Rat. Verleiht ab Rang 3 das Teleport-Armband.',
  },
  {
    id: 'bunker',
    name: 'Schatten-Basar & Geheim-Bunker',
    subtitle: 'Schwarzmarkt & Eigenes Quartier (Ab Sektion 3)',
    xPercent: 20,
    yPercent: 28,
    bgUrl: '/src/assets/images/city_neon_backdrop_1798187606446.jpg',
    minSector: 3,
    description: 'Begehbare Nachtgasse mit Geheimtüren, Diebesgut und deiner eigenen neuen Gilde.',
  },
  {
    id: 'portal',
    name: 'Dimensions-Gewölbe',
    subtitle: 'Portal zu 2. Sektion 1 & 3. Sektion 1',
    xPercent: 80,
    yPercent: 26,
    bgUrl: '/src/assets/images/dimension_portal_bg_1798196728322.jpg',
    minSector: 20,
    description: 'Hier öffnet sich der Riss zu 2. Sektion 1–20 und später zu 3. Sektion 1+.',
  },
];

export const COUNCIL_MEMBERS = [
  {
    name: 'Erz-Rätin Valeriana',
    role: 'Vorsitzende des Hohen Rates',
    note: 'Verleiht ab Feldagent das Teleport-Armband und prüft Gilden-Zusammenschlüsse.',
    portraitUrl: '/src/assets/images/agent_portrait_1798187608868.jpg',
  },
  {
    name: 'Archivar Orpheus',
    role: 'Hüter der Geheimnisse',
    note: 'Kennt die Monster-Könige in 2. Sektion 1–5 und alte Fluchtwege.',
    portraitUrl: '/src/assets/images/char_male_agent_1798189736094.jpg',
  },
  {
    name: 'Direktor Vance',
    role: 'Dein Chef im Hauptquartier',
    note: 'Schickt dich in Einsätze, wird bei Fehlschlägen sauer und befördert dich.',
    portraitUrl: '/src/assets/images/boss_director_portrait_1798189734505.jpg',
  },
];

export const ARMY_UNIT_DEFS = [
  { id: 'recruits' as const, name: 'NPC-Krieger (Rekrut)', costGold: 60, power: 5, upkeepNote: 'Hilft auch neuen Spielern im Kampf' },
  { id: 'snipers' as const, name: 'Scharfschütze', costGold: 140, power: 14, upkeepNote: 'Hoher Fernkampfschaden' },
  { id: 'drones' as const, name: 'Kampf-Drohne', costGold: 220, power: 24, upkeepNote: 'Verteidigt deine Festung' },
  { id: 'shadows' as const, name: 'Schatten-Elite', costGold: 360, power: 42, upkeepNote: 'Meister des Überfalls' },
];

export const NPC_GUILDS = [
  {
    id: 'guild_cobalt',
    name: 'Kobalt-Wacht',
    leader: 'Hauptfrau Lyra',
    sector: 'Sektion 1',
    power: 45,
    minRankIndex: 0,
    style: 'Trainings-Partner',
    rewardGold: 95,
    portraitUrl: '/src/assets/images/agent_portrait_1798187608868.jpg',
  },
  {
    id: 'guild_iron',
    name: 'Eiserne Klinge',
    leader: 'Kommandant Kael',
    sector: 'Sektion 3',
    power: 180,
    minRankIndex: 1,
    style: 'Rivalen',
    rewardGold: 240,
    portraitUrl: '/src/assets/images/superboss_kael_1798196729986.jpg',
  },
  {
    id: 'guild_owl',
    name: 'Silberne Eulen',
    leader: 'Meister Taro',
    sector: 'Sektion 6',
    power: 320,
    minRankIndex: 2,
    style: 'Höhere Gilde (Feldagent+)',
    rewardGold: 380,
    portraitUrl: '/src/assets/images/pet_companion_bot_1798189734903.jpg',
  },
  {
    id: 'guild_frost',
    name: 'Königs-Bund Nord',
    leader: 'Gildenkönig Soren',
    sector: 'Sektion 10',
    power: 680,
    minRankIndex: 3,
    style: 'Gilden-Zusammenschluss',
    rewardGold: 660,
    portraitUrl: '/src/assets/images/event_winter_city_1798189736453.jpg',
  },
];

// Curated starter auction listings (alongside live Firestore player listings)
export const STARTER_AUCTIONS: AuctionListing[] = [
  {
    id: 'npc_auc_1',
    sellerUid: 'npc_vault',
    sellerName: 'Händler Corvus (NPC)',
    itemKind: 'weapon',
    itemId: 'plasma_scatter',
    itemTitle: 'Plasma-Streupistole (MK-II)',
    rarity: 'Episch',
    priceGold: 520,
    highestBidGold: 280,
    highestBidderUid: '',
    highestBidderName: '',
    status: 'open',
  },
  {
    id: 'npc_auc_2',
    sellerUid: 'npc_vault',
    sellerName: 'Schmiedin Rhea (NPC)',
    itemKind: 'armor',
    itemId: 'armor_titan',
    itemTitle: 'Titan-Exo-Panzer',
    rarity: 'Selten',
    priceGold: 440,
    highestBidGold: 220,
    highestBidderUid: '',
    highestBidderName: '',
    status: 'open',
  },
  {
    id: 'npc_auc_3',
    sellerUid: 'npc_vault',
    sellerName: 'Archivar Orpheus (NPC)',
    itemKind: 'power',
    itemId: 'power_nova',
    itemTitle: 'X-24 Schwerkraft-Nova (Relikt)',
    rarity: 'Legendär',
    priceGold: 890,
    highestBidGold: 450,
    highestBidderUid: '',
    highestBidderName: '',
    status: 'open',
  },
];

export const MONSTER_KINGS_D2: Record<number, MonsterBossDef> = {
  1: {
    id: 'king_ignis',
    name: 'Glut-Kaiser Ignis',
    title: 'Monster-König von 2. Sektion 1',
    maxHp: 320,
    x: 680,
    y: 420,
    color: '#ef4444',
    accentColor: '#fbbf24',
    speed: 2.3,
    jumpPower: -10.5,
  },
  2: {
    id: 'king_leviathan',
    name: 'Asche-Leviathan',
    title: 'Monster-König von 2. Sektion 2',
    maxHp: 420,
    x: 660,
    y: 350,
    color: '#7c3aed',
    accentColor: '#c084fc',
    speed: 2.6,
    jumpPower: -11.5,
  },
  3: {
    id: 'king_hydra',
    name: 'Kristall-Hydra',
    title: 'Monster-König von 2. Sektion 3',
    maxHp: 540,
    x: 690,
    y: 380,
    color: '#06b6d4',
    accentColor: '#e0f2fe',
    speed: 2.8,
    jumpPower: -12,
  },
  4: {
    id: 'king_phantom',
    name: 'Abgrund-Phantom',
    title: 'Monster-König von 2. Sektion 4',
    maxHp: 660,
    x: 650,
    y: 360,
    color: '#312e81',
    accentColor: '#f472b6',
    speed: 3.1,
    jumpPower: -12.5,
  },
  5: {
    id: 'king_titan',
    name: 'Titanen-Monarch Vex',
    title: 'Oberster Monster-König von 2. Sektion 5',
    maxHp: 820,
    x: 700,
    y: 390,
    color: '#b45309',
    accentColor: '#fde047',
    speed: 3.3,
    jumpPower: -13,
  },
};

export const STORY_CHAPTERS: StoryChapterDef[] = [
  {
    chapter: 1,
    title: 'Kapitel 1: Ankunft als junger Neuling',
    recap:
      'Als junge Person ohne Waffen, Rüstung oder Kräfte wurdest du ins geheime Hauptquartier gebracht. Geheime Gänge und Umbauten musst du dir erst verdienen.',
    nextGoal: 'Fahre mit dem Aufzug ins 1. OG zu Ausbilder Torben oder sprich mit Direktor Vance im 2. OG.',
    speaker: 'Direktor Vance',
    portraitUrl: '/src/assets/images/boss_director_portrait_1798189734505.jpg',
  },
  {
    chapter: 2,
    title: 'Kapitel 2: Erste Waffe & Lange Sektionen',
    recap:
      'Du hast dein Grundtraining bestanden! Jetzt warten 20 Sektionen (je 10 tiefe Ebenen). Aufstiege dauern echte Spielzeit — und draußen in den Quartieren kannst du Diebstahl-Aufträge erledigen.',
    nextGoal: 'Schließe Sektion Null (10 Ebenen) ab, dann darfst du dein Hauptquartier umbauen!',
    speaker: 'Direktor Vance',
    portraitUrl: '/src/assets/images/boss_director_portrait_1798189734505.jpg',
  },
  {
    chapter: 3,
    title: 'Kapitel 3: Der Hohe Rat & Das Teleport-Armband',
    recap:
      'Mit Geduld und vielen Einsätzen wirst du zum Feldagenten befördert. Der Hohe Rat überreicht dir das Teleport-Armband und öffnet dir höhere Rang-Arenen.',
    nextGoal: 'Erreiche Sektion 3 und schütze deine Festung mit deiner Armee.',
    speaker: 'Erz-Rätin Valeriana',
    portraitUrl: '/src/assets/images/council_chamber_bg_1798196728721.jpg',
  },
  {
    chapter: 4,
    title: 'Kapitel 4: Angriff von Eisen-Titan Kael',
    recap:
      'Der NPC-Super-Boss Eisen-Titan Kael stürmt in Sektion 3 bis in die Hauptfestung, nimmt dich gefangen und fesselt dich!',
    nextGoal: 'Schleiche beim Ausbruch unbewaffnet zum Waffenterminal, hol deine Pistole und fliehe!',
    speaker: 'Eisen-Titan Kael',
    portraitUrl: '/src/assets/images/superboss_kael_1798196729986.jpg',
  },
  {
    chapter: 5,
    title: 'Kapitel 5: Eigene Gilde & Revanche',
    recap:
      'Nach dem Ausbruch baust du dir dein eigenes Quartier im Bunker, nimmst echte Spieler sowie NPC-Krieger in deine Gilde auf und rüstest dich im Auktionshaus.',
    nextGoal: 'Fordere Eisen-Titan Kael erneut heraus und hol dir die alte Gilde zurück!',
    speaker: 'Archivar Orpheus',
    portraitUrl: '/src/assets/images/char_male_agent_1798189736094.jpg',
  },
  {
    chapter: 6,
    title: 'Kapitel 6: Selbst Chef & Gilden-Königreich',
    recap:
      'Du bist selbst Chef! Doch eine gewaltige Bedrohung zieht auf: Mehrere Gilden schließen sich zusammen — in der Königsarena beweisen Gildenmeister ihre Stärke.',
    nextGoal: 'Schließe Sektion 20 komplett ab, um das Portal zu 2. Sektion 1 zu öffnen.',
    speaker: 'Erz-Rätin Valeriana',
    portraitUrl: '/src/assets/images/council_chamber_bg_1798196728721.jpg',
  },
  {
    chapter: 7,
    title: 'Kapitel 7: 2. Sektion 1–20 & Monster-Könige',
    recap:
      'Im Portal-Gewölbe hinter Sektion 20 kämpfst du in 5 handgebauten Boss-Arenen gegen Monster-Könige (2. Sektion 1–5) und weiter bis 2. Sektion 20 — danach wartet sogar 3. Sektion 1!',
    nextGoal: 'Bezwinge die Monster-Könige in den handgebauten Boss-Arenen!',
    speaker: 'Dimension-Wächter',
    portraitUrl: '/src/assets/images/dimension_portal_bg_1798196728322.jpg',
  },
];

export interface SectorInfo {
  dimension: 1 | 2 | 3;
  index: number;
  key: string;
  label: string;
  districtName: string;
  totalLevels: number;
  rewardGoldPerLevel: number;
  isSpecialBoss?: boolean;
  isPortalSector?: boolean;
}

const SECTOR_NAMES_D1 = [
  'Sektion Null · Hafen-Depot',
  'Sektion 1 · U-Bahn-Tunnel Nord',
  'Sektion 2 · Glas-Turm',
  'Sektion 3 · Alte Hauptfestung (Kael!)',
  'Sektion 4 · Geheim-Bunker Süd',
  'Sektion 5 · Kühlhaus & Gleise',
  'Sektion 6 · Rats-Viertel',
  'Sektion 7 · Kraftwerk',
  'Sektion 8 · Schatten-Basar',
  'Sektion 9 · Nord-Bastion',
  'Sektion 10 · Labor X-24',
  'Sektion 11 · Wolken-Brücke',
  'Sektion 12 · Tiefsee-Schleuse',
  'Sektion 13 · Drohnen-Fabrik',
  'Sektion 14 · Verräter-Zitadelle',
  'Sektion 15 · Feuer-Schmiede',
  'Sektion 16 · Kristall-Katakomben',
  'Sektion 17 · Sturm-Hafen',
  'Sektion 18 · Allianz-Arena',
  'Sektion 19 · Tor zur Tiefe',
  'Sektion 20 · Dimensions-Gewölbe',
];

export function getSectorList(dimension: 1 | 2 | 3): SectorInfo[] {
  if (dimension === 3) {
    return Array.from({ length: 10 }, (_, i) => ({
      dimension: 3 as const,
      index: i + 1,
      key: `d3_s${i + 1}`,
      label: `3. Sektion ${i + 1}`,
      districtName: `3. Sektion ${i + 1} · Äther-Zitadelle`,
      totalLevels: 10,
      rewardGoldPerLevel: 420 + i * 90,
      isSpecialBoss: true,
    }));
  }
  if (dimension === 2) {
    const names2 = [
      'Glut-Küste (Monster-König Ignis)',
      'Asche-Zitadelle (Monster-König Leviathan)',
      'Kristall-Labyrinth (Monster-König Hydra)',
      'Schatten-Abgrund (Monster-König Phantom)',
      'Thron der Titanen (Titanen-Monarch Vex)',
    ];
    return Array.from({ length: 20 }, (_, i) => ({
      dimension: 2 as const,
      index: i + 1,
      key: `d2_s${i + 1}`,
      label: `2. Sektion ${i + 1}`,
      districtName: `2. Sektion ${i + 1} · ${names2[i] || `Monster-Reich ${i + 1}`}`,
      totalLevels: 10,
      rewardGoldPerLevel: 180 + i * 35,
      isSpecialBoss: i < 5,
      isPortalSector: i === 19,
    }));
  }
  return SECTOR_NAMES_D1.map((name, i) => ({
    dimension: 1 as const,
    index: i,
    key: `d1_s${i}`,
    label: i === 0 ? 'Sektion Null' : `Sektion ${i}`,
    districtName: name,
    totalLevels: 10,
    rewardGoldPerLevel: 45 + i * 18,
    isSpecialBoss: i === 3,
    isPortalSector: i === 20,
  }));
}

function buildHandcraftedBossArena(
  sectorIndex: number,
  boss: MonsterBossDef
): MissionDef {
  return {
    id: `d2_s${sectorIndex}_l10`,
    number: 10,
    dimension: 2,
    sectorIndex,
    subLevelIndex: 10,
    isMonsterKing: true,
    monsterBoss: { ...boss },
    title: `Boss-Arena: ${boss.name}`,
    district: `2. Sektion ${sectorIndex} · Handgebaute Boss-Arena`,
    missionType: 'Bosskampf',
    description: `${boss.title}! Kämpfe in dieser handgebauten Arena gegen den Monster-König und öffne das Sieges-Portal.`,
    bossBriefing: `Archivar Orpheus: „Achtung! ${boss.name} beherrscht diese Arena. Weiche seinen Sprüngen aus und nutze deine besten Waffen!“`,
    physicsHint:
      'Schieße auf den Monster-König oder nutze X-24 Magie! Das Portal öffnet sich, sobald der Boss besiegt ist.',
    difficulty: 'Meister',
    gravity: 0.55,
    spawn: { x: 65, y: 425 },
    portal: { x: 875, y: 430 },
    platforms: [
      { x: 0, y: 490, w: 960, h: 50 },
      { x: 110, y: 365, w: 180, h: 20 },
      { x: 380, y: 270, w: 200, h: 20, moving: { axis: 'x', range: 90, speed: 1.5 } },
      { x: 670, y: 365, w: 180, h: 20 },
      { x: 390, y: 155, w: 180, h: 20 },
    ],
    crates: [
      { id: 'bc1', x: 160, y: 315, size: 38, heavy: true },
      { id: 'bc2', x: 740, y: 315, size: 38, heavy: true },
    ],
    plates: [],
    empTargets: [],
    gates: [{ id: 'bg1', x: 825, y: 375, w: 18, h: 115 }],
    bouncePads: [
      { x: 40, y: 478, w: 50, power: -16.5 },
      { x: 455, y: 478, w: 52, power: -16.8 },
    ],
    gravityZones:
      sectorIndex === 3
        ? [{ x: 320, y: 90, w: 320, h: 200, gravityScale: 0.45, label: 'HYDRA-SCHWEBEFELD' }]
        : [],
    gravitySwitches: [],
    drones: [
      {
        id: `mb_minion_${sectorIndex}`,
        x: 320,
        y: 445,
        patrolRange: 110,
        speed: 1.9,
        visionRange: 120,
        isMonster: true,
        monsterName: 'Arena-Wächter',
      },
    ],
    hazards:
      sectorIndex === 1 || sectorIndex === 5
        ? [{ x: 420, y: 508, w: 120, h: 32, type: 'lava' }]
        : [],
    pendulums:
      sectorIndex >= 2
        ? [{ pivotX: 480, pivotY: 20, length: 145, speed: 2.2, maxAngle: 0.55 }]
        : [],
    collectibles: [
      { id: `d2b_${sectorIndex}_1`, x: 200, y: 320 },
      { id: `d2b_${sectorIndex}_2`, x: 480, y: 110 },
      { id: `d2b_${sectorIndex}_3`, x: 760, y: 320 },
    ],
    stealthTargets: [],
    substanceVials: [{ id: `d2bv_${sectorIndex}`, x: 480, y: 225 }],
    gemSpawns: [{ id: `d2bg_${sectorIndex}`, x: 480, y: 115 }],
    treeSpawns: [],
    rewardCredits: 950 + sectorIndex * 220,
    rewardGold: 420 + sectorIndex * 110,
  };
}

export function buildMissionForStage(
  dimension: 1 | 2 | 3,
  sectorIndex: number,
  subLevelIndex: number, // 1..10
  options?: { isEscapeMission?: boolean; isSuperBossFight?: boolean; enduranceMode?: boolean }
): MissionDef {
  if (options?.isEscapeMission) {
    return {
      ...MISSIONS[2],
      id: 'story_escape_kael',
      number: 99,
      title: 'Ausbruch aus Kaels Festung',
      district: 'Gefängnis-Keller · Flucht',
      dimension: 1,
      sectorIndex: 3,
      subLevelIndex: 1,
      isEscapeMission: true,
      missionType: 'Ausbruch',
      description:
        'Du bist gefesselt und unbewaffnet! Schleiche zum Terminal, hol deine Pistole zurück und fliehe durch das Portal.',
      bossBriefing: 'Kael lacht noch — beweise ihm, dass kein Gefängnis dich hält!',
      difficulty: 'Schwer',
      rewardCredits: 600,
      rewardGold: 320,
    };
  }

  if (options?.isSuperBossFight) {
    return {
      ...MISSIONS[9],
      id: 'story_revenge_kael',
      number: 100,
      title: 'Revanche gegen Eisen-Titan Kael',
      district: 'Zurückeroberung der Hauptfestung',
      dimension: 1,
      sectorIndex: 3,
      subLevelIndex: 10,
      isSuperBossFight: true,
      monsterBoss: {
        id: 'superboss_kael',
        name: 'Eisen-Titan Kael',
        title: 'Syndikat-Superboss',
        maxHp: 380,
        x: 680,
        y: 410,
        color: '#f59e0b',
        accentColor: '#fb7185',
        speed: 2.5,
        jumpPower: -11,
      },
      missionType: 'Bosskampf',
      description:
        'Besiege Super-Boss Eisen-Titan Kael in der Hauptfestung und übernimm selbst das Kommando als Chef!',
      bossBriefing: 'Heute gewinnst du deine alte Gilde zurück!',
      difficulty: 'Meister',
      rewardCredits: 1200,
      rewardGold: 650,
    };
  }

  // Handcrafted Boss Arenas in 2. Sektion 1..5 (Level 10)
  if (dimension === 2 && subLevelIndex === 10 && MONSTER_KINGS_D2[sectorIndex]) {
    return buildHandcraftedBossArena(sectorIndex, MONSTER_KINGS_D2[sectorIndex]);
  }

  const templateIdx =
    ((sectorIndex * 3 + subLevelIndex - 1) % MISSIONS.length + MISSIONS.length) % MISSIONS.length;
  const base = MISSIONS[templateIdx];
  const dimMult = dimension === 3 ? 3.5 : dimension === 2 ? 2.2 : 1;
  const enduranceMult = options?.enduranceMode ? 2.0 : 1.0;
  const scaleMult = (1 + sectorIndex * 0.14 + (subLevelIndex - 1) * 0.05) * dimMult * enduranceMult;

  const isMonsterWave = dimension >= 2 || options?.enduranceMode;
  const sectorLabel =
    dimension === 3
      ? `3. Sektion ${sectorIndex}`
      : dimension === 2
      ? `2. Sektion ${sectorIndex}`
      : sectorIndex === 0
      ? 'Sektion Null'
      : `Sektion ${sectorIndex}`;

  return {
    ...base,
    id: `d${dimension}_s${sectorIndex}_l${subLevelIndex}${options?.enduranceMode ? '_long' : ''}`,
    number: subLevelIndex,
    dimension,
    sectorIndex,
    subLevelIndex,
    enduranceMode: options?.enduranceMode,
    district: `${sectorLabel} · Ebene ${subLevelIndex}/10`,
    title: `${base.title}${options?.enduranceMode ? ' (Langzeit)' : ` (Ebene ${subLevelIndex})`}`,
    missionType: base.missionType,
    rewardCredits: Math.round(base.rewardCredits * scaleMult),
    rewardGold: Math.round((40 + sectorIndex * 16 + subLevelIndex * 6) * dimMult * enduranceMult),
    drones: base.drones.map((d, idx) => ({
      ...d,
      isMonster: isMonsterWave || idx % 2 === 1,
      monsterName: isMonsterWave
        ? dimension === 3
          ? 'Äther-Bestie'
          : 'Kristall-Monster'
        : undefined,
      speed: Number(
        (d.speed * Math.min(2.2, 1 + sectorIndex * 0.04 + (dimension - 1) * 0.35)).toFixed(2)
      ),
    })),
  };
}

export function calculateArmyPower(profile: AgentProfile): number {
  const u = profile.armyUnits;
  return u.recruits * 5 + u.snipers * 14 + u.drones * 24 + u.shadows * 42;
}

export function getAgentRankIndex(completedCount: number): number {
  let idx = 0;
  AGENT_RANKS.forEach((r, i) => {
    if (completedCount >= r.minMissions) idx = i;
  });
  return idx;
}
