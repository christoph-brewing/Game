/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  MapPin,
  Lock,
  CheckCircle2,
  Play,
  Compass,
  BookOpen,
  Sparkles,
  AlertTriangle,
  Clock,
  X,
} from 'lucide-react';
import { QUARTERS, getSectorList } from '../data/worldData';
import { synth } from '../audio/synthEngine';
import type { AgentProfile, QuarterId } from '../types/game';

interface WorldMapOverlayProps {
  profile: AgentProfile;
  onSelectQuarter: (q: QuarterId) => void;
  onStartStage: (
    dimension: 1 | 2 | 3,
    sectorIndex: number,
    subLevel: number,
    enduranceMode?: boolean
  ) => void;
  onStartEscapeMission: () => void;
  onStartRevengeBoss: () => void;
  onOpenStoryPreview: () => void;
  onClose: () => void;
}

export const WorldMapOverlay: React.FC<WorldMapOverlayProps> = ({
  profile,
  onSelectQuarter,
  onStartStage,
  onStartEscapeMission,
  onStartRevengeBoss,
  onOpenStoryPreview,
  onClose,
}) => {
  const [selectedDim, setSelectedDim] = useState<1 | 2 | 3>(profile.dimension);
  const [enduranceMode, setEnduranceMode] = useState(false);
  const [focusedSector, setFocusedSector] = useState<number>(
    profile.dimension >= 2 ? Math.max(1, profile.currentSector) : profile.currentSector
  );

  const sectors = getSectorList(selectedDim);
  const dim2Unlocked =
    profile.dimension >= 2 ||
    (profile.sectorProgress['d1_s20'] || 0) >= 10 ||
    profile.currentSector >= 20 ||
    profile.isAdmin;
  const dim3Unlocked =
    profile.dimension === 3 || (profile.sectorProgress['d2_s20'] || 0) >= 10 || profile.isAdmin;

  const activeSectorObj =
    sectors.find((s) => s.index === focusedSector) || sectors[0];
  const completedInFocused = profile.sectorProgress[activeSectorObj.key] || 0;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-5xl w-full p-5 sm:p-7 shadow-2xl space-y-6 relative my-auto max-h-[92vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          aria-label="Schließen"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 pr-10">
          <div>
            <div className="text-xs font-mono text-indigo-600 dark:text-indigo-400 font-semibold">
              Weltkarte · Quartiere · Sektion 1–20 &rarr; 2. Sektion 1–20 &rarr; 3. Sektion 1+
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              Quartiere & Einsatzgebiete
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              Jede Sektion hat 10 tiefe Ebenen. Schneller Aufstieg ist deaktiviert — erst nach allen 10 Ebenen öffnet sich die nächste Sektion!
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onOpenStoryPreview}
              className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <BookOpen className="w-4 h-4" /> Was geschah vorher?
            </button>
            <button
              onClick={() => {
                synth.playClick();
                onSelectQuarter('hq');
                onClose();
              }}
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Compass className="w-4 h-4" /> Pfeil zum HQ
            </button>
          </div>
        </div>

        {/* Interactive District Map */}
        <div className="relative rounded-2xl overflow-hidden border border-slate-300 dark:border-slate-700 h-52 sm:h-60 bg-slate-900">
          <img
            src={
              selectedDim >= 2
                ? '/src/assets/images/dimension_portal_bg_1798196728322.jpg'
                : '/src/assets/images/city_neon_backdrop_1798187606446.jpg'
            }
            alt="Karte der Metropole"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-slate-950/30" />
          {QUARTERS.map((q) => {
            const locked =
              (q.minSector !== undefined &&
                profile.currentSector < q.minSector &&
                profile.dimension === 1 &&
                !profile.isAdmin) ||
              (q.minDimension === 2 && !dim2Unlocked);
            const active = profile.activeQuarter === q.id;
            return (
              <button
                key={q.id}
                onClick={() => {
                  if (locked) return;
                  synth.playClick();
                  onSelectQuarter(q.id);
                  onClose();
                }}
                disabled={locked}
                style={{ left: `${q.xPercent}%`, top: `${q.yPercent}%` }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-transform hover:scale-105 shadow-lg border cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-indigo-600 text-white border-indigo-300'
                    : locked
                    ? 'bg-slate-900/80 text-slate-400 border-slate-700 cursor-not-allowed'
                    : 'bg-slate-900/90 text-white border-amber-400/70 hover:bg-slate-800'
                }`}
              >
                {locked ? <Lock className="w-3 h-3" /> : <MapPin className="w-3.5 h-3.5 text-amber-400" />}
                <span>{q.name}</span>
              </button>
            );
          })}
        </div>

        {/* Dimension Switcher (1, 2, 3) + Endurance Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                setSelectedDim(1);
                setFocusedSector(profile.dimension === 1 ? profile.currentSector : 0);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                selectedDim === 1
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              Sektion 0 – 20
            </button>
            <button
              onClick={() => {
                if (!dim2Unlocked) return;
                setSelectedDim(2);
                setFocusedSector(1);
              }}
              disabled={!dim2Unlocked}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                selectedDim === 2
                  ? 'bg-purple-600 text-white'
                  : dim2Unlocked
                  ? 'bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-400/50'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              {dim2Unlocked ? '2. Sektion 1 – 20' : '2. Sektion 1 (ab Sektion 20)'}
            </button>
            <button
              onClick={() => {
                if (!dim3Unlocked) return;
                setSelectedDim(3);
                setFocusedSector(1);
              }}
              disabled={!dim3Unlocked}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                selectedDim === 3
                  ? 'bg-rose-600 text-white'
                  : dim3Unlocked
                  ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-400/50'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              {dim3Unlocked ? '3. Sektion 1 – 10' : '3. Sektion 1 (ab 2. Sek. 20)'}
            </button>
          </div>

          <button
            onClick={() => {
              synth.playClick();
              setEnduranceMode((v) => !v);
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 border cursor-pointer ${
              enduranceMode
                ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            {enduranceMode ? 'Langzeit-Einsatz AKTIV (2x Belohnung)' : 'Langzeit-Ausdauer-Modus'}
          </button>
        </div>

        {/* Sector Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7 gap-2 max-h-40 overflow-y-auto pr-1">
          {sectors.map((sec) => {
            const done = profile.sectorProgress[sec.key] || 0;
            const prevKey = `d${selectedDim}_s${sec.index - 1}`;
            const prevDone =
              (selectedDim === 1 && sec.index === 0) || (selectedDim >= 2 && sec.index === 1)
                ? 10
                : profile.sectorProgress[prevKey] || 0;
            const unlocked =
              prevDone >= 10 ||
              (profile.dimension === selectedDim && profile.currentSector >= sec.index) ||
              profile.dimension > selectedDim ||
              profile.isAdmin;
            const active = focusedSector === sec.index;

            return (
              <button
                key={sec.key}
                onClick={() => {
                  if (!unlocked) return;
                  synth.playClick();
                  setFocusedSector(sec.index);
                }}
                disabled={!unlocked}
                className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white border-indigo-400'
                    : unlocked
                    ? 'bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:border-indigo-400'
                    : 'bg-slate-100 dark:bg-slate-950/60 text-slate-400 border-slate-200 dark:border-slate-900 cursor-not-allowed'
                }`}
              >
                <div className="text-[11px] font-bold flex items-center justify-between">
                  <span className="truncate">{sec.label}</span>
                  {!unlocked && <Lock className="w-3 h-3 shrink-0" />}
                </div>
                <div className="text-[10px] font-mono opacity-80 mt-0.5 tabular-nums">
                  {done}/10 Ebenen
                </div>
              </button>
            );
          })}
        </div>

        {/* Focused Sector: 10 Sub-Levels */}
        <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-lg text-slate-900 dark:text-white">
                {activeSectorObj.districtName}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Fortschritt: {completedInFocused} von 10 Ebenen geschafft · ca. +
                {enduranceMode
                  ? activeSectorObj.rewardGoldPerLevel * 2
                  : activeSectorObj.rewardGoldPerLevel}{' '}
                Gold je Ebene
              </p>
            </div>
            {activeSectorObj.index === 3 && selectedDim === 1 && (
              <div className="flex flex-wrap gap-2">
                {profile.isCaptured && (
                  <button
                    onClick={onStartEscapeMission}
                    className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" /> Ausbruch aus Gefängnis
                  </button>
                )}
                {!profile.superBossDefeated && (
                  <button
                    onClick={onStartRevengeBoss}
                    className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold cursor-pointer"
                  >
                    Super-Boss Kael herausfordern
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {Array.from({ length: 10 }, (_, i) => i + 1).map((subLevel) => {
              const isDone = subLevel <= completedInFocused;
              const isPlayable = subLevel <= completedInFocused + 1 || profile.isAdmin;

              return (
                <button
                  key={subLevel}
                  onClick={() => {
                    if (!isPlayable) return;
                    synth.playClick();
                    onStartStage(selectedDim, activeSectorObj.index, subLevel, enduranceMode);
                    onClose();
                  }}
                  disabled={!isPlayable}
                  className={`py-3 px-2 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1 ${
                    isDone
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-400 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300'
                      : isPlayable
                      ? 'bg-indigo-600 hover:bg-indigo-500 border-indigo-400 text-white shadow-sm'
                      : 'bg-slate-200/70 dark:bg-slate-900 border-slate-300 dark:border-slate-800 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <div className="text-xs font-bold flex items-center gap-1">
                    {isDone ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : isPlayable ? (
                      <Play className="w-3.5 h-3.5" />
                    ) : (
                      <Lock className="w-3 h-3" />
                    )}
                    <span>Ebene {subLevel}</span>
                  </div>
                  <span className="text-[10px] font-mono opacity-85">
                    {selectedDim === 2 && activeSectorObj.index <= 5 && subLevel === 10
                      ? 'Monster-König (Boss)'
                      : isDone
                      ? 'Geschafft'
                      : isPlayable
                      ? 'Starten'
                      : 'Gesperrt'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
