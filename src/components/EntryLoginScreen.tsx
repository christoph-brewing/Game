/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Cloud, Lock, User, ArrowRight, ShieldCheck, Download } from 'lucide-react';
import { hashPassword, hashUsername } from '../utils/crypto';
import { synth } from '../audio/synthEngine';
import { PWAInstallModal } from './PWAInstallModal';

interface EntryLoginScreenProps {
  onGoogleLogin: () => Promise<void>;
  onVaultLogin: (usernameHash: string, passwordHash: string) => boolean;
  onStartAsRecruit: (name: string) => void;
}

export const EntryLoginScreen: React.FC<EntryLoginScreenProps> = ({
  onGoogleLogin,
  onVaultLogin,
  onStartAsRecruit,
}) => {
  const [mode, setMode] = useState<'choose' | 'password' | 'recruit'>('choose');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [recruitName, setRecruitName] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [showInstallModal, setShowInstallModal] = useState(false);

  const handleGoogle = async () => {
    setErrorMsg('');
    setBusy(true);
    try {
      synth.playClick();
      await onGoogleLogin();
    } catch {
      setErrorMsg('Google-Anmeldung wurde abgebrochen.');
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!username.trim() || !password) {
      setErrorMsg('Bitte Benutzername und Passwort eingeben.');
      return;
    }
    const uHash = await hashUsername(username);
    const pHash = await hashPassword(username, password);
    const ok = onVaultLogin(uHash, pHash);
    if (!ok) {
      setErrorMsg(
        'Kombination nicht im Geräte-Tresor gefunden. Melde dich zuerst einmal mit Google an.'
      );
    }
  };

  const handleRecruitSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = recruitName.trim().slice(0, 28) || 'Neuling';
    if (cleaned.toLowerCase().includes('admin')) {
      setErrorMsg('Dieser Name ist für das Admin-Konto reserviert.');
      return;
    }
    synth.playRewardClaim();
    onStartAsRecruit(cleaned);
  };

  return (
    <div className="relative min-h-screen w-full flex items-center justify-center p-4 overflow-hidden bg-slate-950">
      <img
        src="/src/assets/images/hq_interior_bg_1798196728630.jpg"
        alt="Geheimes Hauptquartier von Sektion Null"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover opacity-55"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/75 to-slate-950/55" />

      <div className="relative z-10 w-full max-w-md bg-slate-900/90 backdrop-blur-md border border-slate-700/80 rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6">
        {/* Brand Logo & Title */}
        <div className="flex flex-col items-center text-center gap-3">
          <img
            src="/src/assets/images/app_icon_metro_1798189735246.jpg"
            alt="Sektion Null Logo"
            referrerPolicy="no-referrer"
            className="w-20 h-20 rounded-2xl object-cover border border-indigo-400/70 shadow-lg"
          />
          <div>
            <h1 className="text-3xl font-extrabold font-display text-white tracking-tight">
              Sektion Null
            </h1>
            <p className="text-xs text-slate-300 mt-1">
              Tritt ein in die lebende Welt der geheimen Quartiere, Aufzüge, Gilden & Sektionen.
            </p>
          </div>
        </div>

        {mode === 'choose' && (
          <div className="space-y-3">
            <button
              onClick={handleGoogle}
              disabled={busy}
              className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors cursor-pointer shadow-md"
            >
              <Cloud className="w-4 h-4" />
              <span>{busy ? 'Verbinde...' : 'Mit Google anmelden'}</span>
            </button>

            <button
              onClick={() => {
                synth.playClick();
                setErrorMsg('');
                setMode('password');
              }}
              className="w-full py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
            >
              <Lock className="w-4 h-4 text-emerald-400" />
              <span>Benutzername & Passwort</span>
            </button>

            <button
              onClick={() => {
                synth.playClick();
                setErrorMsg('');
                setMode('recruit');
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-transparent hover:bg-white/5 text-slate-300 border border-slate-700/80 text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <User className="w-3.5 h-3.5" />
              <span>Direkt als junger Neuling in die Welt</span>
            </button>

            <p className="text-[11px] text-slate-400 text-center leading-relaxed pt-1 flex items-center justify-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Google wird nach dem Speichern deines Passworts automatisch abgemeldet.</span>
            </p>

            <div className="pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  synth.playClick();
                  setShowInstallModal(true);
                }}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-bold flex items-center justify-center gap-2.5 transition-all cursor-pointer shadow-lg animate-pulse"
              >
                <Download className="w-4 h-4 text-white" />
                <span>App als Vollbild auf PC / Laptop / Handy installieren</span>
              </button>
            </div>
          </div>
        )}

        {mode === 'password' && (
          <form onSubmit={handlePasswordSubmit} className="space-y-3">
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Benutzername..."
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-400"
              autoFocus
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Passwort..."
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-400"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>In die Welt eintreten</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setMode('choose')}
              className="w-full py-1.5 text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Zurück zur Auswahl
            </button>
          </form>
        )}

        {mode === 'recruit' && (
          <form onSubmit={handleRecruitSubmit} className="space-y-3">
            <p className="text-xs text-slate-300 text-center">
              Du startest ohne Waffen & ohne Kräfte und wirst im Hauptquartier ausgebildet.
            </p>
            <input
              type="text"
              value={recruitName}
              onChange={(e) => setRecruitName(e.target.value)}
              placeholder="Dein Agentenname (z.B. Leo)..."
              maxLength={28}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-400"
              autoFocus
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Ausbildung beginnen</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setMode('choose')}
              className="w-full py-1.5 text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Zurück zur Auswahl
            </button>
          </form>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-950/70 border border-rose-700/80 text-rose-200 text-xs text-center">
            {errorMsg}
          </div>
        )}
      </div>

      {showInstallModal && (
        <PWAInstallModal onClose={() => setShowInstallModal(false)} />
      )}
    </div>
  );
};
