/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Award,
  Zap,
  Box,
  Shield,
  Flame,
  Star,
  Target,
  Compass,
  Check,
  Lock,
  Magnet,
  RefreshCw,
} from 'lucide-react';
import { TROPHIES, GADGETS } from '../data/missions';
import { synth } from '../audio/synthEngine';
import type { AgentProfile } from '../types/game';

interface TrophiesViewProps {
  profile: AgentProfile;
}

export const TrophiesView: React.FC<TrophiesViewProps> = ({ profile }) => {
  const renderIcon = (name: string) => {
    switch (name) {
      case 'award':
        return <Award className="w-6 h-6" />;
      case 'zap':
        return <Zap className="w-6 h-6" />;
      case 'box':
        return <Box className="w-6 h-6" />;
      case 'shield':
        return <Shield className="w-6 h-6" />;
      case 'flame':
        return <Flame className="w-6 h-6" />;
      case 'star':
        return <Star className="w-6 h-6" />;
      case 'target':
        return <Target className="w-6 h-6" />;
      default:
        return <Compass className="w-6 h-6" />;
    }
  };

  return (
    <div className="w-full max-w-5xl mx-auto space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 flex flex-wrap items-center justify-between gap-6 shadow-sm">
        <div className="flex items-center gap-4">
          <img
            src="/src/assets/images/agency_hq_badge_1798187608539.jpg"
            alt="Sektion Null Abzeichen"
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-xl object-cover border border-slate-300 dark:border-slate-700"
          />
          <div>
            <div className="text-xs font-mono text-amber-600 dark:text-amber-400 font-semibold">
              AGENTEN-VITRINE · {profile.trophies.length} / {TROPHIES.length} FREIGESCHALTET
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              Trophäen & Auszeichnungen
            </h2>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {TROPHIES.map((t) => {
          const unlocked = profile.trophies.includes(t.id);
          return (
            <div
              key={t.id}
              className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-all ${
                unlocked
                  ? 'bg-white dark:bg-slate-900 border-amber-400/70 dark:border-amber-500/50 shadow-md'
                  : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 opacity-75'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center ${
                      unlocked
                        ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
                        : 'bg-slate-200 dark:bg-slate-900 text-slate-500'
                    }`}
                  >
                    {renderIcon(t.iconName)}
                  </div>
                  {unlocked ? (
                    <span className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> Erreicht
                    </span>
                  ) : (
                    <span className="text-xs font-mono text-slate-500 flex items-center gap-1">
                      <Lock className="w-3.5 h-3.5" /> Gesperrt
                    </span>
                  )}
                </div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">{t.title}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {t.description}
                </p>
              </div>
              <div className="text-xs font-mono text-amber-600 dark:text-amber-400 pt-2 border-t border-slate-200 dark:border-slate-800">
                Bonus: +{t.bonusCredits} Credits
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface GadgetShopViewProps {
  profile: AgentProfile;
  onBuyGadget: (gadgetId: string, cost: number) => void;
}

export const GadgetShopView: React.FC<GadgetShopViewProps> = ({ profile, onBuyGadget }) => {
  const renderGadgetIcon = (id: string) => {
    if (id === 'jet_boots') return <Zap className="w-6 h-6" />;
    if (id === 'phase_shield') return <Shield className="w-6 h-6" />;
    if (id === 'magnet_glove') return <Magnet className="w-6 h-6" />;
    return <RefreshCw className="w-6 h-6" />;
  };

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div>
          <div className="text-xs font-mono text-indigo-600 dark:text-indigo-400 font-semibold">
            SEKTION NULL · FORSCHUNGSLABOR
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Physik-Gadgets & Upgrades
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Rüste deinen Agenten mit neuer Physik-Technologie aus, um schwere Sektoren zu meistern.
          </p>
        </div>
        <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 px-4 py-2.5 rounded-xl font-mono">
          <span className="text-xs text-amber-700 dark:text-amber-300 block">GUTHABEN</span>
          <span className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">
            {profile.credits} Credits
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        {GADGETS.map((g) => {
          const owned = profile.unlockedGadgets.includes(g.id);
          const canAfford = profile.credits >= g.cost;

          return (
            <div
              key={g.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between gap-5 shadow-sm"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                    {renderGadgetIcon(g.id)}
                  </div>
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    Steuerung: {g.keyHint}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">{g.name}</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {g.description}
                </p>
              </div>

              {owned ? (
                <div className="w-full py-2.5 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5">
                  <Check className="w-4 h-4" /> Bereits ausgerüstet
                </div>
              ) : (
                <button
                  onClick={() => {
                    if (!canAfford) return;
                    synth.playRewardClaim();
                    onBuyGadget(g.id, g.cost);
                  }}
                  disabled={!canAfford}
                  className={`w-full py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    canAfford
                      ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {canAfford
                    ? `Freischalten für ${g.cost} Credits`
                    : `Noch ${g.cost - profile.credits} Credits benötigt`}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
