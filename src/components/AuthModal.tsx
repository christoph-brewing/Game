/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Cloud, Lock, User, LogOut, ShieldCheck, X, Check } from 'lucide-react';
import { hashPassword, hashUsername, isReservedAdminName } from '../utils/crypto';
import type { AgentProfile } from '../types/game';

interface AuthModalProps {
  profile: AgentProfile;
  isGoogleSignedIn: boolean;
  googleEmail: string | null;
  onGoogleSignIn: () => Promise<void>;
  onDetachGoogleKeepCloud: () => Promise<void>;
  onSetCredentials: (username: string, usernameHash: string, passwordHash: string) => void;
  onLoginLocalVault: (usernameHash: string, passwordHash: string) => boolean;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  profile,
  isGoogleSignedIn,
  googleEmail,
  onGoogleSignIn,
  onDetachGoogleKeepCloud,
  onSetCredentials,
  onLoginLocalVault,
  onClose,
}) => {
  const [username, setUsername] = useState(profile.isAdmin ? 'admin' : profile.displayName);
  const [password, setPassword] = useState('');
  const [loginUser, setLoginUser] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSaveCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');

    const trimmedUser = username.trim();
    if (trimmedUser.length < 2 || trimmedUser.length > 32) {
      setErrorMsg('Benutzername muss zwischen 2 und 32 Zeichen lang sein.');
      return;
    }
    if (!profile.isAdmin && isReservedAdminName(trimmedUser)) {
      setErrorMsg('Dieser Benutzername ist geschützt und für das Admin-Konto reserviert.');
      return;
    }
    if (password.length < 4) {
      setErrorMsg('Bitte wähle ein Passwort mit mindestens 4 Zeichen.');
      return;
    }

    const uHash = await hashUsername(profile.isAdmin ? 'admin' : trimmedUser);
    const pHash = await hashPassword(profile.isAdmin ? 'admin' : trimmedUser, password);
    onSetCredentials(profile.isAdmin ? 'admin' : trimmedUser, uHash, pHash);
    setPassword('');
    await onDetachGoogleKeepCloud();
    setStatusMsg(
      'Zugangsdaten gehasht in Firebase gespeichert! Dein Google-Konto wurde auf diesem Gerät automatisch abgemeldet (Cloud-Daten bleiben sicher erhalten).'
    );
  };

  const handleLocalLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');

    const uHash = await hashUsername(loginUser);
    const pHash = await hashPassword(loginUser, loginPass);
    const ok = onLoginLocalVault(uHash, pHash);
    if (ok) {
      setStatusMsg('Erfolgreich mit Benutzername & Passwort angemeldet!');
      setLoginPass('');
    } else {
      setErrorMsg('Benutzername oder Passwort stimmt nicht überein (oder zuerst per Google verknüpfen).');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-6 sm:p-8 shadow-2xl space-y-6 relative my-8">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          aria-label="Schließen"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="space-y-1">
          <div className="text-xs font-mono text-indigo-600 dark:text-indigo-400 font-semibold">
            KONTO & VERSCHLÜSSELTES PROFIL
          </div>
          <h3 className="text-2xl font-bold text-slate-900 dark:text-white">
            Agenten-Login & Cloud-Tresor
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Melde dich per Google an, um deinen Cloud-Speicherstand mit eigenem Benutzernamen & Passwort (gehasht) zu verknüpfen. Danach kannst du Google auf diesem Gerät abmelden — deine Daten bleiben in Firebase sicher erhalten.
          </p>
        </div>

        {/* Google Cloud Status */}
        <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Cloud className="w-4 h-4 text-indigo-500" />
              <span>{isGoogleSignedIn ? 'Google-Konto verbunden' : 'Nicht mit Google verbunden'}</span>
            </div>
            {profile.isAdmin && (
              <span className="text-[11px] font-mono font-bold text-amber-500 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" /> ADMIN-KONTO
              </span>
            )}
          </div>

          {isGoogleSignedIn ? (
            <div className="space-y-3">
              <div className="text-xs text-slate-600 dark:text-slate-400">
                Aktiv: <strong>{googleEmail}</strong> · Agentenname: <strong>{profile.displayName}</strong>
              </div>
              <button
                onClick={async () => {
                  await onDetachGoogleKeepCloud();
                  setStatusMsg('Google-Konto auf diesem Gerät abgemeldet. Alle Daten bleiben in Firebase gespeichert.');
                }}
                className="w-full py-2 px-3 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold rounded-lg flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" /> Google auf diesem Gerät abmelden (Cloud-Daten behalten)
              </button>
            </div>
          ) : (
            <button
              onClick={onGoogleSignIn}
              className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-2 cursor-pointer shadow-sm"
            >
              <Cloud className="w-4 h-4" /> Mit Google anmelden & Cloud laden
            </button>
          )}
        </div>

        {/* Set Username + Hashed Password (when signed in) */}
        {isGoogleSignedIn && (
          <form onSubmit={handleSaveCredentials} className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Lock className="w-4 h-4 text-emerald-500" />
              Eigenen Benutzernamen & Passwort festlegen
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={profile.isAdmin ? 'admin' : username}
                disabled={profile.isAdmin}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Benutzername..."
                className="bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white disabled:opacity-60"
              />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Neues Passwort..."
                className="bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              Zugangsdaten gehasht speichern
            </button>
          </form>
        )}

        {/* Local Username + Password Login (when Google signed out on device) */}
        {!isGoogleSignedIn && (
          <form onSubmit={handleLocalLogin} className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <User className="w-4 h-4 text-indigo-500" />
              Mit Benutzername & Passwort einloggen
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={loginUser}
                onChange={(e) => setLoginUser(e.target.value)}
                placeholder="Benutzername..."
                className="bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white"
              />
              <input
                type="password"
                value={loginPass}
                onChange={(e) => setLoginPass(e.target.value)}
                placeholder="Passwort..."
                className="bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              Mit Passwort anmelden
            </button>
          </form>
        )}

        {statusMsg && (
          <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}
        {errorMsg && (
          <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs">
            {errorMsg}
          </div>
        )}
      </div>
    </div>
  );
};
