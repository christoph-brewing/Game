/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Trophy, RefreshCw, Monitor, Smartphone, Flame, Cloud } from 'lucide-react';
import { fetchLeaderboard } from '../firebase';
import type { LeaderboardEntry, AgentProfile } from '../types/game';

interface LeaderboardViewProps {
  profile: AgentProfile;
  isSignedIn: boolean;
  onSignIn: () => void;
}

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  profile,
  isSignedIn,
  onSignIn,
}) => {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadBoard = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchLeaderboard();
      setEntries(data);
    } catch {
      setErrorMsg('Rangliste konnte gerade nicht aus der Cloud geladen werden.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBoard();
  }, []);

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1">
          <div className="text-xs font-mono text-indigo-600 dark:text-indigo-400 font-semibold">
            SEKTION NULL · CLOUD-RANGLISTE
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Top-Agenten der Metropole
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Vergleiche deinen Highscore, deine Trophäen und Tagesserie weltweit über Firebase.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={loadBoard}
            className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold rounded-lg flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Aktualisieren
          </button>
          {!isSignedIn && (
            <button
              onClick={onSignIn}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg flex items-center gap-2 cursor-pointer shadow-sm"
            >
              <Cloud className="w-4 h-4" /> Mit Google anmelden
            </button>
          )}
        </div>
      </div>

      {/* Personal Highscore Card */}
      <div className="bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Trophy className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          <div>
            <div className="text-xs text-slate-600 dark:text-slate-400">Dein aktueller Rekord ({profile.displayName})</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {profile.highScore} Punkte · {profile.trophies.length} Trophäen · {profile.streak} Tage Serie
            </div>
          </div>
        </div>
        <span className="text-xs font-mono text-indigo-700 dark:text-indigo-300">
          {isSignedIn ? 'In Firebase Cloud synchronisiert' : 'Lokal gespeichert (Anmelden für Cloud-Rangliste)'}
        </span>
      </div>

      {/* Leaderboard Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-12 text-center text-sm text-slate-500 dark:text-slate-400">
            Lade Agenten-Rangliste...
          </div>
        ) : errorMsg ? (
          <div className="p-8 text-center text-sm text-rose-500">{errorMsg}</div>
        ) : entries.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Noch keine Einträge in der Cloud-Rangliste vorhanden. Melde dich an und schließe deine erste Mission ab, um Platz 1 einzunehmen!
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/60">
                  <th className="py-3.5 px-5">RANG</th>
                  <th className="py-3.5 px-5">AGENT</th>
                  <th className="py-3.5 px-5">PLATTFORM</th>
                  <th className="py-3.5 px-5">TROPHÄEN</th>
                  <th className="py-3.5 px-5">SERIE</th>
                  <th className="py-3.5 px-5 text-right">PUNKTE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {entries.map((entry, index) => {
                  const isMe = entry.uid === profile.uid;
                  return (
                    <tr
                      key={entry.uid}
                      className={
                        isMe
                          ? 'bg-indigo-50/70 dark:bg-indigo-950/40 font-semibold'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }
                    >
                      <td className="py-3.5 px-5 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        #{index + 1}
                      </td>
                      <td className="py-3.5 px-5 text-slate-900 dark:text-white">
                        {entry.agentName} {isMe && <span className="text-xs text-indigo-500">(Du)</span>}
                      </td>
                      <td className="py-3.5 px-5 text-slate-600 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1.5 text-xs">
                          {entry.deviceMode === 'mobile' ? (
                            <>
                              <Smartphone className="w-3.5 h-3.5" /> Mobil
                            </>
                          ) : (
                            <>
                              <Monitor className="w-3.5 h-3.5" /> PC
                            </>
                          )}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 font-mono tabular-nums text-amber-600 dark:text-amber-400">
                        {entry.trophiesCount}
                      </td>
                      <td className="py-3.5 px-5 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        <span className="inline-flex items-center gap-1">
                          <Flame className="w-3.5 h-3.5 text-orange-500" />
                          {entry.streak}d
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                        {entry.score.toLocaleString('de-DE')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
