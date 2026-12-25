/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Download,
  Smartphone,
  Monitor,
  Apple,
  Check,
  Copy,
  ExternalLink,
  HelpCircle,
  X,
  Sparkles,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { synth } from '../audio/synthEngine';

interface PWAInstallModalProps {
  onClose: () => void;
}

export const PWAInstallModal: React.FC<PWAInstallModalProps> = ({ onClose }) => {
  const { isInstallable, isInstalled, install, isIOS, isAndroid } = usePWAInstall();
  const [activeTab, setActiveTab] = useState<'android' | 'pc' | 'ios'>(
    isIOS ? 'ios' : isAndroid ? 'android' : 'android'
  );
  const [copied, setCopied] = useState(false);
  const [installSuccess, setInstallSuccess] = useState(false);

  const appUrl =
    typeof window !== 'undefined'
      ? window.location.href.split('?')[0].split('#')[0]
      : 'https://ais-pre-usjsm2c7qjxgetcg45c7jv-453492347692.europe-west2.run.app';

  const handleCopyLink = () => {
    synth.playClick();
    if (navigator.clipboard) {
      navigator.clipboard.writeText(appUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleInstallClick = async () => {
    synth.playClick();
    const ok = await install();
    if (ok) {
      setInstallSuccess(true);
      synth.playRewardClaim();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="relative w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-2xl bg-slate-900 border border-slate-700/80 p-5 sm:p-7 shadow-2xl text-slate-100 my-auto">
        <button
          onClick={() => {
            synth.playClick();
            onClose();
          }}
          className="absolute top-4 right-4 p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          aria-label="Schließen"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header with App Logo */}
        <div className="flex items-center gap-3.5 mb-5">
          <img
            src="/src/assets/images/app_icon_metro_1798189735246.jpg"
            alt="Sektion Null App-Icon"
            className="w-12 h-12 rounded-xl object-cover border border-indigo-400/70 shadow-md shrink-0"
          />
          <div>
            <h2 className="text-xl font-bold font-display text-white flex items-center gap-2">
              App herunterladen & installieren
              <Sparkles className="w-4 h-4 text-amber-400" />
            </h2>
            <p className="text-xs text-slate-400">
              Direkt auf deinem Android-Smartphone, Tablet oder PC als Vollbild-App nutzen.
            </p>
          </div>
        </div>

        {/* Direct One-Click Install Action (if browser supports prompt) */}
        {isInstalled ? (
          <div className="mb-5 p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-3">
            <Check className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>
              <strong>Bereits installiert!</strong> Du nutzt die App bereits im eigenständigen
              Vollbild-Modus auf deinem Gerät.
            </span>
          </div>
        ) : isInstallable ? (
          <div className="mb-5 p-4 rounded-xl bg-gradient-to-r from-indigo-900/60 to-purple-900/60 border border-indigo-500/50 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-lg">
            <div>
              <div className="text-sm font-semibold text-white">Browser-Direktinstallation bereit</div>
              <div className="text-xs text-slate-300">
                1 Klick, um das Spiel auf deinem Homescreen / Desktop abzulegen.
              </div>
            </div>
            <button
              onClick={handleInstallClick}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer shrink-0"
            >
              <Download className="w-4 h-4" />
              Jetzt installieren
            </button>
          </div>
        ) : null}

        {installSuccess && (
          <div className="mb-5 p-3.5 rounded-xl bg-emerald-950/50 border border-emerald-400/50 text-emerald-300 text-xs flex items-center gap-3">
            <Check className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>
              Installation erfolgreich! Das Spiel wurde deinem Startbildschirm hinzugefügt.
            </span>
          </div>
        )}

        {/* Device Switcher Tabs */}
        <div className="flex rounded-xl bg-slate-950/80 p-1 border border-slate-800 mb-5">
          <button
            onClick={() => {
              synth.playClick();
              setActiveTab('android');
            }}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              activeTab === 'android'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Smartphone className="w-4 h-4" />
            Android Handy
          </button>
          <button
            onClick={() => {
              synth.playClick();
              setActiveTab('pc');
            }}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              activeTab === 'pc'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Monitor className="w-4 h-4" />
            PC / Laptop
          </button>
          <button
            onClick={() => {
              synth.playClick();
              setActiveTab('ios');
            }}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              activeTab === 'ios'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Apple className="w-4 h-4" />
            iPhone / iPad
          </button>
        </div>

        {/* Tab Content: Step-by-Step Guidance */}
        <div className="rounded-xl bg-slate-950/60 border border-slate-800/80 p-4 space-y-3.5 text-xs">
          {activeTab === 'android' && (
            <div className="space-y-3">
              <div className="font-semibold text-slate-200 text-sm flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-emerald-400" />
                So installierst du es auf deinem Android-Gerät:
              </div>
              <ol className="space-y-2 text-slate-300 list-decimal list-inside leading-relaxed">
                <li>
                  Öffne diesen Spiel-Link in <strong>Google Chrome</strong> oder{' '}
                  <strong>Samsung Internet</strong> auf deinem Android-Handy.
                </li>
                <li>
                  Tippe oben rechts auf die <strong>drei Punkte (⋮)</strong> im Browser.
                </li>
                <li>
                  Wähle im Menü{' '}
                  <strong className="text-indigo-300">
                    „App installieren“
                  </strong>{' '}
                  oder{' '}
                  <strong className="text-indigo-300">
                    „Zum Startbildschirm hinzufügen“
                  </strong>
                  .
                </li>
                <li>
                  Bestätige mit <strong>„Hinzufügen“</strong>. Das Spiel landet sofort als eigenes
                  App-Icon auf deinem Homescreen und startet ohne Browserleiste im Vollbild!
                </li>
              </ol>
            </div>
          )}

          {activeTab === 'pc' && (
            <div className="space-y-3">
              <div className="font-semibold text-slate-200 text-sm flex items-center gap-2">
                <Monitor className="w-4 h-4 text-cyan-400" />
                So installierst du es auf deinem PC oder Laptop:
              </div>
              <ol className="space-y-2 text-slate-300 list-decimal list-inside leading-relaxed">
                <li>
                  Öffne das Spiel in <strong>Google Chrome</strong>, <strong>Microsoft Edge</strong>{' '}
                  oder <strong>Brave</strong>.
                </li>
                <li>
                  Klicke ganz rechts in der <strong>URL-Adressleiste</strong> auf das kleine{' '}
                  <strong className="text-cyan-300">Installations-Symbol</strong> (Monitor mit Pfeil
                  nach unten) oder oben auf „Jetzt installieren“.
                </li>
                <li>
                  Klicke auf <strong>„Installieren“</strong>.
                </li>
                <li>
                  Das Spiel öffnet sich fortan in einem eigenständigen Fenster und lässt sich wie
                  ein normales Programm an deine Taskleiste anheften!
                </li>
              </ol>
            </div>
          )}

          {activeTab === 'ios' && (
            <div className="space-y-3">
              <div className="font-semibold text-slate-200 text-sm flex items-center gap-2">
                <Apple className="w-4 h-4 text-slate-300" />
                So installierst du es auf iPhone oder iPad:
              </div>
              <ol className="space-y-2 text-slate-300 list-decimal list-inside leading-relaxed">
                <li>
                  Öffne den Link im <strong>Safari</strong>-Browser.
                </li>
                <li>
                  Tippe unten in der Leiste auf das <strong>Teilen-Symbol</strong> (Viereck mit Pfeil
                  nach oben).
                </li>
                <li>
                  Scrolle ein Stück nach unten und tippe auf{' '}
                  <strong className="text-indigo-300">„Zum Home-Bildschirm“</strong>.
                </li>
                <li>
                  Tippe oben rechts auf <strong>„Hinzufügen“</strong>.
                </li>
              </ol>
            </div>
          )}
        </div>

        {/* Link Copy Box to easily open on smartphone */}
        <div className="mt-5 space-y-2">
          <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
            <span>Spiel-Link für dein Smartphone:</span>
            <span className="text-[10px] text-slate-400">Auf dem Handy öffnen</span>
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={appUrl}
              className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-300 select-all font-mono truncate"
            />
            <button
              onClick={handleCopyLink}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
              title="Link kopieren"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  Kopiert
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Kopieren
                </>
              )}
            </button>
            <a
              href={appUrl}
              target="_blank"
              rel="noreferrer"
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
              title="In neuem Tab öffnen"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        </div>

        {/* Why is there no install button on the right in AI Studio? */}
        <div className="mt-5 p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 text-[11px] text-slate-400 leading-relaxed space-y-1.5">
          <div className="font-semibold text-slate-200 flex items-center gap-1.5 text-xs">
            <HelpCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            Warum war rechts im AI Studio kein Install-Button?
          </div>
          <p>
            Im AI Studio gibt es den rechtsseitigen Android-Install-Button nur bei reinen Android-Studio-Projekten.
            Weil dein Spiel als Web-Projekt läuft, ist es eine <strong>Progressive Web App (PWA)</strong>:
            Es muss <em>keine</em> riesige APK-Datei manuell heruntergeladen werden und du musst
            keine Entwickler-Einstellungen am Handy aktivieren. Du installierst es einfach direkt
            über deinen Browser in 2 Sekunden — mit automatischen Updates und voller Offline-Unterstützung!
          </p>
        </div>
      </div>
    </div>
  );
};
