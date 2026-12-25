/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Download } from 'lucide-react';
import type { AppOverlay } from '../types/game';
import { synth } from '../audio/synthEngine';

interface NavbarProps {
  activeOverlay: AppOverlay;
  isPlayingMission: boolean;
  onSelectOverlay: (overlay: AppOverlay) => void;
  onQuickPlay: () => void;
}

const NAV_ITEMS: { id: AppOverlay; label: string }[] = [
  { id: null, label: 'Welt' },
  { id: 'map', label: 'Karte' },
  { id: 'loadout', label: 'Spind' },
  { id: 'guild', label: 'Gilde' },
  { id: 'shop', label: 'Shop' },
];

export const Navbar: React.FC<NavbarProps> = ({
  activeOverlay,
  isPlayingMission,
  onSelectOverlay,
  onQuickPlay,
}) => {
  return (
    <header className="sticky top-0 z-40 bg-slate-950/90 backdrop-blur-md border-b border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Brand with custom Logo */}
        <button
          onClick={() => {
            synth.playClick();
            onSelectOverlay(null);
          }}
          className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-white hover:text-indigo-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <img
            src="/src/assets/images/app_icon_metro_1798189735246.jpg"
            alt="Sektion Null Logo"
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-lg object-cover border border-indigo-400/60 shrink-0"
          />
          <span>Sektion Null</span>
        </button>

        {/* Zone 2: 5 Single-line Text Navigation Links (open overlays over the living world) */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
          {NAV_ITEMS.map((item) => {
            const isActive = !isPlayingMission && activeOverlay === item.id;
            return (
              <button
                key={item.label}
                onClick={() => {
                  synth.playClick();
                  onSelectOverlay(item.id);
                }}
                className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-indigo-400 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Actions (Install App + Quick Play) */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            onClick={() => {
              synth.playClick();
              onSelectOverlay('install');
            }}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-indigo-300 bg-indigo-950/80 hover:bg-indigo-900 border border-indigo-700/70 rounded-lg transition-colors cursor-pointer shadow-sm"
            title="App auf Smartphone oder PC herunterladen & installieren"
          >
            <Download className="w-3.5 h-3.5 text-indigo-400" />
            <span className="hidden xs:inline sm:inline">App installieren</span>
          </button>

          <button
            onClick={() => {
              synth.playClick();
              onQuickPlay();
            }}
            className="px-3.5 sm:px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
          >
            {isPlayingMission ? 'Zurück ins HQ' : 'Einsatz starten'}
          </button>
        </div>
      </div>

      {/* Mobile Compact Strip */}
      <div className="flex md:hidden items-center justify-around border-t border-slate-800 px-2 py-1.5 text-xs font-medium">
        {NAV_ITEMS.map((item) => {
          const isActive = !isPlayingMission && activeOverlay === item.id;
          return (
            <button
              key={item.label}
              onClick={() => {
                synth.playClick();
                onSelectOverlay(item.id);
              }}
              className={`px-2.5 py-1 rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                isActive ? 'bg-indigo-600 text-white font-semibold' : 'text-slate-300'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </header>
  );
};
