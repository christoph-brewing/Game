/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Play,
  Monitor,
  Smartphone,
  Moon,
  Sun,
  Gift,
  Cloud,
  BookOpen,
  X,
  AlertTriangle,
  Award,
  Sparkles,
} from 'lucide-react';
import { STORY_CHAPTERS } from '../data/worldData';
import { AGENT_RANKS } from '../data/missions';
import { synth } from '../audio/synthEngine';
import type { AgentProfile, AppOverlay, DeviceMode, ThemeMode } from '../types/game';

interface BossDialogModalProps {
  profile: AgentProfile;
  canClaimDaily: boolean;
  onStartNextMission: () => void;
  onCompleteTraining: () => void;
  onSelectDevice: (mode: DeviceMode) => void;
  onSelectTheme: (mode: ThemeMode) => void;
  onOpenOverlay: (overlay: AppOverlay) => void;
  onClose: () => void;
}

export const BossDialogModal: React.FC<BossDialogModalProps> = ({
  profile,
  canClaimDaily,
  onStartNextMission,
  onCompleteTraining,
  onSelectDevice,
  onSelectTheme,
  onOpenOverlay,
  onClose,
}) => {
  const rank =
    [...AGENT_RANKS].reverse().find((r) => profile.completedLevels.length >= r.minMissions) ||
    AGENT_RANKS[0];

  const moodLabel =
    profile.bossMood === 'angry'
      ? 'Sauer'
      : profile.bossMood === 'alert'
      ? 'Alarmiert'
      : profile.bossMood === 'proud'
      ? 'Stolz'
      : 'Ruhig';

  const message = !profile.trainingCompleted
    ? 'Du bist noch neu hier — geh zuerst ins 1. OG zum Training oder bestätige hier deine Einweisung, um deine erste EMP-Pistole zu bekommen!'
    : profile.isBossOfGuild
    ? 'Du bist jetzt selbst der Chef dieser Gilde! Alle Agenten warten auf deinen nächsten Einsatzbefehl.'
    : profile.bossMood === 'angry'
    ? 'Deine letzte Verletzung hat die Gilde teuer zu stehen gekommen! Beim nächsten Einsatz konzentrierst du dich besser.'
    : profile.bossMood === 'alert'
    ? 'Späher melden, dass Eisen-Titan Kael unsere Festung beobachtet. Baue deine Armee auf und schließe Sektion 3 ab!'
    : `Gute Arbeit, ${profile.displayName}. Dein Rang „${rank.title}“ bringt dir x${rank.salaryMultiplier.toFixed(2)} Gehalt. Was willst du tun?`;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-5 relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          aria-label="Schließen"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Speech Header */}
        <div className="flex items-start gap-4 pr-8">
          <img
            src="/src/assets/images/boss_director_portrait_1798189734505.jpg"
            alt="Direktor Vance"
            referrerPolicy="no-referrer"
            className={`w-16 h-16 rounded-2xl object-cover shrink-0 border-2 ${
              profile.bossMood === 'angry'
                ? 'border-rose-500'
                : profile.bossMood === 'proud'
                ? 'border-emerald-400'
                : 'border-amber-400'
            }`}
          />
          <div className="space-y-1">
            <div className="text-xs font-mono text-amber-600 dark:text-amber-400 font-semibold flex items-center gap-2">
              <span>{profile.isBossOfGuild ? 'Vize-Chef Vance' : 'Direktor Vance (Dein Chef)'}</span>
              <span>·</span>
              <span>Stimmung: {moodLabel}</span>
            </div>
            <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed bg-slate-100 dark:bg-slate-800 rounded-xl p-3">
              „{message}“
            </p>
          </div>
        </div>

        {/* Mission Action */}
        <div className="flex flex-wrap gap-2.5">
          {!profile.trainingCompleted ? (
            <button
              onClick={() => {
                synth.playRewardClaim();
                onCompleteTraining();
                onClose();
              }}
              className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" /> Training abschließen & erste Waffe erhalten
            </button>
          ) : (
            <button
              onClick={() => {
                synth.playClick();
                onStartNextMission();
                onClose();
              }}
              className="flex-1 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4" /> Nächsten Einsatz starten
            </button>
          )}
          <button
            onClick={() => onOpenOverlay('story')}
            className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <BookOpen className="w-4 h-4" /> Was geschah vorher?
          </button>
        </div>

        {/* Controls, Theme & Quick Sub-Menus (inside Boss speech dialog, not stacked on home!) */}
        <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
          <div className="space-y-1.5">
            <span className="text-[11px] font-mono text-slate-500">Steuerung</span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => onSelectDevice('pc')}
                className={`py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                  profile.preferredDevice === 'pc'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" /> PC
              </button>
              <button
                onClick={() => onSelectDevice('mobile')}
                className={`py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                  profile.preferredDevice === 'mobile'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" /> Handy
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-[11px] font-mono text-slate-500">Atmosphäre</span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => onSelectTheme('neon')}
                className={`py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                  profile.preferredTheme === 'neon'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <Moon className="w-3.5 h-3.5" /> Neon
              </button>
              <button
                onClick={() => onSelectTheme('colorful')}
                className={`py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                  profile.preferredTheme === 'colorful'
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <Sun className="w-3.5 h-3.5" /> Bunt
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            onClick={() => onOpenOverlay('daily')}
            className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
              canClaimDaily
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            <Gift className="w-3.5 h-3.5" /> Tagesserie ({profile.streak}d)
          </button>
          <button
            onClick={() => onOpenOverlay('trophies')}
            className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Award className="w-3.5 h-3.5 text-amber-500" /> Trophäen ({profile.trophies.length})
          </button>
          <button
            onClick={() => onOpenOverlay('events')}
            className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer"
          >
            Saison-Event & Haustiere
          </button>
          <button
            onClick={() => onOpenOverlay('auction')}
            className="px-3 py-2 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-xs font-semibold cursor-pointer"
          >
            Auktionshaus
          </button>
          <button
            onClick={() => onOpenOverlay('leaderboard')}
            className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer"
          >
            Rangliste
          </button>
          <button
            onClick={() => onOpenOverlay('auth')}
            className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Cloud className="w-3.5 h-3.5 text-indigo-500" /> Konto & Speicher
          </button>
        </div>
      </div>
    </div>
  );
};

interface StoryPreviewModalProps {
  currentChapter: number;
  onClose: () => void;
}

export const StoryPreviewModal: React.FC<StoryPreviewModalProps> = ({
  currentChapter,
  onClose,
}) => {
  const ch =
    STORY_CHAPTERS.find((c) => c.chapter === currentChapter) || STORY_CHAPTERS[0];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl">
        <div className="relative h-44">
          <img
            src={ch.portraitUrl}
            alt={ch.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/50 to-transparent" />
          <div className="absolute bottom-3 left-5 right-5">
            <div className="text-[11px] font-mono text-amber-400 font-semibold">
              WAS GESCHAH VORHER? · {ch.speaker}
            </div>
            <h3 className="text-xl font-bold text-white">{ch.title}</h3>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-slate-200 leading-relaxed">{ch.recap}</p>
          <div className="p-3.5 rounded-xl bg-indigo-950/60 border border-indigo-700/60 text-xs text-indigo-200 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>
              <strong>Nächstes Ziel:</strong> {ch.nextGoal}
            </span>
          </div>
          <div className="flex justify-end">
            <button
              onClick={() => {
                synth.playClick();
                onClose();
              }}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold cursor-pointer"
            >
              Weiter in die Welt
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
