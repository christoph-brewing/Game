/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type ThemeMode = 'neon' | 'colorful';
export type DeviceMode = 'pc' | 'mobile';
export type WorldMode = 'solo_npc' | 'shared_world';
export type SeasonId = 'winter' | 'spring' | 'summer' | 'autumn';
export type WeatherId = 'clear' | 'rain' | 'storm' | 'snow' | 'fog';
export type TimeOfDayId = 'dawn' | 'day' | 'dusk' | 'night';
export type HQStyleId = 'basic' | 'steel' | 'cyber' | 'royal';
export type QuarterId = 'hq' | 'harbor' | 'training' | 'council' | 'bunker' | 'portal';
export type BossMood = 'proud' | 'neutral' | 'angry' | 'alert';

export type AppScreen =
  | 'hub'
  | 'play'
  | 'loadout'
  | 'shop'
  | 'events'
  | 'trophies'
  | 'leaderboard';

export type AppOverlay =
  | null
  | 'map'
  | 'loadout'
  | 'shop'
  | 'guild'
  | 'auction'
  | 'events'
  | 'trophies'
  | 'leaderboard'
  | 'daily'
  | 'auth'
  | 'story'
  | 'boss_dialog'
  | 'install';

export interface ArmyUnits {
  recruits: number;
  snipers: number;
  drones: number;
  shadows: number;
}

export interface AgentProfile {
  uid: string;
  usernameHash: string;
  passwordHash: string;
  displayName: string;
  isAdmin: boolean;
  worldMode: WorldMode;
  highScore: number;
  credits: number;
  gold: number;
  gems: number;
  streak: number;
  lostStreak: number;
  streakLostForSeason: boolean;
  seasonPassUnlocked: boolean;
  lastClaimDate: string;
  seasonalTrees: number;
  claimedEventTiers: string[];
  dimension: 1 | 2 | 3;
  currentSector: number; // 0..20 (Dim 1), 1..20 (Dim 2), 1..10 (Dim 3)
  sectorProgress: Record<string, number>; // e.g. 'd1_s0': 10, 'd2_s1': 4
  trainingCompleted: boolean;
  hasTeleportArmband: boolean;
  hqStyle: HQStyleId;
  activeQuarter: QuarterId;
  clanId: string;
  clanName: string;
  arenaWins: number;
  storyChapter: number;
  isCaptured: boolean;
  ownsOwnGuild: boolean;
  isBossOfGuild: boolean;
  superBossDefeated: boolean;
  allianceCompleted: boolean;
  bossMood: BossMood;
  armyUnits: ArmyUnits;
  guildWorkers: number;
  lastPassiveCollectAt: number;
  friends: string[];
  rivalVictories: number;
  discoveredSecrets: string[];
  rescuedCount: number;
  completedLevels: string[];
  stealthMissions: string[];
  trophies: string[];
  unlockedCharacters: string[];
  equippedCharacter: string;
  unlockedArmors: string[];
  equippedArmor: string;
  unlockedWeapons: string[];
  equippedWeapon: string;
  unlockedPowers: string[];
  equippedPower: string;
  unlockedGadgets: string[];
  unlockedPets: string[];
  equippedPet: string;
  totalDronesDefeated: number;
  totalSteals: number;
  preferredTheme: ThemeMode;
  preferredDevice: DeviceMode;
}

export interface LeaderboardEntry {
  uid: string;
  agentName: string;
  score: number;
  trophiesCount: number;
  streak: number;
  deviceMode: DeviceMode;
}

export interface ClanDoc {
  id: string;
  name: string;
  tag: string;
  leaderUid: string;
  leaderName: string;
  description: string;
  minRankIndex: number;
  isOpen: boolean;
  memberCount: number;
  power: number;
  isKingAlliance: boolean;
  kingName: string;
}

export interface ClanMemberDoc {
  uid: string;
  agentName: string;
  rankTitle: string;
  rankIndex: number;
  role: 'leader' | 'officer' | 'member';
}

export interface ClanRequestDoc {
  uid: string;
  agentName: string;
  rankTitle: string;
  rankIndex: number;
  status: 'pending';
}

export interface ClanMessageDoc {
  id: string;
  uid: string;
  senderName: string;
  text: string;
  floor: number;
  x: number;
}

export interface WorldSpeechDoc {
  id: string;
  uid: string;
  senderName: string;
  quarter: QuarterId;
  floor: number;
  x: number;
  text: string;
}

export interface AuctionListing {
  id: string;
  sellerUid: string;
  sellerName: string;
  itemKind: 'weapon' | 'armor' | 'power' | 'character' | 'artifact';
  itemId: string;
  itemTitle: string;
  rarity: 'Selten' | 'Episch' | 'Legendär';
  priceGold: number;
  highestBidGold: number;
  highestBidderUid: string;
  highestBidderName: string;
  status: 'open' | 'sold' | 'cancelled';
}

export interface PlatformDef {
  x: number;
  y: number;
  w: number;
  h: number;
  moving?: {
    axis: 'x' | 'y';
    range: number;
    speed: number;
  };
}

export interface CrateDef {
  id: string;
  x: number;
  y: number;
  size: number;
  heavy?: boolean;
}

export interface PressurePlateDef {
  id: string;
  x: number;
  y: number;
  w: number;
  targetGateId: string;
  ceiling?: boolean;
}

export interface EmpTargetDef {
  id: string;
  x: number;
  y: number;
  targetGateId: string;
}

