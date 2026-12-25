/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  RotateCcw,
  Volume2,
  VolumeX,
  Music,
  Zap,
  Shield,
  Magnet,
  RefreshCw,
  ArrowLeft,
  Play,
  Trophy,
  Star,
  Crosshair,
  Eye,
  EyeOff,
  Sparkles,
  Trees,
  Gem,
} from 'lucide-react';
import {
  WORLD_WIDTH,
  WORLD_HEIGHT,
  CHARACTERS,
  ARMORS,
  WEAPONS,
  PETS,
} from '../data/missions';
import { synth } from '../audio/synthEngine';
import type { AgentProfile, MissionDef, ThemeMode, DeviceMode } from '../types/game';

const NEON_BG_URL = '/src/assets/images/city_neon_backdrop_1798187606446.jpg';
const COLORFUL_BG_URL = '/src/assets/images/city_colorful_backdrop_1798187606604.jpg';
const WINTER_BG_URL = '/src/assets/images/event_winter_city_1798189736453.jpg';
const DRONE_IMG_URL = '/src/assets/images/drone_enemy_art_1798187608400.jpg';

interface PhysicsCanvasProps {
  mission: MissionDef;
  profile: AgentProfile;
  themeMode: ThemeMode;
  deviceMode: DeviceMode;
  onMissionComplete: (result: {
    missionId: string;
    scoreEarned: number;
    coresCollected: number;
    dronesDefeated: number;
    stealsCount: number;
    gemsFound: number;
    treesFound: number;
    undetected: boolean;
    timeSeconds: number;
  }) => void;
  onBackToHub: () => void;
}

interface CrateState {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  heavy: boolean;
  spawnX: number;
  spawnY: number;
  onGround: boolean;
}

interface EmpOrb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  bounces: number;
  life: number;
  color: string;
  vortexPush?: boolean;
  freezesDrones?: boolean;
}

interface DroneState {
  id: string;
  x: number;
  y: number;
  originX: number;
  patrolRange: number;
  speed: number;
  visionRange: number;
  dir: number;
  alive: boolean;
  frozenTimer: number;
  isMonster?: boolean;
  hp: number;
  maxHp: number;
  monsterName?: string;
}

interface BossState {
  id: string;
  name: string;
  title: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  color: string;
  accentColor: string;
  speed: number;
  jumpPower: number;
  facing: 1 | -1;
  alive: boolean;
  hitFlash: number;
  jumpTimer: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  decay: number;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  alpha: number;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  alpha: number;
}

