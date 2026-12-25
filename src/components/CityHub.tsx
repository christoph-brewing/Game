/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Play,
  CheckCircle2,
  Flame,
  Gift,
  Monitor,
  Smartphone,
  Moon,
  Sun,
  Trophy,
  Cloud,
  Zap,
  Gem,
  ShieldCheck,
  Trees,
  EyeOff,
  Briefcase,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { MISSIONS, AGENT_RANKS, CHARACTERS } from '../data/missions';
import { synth } from '../audio/synthEngine';
import type { AgentProfile, AppScreen, MissionDef, ThemeMode, DeviceMode } from '../types/game';

interface CityHubProps {
  profile: AgentProfile;
  themeMode: ThemeMode;
  deviceMode: DeviceMode;
  isGoogleSignedIn: boolean;
  canClaimDaily: boolean;
  isStreakMissed: boolean;
  onSelectTheme: (mode: ThemeMode) => void;
  onSelectDevice: (mode: DeviceMode) => void;
  onStartMission: (mission: MissionDef) => void;
  onOpenDailyModal: () => void;
  onOpenAuthModal: () => void;
  onNavigateScreen: (screen: AppScreen) => void;
}

export const CityHub: React.FC<CityHubProps> = ({
  profile,
  themeMode,
  deviceMode,
  isGoogleSignedIn,
  canClaimDaily,
  isStreakMissed,
  onSelectTheme,
  onSelectDevice,
  onStartMission,
  onOpenDailyModal,
  onOpenAuthModal,
  onNavigateScreen,
}) => {
  const completedCount = profile.completedLevels.length;
  const currentRank =
    [...AGENT_RANKS].reverse().find((r) => completedCount >= r.minMissions) || AGENT_RANKS[0];
  const nextRank = AGENT_RANKS.find((r) => r.minMissions > completedCount) || null;
  const activeChar =
    CHARACTERS.find((c) => c.id === profile.equippedCharacter) || CHARACTERS[1];

  const backdropUrl =
    themeMode === 'neon'
      ? '/src/assets/images/city_neon_backdrop_1798187606446.jpg'
      : '/src/assets/images/city_colorful_backdrop_1798187606604.jpg';

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6">
      {/* Hero City Banner */}
      <section className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-xl min-h-[280px] flex items-end">
        <img
          src={backdropUrl}
          alt={
            themeMode === 'neon'
              ? 'Futuristische Neon-Stadt bei Nacht'
              : 'Farbenfrohe Zukunftsstadt bei Tag'
          }
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          className={`absolute inset-0 ${
            themeMode === 'neon'
              ? 'bg-gradient-to-t from-slate-950 via-slate-950/75 to-slate-950/30'
              : 'bg-gradient-to-t from-slate-900/90 via-slate-900/55 to-transparent'
          }`}
        />

        <div className="relative z-10 w-full p-6 sm:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          {/* Active Character & Rank */}
          <div className="flex items-start sm:items-center gap-5">
            <img
              src={activeChar.portraitUrl}
              alt={activeChar.name}
              referrerPolicy="no-referrer"
              className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover border-2 border-indigo-400 shadow-lg shrink-0"
            />
            <div className="space-y-1.5">
              <div className="text-xs font-mono text-indigo-300 flex flex-wrap items-center gap-2">
                <span>SEKTION NULL · {activeChar.name.toUpperCase()}</span>
                <span aria-hidden="true">·</span>
                <span>RANG: {currentRank.title.toUpperCase()}</span>
                {profile.isAdmin && (
                  <span className="inline-flex items-center gap-1 text-amber-300 font-bold">
                    <ShieldCheck className="w-3.5 h-3.5" /> ADMIN
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-4xl font-extrabold font-display text-white tracking-tight">
                {profile.isAdmin ? 'Admin' : `Agent ${profile.displayName}`}
              </h1>

              <p className="text-slate-200 text-xs sm:text-sm max-w-xl leading-relaxed">
                Beherrsche Schwerkraft, Schleichen und X-24 Magie. Verdiene Bezahlung beim Chef, kauf neue Figuren mit Edelsteinen und hol dir Haustiere!
              </p>
            </div>
          </div>

          {/* Daily Streak + Account Login CTA */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              onClick={() => {
                synth.playClick();
                onOpenDailyModal();
              }}
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-transform hover:scale-105 cursor-pointer border ${
                isStreakMissed
                  ? 'bg-rose-600 hover:bg-rose-500 text-white border-rose-400 shadow-lg'
                  : canClaimDaily
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-300 shadow-lg'
                  : 'bg-slate-900/80 hover:bg-slate-800 text-white border-slate-700'
              }`}
            >
              {canClaimDaily || isStreakMissed ? (
                <Gift className="w-4 h-4" />
              ) : (
                <Flame className="w-4 h-4 text-orange-400" />
              )}
              <span>
                {isStreakMissed
                  ? 'Tagesserie verloren!'
                  : canClaimDaily
                  ? `Tagesbelohnung (${profile.streak}d)`
                  : `Tagesserie: ${profile.streak} Tage`}
              </span>
            </button>

            <button
              onClick={() => {
                synth.playClick();
                onOpenAuthModal();
              }}
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer border ${
                isGoogleSignedIn
                  ? 'bg-slate-900/85 hover:bg-slate-800 text-emerald-300 border-emerald-500/50'
                  : 'bg-indigo-600 hover:bg-indigo-500 text-white border-indigo-400 shadow-lg'
              }`}
            >
              <Cloud className="w-4 h-4" />
              <span>{isGoogleSignedIn ? 'Cloud aktiv · Konto' : 'Login & Cloud-Tresor'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Boss Briefing & Rank Promotion Card + Quick Navigation */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4 shadow-sm">
          <img
            src="/src/assets/images/boss_director_portrait_1798189734505.jpg"
            alt="Direktor Vance"
            referrerPolicy="no-referrer"
            className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover border border-amber-400/60 shrink-0"
          />
          <div className="flex-1 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-mono font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5" />
                DER CHEF · DIREKTOR VANCE · GEHALTS-BONUS x{currentRank.salaryMultiplier.toFixed(2)}
              </div>
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                {nextRank
                  ? `Nächste Beförderung: ${nextRank.title} (${nextRank.minMissions - completedCount} Missionen)`
                  : 'Höchster Agentenrang erreicht!'}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              „Willkommen zurück, {profile.isAdmin ? 'Chef' : profile.displayName}. Schließe Aufträge sauber ab — gern auch unentdeckt beim Schleichen. Jede Beförderung erhöht deine Einsatz-Bezahlung für neue Rüstungen und Pistolen!“
            </p>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 grid grid-cols-2 gap-2.5 shadow-sm">
          <button
            onClick={() => {
              synth.playClick();
              onNavigateScreen('loadout');
            }}
            className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 hover:border-indigo-400 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-indigo-500" /> Figur & Spind
          </button>
          <button
            onClick={() => {
              synth.playClick();
              onNavigateScreen('shop');
            }}
            className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 hover:border-pink-400 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-center gap-2 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 text-pink-500" /> Shop & Gems
          </button>
          <button
            onClick={() => {
              synth.playClick();
              onNavigateScreen('events');
            }}
            className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 hover:border-emerald-400 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-center gap-2 cursor-pointer"
          >
            <Trees className="w-4 h-4 text-emerald-500" /> Winter-Event
          </button>
          <button
            onClick={() => {
              synth.playClick();
              onNavigateScreen('trophies');
            }}
            className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 hover:border-amber-400 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-center gap-2 cursor-pointer"
          >
            <Trophy className="w-4 h-4 text-amber-500" /> Trophäen ({profile.trophies.length})
          </button>
        </div>
      </section>

      {/* Configuration & Stats Toolbar: Device + Theme + KPIs */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Device Version Selector (PC vs Handy) */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between gap-3 shadow-sm">
          <div className="text-xs font-mono text-slate-500 dark:text-slate-400 font-semibold">
            STEUERUNGS-VERSION WÄHLEN
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => {
                synth.playClick();
                onSelectDevice('pc');
              }}
              className={`py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 border transition-all cursor-pointer ${
                deviceMode === 'pc'
                  ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                  : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-400'
              }`}
            >
              <Monitor className="w-4 h-4" />
              <span>PC-Version</span>
            </button>
            <button
              onClick={() => {
                synth.playClick();
                onSelectDevice('mobile');
              }}
              className={`py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 border transition-all cursor-pointer ${
                deviceMode === 'mobile'
                  ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                  : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-400'
              }`}
            >
              <Smartphone className="w-4 h-4" />
              <span>Handy-Touch</span>
            </button>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {deviceMode === 'pc'
              ? 'Tastatur (WASD, C=Ducken, E=Klauen, Q=Magie) + Maus-Zielen.'
              : 'Touch-Steuerung auf dem Bildschirm + Auto-Aim & Aktionsbuttons.'}
          </div>
        </div>

        {/* World Theme Switcher (Neon Dark vs Farbenfrohe Welt) */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between gap-3 shadow-sm">
          <div className="text-xs font-mono text-slate-500 dark:text-slate-400 font-semibold">
            WELT-ATMOSPHÄRE EINSTELLEN
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => {
                synth.playClick();
                onSelectTheme('neon');
              }}
              className={`py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 border transition-all cursor-pointer ${
                themeMode === 'neon'
                  ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                  : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-400'
              }`}
            >
              <Moon className="w-4 h-4" />
              <span>Neon Dark</span>
            </button>
            <button
              onClick={() => {
                synth.playClick();
                onSelectTheme('colorful');
              }}
              className={`py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 border transition-all cursor-pointer ${
                themeMode === 'colorful'
                  ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-sm'
                  : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-400'
              }`}
            >
              <Sun className="w-4 h-4" />
              <span>Farbenfroh</span>
            </button>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Wechselt Stadt-Grafik, UI-Farben, Laser & Synth-Musik sofort.
          </div>
        </div>

        {/* Agent KPI Summary */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 grid grid-cols-3 gap-2 items-center text-center shadow-sm">
          <div>
            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 block">
              HIGHSCORE
            </span>
            <span className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {profile.highScore}
            </span>
          </div>
          <div>
            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 block">
              CREDITS
            </span>
            <span className="text-xl font-bold font-mono tabular-nums text-amber-500">
              {profile.credits}
            </span>
          </div>
          <div>
            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 block">
              EDELSTEINE
            </span>
            <span className="text-xl font-bold font-mono tabular-nums text-pink-500 flex items-center justify-center gap-1">
              <Gem className="w-4 h-4" />
              {profile.gems}
            </span>
          </div>
        </div>
      </section>

      {/* City District Missions Grid */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              Einsatzkarte der Metropole ({completedCount}/{MISSIONS.length})
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              Wähle deinen nächsten Auftrag: Schwerkraft-Rätsel, geheime Diebstähle, Drohnen-Gefechte oder Winter-Event-Sektoren.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {MISSIONS.map((mission) => {
            const isDone = profile.completedLevels.includes(mission.id);
            const isStealthDone = profile.stealthMissions.includes(mission.id);
            const scaledReward = Math.round(mission.rewardCredits * currentRank.salaryMultiplier);

            return (
              <div
                key={mission.id}
                className={`rounded-2xl border p-6 flex flex-col justify-between gap-5 transition-all hover:shadow-md ${
                  mission.isSeasonal
                    ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-400/60 dark:border-emerald-700/60'
                    : isDone
                    ? 'bg-white dark:bg-slate-900 border-emerald-400/60 dark:border-emerald-700/60'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-indigo-600 dark:text-indigo-400 font-semibold">
                      {mission.district}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      {mission.missionType}
                    </span>
                  </div>

                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white leading-snug">
                      {mission.number}. {mission.title}
                    </h3>
                    <div className="flex items-center gap-1 shrink-0 mt-0.5">
                      {isStealthDone && (
                        <span title="Unentdeckt abgeschlossen">
                          <EyeOff className="w-4 h-4 text-purple-500" />
                        </span>
                      )}
                      {isDone && (
                        <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                      )}
                    </div>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {mission.description}
                  </p>
                </div>

                <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-500 dark:text-slate-400">
                    <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold">
                      <Zap className="w-3.5 h-3.5" /> +{scaledReward} Cr
                    </span>
                    <span className="flex items-center gap-2">
                      <span>{mission.difficulty}</span>
                      {mission.treeSpawns.length > 0 && (
                        <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-0.5">
                          <Trees className="w-3.5 h-3.5" /> {mission.treeSpawns.length}
                        </span>
                      )}
                    </span>
                  </div>

                  <button
                    onClick={() => {
                      synth.playClick();
                      onStartMission(mission);
                    }}
                    className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-sm"
                  >
                    <Play className="w-4 h-4" />
                    <span>{isDone ? 'Erneut spielen' : 'Einsatz starten'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