export interface GateDef {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface BouncePadDef {
  x: number;
  y: number;
  w: number;
  power: number;
}

export interface GravityZoneDef {
  x: number;
  y: number;
  w: number;
  h: number;
  gravityScale: number;
  label: string;
}

export interface GravitySwitchDef {
  id: string;
  x: number;
  y: number;
}

export interface DroneDef {
  id: string;
  x: number;
  y: number;
  patrolRange: number;
  speed: number;
  visionRange?: number;
  isMonster?: boolean;
  hp?: number;
  monsterName?: string;
}

export interface MonsterBossDef {
  id: string;
  name: string;
  title: string;
  maxHp: number;
  x: number;
  y: number;
  color: string;
  accentColor: string;
  speed: number;
  jumpPower: number;
}

export interface HazardDef {
  x: number;
  y: number;
  w: number;
  h: number;
  type: 'laser' | 'lava';
}

export interface PendulumDef {
  pivotX: number;
  pivotY: number;
  length: number;
  speed: number;
  maxAngle: number;
}

export interface CollectibleDef {
  id: string;
  x: number;
  y: number;
}

export interface StealthTargetDef {
  id: string;
  x: number;
  y: number;
  kind: 'loot' | 'terminal';
  label: string;
}

export interface SubstanceVialDef {
  id: string;
  x: number;
  y: number;
}

export interface GemSpawnDef {
  id: string;
  x: number;
  y: number;
}

export interface TreeSpawnDef {
  id: string;
  x: number;
  y: number;
}

export interface MissionDef {
  id: string;
  number: number;
  title: string;
  district: string;
  sectorIndex?: number;
  subLevelIndex?: number; // 1..10
  dimension?: 1 | 2 | 3;
  enduranceMode?: boolean;
  isEscapeMission?: boolean;
  isSuperBossFight?: boolean;
  isMonsterKing?: boolean;
  monsterBoss?: MonsterBossDef;
  missionType:
    | 'Physik & Rätsel'
    | 'Schleichen & Diebstahl'
    | 'Kampf & Sabotage'
    | 'Saison-Event'
    | 'Winter-Event'
    | 'Ausbruch'
    | 'Bosskampf';
  isSeasonal?: boolean;
  description: string;
  bossBriefing: string;
  physicsHint: string;
  difficulty: 'Leicht' | 'Mittel' | 'Schwer' | 'Meister';
  gravity: number;
  spawn: { x: number; y: number };
  portal: { x: number; y: number };
  platforms: PlatformDef[];
  crates: CrateDef[];
  plates: PressurePlateDef[];
  empTargets: EmpTargetDef[];
  gates: GateDef[];
  bouncePads: BouncePadDef[];
  gravityZones: GravityZoneDef[];
  gravitySwitches: GravitySwitchDef[];
  drones: DroneDef[];
  hazards: HazardDef[];
  pendulums: PendulumDef[];
  collectibles: CollectibleDef[];
  stealthTargets: StealthTargetDef[];
  substanceVials: SubstanceVialDef[];
  gemSpawns: GemSpawnDef[];
  treeSpawns: TreeSpawnDef[];
  rewardCredits: number;
  rewardGold?: number;
}

export interface CharacterDef {
  id: string;
  name: string;
  category: 'Mann' | 'Frau' | 'Tier' | 'Spezial';
  description: string;
  costGems: number;
  perk: string;
  portraitUrl: string;
  colorPrimary: string;
  colorAccent: string;
  speedBonus: number;
  jumpBonus: number;
}

export interface ArmorDef {
  id: string;
  name: string;
  description: string;
  costCredits: number;
  maxHp: number;
  stealthReduction: number;
  autoShield: boolean;
}

export interface WeaponDef {
  id: string;
  name: string;
  description: string;
  costCredits: number;
  cooldownFrames: number;
  spreadCount: number;
  color: string;
  freezesDrones?: boolean;
  vortexPush?: boolean;
}

export interface MagicPowerDef {
  id: string;
  name: string;
  description: string;
  costCredits: number;
  cooldownSeconds: number;
}

export interface PetDef {
  id: string;
  name: string;
  species: string;
  description: string;
  unlockRequirement: string;
  perkLabel: string;
  portraitUrl: string;
  color: string;
}

export interface TrophyDef {
  id: string;
  title: string;
  description: string;
  bonusCredits: number;
  iconName: 'award' | 'zap' | 'box' | 'shield' | 'flame' | 'star' | 'target' | 'compass';
}

export interface GadgetDef {
  id: string;
  name: string;
  description: string;
  cost: number;
  keyHint: string;
}

export interface DailyRewardDef {
  day: number;
  credits: number;
  gems?: number;
  label: string;
}

export interface GemPackDef {
  id: string;
  gems: number;
  priceEur: string;
  label: string;
}

export interface SeasonConfig {
  id: SeasonId;
  name: string;
  eventTitle: string;
  collectiblePlural: string;
  collectibleSingular: string;
  description: string;
  accentColor: string;
  particleColor: string;
  bannerUrl: string;
}

export interface StoryChapterDef {
  chapter: number;
  title: string;
  recap: string;
  nextGoal: string;
  speaker: string;
  portraitUrl: string;
}

export interface QuarterDef {
  id: QuarterId;
  name: string;
  subtitle: string;
  xPercent: number;
  yPercent: number;
  bgUrl: string;
  minSector?: number;
  minDimension?: 1 | 2 | 3;
  description: string;
}