export const PhysicsCanvas: React.FC<PhysicsCanvasProps> = ({
  mission,
  profile,
  themeMode,
  deviceMode,
  onMissionComplete,
  onBackToHub,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const activeChar =
    CHARACTERS.find((c) => c.id === profile.equippedCharacter) || CHARACTERS[0];
  const activeArmor =
    (profile.equippedArmor &&
      profile.unlockedArmors.includes(profile.equippedArmor) &&
      ARMORS.find((a) => a.id === profile.equippedArmor)) || {
      id: 'recruit_tunic',
      name: 'Rekruten-Kleidung',
      description: 'Noch keine Rüstung freigeschaltet.',
      costCredits: 0,
      maxHp: 75,
      stealthReduction: 0,
      autoShield: false,
    };
  const equippedWeaponObj =
    profile.equippedWeapon && profile.unlockedWeapons.includes(profile.equippedWeapon)
      ? WEAPONS.find((w) => w.id === profile.equippedWeapon) || null
      : null;
  const activeWeapon = mission.isEscapeMission ? WEAPONS[0] : equippedWeaponObj;
  const activePet = PETS.find((p) => p.id === profile.equippedPet) || null;

  const hasJetBoots = profile.unlockedGadgets.includes('jet_boots');
  const hasPhaseShield =
    profile.unlockedGadgets.includes('phase_shield') || activeArmor.autoShield;
  const hasMagnetGlove = profile.unlockedGadgets.includes('magnet_glove');
  const hasGravityBelt = profile.unlockedGadgets.includes('gravity_belt');

  const [sfxOn, setSfxOn] = useState(true);
  const [musicOn, setMusicOn] = useState(false);
  const [hudScore, setHudScore] = useState(0);
  const [hudCores, setHudCores] = useState(0);
  const [hudHp, setHudHp] = useState(activeArmor.maxHp);
  const [hudGravityDir, setHudGravityDir] = useState<1 | -1>(1);
  const [hasShield, setHasShield] = useState(hasPhaseShield);
  const [beltCooldown, setBeltCooldown] = useState(0);
  const [magicCharges, setMagicCharges] = useState(profile.equippedPower ? 1 : 0);
  const [magicCooldown, setMagicCooldown] = useState(0);
  const [isDetected, setIsDetected] = useState(false);
  const [isCrouching, setIsCrouching] = useState(false);
  const [hudGems, setHudGems] = useState(0);
  const [hudTrees, setHudTrees] = useState(0);
  const [hudSteals, setHudSteals] = useState(0);
  const [statusOverlay, setStatusOverlay] = useState<'none' | 'won' | 'lost'>('none');
  const [winSummary, setWinSummary] = useState<{
    score: number;
    cores: number;
    drones: number;
    steals: number;
    gems: number;
    trees: number;
    undetected: boolean;
    time: number;
  } | null>(null);

  const imagesRef = useRef<{
    neonBg: HTMLImageElement | null;
    colorfulBg: HTMLImageElement | null;
    winterBg: HTMLImageElement | null;
    droneImg: HTMLImageElement | null;
  }>({
    neonBg: null,
    colorfulBg: null,
    winterBg: null,
    droneImg: null,
  });

  useEffect(() => {
    const nImg = new Image();
    nImg.src = NEON_BG_URL;
    const cImg = new Image();
    cImg.src = COLORFUL_BG_URL;
    const wImg = new Image();
    wImg.src = WINTER_BG_URL;
    const dImg = new Image();
    dImg.src = DRONE_IMG_URL;
    imagesRef.current = { neonBg: nImg, colorfulBg: cImg, winterBg: wImg, droneImg: dImg };
  }, []);

  const simRef = useRef({
    time: 0,
    startTime: Date.now(),
    gravityDir: 1 as 1 | -1,
    gravitySwitchCooldown: 0,
    beltCooldownFrames: 0,
    magicCooldownFrames: 0,
    magicCharges: profile.equippedPower ? 1 : 0,
    score: 0,
    dronesDefeated: 0,
    stealsDone: [] as string[],
    vialsCollected: [] as string[],
    gemsCollected: [] as string[],
    treesCollected: [] as string[],
    coresCollected: [] as string[],
    detected: false,
    finished: false,
    player: {
      x: mission.spawn.x,
      y: mission.spawn.y,
      w: 28,
      h: 38,
      vx: 0,
      vy: 0,
      hp: activeArmor.maxHp,
      shield: hasPhaseShield,
      facing: 1 as 1 | -1,
      onGround: false,
      coyoteTimer: 0,
      doubleJumpUsed: false,
      invulnTimer: 0,
      crouching: false,
    },
    pet: {
      x: mission.spawn.x - 24,
      y: mission.spawn.y - 16,
    },
    keys: {
      left: false,
      right: false,
      jump: false,
      jumpPressedThisFrame: false,
      magnet: false,
      crouch: false,
    },
    mouse: {
      x: WORLD_WIDTH / 2,
      y: WORLD_HEIGHT / 2,
      inside: false,
    },
    snowflakes: Array.from({ length: 42 }, () => ({
      x: Math.random() * WORLD_WIDTH,
      y: Math.random() * WORLD_HEIGHT,
      r: 1.5 + Math.random() * 2.5,
      spd: 0.6 + Math.random() * 1.4,
    })),
    platforms: mission.platforms.map((p) => ({
      ...p,
      baseX: p.x,
      baseY: p.y,
      dx: 0,
      dy: 0,
    })),
    crates: mission.crates.map((c) => ({
      id: c.id,
      x: c.x,
      y: c.y,
      vx: 0,
      vy: 0,
      size: c.size,
      heavy: Boolean(c.heavy),
      spawnX: c.x,
      spawnY: c.y,
      onGround: false,
    })) as CrateState[],
    drones: mission.drones.map((d) => {
      const mHp = d.hp || (d.isMonster ? 2 : 1);
      return {
        ...d,
        originX: d.x,
        visionRange: d.visionRange || 125,
        dir: 1,
        alive: true,
        frozenTimer: 0,
        isMonster: Boolean(d.isMonster),
        hp: mHp,
        maxHp: mHp,
        monsterName: d.monsterName,
      };
    }) as DroneState[],
    boss: mission.monsterBoss
      ? ({
          ...mission.monsterBoss,
          vx: 0,
          vy: 0,
          w: 52,
          h: 64,
          hp: mission.monsterBoss.maxHp,
          facing: -1,
          alive: true,
          hitFlash: 0,
          jumpTimer: 90,
        } as BossState)
      : (null as BossState | null),
    escapeArmed: !mission.isEscapeMission,
    activatedEmpTargets: [] as string[],
    openGateIds: [] as string[],
    empOrbs: [] as EmpOrb[],
    particles: [] as Particle[],
    shockwaves: [] as Shockwave[],
    floatingTexts: [] as FloatingText[],
    empCooldown: 0,
  });

  const resetMission = useCallback(() => {
    const initialMagic = profile.equippedPower ? 1 : 0;
    simRef.current = {
      ...simRef.current,
      time: 0,
      startTime: Date.now(),
      gravityDir: 1,
      gravitySwitchCooldown: 0,
      beltCooldownFrames: 0,
      magicCooldownFrames: 0,
      magicCharges: initialMagic,
      score: 0,
      dronesDefeated: 0,
      stealsDone: [],
      vialsCollected: [],
      gemsCollected: [],
      treesCollected: [],
      coresCollected: [],
      detected: false,
      finished: false,
      player: {
        x: mission.spawn.x,
        y: mission.spawn.y,
        w: 28,
        h: 38,
        vx: 0,
        vy: 0,
        hp: activeArmor.maxHp,
        shield: hasPhaseShield,
        facing: 1,
        onGround: false,
        coyoteTimer: 0,
        doubleJumpUsed: false,
        invulnTimer: 30,
        crouching: false,
      },
      pet: {
        x: mission.spawn.x - 24,
        y: mission.spawn.y - 16,
      },
      platforms: mission.platforms.map((p) => ({
        ...p,
        baseX: p.x,
        baseY: p.y,
        dx: 0,
        dy: 0,
      })),
      crates: mission.crates.map((c) => ({
        id: c.id,
        x: c.x,
        y: c.y,
        vx: 0,
        vy: 0,
        size: c.size,
        heavy: Boolean(c.heavy),
        spawnX: c.x,
        spawnY: c.y,
        onGround: false,
      })),
      drones: mission.drones.map((d) => {
        const mHp = d.hp || (d.isMonster ? 2 : 1);
        return {
          ...d,
          originX: d.x,
          visionRange: d.visionRange || 125,
          dir: 1,
          alive: true,
          frozenTimer: 0,
          isMonster: Boolean(d.isMonster),
          hp: mHp,
          maxHp: mHp,
          monsterName: d.monsterName,
        };
      }),
      boss: mission.monsterBoss
        ? {
            ...mission.monsterBoss,
            vx: 0,
            vy: 0,
            w: 52,
            h: 64,
            hp: mission.monsterBoss.maxHp,
            facing: -1 as const,
            alive: true,
            hitFlash: 0,
            jumpTimer: 90,
          }
        : null,
      escapeArmed: !mission.isEscapeMission,
      activatedEmpTargets: [],
      openGateIds: [],
      empOrbs: [],
      particles: [],
      shockwaves: [],
      floatingTexts: [],
      empCooldown: 0,
    };
    setHudScore(0);
    setHudCores(0);
    setHudHp(activeArmor.maxHp);
    setHudGravityDir(1);
    setHasShield(hasPhaseShield);
    setBeltCooldown(0);
    setMagicCharges(initialMagic);
    setMagicCooldown(0);
    setIsDetected(false);
    setIsCrouching(false);
    setHudGems(0);
    setHudTrees(0);
    setHudSteals(0);
    setStatusOverlay('none');
    setWinSummary(null);
  }, [mission, activeArmor.maxHp, hasPhaseShield, profile.equippedPower]);

  useEffect(() => {
    resetMission();
  }, [resetMission]);

  const spawnBurst = (
    x: number,
    y: number,
    color: string,
    count = 14,
    speedScale = 4
  ) => {
    const sim = simRef.current;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 0.8 + Math.random() * speedScale;
      sim.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        radius: 1.8 + Math.random() * 2.8,
        color,
        alpha: 1,
        decay: 0.02 + Math.random() * 0.025,
      });
    }
  };

  const addFloatingText = (x: number, y: number, text: string, color: string) => {
    simRef.current.floatingTexts.push({
      x,
      y,
      vy: -1.1,
      text,
      color,
      alpha: 1,
    });
  };

  const fireEmpShot = useCallback(
    (targetX?: number, targetY?: number) => {
      const sim = simRef.current;
      if (sim.finished || sim.empCooldown > 0) return;

      if (!activeWeapon || (mission.isEscapeMission && !sim.escapeArmed)) {
        sim.empCooldown = 25;
        addFloatingText(
          sim.player.x - 20,
          sim.player.y - 16,
          mission.isEscapeMission ? 'Erst Waffenterminal hacken!' : 'Unbewaffnet! Training nötig',
          '#fbbf24'
        );
        return;
      }

      const px = sim.player.x + sim.player.w / 2;
      const py = sim.player.y + sim.player.h / 2;
      let baseAngle = sim.player.facing === 1 ? -0.22 * sim.gravityDir : Math.PI + 0.22 * sim.gravityDir;

      if (typeof targetX === 'number' && typeof targetY === 'number') {
        baseAngle = Math.atan2(targetY - py, targetX - px);
        sim.player.facing = targetX >= px ? 1 : -1;
      } else if (deviceMode === 'mobile') {
        let bestDist = 440;
        let aimTarget: { x: number; y: number } | null = null;
        if (sim.boss && sim.boss.alive) {
          aimTarget = { x: sim.boss.x + sim.boss.w / 2, y: sim.boss.y + sim.boss.h / 2 };
        }
        sim.drones.forEach((d) => {
          if (!d.alive) return;
          const dist = Math.hypot(d.x - px, d.y - py);
          if (dist < bestDist) {
            bestDist = dist;
            aimTarget = { x: d.x, y: d.y };
          }
        });
        mission.empTargets.forEach((t) => {
          if (sim.activatedEmpTargets.includes(t.id)) return;
          const dist = Math.hypot(t.x - px, t.y - py);
          if (dist < bestDist) {
            bestDist = dist;
            aimTarget = { x: t.x, y: t.y };
          }
        });
        if (aimTarget) {
          const t = aimTarget as { x: number; y: number };
          baseAngle = Math.atan2(t.y - py, t.x - px);
        }
      }

      const count = activeWeapon.spreadCount;
      const spreadStep = 0.22;
      for (let i = 0; i < count; i++) {
        const offset = (i - (count - 1) / 2) * spreadStep;
        const angle = baseAngle + offset;
        const speed = activeWeapon.freezesDrones ? 12.5 : 10.5;
        sim.empOrbs.push({
          x: px + sim.player.facing * 14,
          y: py,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          bounces: 0,
          life: 165,
          color: activeWeapon.color,
          vortexPush: activeWeapon.vortexPush,
          freezesDrones: activeWeapon.freezesDrones,
        });
      }

      const rateFactor = activePet?.id === 'pet_spark' ? 0.85 : 1;
      sim.empCooldown = Math.round(activeWeapon.cooldownFrames * rateFactor);
      synth.playEmpShot();
      spawnBurst(px + sim.player.facing * 14, py, activeWeapon.color, 6, 2.5);
    },
    [deviceMode, mission.empTargets, mission.isEscapeMission, activeWeapon, activePet]
  );

  const triggerMagicPower = useCallback(() => {
    const sim = simRef.current;
    if (sim.finished || sim.magicCharges <= 0 || sim.magicCooldownFrames > 0) return;

    const p = sim.player;
    const px = p.x + p.w / 2;
    const py = p.y + p.h / 2;
    const powerId = profile.equippedPower || 'power_telekinesis';

    sim.magicCharges--;
    sim.magicCooldownFrames = 180;
    setMagicCharges(sim.magicCharges);
    setMagicCooldown(3);
    synth.playMagic();

    if (powerId === 'power_blink') {
      const targetX = Math.max(20, Math.min(WORLD_WIDTH - 40, p.x + p.facing * 135));
      spawnBurst(px, py, '#a855f7', 18, 4.5);
      p.x = targetX;
      p.invulnTimer = 25;
      spawnBurst(p.x + p.w / 2, py, '#38bdf8', 22, 5);
      addFloatingText(p.x, p.y - 18, 'PHASEN-SPRUNG!', '#c084fc');
    } else if (powerId === 'power_nova') {
      sim.shockwaves.push({
        x: px,
        y: py,
        radius: 12,
        maxRadius: 210,
        color: '#c084fc',
        alpha: 1,
      });
      spawnBurst(px, py, '#e879f9', 30, 6);
      sim.drones.forEach((d) => {
        if (d.alive && Math.hypot(d.x - px, d.y - py) < 230) {
          d.alive = false;
          sim.dronesDefeated++;
          sim.score += 350;
          setHudScore(sim.score);
          spawnBurst(d.x, d.y, '#c084fc', 22, 5);
        }
      });
      if (sim.boss && sim.boss.alive && Math.hypot(sim.boss.x + sim.boss.w / 2 - px, sim.boss.y + sim.boss.h / 2 - py) < 260) {
        sim.boss.hp -= 65;
        sim.boss.hitFlash = 14;
        addFloatingText(sim.boss.x, sim.boss.y - 16, '-65 NOVA!', '#e879f9');
        if (sim.boss.hp <= 0) {
          sim.boss.alive = false;
          sim.score += 2000;
          setHudScore(sim.score);
          synth.playBossRoar();
          spawnBurst(sim.boss.x + sim.boss.w / 2, sim.boss.y + sim.boss.h / 2, '#fbbf24', 50, 7);
        }
      }
      addFloatingText(p.x - 20, p.y - 20, 'X-24 NOVA!', '#e879f9');
    } else {
      // Telekinesis wave: flings nearby crates upward & forward
      sim.shockwaves.push({
        x: px,
        y: py,
        radius: 10,
        maxRadius: 180,
        color: '#34d399',
        alpha: 1,
      });
      sim.crates.forEach((c) => {
        if (Math.hypot(c.x + c.size / 2 - px, c.y + c.size / 2 - py) < 230) {
          c.vy = -10.5 * sim.gravityDir;
          c.vx = p.facing * 7.5;
          spawnBurst(c.x + c.size / 2, c.y + c.size / 2, '#34d399', 14, 4);
        }
      });
      addFloatingText(p.x - 20, p.y - 20, 'TELEKINESE!', '#34d399');
    }
  }, [profile.equippedPower]);

  const triggerManualGravityBelt = useCallback(() => {
    const sim = simRef.current;
    if (!hasGravityBelt || sim.finished || sim.beltCooldownFrames > 0) return;
    sim.gravityDir = sim.gravityDir === 1 ? -1 : 1;
    sim.beltCooldownFrames = 240;
    setHudGravityDir(sim.gravityDir);
    setBeltCooldown(4);
    synth.playGravityFlip();
    spawnBurst(
      sim.player.x + sim.player.w / 2,
      sim.player.y + sim.player.h / 2,
      '#c084fc',
      18,
      4.5
    );
    addFloatingText(sim.player.x, sim.player.y - 16, 'SCHWERKRAFT UMGEKEHRT', '#e879f9');
  }, [hasGravityBelt]);

  // Keyboard Controls (PC Mode)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const sim = simRef.current;
      if (e.code === 'ArrowLeft' || e.key === 'a' || e.key === 'A') sim.keys.left = true;
      if (e.code === 'ArrowRight' || e.key === 'd' || e.key === 'D') sim.keys.right = true;
      if (e.code === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.code === 'Space') {
        if (!sim.keys.jump) sim.keys.jumpPressedThisFrame = true;
        sim.keys.jump = true;
        if (e.code === 'Space' || e.code === 'ArrowUp') e.preventDefault();
      }
      if (e.key === 'Shift' || e.key === 's' || e.key === 'S' || e.code === 'ArrowDown') {
        sim.keys.crouch = true;
        setIsCrouching(true);
      }
      if (e.key === 'e' || e.key === 'E') {
        fireEmpShot(
          sim.mouse.inside ? sim.mouse.x : undefined,
          sim.mouse.inside ? sim.mouse.y : undefined
        );
      }
      if (e.key === 'q' || e.key === 'Q') triggerMagicPower();
      if (e.key === 'f' || e.key === 'F') sim.keys.magnet = true;
      if (e.key === 'g' || e.key === 'G') triggerManualGravityBelt();
      if (e.key === 'r' || e.key === 'R') resetMission();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const sim = simRef.current;
      if (e.code === 'ArrowLeft' || e.key === 'a' || e.key === 'A') sim.keys.left = false;
      if (e.code === 'ArrowRight' || e.key === 'd' || e.key === 'D') sim.keys.right = false;
      if (e.code === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.code === 'Space') {
        sim.keys.jump = false;
      }
      if (e.key === 'Shift' || e.key === 's' || e.key === 'S' || e.code === 'ArrowDown') {
        sim.keys.crouch = false;
        setIsCrouching(false);
      }
      if (e.key === 'f' || e.key === 'F') sim.keys.magnet = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [fireEmpShot, triggerMagicPower, triggerManualGravityBelt, resetMission]);

  // Fixed-timestep 60Hz loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let lastTimestamp = performance.now();
    let accumulator = 0;
    const FIXED_STEP = 1000 / 60;

    const damagePlayer = (amount: number) => {
      const sim = simRef.current;
      const p = sim.player;
      if (p.invulnTimer > 0 || sim.finished) return;

      if (p.shield) {
        p.shield = false;
        p.invulnTimer = 55;
        setHasShield(false);
        synth.playPlateToggle();
        spawnBurst(p.x + p.w / 2, p.y + p.h / 2, '#34d399', 18, 4);
        addFloatingText(p.x, p.y - 12, 'SCHILD AKTIVIERT', '#34d399');
        return;
      }

      p.hp = Math.max(0, p.hp - amount);
      p.invulnTimer = 50;
      setHudHp(p.hp);
      synth.playDamage();
      spawnBurst(p.x + p.w / 2, p.y + p.h / 2, '#f43f5e', 16, 4.5);

      if (p.hp <= 0) {
        sim.finished = true;
        setStatusOverlay('lost');
      }
    };

    const stepPhysics = () => {
      const sim = simRef.current;
      if (sim.finished) {
        for (let i = sim.particles.length - 1; i >= 0; i--) {
          const pt = sim.particles[i];
          pt.x += pt.vx;
          pt.y += pt.vy;
          pt.alpha -= pt.decay;
          if (pt.alpha <= 0) sim.particles.splice(i, 1);
        }
        return;
      }

      sim.time += 1 / 60;
      if (sim.empCooldown > 0) sim.empCooldown--;
      if (sim.gravitySwitchCooldown > 0) sim.gravitySwitchCooldown--;
      if (sim.beltCooldownFrames > 0) {
        sim.beltCooldownFrames--;
        if (sim.beltCooldownFrames % 30 === 0) {
          setBeltCooldown(Math.ceil(sim.beltCooldownFrames / 60));
        }
      }
      if (sim.magicCooldownFrames > 0) {
        sim.magicCooldownFrames--;
        if (sim.magicCooldownFrames % 30 === 0) {
          setMagicCooldown(Math.ceil(sim.magicCooldownFrames / 60));
        }
      }

      // Snowflakes animation for seasonal missions
      if (mission.isSeasonal) {
        sim.snowflakes.forEach((sf) => {
          sf.y += sf.spd;
          sf.x += Math.sin(sim.time * 1.5 + sf.y * 0.02) * 0.4;
          if (sf.y > WORLD_HEIGHT) {
            sf.y = -4;
            sf.x = Math.random() * WORLD_WIDTH;
          }
        });
      }

      const p = sim.player;
      p.crouching = sim.keys.crouch;
      if (p.invulnTimer > 0) p.invulnTimer--;

      // 1. Moving platforms
      sim.platforms.forEach((plat) => {
        if (plat.moving) {
          const prevX = plat.x;
          const prevY = plat.y;
          const offset = Math.sin(sim.time * plat.moving.speed) * plat.moving.range;
          if (plat.moving.axis === 'x') plat.x = plat.baseX + offset;
          else plat.y = plat.baseY + offset;
          plat.dx = plat.x - prevX;
          plat.dy = plat.y - prevY;
        } else {
          plat.dx = 0;
          plat.dy = 0;
        }
      });

      const getGravityScale = (cx: number, cy: number) => {
        let scale = 1;
        for (const z of mission.gravityZones) {
          if (cx >= z.x && cx <= z.x + z.w && cy >= z.y && cy <= z.y + z.h) {
            scale = z.gravityScale;
            break;
          }
        }
        return scale;
      };

      // 2. Gates & Switches
      const nextOpenGates: string[] = [];
      mission.plates.forEach((plate) => {
        const plateRect = plate.ceiling
          ? { x: plate.x, y: plate.y - 4, w: plate.w, h: 14 }
          : { x: plate.x, y: plate.y - 8, w: plate.w, h: 16 };
        const playerOn =
          p.x + p.w > plateRect.x &&
          p.x < plateRect.x + plateRect.w &&
          p.y + p.h > plateRect.y &&
          p.y < plateRect.y + plateRect.h;
        const crateOn = sim.crates.some(
          (c) =>
            c.x + c.size > plateRect.x &&
            c.x < plateRect.x + plateRect.w &&
            c.y + c.size > plateRect.y &&
            c.y < plateRect.y + plateRect.h
        );
        if (playerOn || crateOn) nextOpenGates.push(plate.targetGateId);
      });
      mission.empTargets.forEach((t) => {
        if (sim.activatedEmpTargets.includes(t.id)) nextOpenGates.push(t.targetGateId);
      });
      if (sim.boss && !sim.boss.alive) {
        mission.gates.forEach((g) => nextOpenGates.push(g.id));
      }
      nextOpenGates.forEach((gid) => {
        if (!sim.openGateIds.includes(gid)) {
          synth.playPlateToggle();
          const gate = mission.gates.find((g) => g.id === gid);
          if (gate) {
            spawnBurst(gate.x + gate.w / 2, gate.y + gate.h / 2, '#34d399', 14, 3);
            addFloatingText(gate.x - 20, gate.y, 'TOR GEÖFFNET', '#34d399');
          }
        }
      });
      sim.openGateIds = nextOpenGates;

      const solidWalls: { x: number; y: number; w: number; h: number; dx?: number; dy?: number }[] = [
        ...sim.platforms,
        ...mission.gates
          .filter((g) => !sim.openGateIds.includes(g.id))
          .map((g) => ({ x: g.x, y: g.y, w: g.w, h: g.h })),
      ];

      // 3. Player Physics with Character & Pet Speed/Jump Perks
      const petSpeedBoost = activePet?.id === 'pet_flocke' ? 1.1 : 1.0;
      const maxSpeed = 5.8 * activeChar.speedBonus * petSpeedBoost * (p.crouching ? 0.55 : 1);
      const moveAccel = 0.85 * activeChar.speedBonus;
      if (sim.keys.left) {
        p.vx -= moveAccel;
        p.facing = -1;
      }
      if (sim.keys.right) {
        p.vx += moveAccel;
        p.facing = 1;
      }
      p.vx *= p.onGround ? 0.82 : 0.9;
      if (Math.abs(p.vx) < 0.08) p.vx = 0;
      p.vx = Math.max(-maxSpeed, Math.min(maxSpeed, p.vx));

      const playerGScale = getGravityScale(p.x + p.w / 2, p.y + p.h / 2);
      p.vy += mission.gravity * sim.gravityDir * playerGScale;
      p.vy = Math.max(-18, Math.min(16, p.vy));

      if (p.onGround) {
        p.coyoteTimer = 7;
        p.doubleJumpUsed = false;
      } else if (p.coyoteTimer > 0) {
        p.coyoteTimer--;
      }

      const jumpVel = -11.6 * activeChar.jumpBonus;
      if (sim.keys.jumpPressedThisFrame) {
        if (p.coyoteTimer > 0) {
          p.vy = jumpVel * sim.gravityDir;
          p.onGround = false;
          p.coyoteTimer = 0;
          synth.playJump();
          spawnBurst(p.x + p.w / 2, sim.gravityDir === 1 ? p.y + p.h : p.y, '#94a3b8', 6, 2);
        } else if (hasJetBoots && !p.doubleJumpUsed) {
          p.vy = jumpVel * 0.93 * sim.gravityDir;
          p.doubleJumpUsed = true;
          synth.playJump();
          spawnBurst(p.x + p.w / 2, p.y + p.h / 2, '#38bdf8', 12, 3.5);
        }
      }
      sim.keys.jumpPressedThisFrame = false;

      const wasOnGround = p.onGround;
      p.onGround = false;
      p.x += p.vx;
      p.x = Math.max(0, Math.min(WORLD_WIDTH - p.w, p.x));

      for (const wall of solidWalls) {
        const ox = Math.min(p.x + p.w, wall.x + wall.w) - Math.max(p.x, wall.x);
        const oy = Math.min(p.y + p.h, wall.y + wall.h) - Math.max(p.y, wall.y);
        if (ox > 0 && oy > 4) {
          if (p.x + p.w / 2 < wall.x + wall.w / 2) p.x -= ox;
          else p.x += ox;
          p.vx = 0;
        }
      }

      sim.crates.forEach((c) => {
        const ox = Math.min(p.x + p.w, c.x + c.size) - Math.max(p.x, c.x);
        const oy = Math.min(p.y + p.h, c.y + c.size) - Math.max(p.y, c.y);
        if (ox > 0 && oy > 8) {
          const pushFactor = c.heavy ? 0.55 : 0.85;
          if (p.x + p.w / 2 < c.x + c.size / 2) {
            c.x += ox * pushFactor;
            c.vx = Math.max(c.vx, 2.2 * pushFactor);
            p.x -= ox * (1 - pushFactor);
          } else {
            c.x -= ox * pushFactor;
            c.vx = Math.min(c.vx, -2.2 * pushFactor);
            p.x += ox * (1 - pushFactor);
          }
        }
      });

      p.y += p.vy;
      if (p.y < 0) {
        p.y = 0;
        if (sim.gravityDir === -1) p.onGround = true;
        p.vy = 0;
      }
      if (p.y + p.h > WORLD_HEIGHT + 40) {
        damagePlayer(250);
        return;
      }

      for (const wall of solidWalls) {
        const ox = Math.min(p.x + p.w, wall.x + wall.w) - Math.max(p.x, wall.x);
        const oy = Math.min(p.y + p.h, wall.y + wall.h) - Math.max(p.y, wall.y);
        if (ox > 2 && oy > 0) {
          const hitFromTop = p.y + p.h / 2 < wall.y + wall.h / 2;
          if (hitFromTop) {
            p.y -= oy;
            if (sim.gravityDir === 1) {
              if (!wasOnGround && p.vy > 4) synth.playLand();
              p.onGround = true;
              if (wall.dx) p.x += wall.dx;
              if (wall.dy) p.y += wall.dy;
            }
          } else {
            p.y += oy;
            if (sim.gravityDir === -1) {
              if (!wasOnGround && p.vy < -4) synth.playLand();
              p.onGround = true;
              if (wall.dx) p.x += wall.dx;
              if (wall.dy) p.y += wall.dy;
            }
          }
          p.vy = 0;
        }
      }

      sim.crates.forEach((c) => {
        const ox = Math.min(p.x + p.w, c.x + c.size) - Math.max(p.x, c.x);
        const oy = Math.min(p.y + p.h, c.y + c.size) - Math.max(p.y, c.y);
        if (ox > 4 && oy > 0) {
          const hitFromTop = p.y + p.h / 2 < c.y + c.size / 2;
          if (hitFromTop && sim.gravityDir === 1 && p.vy >= 0) {
            p.y -= oy;
            p.vy = 0;
            p.onGround = true;
          } else if (!hitFromTop && sim.gravityDir === -1 && p.vy <= 0) {
            p.y += oy;
            p.vy = 0;
            p.onGround = true;
          }
        }
      });

      // Pet Spring Follow
      if (activePet) {
        const targetPetX = p.x + (p.facing === 1 ? -26 : p.w + 26);
        const targetPetY = p.y - 12 + Math.sin(sim.time * 4) * 5;
        sim.pet.x += (targetPetX - sim.pet.x) * 0.09;
        sim.pet.y += (targetPetY - sim.pet.y) * 0.09;
      }

      // Magnet Glove
      if (hasMagnetGlove && sim.keys.magnet) {
        let closest: CrateState | null = null;
        let minDist = 270;
        const px = p.x + p.w / 2;
        const py = p.y + p.h / 2;
        sim.crates.forEach((c) => {
          const d = Math.hypot(c.x + c.size / 2 - px, c.y + c.size / 2 - py);
          if (d < minDist && d > 36) {
            minDist = d;
            closest = c;
          }
        });
        if (closest) {
          const t = closest as CrateState;
          const dx = px - (t.x + t.size / 2);
          const dy = py - (t.y + t.size / 2);
          const d = Math.hypot(dx, dy) || 1;
          t.vx += (dx / d) * 0.68;
          t.vy += (dy / d) * 0.48;
        }
      }

      // 4. Bounce Pads
      mission.bouncePads.forEach((pad) => {
        if (
          p.x + p.w > pad.x &&
          p.x < pad.x + pad.w &&
          p.y + p.h >= pad.y - 4 &&
          p.y + p.h <= pad.y + 18 &&
          sim.gravityDir === 1
        ) {
          p.vy = pad.power * activeChar.jumpBonus;
          p.onGround = false;
          p.doubleJumpUsed = false;
          synth.playBounce();
          spawnBurst(pad.x + pad.w / 2, pad.y, '#fbbf24', 12, 4);
        }
      });

      // 5. Crates Physics
      sim.crates.forEach((c, idx) => {
        const gScale = getGravityScale(c.x + c.size / 2, c.y + c.size / 2);
        c.vy += mission.gravity * sim.gravityDir * gScale * (c.heavy ? 1.15 : 1);
        c.vy = Math.max(-14, Math.min(14, c.vy));
        c.vx *= 0.86;
        if (Math.abs(c.vx) < 0.05) c.vx = 0;

        c.x += c.vx;
        c.x = Math.max(0, Math.min(WORLD_WIDTH - c.size, c.x));
        for (const wall of solidWalls) {
          const ox = Math.min(c.x + c.size, wall.x + wall.w) - Math.max(c.x, wall.x);
          const oy = Math.min(c.y + c.size, wall.y + wall.h) - Math.max(c.y, wall.y);
          if (ox > 0 && oy > 4) {
            if (c.x + c.size / 2 < wall.x + wall.w / 2) c.x -= ox;
            else c.x += ox;
            c.vx = 0;
          }
        }

        c.y += c.vy;
        if (c.y < 0) {
          c.y = 0;
          c.vy = 0;
        }
        c.onGround = false;
        for (const wall of solidWalls) {
          const ox = Math.min(c.x + c.size, wall.x + wall.w) - Math.max(c.x, wall.x);
          const oy = Math.min(c.y + c.size, wall.y + wall.h) - Math.max(c.y, wall.y);
          if (ox > 2 && oy > 0) {
            const impact = Math.abs(c.vy);
            if (c.y + c.size / 2 < wall.y + wall.h / 2) {
              c.y -= oy;
              if (sim.gravityDir === 1) {
                c.onGround = true;
                if (wall.dx) c.x += wall.dx;
                if (wall.dy) c.y += wall.dy;
              }
            } else {
              c.y += oy;
              if (sim.gravityDir === -1) c.onGround = true;
            }
            if (impact > 4.5) {
              synth.playCrateImpact();
              spawnBurst(c.x + c.size / 2, c.y + c.size, '#94a3b8', 7, 2.5);
            }
            c.vy = 0;
          }
        }

        sim.crates.forEach((other, j) => {
          if (idx === j) return;
          const ox = Math.min(c.x + c.size, other.x + other.size) - Math.max(c.x, other.x);
          const oy = Math.min(c.y + c.size, other.y + other.size) - Math.max(c.y, other.y);
          if (ox > 0 && oy > 0) {
            if (ox < oy) {
              if (c.x < other.x) c.x -= ox * 0.5;
              else c.x += ox * 0.5;
              c.vx = 0;
            } else {
              if (c.y < other.y) c.y -= oy;
              else c.y += oy;
              c.vy = 0;
            }
          }
        });

        mission.bouncePads.forEach((pad) => {
          if (
            c.x + c.size > pad.x &&
            c.x < pad.x + pad.w &&
            c.y + c.size >= pad.y - 4 &&
            c.y + c.size <= pad.y + 18 &&
            sim.gravityDir === 1
          ) {
            c.vy = pad.power * 0.88;
            synth.playBounce();
          }
        });

        const inLava = mission.hazards.some(
          (h) =>
            h.type === 'lava' &&
            c.x + c.size > h.x &&
            c.x < h.x + h.w &&
            c.y + c.size > h.y &&
            c.y < h.y + h.h
        );
        if (inLava || c.y > WORLD_HEIGHT + 30) {
          c.x = c.spawnX;
          c.y = c.spawnY;
          c.vx = 0;
          c.vy = 0;
          spawnBurst(c.x + c.size / 2, c.y + c.size / 2, '#38bdf8', 12, 3);
        }
      });

      // 6. Gravity Switches
      mission.gravitySwitches.forEach((gs) => {
        if (
          Math.hypot(gs.x - (p.x + p.w / 2), gs.y - (p.y + p.h / 2)) < 28 &&
          sim.gravitySwitchCooldown <= 0
        ) {
          sim.gravityDir = sim.gravityDir === 1 ? -1 : 1;
          sim.gravitySwitchCooldown = 45;
          setHudGravityDir(sim.gravityDir);
          synth.playGravityFlip();
          spawnBurst(gs.x, gs.y, '#c084fc', 20, 4.5);
          addFloatingText(gs.x - 30, gs.y - 18, 'SCHWERKRAFT UMGEKEHRT!', '#e879f9');
        }
      });

      // 7. EMP / Weapon Projectiles
      for (let i = sim.empOrbs.length - 1; i >= 0; i--) {
        const orb = sim.empOrbs[i];
        const gScale = getGravityScale(orb.x, orb.y);
        orb.vy += (orb.freezesDrones ? 0.08 : 0.25) * sim.gravityDir * gScale;
        orb.x += orb.vx;
        orb.y += orb.vy;
        orb.life--;

        if (orb.x < 6 || orb.x > WORLD_WIDTH - 6) {
          orb.vx = -orb.vx * 0.9;
          orb.x = Math.max(6, Math.min(WORLD_WIDTH - 6, orb.x));
          orb.bounces++;
          synth.playEmpBounce();
        }
        if (orb.y < 6 || orb.y > WORLD_HEIGHT - 6) {
          orb.vy = -orb.vy * 0.85;
          orb.y = Math.max(6, Math.min(WORLD_HEIGHT - 6, orb.y));
          orb.bounces++;
          synth.playEmpBounce();
        }

        for (const wall of solidWalls) {
          if (
            orb.x + 6 > wall.x &&
            orb.x - 6 < wall.x + wall.w &&
            orb.y + 6 > wall.y &&
            orb.y - 6 < wall.y + wall.h
          ) {
            const ox = Math.min(orb.x + 6, wall.x + wall.w) - Math.max(orb.x - 6, wall.x);
            const oy = Math.min(orb.y + 6, wall.y + wall.h) - Math.max(orb.y - 6, wall.y);
            if (ox < oy) {
              orb.vx = -orb.vx * 0.88;
              orb.x += orb.x < wall.x + wall.w / 2 ? -ox : ox;
            } else {
              orb.vy = -orb.vy * 0.85;
              orb.y += orb.y < wall.y + wall.h / 2 ? -oy : oy;
            }
            orb.bounces++;
            synth.playEmpBounce();
            spawnBurst(orb.x, orb.y, orb.color, 5, 2);
            break;
          }
        }

        // Vortex Blaster pushes crates!
        if (orb.vortexPush) {
          sim.crates.forEach((c) => {
            if (
              orb.x + 8 > c.x &&
              orb.x - 8 < c.x + c.size &&
              orb.y + 8 > c.y &&
              orb.y - 8 < c.y + c.size
            ) {
              c.vx += orb.vx * 0.65;
              c.vy -= 4.5 * sim.gravityDir;
              spawnBurst(orb.x, orb.y, '#fb923c', 10, 3);
            }
          });
        }

        let hitSomething = false;
        mission.empTargets.forEach((t) => {
          if (Math.hypot(orb.x - t.x, orb.y - t.y) < 22) {
            if (!sim.activatedEmpTargets.includes(t.id)) {
              sim.activatedEmpTargets.push(t.id);
              sim.score += 200;
              setHudScore(sim.score);
              synth.playPlateToggle();
              spawnBurst(t.x, t.y, '#38bdf8', 18, 4.5);
              addFloatingText(t.x - 20, t.y - 16, '+200 EMP SENSOR!', '#38bdf8');
            }
            hitSomething = true;
          }
        });

        mission.gravitySwitches.forEach((gs) => {
          if (Math.hypot(orb.x - gs.x, orb.y - gs.y) < 22 && sim.gravitySwitchCooldown <= 0) {
            sim.gravityDir = sim.gravityDir === 1 ? -1 : 1;
            sim.gravitySwitchCooldown = 35;
            setHudGravityDir(sim.gravityDir);
            synth.playGravityFlip();
            spawnBurst(gs.x, gs.y, '#c084fc', 18, 4);
            addFloatingText(gs.x - 30, gs.y - 16, 'SCHWERKRAFT UMGEKEHRT!', '#e879f9');
            hitSomething = true;
          }
        });

        sim.drones.forEach((d) => {
          if (!d.alive) return;
          if (Math.hypot(orb.x - d.x, orb.y - d.y) < 26) {
            d.hp -= 1;
            hitSomething = true;
            if (d.hp <= 0) {
              d.alive = false;
              sim.dronesDefeated++;
              sim.score += d.isMonster ? 450 : 300;
              setHudScore(sim.score);
              synth.playExplosion();
              spawnBurst(d.x, d.y, orb.freezesDrones ? '#67e8f9' : '#fbbf24', 28, 5.5);
              sim.shockwaves.push({
                x: d.x,
                y: d.y,
                radius: 6,
                maxRadius: 56,
                color: orb.color,
                alpha: 1,
              });
              addFloatingText(
                d.x - 30,
                d.y - 18,
                d.isMonster
                  ? '+450 MONSTER BESIEGT!'
                  : orb.freezesDrones
                  ? '+300 EINGEFROREN!'
                  : '+300 DROHNE ZERSTÖRT!',
                orb.color
              );
            } else {
              synth.playEmpBounce();
              spawnBurst(d.x, d.y, orb.color, 10, 3);
              addFloatingText(d.x - 16, d.y - 16, 'TREFFER!', orb.color);
            }
          }
        });

        if (sim.boss && sim.boss.alive) {
          const b = sim.boss;
          if (
            orb.x + 8 > b.x &&
            orb.x - 8 < b.x + b.w &&
            orb.y + 8 > b.y &&
            orb.y - 8 < b.y + b.h
          ) {
            const dmg = orb.freezesDrones ? 30 : orb.vortexPush ? 36 : 26;
            b.hp = Math.max(0, b.hp - dmg);
            b.hitFlash = 10;
            hitSomething = true;
            synth.playEmpBounce();
            spawnBurst(orb.x, orb.y, b.accentColor, 12, 4);
            addFloatingText(b.x, b.y - 14, `-${dmg} HP`, b.accentColor);
            if (b.hp <= 0) {
              b.alive = false;
              sim.score += 2000;
              setHudScore(sim.score);
              synth.playBossRoar();
              spawnBurst(b.x + b.w / 2, b.y + b.h / 2, '#fbbf24', 52, 7.5);
              sim.shockwaves.push({
                x: b.x + b.w / 2,
                y: b.y + b.h / 2,
                radius: 12,
                maxRadius: 140,
                color: '#fbbf24',
                alpha: 1,
              });
              addFloatingText(b.x - 30, b.y - 26, `${b.name} BESIEGT! PORTAL OFFEN!`, '#fbbf24');
            }
          }
        }

        if (hitSomething || orb.bounces > 4 || orb.life <= 0) {
          sim.empOrbs.splice(i, 1);
        }
      }

      // 7b. Monster Boss Physics & AI
      if (sim.boss && sim.boss.alive) {
        const b = sim.boss;
        if (b.hitFlash > 0) b.hitFlash--;
        const pCenter = p.x + p.w / 2;
        const bCenter = b.x + b.w / 2;
        b.facing = pCenter >= bCenter ? 1 : -1;
        b.vx = b.facing * b.speed;
        b.vy += mission.gravity * 0.9;
        b.jumpTimer--;
        if (b.jumpTimer <= 0 && b.y + b.h >= 488) {
          b.vy = b.jumpPower;
          b.jumpTimer = 95 + Math.floor(Math.random() * 55);
          synth.playJump();
        }
        b.x = Math.max(40, Math.min(WORLD_WIDTH - 90, b.x + b.vx));
        b.y += b.vy;
        if (b.y + b.h >= 490) {
          b.y = 490 - b.h;
          b.vy = 0;
        }
        // Crate crush on Boss
        sim.crates.forEach((c) => {
          if (
            Math.abs(c.vy) > 2.2 &&
            c.x + c.size > b.x &&
            c.x < b.x + b.w &&
            c.y + c.size > b.y &&
            c.y < b.y + b.h
          ) {
            b.hp = Math.max(0, b.hp - 65);
            b.hitFlash = 14;
            c.vy = -5;
            synth.playExplosion();
            addFloatingText(b.x, b.y - 20, '-65 KINETIK!', '#fb923c');
            if (b.hp <= 0) {
              b.alive = false;
              sim.score += 2000;
              setHudScore(sim.score);
              synth.playBossRoar();
            }
          }
        });
        // Boss contact damage on player
        if (
          b.alive &&
          p.x + p.w > b.x + 6 &&
          p.x < b.x + b.w - 6 &&
          p.y + p.h > b.y + 6 &&
          p.y < b.y + b.h - 4
        ) {
          damagePlayer(38);
          p.vx = (pCenter < bCenter ? -1 : 1) * 8;
          p.vy = -6.5;
        }
      }

      // 8. Drones Patrol, Vision Cone Detection & Kinetic Crush
      const hiddenBehindCrate = sim.crates.some(
        (c) =>
          Math.abs(c.x + c.size / 2 - (p.x + p.w / 2)) < 46 &&
          Math.abs(c.y + c.size / 2 - (p.y + p.h / 2)) < 42
      );
      const effectiveStealthMult =
        (1 - activeArmor.stealthReduction) * (activePet?.id === 'pet_nyx' ? 0.75 : 1);

      sim.drones.forEach((d) => {
        if (!d.alive) return;
        d.x += d.speed * d.dir;
        if (Math.abs(d.x - d.originX) >= d.patrolRange) d.dir *= -1;

        // Vision Cone Detection Check
        const px = p.x + p.w / 2;
        const py = p.y + p.h / 2;
        const dxToPlayer = px - d.x;
        const dyToPlayer = Math.abs(py - d.y);
        const effVision = d.visionRange * effectiveStealthMult * (p.crouching ? 0.6 : 1);
        const inFront = d.dir === 1 ? dxToPlayer > 0 && dxToPlayer < effVision : dxToPlayer < 0 && -dxToPlayer < effVision;

        if (inFront && dyToPlayer < 45 && !(p.crouching && hiddenBehindCrate)) {
          if (!sim.detected) {
            sim.detected = true;
            setIsDetected(true);
            addFloatingText(d.x - 20, d.y - 26, 'ENTDECKT!', '#f43f5e');
          }
        }

        // Kinetic crate crush
        sim.crates.forEach((c) => {
          const dist = Math.hypot(c.x + c.size / 2 - d.x, c.y + c.size / 2 - d.y);
          if (dist < c.size / 2 + 20 && Math.abs(c.vy) > 1.8) {
            d.alive = false;
            sim.dronesDefeated++;
            sim.score += 450;
            setHudScore(sim.score);
            synth.playExplosion();
            spawnBurst(d.x, d.y, '#fb923c', 32, 6);
            sim.shockwaves.push({
              x: d.x,
              y: d.y,
              radius: 8,
              maxRadius: 68,
              color: '#f97316',
              alpha: 1,
            });
            addFloatingText(d.x - 35, d.y - 20, '+450 KINETIK-TREFFER!', '#fb923c');
          }
        });

        if (!d.alive) return;
        if (Math.hypot(px - d.x, py - d.y) < 28) {
          damagePlayer(35);
          p.vx = (px < d.x ? -1 : 1) * 6;
          p.vy = -5 * sim.gravityDir;
        }
      });

      // 9. Hazards & Pendulums
      mission.hazards.forEach((h) => {
        if (
          p.x + p.w > h.x + 2 &&
          p.x < h.x + h.w - 2 &&
          p.y + p.h > h.y + 2 &&
          p.y < h.y + h.h - 2
        ) {
          damagePlayer(h.type === 'lava' ? 250 : 35);
        }
      });

      mission.pendulums.forEach((pen) => {
        const angle = pen.maxAngle * Math.sin(sim.time * pen.speed);
        const bobX = pen.pivotX + Math.sin(angle) * pen.length;
        const bobY = pen.pivotY + Math.cos(angle) * pen.length;
        if (Math.hypot(p.x + p.w / 2 - bobX, p.y + p.h / 2 - bobY) < 26) {
          damagePlayer(30);
          p.vx = (p.x + p.w / 2 < bobX ? -1 : 1) * 6.5;
        }
      });

      // 10. Collectibles, Stealth Targets, Substance X-24, Gems & Seasonal Trees
      const px = p.x + p.w / 2;
      const py = p.y + p.h / 2;

      mission.collectibles.forEach((col) => {
        if (sim.coresCollected.includes(col.id)) return;
        if (Math.hypot(px - col.x, py - col.y) < 28) {
          sim.coresCollected.push(col.id);
          sim.score += 250;
          setHudScore(sim.score);
          setHudCores(sim.coresCollected.length);
          synth.playCollect();
          spawnBurst(col.x, col.y, '#fbbf24', 18, 4);
          addFloatingText(col.x - 16, col.y - 16, '+250 DATENKERN', '#fbbf24');
        }
      });

      mission.stealthTargets.forEach((st) => {
        if (sim.stealsDone.includes(st.id)) return;
        if (Math.hypot(px - st.x, py - st.y) < 30) {
          sim.stealsDone.push(st.id);
          sim.score += 350;
          setHudScore(sim.score);
          setHudSteals(sim.stealsDone.length);
          synth.playSteal();
          spawnBurst(st.x, st.y, '#34d399', 20, 4);
          if (mission.isEscapeMission && !sim.escapeArmed) {
            sim.escapeArmed = true;
            addFloatingText(st.x - 36, st.y - 18, 'PISTOLE ZURÜCKEROBERT!', '#38bdf8');
          } else {
            addFloatingText(
              st.x - 30,
              st.y - 18,
              st.kind === 'loot' ? '+350 BEUTE GESTOHLEN!' : '+350 TERMINAL HACK!',
              '#34d399'
            );
          }
        }
      });

      mission.substanceVials.forEach((vial) => {
        if (sim.vialsCollected.includes(vial.id)) return;
        if (Math.hypot(px - vial.x, py - vial.y) < 28) {
          sim.vialsCollected.push(vial.id);
          sim.magicCharges += 2;
          sim.score += 200;
          setMagicCharges(sim.magicCharges);
          setHudScore(sim.score);
          synth.playMagic();
          spawnBurst(vial.x, vial.y, '#c084fc', 22, 4.5);
          addFloatingText(vial.x - 24, vial.y - 18, 'SUBSTANZ X-24 (+2 MAGIE)', '#e879f9');
        }
      });

      mission.gemSpawns.forEach((gem) => {
        if (sim.gemsCollected.includes(gem.id)) return;
        if (Math.hypot(px - gem.x, py - gem.y) < 28) {
          sim.gemsCollected.push(gem.id);
          sim.score += 400;
          setHudGems(sim.gemsCollected.length);
          setHudScore(sim.score);
          synth.playGem();
          spawnBurst(gem.x, gem.y, '#ec4899', 24, 5);
          addFloatingText(gem.x - 20, gem.y - 18, '+1 SELTENER EDELSTEIN!', '#f472b6');
        }
      });

      mission.treeSpawns.forEach((tree) => {
        if (sim.treesCollected.includes(tree.id)) return;
        if (Math.hypot(px - tree.x, py - tree.y) < 30) {
          sim.treesCollected.push(tree.id);
          sim.score += 300;
          setHudTrees(sim.treesCollected.length);
          setHudScore(sim.score);
          synth.playCollect();
          spawnBurst(tree.x, tree.y, '#10b981', 22, 4.5);
          addFloatingText(tree.x - 24, tree.y - 18, '+1 TANNENBAUM!', '#34d399');
        }
      });

      // 11. Extraction Portal Goal
      if (Math.hypot(px - mission.portal.x, py - mission.portal.y) < 34) {
        sim.finished = true;
        const elapsedSec = Math.max(1, Math.round((Date.now() - sim.startTime) / 1000));
        const timeBonus = Math.max(100, 800 - elapsedSec * 8);
        const stealthBonus = !sim.detected && mission.drones.length > 0 ? 450 : 0;
        const totalMissionScore = sim.score + 500 + timeBonus + stealthBonus;
        setHudScore(totalMissionScore);
        synth.playPortalWin();
        spawnBurst(mission.portal.x, mission.portal.y, '#34d399', 42, 6);
        const summary = {
          score: totalMissionScore,
          cores: sim.coresCollected.length,
          drones: sim.dronesDefeated,
          steals: sim.stealsDone.length,
          gems: sim.gemsCollected.length,
          trees: sim.treesCollected.length,
          undetected: !sim.detected,
          time: elapsedSec,
        };
        setWinSummary(summary);
        setStatusOverlay('won');
        onMissionComplete({
          missionId: mission.id,
          scoreEarned: totalMissionScore,
          coresCollected: sim.coresCollected.length,
          dronesDefeated: sim.dronesDefeated,
          stealsCount: sim.stealsDone.length,
          gemsFound: sim.gemsCollected.length,
          treesFound: sim.treesCollected.length,
          undetected: !sim.detected,
          timeSeconds: elapsedSec,
        });
      }

      // 12. Particles, Shockwaves & Floating Text
      for (let i = sim.particles.length - 1; i >= 0; i--) {
        const pt = sim.particles[i];
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.alpha -= pt.decay;
        if (pt.alpha <= 0) sim.particles.splice(i, 1);
      }
      for (let i = sim.shockwaves.length - 1; i >= 0; i--) {
        const sw = sim.shockwaves[i];
        sw.radius += 2.6;
        sw.alpha -= 0.045;
        if (sw.alpha <= 0 || sw.radius >= sw.maxRadius) sim.shockwaves.splice(i, 1);
      }
      for (let i = sim.floatingTexts.length - 1; i >= 0; i--) {
        const ft = sim.floatingTexts[i];
        ft.y += ft.vy;
        ft.alpha -= 0.018;
        if (ft.alpha <= 0) sim.floatingTexts.splice(i, 1);
      }
    };

    const renderFrame = () => {
      const sim = simRef.current;
      const isNeon = themeMode === 'neon';
      const { neonBg, colorfulBg, winterBg, droneImg } = imagesRef.current;

      const bgImg = mission.isSeasonal ? winterBg : isNeon ? neonBg : colorfulBg;
      const parallaxX = (sim.player.x / WORLD_WIDTH - 0.5) * -28;

      ctx.fillStyle = isNeon ? '#050816' : '#bae6fd';
      ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

      if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
        ctx.save();
        ctx.globalAlpha = isNeon ? 0.38 : 0.45;
        ctx.drawImage(bgImg, parallaxX - 20, -10, WORLD_WIDTH + 40, WORLD_HEIGHT + 20);
        ctx.restore();
      }

      ctx.fillStyle = isNeon ? 'rgba(5, 8, 22, 0.54)' : 'rgba(255, 255, 255, 0.36)';
      ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

      // Snowflakes in winter event missions
      if (mission.isSeasonal) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        sim.snowflakes.forEach((sf) => {
          ctx.beginPath();
          ctx.arc(sf.x, sf.y, sf.r, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      // Subtle physics grid
      ctx.strokeStyle = isNeon ? 'rgba(99, 102, 241, 0.08)' : 'rgba(15, 23, 42, 0.06)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < WORLD_WIDTH; gx += 48) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, WORLD_HEIGHT);
        ctx.stroke();
      }
      for (let gy = 0; gy < WORLD_HEIGHT; gy += 48) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(WORLD_WIDTH, gy);
        ctx.stroke();
      }

      // Gravity Zones
      mission.gravityZones.forEach((z) => {
        ctx.save();
        ctx.fillStyle = isNeon ? 'rgba(14, 165, 233, 0.12)' : 'rgba(6, 182, 212, 0.18)';
        ctx.strokeStyle = isNeon ? '#38bdf8' : '#0284c7';
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 1.5;
        ctx.fillRect(z.x, z.y, z.w, z.h);
        ctx.strokeRect(z.x, z.y, z.w, z.h);
        ctx.setLineDash([]);
        ctx.fillStyle = isNeon ? '#7dd3fc' : '#0369a1';
        ctx.font = 'bold 11px JetBrains Mono, monospace';
        ctx.fillText(z.label, z.x + 10, z.y + 18);
        ctx.restore();
      });

      // Platforms
      sim.platforms.forEach((plat) => {
        ctx.fillStyle = mission.isSeasonal ? '#1e3a5f' : isNeon ? '#1e293b' : '#334155';
        ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
        ctx.fillStyle = mission.isSeasonal
          ? '#e0f2fe'
          : plat.moving
          ? '#38bdf8'
          : isNeon
          ? '#6366f1'
          : '#f59e0b';
        ctx.fillRect(plat.x, plat.y, plat.w, 4);
      });

      // Hazards
      mission.hazards.forEach((h) => {
        if (h.type === 'lava') {
          ctx.fillStyle = 'rgba(244, 63, 94, 0.85)';
          ctx.fillRect(h.x, h.y, h.w, h.h);
          ctx.fillStyle = '#fb923c';
          ctx.fillRect(h.x, h.y, h.w, 4);
        } else {
          ctx.fillStyle = '#f43f5e';
          ctx.fillRect(h.x, h.y, h.w, h.h);
          ctx.fillStyle = '#ffe4e6';
          ctx.fillRect(h.x, h.y + 2, h.w, Math.max(2, h.h - 4));
        }
      });

      // Bounce Pads
      mission.bouncePads.forEach((pad) => {
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(pad.x, pad.y, pad.w, 10);
        ctx.fillStyle = '#fef3c7';
        ctx.fillRect(pad.x + 6, pad.y - 3, pad.w - 12, 4);
      });

      // Plates & EMP Targets & Gates
      mission.plates.forEach((plate) => {
        const active = sim.openGateIds.includes(plate.targetGateId);
        ctx.fillStyle = active ? '#10b981' : '#f59e0b';
        ctx.fillRect(plate.x, plate.ceiling ? plate.y : plate.y - 4, plate.w, 8);
      });

      mission.empTargets.forEach((t) => {
        const active = sim.activatedEmpTargets.includes(t.id);
        ctx.beginPath();
        ctx.arc(t.x, t.y, 15, 0, Math.PI * 2);
        ctx.fillStyle = active ? '#10b981' : '#0284c7';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      });

      mission.gates.forEach((g) => {
        const isOpen = sim.openGateIds.includes(g.id);
        if (isOpen) {
          ctx.strokeStyle = 'rgba(16, 185, 129, 0.45)';
          ctx.setLineDash([4, 4]);
          ctx.strokeRect(g.x, g.y, g.w, g.h);
          ctx.setLineDash([]);
        } else {
          ctx.fillStyle = '#f43f5e';
          ctx.fillRect(g.x, g.y, g.w, g.h);
        }
      });

      // Gravity Switches
      mission.gravitySwitches.forEach((gs) => {
        ctx.save();
        ctx.translate(gs.x, gs.y);
        ctx.rotate(sim.time * 2.5);
        ctx.fillStyle = '#a855f7';
        ctx.fillRect(-11, -11, 22, 22);
        ctx.strokeStyle = '#f3e8ff';
        ctx.lineWidth = 2;
        ctx.strokeRect(-11, -11, 22, 22);
        ctx.restore();
      });

      // Pendulums
      mission.pendulums.forEach((pen) => {
        const angle = pen.maxAngle * Math.sin(sim.time * pen.speed);
        const bobX = pen.pivotX + Math.sin(angle) * pen.length;
        const bobY = pen.pivotY + Math.cos(angle) * pen.length;
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(pen.pivotX, pen.pivotY);
        ctx.lineTo(bobX, bobY);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(bobX, bobY, 16, 0, Math.PI * 2);
        ctx.fillStyle = '#f43f5e';
        ctx.fill();
      });

      // Extraction Portal
      ctx.save();
      ctx.translate(mission.portal.x, mission.portal.y);
      ctx.rotate(sim.time * 2);
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 1.5);
      ctx.stroke();
      ctx.restore();

      // Stealth Targets (Loot Briefcase / Terminal)
      mission.stealthTargets.forEach((st) => {
        if (sim.stealsDone.includes(st.id)) return;
        ctx.save();
        ctx.fillStyle = st.kind === 'loot' ? '#10b981' : '#38bdf8';
        ctx.fillRect(st.x - 13, st.y - 11, 26, 22);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.strokeRect(st.x - 13, st.y - 11, 26, 22);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 9px JetBrains Mono, monospace';
        ctx.fillText(st.kind === 'loot' ? 'BEUTE' : 'HACK', st.x - 14, st.y - 16);
        ctx.restore();
      });

      // Substance X-24 Vials
      mission.substanceVials.forEach((vial, idx) => {
        if (sim.vialsCollected.includes(vial.id)) return;
        const bob = Math.sin(sim.time * 4.5 + idx) * 3;
        ctx.save();
        ctx.translate(vial.x, vial.y + bob);
        ctx.fillStyle = '#c084fc';
        ctx.shadowColor = '#a855f7';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.roundRect(-8, -11, 16, 22, 6);
        ctx.fill();
        ctx.fillStyle = '#34d399';
        ctx.fillRect(-5, -2, 10, 9);
        ctx.restore();
      });

      // Rare Gems
      mission.gemSpawns.forEach((gem, idx) => {
        if (sim.gemsCollected.includes(gem.id)) return;
        const bob = Math.sin(sim.time * 5 + idx) * 4;
        ctx.save();
        ctx.translate(gem.x, gem.y + bob);
        ctx.fillStyle = '#ec4899';
        ctx.shadowColor = '#f472b6';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.moveTo(0, -13);
        ctx.lineTo(11, -3);
        ctx.lineTo(7, 11);
        ctx.lineTo(-7, 11);
        ctx.lineTo(-11, -3);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#fdf2f8';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      });

      // Seasonal Winter Trees (Tannenbäume!)
      mission.treeSpawns.forEach((tree) => {
        if (sim.treesCollected.includes(tree.id)) return;
        ctx.save();
        ctx.translate(tree.x, tree.y);
        // Trunk
        ctx.fillStyle = '#78350f';
        ctx.fillRect(-4, 6, 8, 10);
        // Pine layers
        ctx.fillStyle = '#15803d';
        ctx.beginPath();
        ctx.moveTo(0, -18);
        ctx.lineTo(14, 0);
        ctx.lineTo(-14, 0);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(17, 10);
        ctx.lineTo(-17, 10);
        ctx.closePath();
        ctx.fill();
        // Golden Star
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(0, -19, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Data Cores
      mission.collectibles.forEach((col, idx) => {
        if (sim.coresCollected.includes(col.id)) return;
        const bob = Math.sin(sim.time * 4 + idx) * 4;
        ctx.save();
        ctx.translate(col.x, col.y + bob);
        ctx.rotate(sim.time * 1.8);
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(9, 0);
        ctx.lineTo(0, 10);
        ctx.lineTo(-9, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });

      // Crates
      sim.crates.forEach((c) => {
        ctx.fillStyle = c.heavy ? '#475569' : '#d97706';
        ctx.fillRect(c.x, c.y, c.size, c.size);
        ctx.strokeStyle = isNeon ? '#f8fafc' : '#1e293b';
        ctx.lineWidth = 2;
        ctx.strokeRect(c.x, c.y, c.size, c.size);
      });

      // Drones + Vision Cones
      const effectiveStealthMult =
        (1 - activeArmor.stealthReduction) * (activePet?.id === 'pet_nyx' ? 0.75 : 1);
      sim.drones.forEach((d) => {
        if (!d.alive) return;
        const hoverY = d.y + Math.sin(sim.time * 5) * 3;
        const coneLen = d.visionRange * effectiveStealthMult;

        // Vision Cone
        ctx.save();
        ctx.fillStyle = sim.detected
          ? 'rgba(244, 63, 94, 0.2)'
          : 'rgba(251, 191, 36, 0.14)';
        ctx.beginPath();
        ctx.moveTo(d.x, hoverY);
        ctx.lineTo(d.x + d.dir * coneLen, hoverY - 34);
        ctx.lineTo(d.x + d.dir * coneLen, hoverY + 34);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Drone or Monster Enemy Visual
        if (d.isMonster) {
          ctx.save();
          ctx.fillStyle = '#7c2d12';
          ctx.beginPath();
          ctx.arc(d.x, hoverY, 20, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#f97316';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          // Monster horns
          ctx.fillStyle = '#fde68a';
          ctx.beginPath();
          ctx.moveTo(d.x - 14, hoverY - 12);
          ctx.lineTo(d.x - 20, hoverY - 27);
          ctx.lineTo(d.x - 5, hoverY - 17);
          ctx.moveTo(d.x + 14, hoverY - 12);
          ctx.lineTo(d.x + 20, hoverY - 27);
          ctx.lineTo(d.x + 5, hoverY - 17);
          ctx.fill();
          // Glowing eyes
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(d.x + d.dir * 6, hoverY - 3, 4, 0, Math.PI * 2);
          ctx.fill();
          if (d.maxHp > 1) {
            ctx.fillStyle = 'rgba(0,0,0,0.7)';
            ctx.fillRect(d.x - 18, hoverY - 32, 36, 5);
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(d.x - 18, hoverY - 32, (36 * d.hp) / d.maxHp, 5);
          }
          ctx.restore();
        } else {
          ctx.save();
          ctx.beginPath();
          ctx.arc(d.x, hoverY, 19, 0, Math.PI * 2);
          ctx.closePath();
          ctx.clip();
          if (droneImg && droneImg.complete && droneImg.naturalWidth > 0) {
            ctx.drawImage(droneImg, d.x - 20, hoverY - 20, 40, 40);
          } else {
            ctx.fillStyle = '#334155';
            ctx.fill();
          }
          ctx.restore();
          ctx.beginPath();
          ctx.arc(d.x, hoverY, 19, 0, Math.PI * 2);
          ctx.strokeStyle = sim.detected ? '#f43f5e' : '#fb923c';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }
      });

      // Monster King Boss Rendering
      if (sim.boss && sim.boss.alive) {
        const b = sim.boss;
        ctx.save();
        ctx.fillStyle = b.hitFlash > 0 ? '#ffffff' : b.color;
        ctx.beginPath();
        ctx.roundRect(b.x, b.y, b.w, b.h, 10);
        ctx.fill();
        ctx.strokeStyle = b.accentColor;
        ctx.lineWidth = 3;
        ctx.stroke();
        // Crown / Horns
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.moveTo(b.x + 6, b.y);
        ctx.lineTo(b.x + 14, b.y - 16);
        ctx.lineTo(b.x + 26, b.y - 4);
        ctx.lineTo(b.x + 38, b.y - 16);
        ctx.lineTo(b.x + 46, b.y);
        ctx.closePath();
        ctx.fill();
        // Boss Eyes
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(b.x + (b.facing === 1 ? 28 : 10), b.y + 18, 12, 6);
        // Boss Name & HP Bar
        ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
        ctx.fillRect(b.x - 16, b.y - 34, b.w + 32, 9);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(b.x - 16, b.y - 34, ((b.w + 32) * b.hp) / b.maxHp, 9);
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 11px JetBrains Mono, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${b.name} (${b.hp}/${b.maxHp})`, b.x + b.w / 2, b.y - 40);
        ctx.textAlign = 'left';
        ctx.restore();
      }

      // Weapon Projectiles
      sim.empOrbs.forEach((orb) => {
        ctx.save();
        ctx.beginPath();
        ctx.arc(orb.x, orb.y, 6, 0, Math.PI * 2);
        ctx.fillStyle = orb.color;
        ctx.shadowColor = orb.color;
        ctx.shadowBlur = 12;
        ctx.fill();
        ctx.restore();
      });

      // Companion Pet
      if (activePet) {
        ctx.save();
        ctx.fillStyle = activePet.color;
        ctx.shadowColor = activePet.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(sim.pet.x, sim.pet.y, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(sim.pet.x + sim.player.facing * 3, sim.pet.y - 2, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Player Character (Distinct styling per selected character + crouching visual!)
      const p = sim.player;
      if (p.invulnTimer % 6 < 4) {
        ctx.save();
        const cx = p.x + p.w / 2;
        const cy = p.y + p.h / 2;
        ctx.translate(cx, cy);
        if (sim.gravityDir === -1) ctx.scale(1, -1);
        if (p.crouching) ctx.scale(1, 0.72);

        if (p.shield) {
          ctx.strokeStyle = '#34d399';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, 26, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Fox tail if animal fox
        if (activeChar.id === 'char_fox') {
          ctx.fillStyle = '#ea580c';
          ctx.beginPath();
          ctx.ellipse(p.facing === 1 ? -14 : 14, 8, 9, 5, p.facing * -0.4, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = activeChar.colorPrimary;
        ctx.beginPath();
        ctx.roundRect(-12, -10, 24, 26, 5);
        ctx.fill();
        ctx.strokeStyle = activeChar.colorAccent;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(0, -13, 9, 0, Math.PI * 2);
        ctx.fill();

        // Fox / Owl Ears
        if (activeChar.id === 'char_fox' || activeChar.id === 'char_owl') {
          ctx.fillStyle = activeChar.colorPrimary;
          ctx.beginPath();
          ctx.moveTo(-7, -19);
          ctx.lineTo(-4, -27);
          ctx.lineTo(0, -20);
          ctx.moveTo(7, -19);
          ctx.lineTo(4, -27);
          ctx.lineTo(0, -20);
          ctx.fill();
        }

        ctx.fillStyle = activeChar.colorAccent;
        ctx.fillRect(p.facing === 1 ? 0 : -8, -16, 8, 4);
        ctx.restore();
      }

      if (deviceMode === 'pc' && sim.mouse.inside && !sim.finished) {
        const px = p.x + p.w / 2;
        const py = p.y + p.h / 2;
        ctx.save();
        ctx.strokeStyle = isNeon ? 'rgba(56, 189, 248, 0.35)' : 'rgba(37, 99, 235, 0.35)';
        ctx.setLineDash([4, 6]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(sim.mouse.x, sim.mouse.y);
        ctx.stroke();
        ctx.restore();
      }

      sim.shockwaves.forEach((sw) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, sw.alpha);
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });

      sim.particles.forEach((pt) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.alpha);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      sim.floatingTexts.forEach((ft) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, ft.alpha);
        ctx.font = 'bold 12px JetBrains Mono, monospace';
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      });
    };

    const loop = (now: number) => {
      const delta = Math.min(50, now - lastTimestamp);
      lastTimestamp = now;
      accumulator += delta;
      while (accumulator >= FIXED_STEP) {
        stepPhysics();
        accumulator -= FIXED_STEP;
      }
      renderFrame();
      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [
    mission,
    themeMode,
    deviceMode,
    hasJetBoots,
    hasMagnetGlove,
    activeChar,
    activeArmor,
    activePet,
    onMissionComplete,
  ]);

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    simRef.current.mouse.x = ((e.clientX - rect.left) / rect.width) * WORLD_WIDTH;
    simRef.current.mouse.y = ((e.clientY - rect.top) / rect.height) * WORLD_HEIGHT;
    simRef.current.mouse.inside = true;
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (deviceMode !== 'pc') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const tx = ((e.clientX - rect.left) / rect.width) * WORLD_WIDTH;
    const ty = ((e.clientY - rect.top) / rect.height) * WORLD_HEIGHT;
    fireEmpShot(tx, ty);
  };

  const setTouchKey = (key: 'left' | 'right' | 'magnet' | 'crouch', active: boolean) => {
    simRef.current.keys[key] = active;
    if (key === 'crouch') setIsCrouching(active);
  };

  const triggerTouchJump = () => {
    simRef.current.keys.jumpPressedThisFrame = true;
    simRef.current.keys.jump = true;
  };

  return (
    <div className="w-full max-w-5xl mx-auto space-y-4">
      {/* Mission HUD */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 sm:p-4 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              synth.playClick();
              onBackToHub();
            }}
            className="px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Stadtplan
          </button>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Mission {mission.number} · {mission.missionType}
            </div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight">
              {mission.title}
            </h2>
          </div>
        </div>

        {/* Live Telemetry */}
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
            <div>
              <span className="text-slate-500 dark:text-slate-400 block text-[10px]">PUNKTE</span>
              <span className="text-base font-bold text-slate-900 dark:text-white">{hudScore}</span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 block text-[10px]">KERNE</span>
              <span className="text-base font-bold text-amber-500">
                {hudCores}/{mission.collectibles.length}
              </span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 block text-[10px]">TARNUNG</span>
              <span
                className={`text-xs font-bold flex items-center gap-1 ${
                  isDetected ? 'text-rose-500' : 'text-emerald-500'
                }`}
              >
                {isDetected ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                {isDetected ? 'ALARM' : 'SICHER'}
              </span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 block text-[10px]">X-24 MAGIE</span>
              <span className="text-sm font-bold text-purple-500">
                {magicCharges} {magicCooldown > 0 ? `(${magicCooldown}s)` : ''}
              </span>
            </div>
          </div>

          {/* HP Bar */}
          <div className="flex flex-col items-end gap-1">
            <div className="text-[11px] font-mono text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              {hasShield && <Shield className="w-3.5 h-3.5 text-emerald-500" />}
              <span>
                HP: {hudHp}/{activeArmor.maxHp}
              </span>
            </div>
            <div className="w-24 h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-150 ${
                  hudHp > activeArmor.maxHp * 0.5
                    ? 'bg-emerald-500'
                    : hudHp > activeArmor.maxHp * 0.25
                    ? 'bg-amber-500'
                    : 'bg-rose-500'
                }`}
                style={{ width: `${Math.min(100, (hudHp / activeArmor.maxHp) * 100)}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => {
                const next = !sfxOn;
                setSfxOn(next);
                synth.setSfxEnabled(next);
              }}
              className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
              title="Soundeffekte ein/aus"
            >
              {sfxOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <button
              onClick={() => {
                const next = !musicOn;
                setMusicOn(next);
                synth.toggleMusic(next);
              }}
              className={`p-2 rounded-lg cursor-pointer ${
                musicOn
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
              title="Synth-Musik ein/aus"
            >
              <Music className="w-4 h-4" />
            </button>
            <button
              onClick={() => {
                synth.playClick();
                resetMission();
              }}
              className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
              title="Mission neu starten (R)"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Boss Briefing & Physics Tip */}
      <div className="bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 rounded-lg px-4 py-2.5 text-xs text-indigo-900 dark:text-indigo-200 flex flex-wrap items-center justify-between gap-2">
        <span>{mission.physicsHint}</span>
        {deviceMode === 'pc' && (
          <span className="font-mono text-[11px] text-indigo-700 dark:text-indigo-300">
            WASD/Pfeile · Space: Sprung · Shift: Ducken · Klick/E: {activeWeapon ? activeWeapon.name : 'Unbewaffnet'} · Q: Magie · R: Reset
          </span>
        )}
      </div>

      {/* Main Game Viewport */}
      <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-xl bg-slate-950">
        <canvas
          ref={canvasRef}
          width={WORLD_WIDTH}
          height={WORLD_HEIGHT}
          onPointerMove={handleCanvasPointerMove}
          onPointerLeave={() => {
            simRef.current.mouse.inside = false;
          }}
          onClick={handleCanvasClick}
          className={`w-full aspect-[16/9] block select-none touch-none ${
            deviceMode === 'pc' ? 'cursor-crosshair' : ''
          }`}
        />

        {/* Extra Counters Overlay inside top-left of viewport */}
        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-3 text-[11px] font-mono text-white bg-slate-950/75 backdrop-blur-sm px-3 py-1.5 rounded-lg border border-slate-800 pointer-events-none">
          <span>Schwerkraft: {hudGravityDir === 1 ? 'Normal ↓' : 'Umgekehrt ↑'}</span>
          {hudSteals > 0 && <span className="text-emerald-400">· Beute: {hudSteals}</span>}
          {hudGems > 0 && (
            <span className="text-pink-400 flex items-center gap-1">
              · <Gem className="w-3 h-3" /> +{hudGems}
            </span>
          )}
          {hudTrees > 0 && (
            <span className="text-emerald-400 flex items-center gap-1">
              · <Trees className="w-3 h-3" /> +{hudTrees}
            </span>
          )}
        </div>

        {/* Mission Won Overlay */}
        {statusOverlay === 'won' && winSummary && (
          <div className="absolute inset-0 bg-slate-950/92 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center z-20">
            <div className="w-14 h-14 bg-emerald-500/20 border border-emerald-400/50 rounded-2xl flex items-center justify-center text-emerald-400 mb-3">
              <Trophy className="w-7 h-7" />
            </div>
            <h3 className="text-2xl sm:text-3xl font-bold text-white mb-1">Mission erfüllt!</h3>
            <p className="text-slate-300 text-xs sm:text-sm mb-4">
              Direktor Vance zahlt dein Agenten-Gehalt (+{mission.rewardCredits} Credits)
              {winSummary.undetected && mission.drones.length > 0
                ? ' · +Phantom-Stealth-Bonus!'
                : ''}
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full max-w-lg mb-6">
              <div className="bg-slate-900 border border-slate-800 p-3 rounded-xl">
                <span className="text-[11px] text-slate-400 block font-mono">PUNKTE</span>
                <span className="text-xl font-bold text-white font-mono tabular-nums">
                  {winSummary.score}
                </span>
              </div>
              <div className="bg-slate-900 border border-slate-800 p-3 rounded-xl">
                <span className="text-[11px] text-slate-400 block font-mono">DATENKERNE</span>
                <span className="text-xl font-bold text-amber-400 font-mono tabular-nums flex items-center justify-center gap-1">
                  <Star className="w-4 h-4 fill-amber-400" />
                  {winSummary.cores}/{mission.collectibles.length}
                </span>
              </div>
              <div className="bg-slate-900 border border-slate-800 p-3 rounded-xl">
                <span className="text-[11px] text-slate-400 block font-mono">STEALTH / BEUTE</span>
                <span className="text-sm font-bold text-emerald-400 font-mono">
                  {winSummary.undetected ? 'Unentdeckt' : 'Alarm'} ({winSummary.steals})
                </span>
              </div>
              <div className="bg-slate-900 border border-slate-800 p-3 rounded-xl">
                <span className="text-[11px] text-slate-400 block font-mono">FUNDE</span>
                <span className="text-sm font-bold text-pink-400 font-mono">
                  {winSummary.gems} Gem · {winSummary.trees} Baum
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={resetMission}
                className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold rounded-lg flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" /> Nochmal
              </button>
              <button
                onClick={onBackToHub}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-lg flex items-center gap-2 cursor-pointer shadow-lg"
              >
                <Play className="w-4 h-4" /> Zurück zum Stadtplan
              </button>
            </div>
          </div>
        )}

        {/* Mission Lost Overlay */}
        {statusOverlay === 'lost' && (
          <div className="absolute inset-0 bg-slate-950/92 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center z-20">
            <h3 className="text-3xl font-bold text-rose-500 mb-2">Einsatz gescheitert</h3>
            <p className="text-slate-300 text-sm mb-6">
              Deine Anzug-Energie ist auf 0% gefallen. Versuche es mit neuer Taktik erneut!
            </p>
            <div className="flex gap-3">
              <button
                onClick={onBackToHub}
                className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                Zum Stadtplan
              </button>
              <button
                onClick={resetMission}
                className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold rounded-lg flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" /> Neu starten
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Mobile Touch Controls */}
      {deviceMode === 'mobile' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3 select-none touch-none shadow-md">
          <div className="flex items-center gap-2">
            <button
              onPointerDown={() => setTouchKey('left', true)}
              onPointerUp={() => setTouchKey('left', false)}
              onPointerLeave={() => setTouchKey('left', false)}
              onPointerCancel={() => setTouchKey('left', false)}
              className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 active:bg-indigo-600 active:text-white text-slate-900 dark:text-white font-bold text-xl flex items-center justify-center border border-slate-300 dark:border-slate-700"
            >
              ◀
            </button>
            <button
              onPointerDown={() => setTouchKey('right', true)}
              onPointerUp={() => setTouchKey('right', false)}
              onPointerLeave={() => setTouchKey('right', false)}
              onPointerCancel={() => setTouchKey('right', false)}
              className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 active:bg-indigo-600 active:text-white text-slate-900 dark:text-white font-bold text-xl flex items-center justify-center border border-slate-300 dark:border-slate-700"
            >
              ▶
            </button>
            <button
              onPointerDown={() => setTouchKey('crouch', true)}
              onPointerUp={() => setTouchKey('crouch', false)}
              onPointerLeave={() => setTouchKey('crouch', false)}
              className={`w-14 h-14 rounded-2xl border text-[10px] font-bold flex flex-col items-center justify-center ${
                isCrouching
                  ? 'bg-emerald-600 text-white border-emerald-500'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
              }`}
            >
              <EyeOff className="w-4 h-4" />
              <span>DUCKEN</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {magicCharges > 0 && (
              <button
                onPointerDown={triggerMagicPower}
                className="w-14 h-14 rounded-2xl bg-purple-600 active:bg-purple-500 text-white flex flex-col items-center justify-center text-[10px] font-bold shadow-sm"
              >
                <Sparkles className="w-4 h-4" />
                <span>MAGIE</span>
              </button>
            )}
            {hasMagnetGlove && (
              <button
                onPointerDown={() => setTouchKey('magnet', true)}
                onPointerUp={() => setTouchKey('magnet', false)}
                onPointerLeave={() => setTouchKey('magnet', false)}
                className="w-14 h-14 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-700 flex flex-col items-center justify-center text-[10px] font-bold"
              >
                <Magnet className="w-4 h-4" />
                <span>MAGNET</span>
              </button>
            )}
            {hasGravityBelt && (
              <button
                onClick={triggerManualGravityBelt}
                disabled={beltCooldown > 0}
                className="w-14 h-14 rounded-2xl bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-300 dark:border-purple-700 flex flex-col items-center justify-center text-[10px] font-bold disabled:opacity-40"
              >
                <RefreshCw className="w-4 h-4" />
                <span>{beltCooldown > 0 ? `${beltCooldown}s` : 'FLIP'}</span>
              </button>
            )}
            <button
              onPointerDown={() => fireEmpShot()}
              className="w-14 h-14 rounded-2xl bg-sky-500 active:bg-sky-400 text-white font-bold text-[10px] flex flex-col items-center justify-center gap-0.5 shadow-md"
            >
              <Crosshair className="w-4 h-4" />
              <span>FEUER</span>
            </button>
            <button
              onPointerDown={triggerTouchJump}
              onPointerUp={() => {
                simRef.current.keys.jump = false;
              }}
              className="w-16 h-14 rounded-2xl bg-indigo-600 active:bg-indigo-500 text-white font-bold text-xs flex flex-col items-center justify-center gap-0.5 shadow-md"
            >
              <Zap className="w-4 h-4" />
              <span>SPRUNG</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
