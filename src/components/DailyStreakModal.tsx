/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Flame, Gift, Check, X, Sparkles, Gem, Lock, KeyRound } from 'lucide-react';
import { DAILY_REWARDS } from '../data/missions';
import { verifyRecoveryCode, verifySeasonUnlockCode } from '../utils/crypto';
import { synth } from '../audio/synthEngine';

interface DailyStreakModalProps {
  streak: number;
  lostStreak: number;
  gems: number;
  credits: number;
  seasonPassUnlocked: boolean;
  streakLostForSeason: boolean;
  isStreakMissed: boolean;
  canClaimToday: boolean;
  onClaim: () => void;
  onUnlockSeasonPass: (costType: 'gems' | 'credits' | 'code') => void;
  onRestartWithGems: () => void;
  onForfeitForSeason: () => void;
  onRecoverStreak: () => void;
  onClose: () => void;
}

export const DailyStreakModal: React.FC<DailyStreakModalProps> = ({
  streak,
  lostStreak,
  gems,
  credits,
  seasonPassUnlocked,
  streakLostForSeason,
  isStreakMissed,
  canClaimToday,
  onClaim,
  onUnlockSeasonPass,
  onRestartWithGems,
  onForfeitForSeason,
  onRecoverStreak,
  onClose,
}) => {
  const [showUnlockPrompt, setShowUnlockPrompt] = useState(false);
  const [showRecoverPrompt, setShowRecoverPrompt] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState('');

  const visibleRewards = seasonPassUnlocked ? DAILY_REWARDS : DAILY_REWARDS.slice(0, 7);
  const cycleLen = visibleRewards.length;
  const currentCycleIndex = streak % cycleLen;

  const handleUnlockCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await verifySeasonUnlockCode(codeInput);
    if (ok) {
      synth.playRewardClaim();
      onUnlockSeasonPass('code');
      setShowUnlockPrompt(false);
      setCodeInput('');
      setCodeError('');
    } else {
      setCodeError('Ungültiger Code.');
    }
  };

  const handleRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await verifyRecoveryCode(codeInput);
    if (ok) {
      synth.playRewardClaim();
      onRecoverStreak();
      setShowRecoverPrompt(false);
      setCodeInput('');
      setCodeError('');
    } else {
      setCodeError('Ungültiger Wiederherstellungs-Code.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl space-y-5 relative my-8">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          aria-label="Schließen"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 flex items-center justify-center text-amber-600 dark:text-amber-400">
            <Flame className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-mono text-amber-600 dark:text-amber-400 font-semibold">
              TAGESSERIE · {streak} {streak === 1 ? 'TAG' : 'TAGE'} ·{' '}
              {seasonPassUnlocked ? 'SAISON-UNENDLICHSERIE AKTIV' : '7-TAGE-BASIS'}
            </div>
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white">
              Tägliche Agenten-Belohnungen
            </h3>
          </div>
        </div>

        {/* Missed Day / Streak Lost Panel */}
        {(isStreakMissed || streakLostForSeason) && (
          <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-rose-700 dark:text-rose-300 text-base">
                Tagesserie{' '}
                <span
                  onClick={() => {
                    setShowRecoverPrompt((v) => !v);
                    setShowUnlockPrompt(false);
                    setCodeError('');
                    setCodeInput('');
                  }}
                  className="cursor-pointer select-none"
                  title="Tagesserie"
                >
                  v
                </span>
                erloren!
              </h4>
              {lostStreak > 0 && (
                <span className="text-xs font-mono text-rose-600 dark:text-rose-400">
                  Vorherige Serie: {lostStreak} Tage
                </span>
              )}
            </div>

            {streakLostForSeason ? (
              <p className="text-xs text-rose-700 dark:text-rose-300">
                Deine Tagesserie ist für diese Saison leider gesperrt. In der nächsten Saison kannst du wieder neu starten — oder mit 3 Edelsteinen sofort neu beginnen.
              </p>
            ) : (
              <p className="text-xs text-rose-700 dark:text-rose-300">
                Du warst einen Tag nicht da! Zahle 3 seltene Edelsteine, um von vorn zu starten, oder die Serie verfällt für diese Saison.
              </p>
            )}

            {showRecoverPrompt && (
              <form onSubmit={handleRecoverySubmit} className="flex flex-wrap items-center gap-2 pt-1">
                <KeyRound className="w-4 h-4 text-rose-500" />
                <input
                  type="password"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  placeholder="Wiederherstellungs-Code..."
                  className="flex-1 min-w-[160px] bg-white dark:bg-slate-950 border border-rose-300 dark:border-rose-700 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                  autoFocus
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  Wiederherstellen
                </button>
                {codeError && <span className="text-xs text-rose-600 w-full">{codeError}</span>}
              </form>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                onClick={onRestartWithGems}
                disabled={gems < 3}
                className="px-3.5 py-2 bg-pink-600 hover:bg-pink-500 disabled:opacity-40 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <Gem className="w-3.5 h-3.5" /> Mit 3 Edelsteinen neu starten ({gems} vorhanden)
              </button>
              {!streakLostForSeason && (
                <button
                  onClick={onForfeitForSeason}
                  className="px-3.5 py-2 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold rounded-lg cursor-pointer"
                >
                  Für diese Saison aufgeben
                </button>
              )}
            </div>
          </div>
        )}

        {/* Seasonal Endless Pass Unlock Banner */}
        {!seasonPassUnlocked && (
          <div className="bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/70 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="font-bold text-sm text-indigo-900 dark:text-indigo-200">
                  Saison-Unendlichserie frei
                  <span
                    onClick={() => {
                      setShowUnlockPrompt((v) => !v);
                      setShowRecoverPrompt(false);
                      setCodeError('');
                      setCodeInput('');
                    }}
                    className="cursor-pointer select-none"
                  >
                    s
                  </span>
                  chalten
                </h4>
                <p className="text-xs text-indigo-700 dark:text-indigo-300">
                  Erhalte über 7 Tage hinaus endlose Belohnungen für die gesamte Saison!
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => onUnlockSeasonPass('credits')}
                  disabled={credits < 500}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  500 Credits
                </button>
                <button
                  onClick={() => onUnlockSeasonPass('gems')}
                  disabled={gems < 5}
                  className="px-3 py-1.5 bg-pink-600 hover:bg-pink-500 disabled:opacity-40 text-white text-xs font-semibold rounded-lg flex items-center gap-1 cursor-pointer"
                >
                  <Gem className="w-3.5 h-3.5" /> 5 Edelsteine
                </button>
              </div>
            </div>

            {showUnlockPrompt && (
              <form onSubmit={handleUnlockCodeSubmit} className="flex flex-wrap items-center gap-2">
                <KeyRound className="w-4 h-4 text-indigo-500" />
                <input
                  type="password"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  placeholder="Saison-Freischaltcode eingeben..."
                  className="flex-1 min-w-[160px] bg-white dark:bg-slate-950 border border-indigo-300 dark:border-indigo-700 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                  autoFocus
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  Aktivieren
                </button>
                {codeError && <span className="text-xs text-rose-500 w-full">{codeError}</span>}
              </form>
            )}
          </div>
        )}

        {/* Reward Calendar Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 max-h-[300px] overflow-y-auto pr-1">
          {visibleRewards.map((reward, idx) => {
            const isClaimed =
              !isStreakMissed && !streakLostForSeason
                ? canClaimToday
                  ? idx < currentCycleIndex
                  : idx <= (streak > 0 ? (streak - 1) % cycleLen : -1)
                : false;
            const isToday =
              !isStreakMissed &&
              !streakLostForSeason &&
              canClaimToday &&
              idx === currentCycleIndex;

            return (
              <div
                key={reward.day}
                className={`p-3 rounded-xl border flex flex-col justify-between gap-1.5 transition-all ${
                  isToday
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-500 ring-2 ring-indigo-500/30'
                    : isClaimed
                    ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800/70'
                    : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="font-bold text-slate-700 dark:text-slate-300">
                    Tag {reward.day}
                  </span>
                  {isClaimed && <Check className="w-3.5 h-3.5 text-emerald-500" />}
                  {isToday && <Sparkles className="w-3.5 h-3.5 text-indigo-500" />}
                </div>
                <div className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                  +{reward.credits} Cr
                  {reward.gems ? (
                    <span className="text-pink-500 text-xs block">+{reward.gems} Gem</span>
                  ) : null}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  {reward.label}
                </div>
              </div>
            );
          })}
          {!seasonPassUnlocked && (
            <div className="p-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 flex flex-col items-center justify-center text-center gap-1 text-slate-500">
              <Lock className="w-4 h-4" />
              <span className="text-[11px] font-semibold">Tag 8+ Saison-Serie</span>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex justify-end gap-3 pt-2">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            Schließen
          </button>
          {!isStreakMissed && !streakLostForSeason && canClaimToday ? (
            <button
              onClick={() => {
                synth.playRewardClaim();
                onClaim();
              }}
              className="px-6 py-2 rounded-lg text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-md cursor-pointer flex items-center gap-2"
            >
              <Gift className="w-4 h-4" /> Heutige Belohnung abholen
            </button>
          ) : !isStreakMissed && !streakLostForSeason ? (
            <div className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
              <Check className="w-4 h-4" /> Heute abgeholt
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
