/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Check, User, Shield, Crosshair, Sparkles, Heart } from 'lucide-react';
import {
  CHARACTERS,
  ARMORS,
  WEAPONS,
  MAGIC_POWERS,
  PETS,
} from '../data/missions';
import { synth } from '../audio/synthEngine';
import type { AgentProfile } from '../types/game';

interface LoadoutViewProps {
  profile: AgentProfile;
  onEquipCharacter: (id: string) => void;
  onEquipArmor: (id: string) => void;
  onEquipWeapon: (id: string) => void;
  onEquipPower: (id: string) => void;
  onEquipPet: (id: string) => void;
  onGoToShop: () => void;
}

export const LoadoutView: React.FC<LoadoutViewProps> = ({
  profile,
  onEquipCharacter,
  onEquipArmor,
  onEquipWeapon,
  onEquipPower,
  onEquipPet,
  onGoToShop,
}) => {
  const ownedChars = CHARACTERS.filter((c) => profile.unlockedCharacters.includes(c.id));
  const ownedArmors = ARMORS.filter((a) => profile.unlockedArmors.includes(a.id));
  const ownedWeapons = WEAPONS.filter((w) => profile.unlockedWeapons.includes(w.id));
  const ownedPowers = MAGIC_POWERS.filter((m) => profile.unlockedPowers.includes(m.id));
  const ownedPets = PETS.filter((p) => profile.unlockedPets.includes(p.id));

  return (
    <div className="w-full max-w-5xl mx-auto space-y-8">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div>
          <div className="text-xs font-mono text-indigo-600 dark:text-indigo-400 font-semibold">
            AGENTEN-SPIND · DEIN EIGENER BESITZ
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Figur, Rüstung, Waffen & Fähigkeiten wechseln
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Hier kannst du nur zwischen Figuren, Rüstungen, Pistolen, Zauberkräften und Haustieren wechseln, die du bereits freigeschaltet hast.
          </p>
        </div>
        <button
          onClick={onGoToShop}
          className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl cursor-pointer"
        >
          Mehr im Shop freischalten
        </button>
      </div>

      {/* 1. Characters */}
      <section className="space-y-3">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <User className="w-5 h-5 text-indigo-500" /> Deine Figuren ({ownedChars.length})
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {ownedChars.map((ch) => {
            const active = profile.equippedCharacter === ch.id;
            return (
              <button
                key={ch.id}
                onClick={() => {
                  synth.playClick();
                  onEquipCharacter(ch.id);
                }}
                className={`p-4 rounded-2xl border text-left flex items-center gap-4 transition-all cursor-pointer ${
                  active
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-500 ring-2 ring-indigo-500/30'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-indigo-400'
                }`}
              >
                <img
                  src={ch.portraitUrl}
                  alt={ch.name}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-xl object-cover shrink-0 border border-slate-300 dark:border-slate-700"
                />
                <div className="flex-1 min-w-0">
                  <div className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400">
                    {ch.category}
                  </div>
                  <div className="font-bold text-slate-900 dark:text-white truncate">{ch.name}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {ch.perk}
                  </div>
                </div>
                {active && <Check className="w-5 h-5 text-indigo-500 shrink-0" />}
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Armors & Weapons */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="space-y-3">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Shield className="w-5 h-5 text-emerald-500" /> Deine Rüstungen ({ownedArmors.length})
          </h3>
          {ownedArmors.length === 0 ? (
            <div className="p-5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-500">
              Du hast als junger Neuling noch keine Rüstung. Absolviere erst das Training im 1. OG bei Ausbilder Torben oder sprich mit Direktor Vance!
            </div>
          ) : (
            <div className="space-y-2.5">
              {ownedArmors.map((ar) => {
                const active = profile.equippedArmor === ar.id;
                return (
                  <button
                    key={ar.id}
                    onClick={() => {
                      synth.playClick();
                      onEquipArmor(ar.id);
                    }}
                    className={`w-full p-4 rounded-xl border text-left flex items-center justify-between gap-3 cursor-pointer ${
                      active
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-emerald-400'
                    }`}
                  >
                    <div>
                      <div className="font-bold text-sm text-slate-900 dark:text-white">{ar.name}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {ar.maxHp} HP · {Math.round(ar.stealthReduction * 100)}% leiser
                        {ar.autoShield ? ' · Auto-Schild' : ''}
                      </div>
                    </div>
                    {active && <Check className="w-5 h-5 text-emerald-500 shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="space-y-3">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Crosshair className="w-5 h-5 text-sky-500" /> Deine Pistolen ({ownedWeapons.length})
          </h3>
          {ownedWeapons.length === 0 ? (
            <div className="p-5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-500">
              Du bist noch unbewaffnet! Schließe erst dein Grundtraining im Hauptquartier ab, um deine erste EMP-Pistole zu erhalten.
            </div>
          ) : (
            <div className="space-y-2.5">
              {ownedWeapons.map((wp) => {
                const active = profile.equippedWeapon === wp.id;
                return (
                  <button
                    key={wp.id}
                    onClick={() => {
                      synth.playClick();
                      onEquipWeapon(wp.id);
                    }}
                    className={`w-full p-4 rounded-xl border text-left flex items-center justify-between gap-3 cursor-pointer ${
                      active
                        ? 'bg-sky-50 dark:bg-sky-950/50 border-sky-500'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-sky-400'
                    }`}
                  >
                    <div>
                      <div className="font-bold text-sm text-slate-900 dark:text-white">{wp.name}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{wp.description}</div>
                    </div>
                    {active && <Check className="w-5 h-5 text-sky-500 shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* 3. Substance Magic Powers & Companion Pets */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="space-y-3">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-purple-500" /> X-24 Zauberkräfte ({ownedPowers.length})
          </h3>
          {ownedPowers.length === 0 ? (
            <div className="p-5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-500">
              Du hast noch keine feste X-24 Zauberkraft gekauft. Sammle im Spiel die Substanz X-24 oder schalte eine Kraft im Shop frei!
            </div>
          ) : (
            <div className="space-y-2.5">
              {ownedPowers.map((pw) => {
                const active = profile.equippedPower === pw.id;
                return (
                  <button
                    key={pw.id}
                    onClick={() => {
                      synth.playClick();
                      onEquipPower(pw.id);
                    }}
                    className={`w-full p-4 rounded-xl border text-left flex items-center justify-between gap-3 cursor-pointer ${
                      active
                        ? 'bg-purple-50 dark:bg-purple-950/50 border-purple-500'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div>
                      <div className="font-bold text-sm text-slate-900 dark:text-white">{pw.name}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{pw.description}</div>
                    </div>
                    {active && <Check className="w-5 h-5 text-purple-500 shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="space-y-3">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Heart className="w-5 h-5 text-pink-500" /> Deine Haustiere ({ownedPets.length})
          </h3>
          {ownedPets.length === 0 ? (
            <div className="p-5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-500">
              Noch kein Haustier freigeschaltet. Erfülle besondere Aufgaben im Spiel (z.B. unentdeckt bleiben oder Drohnen besiegen)!
            </div>
          ) : (
            <div className="space-y-2.5">
              {ownedPets.map((pet) => {
                const active = profile.equippedPet === pet.id;
                return (
                  <button
                    key={pet.id}
                    onClick={() => {
                      synth.playClick();
                      onEquipPet(active ? '' : pet.id);
                    }}
                    className={`w-full p-4 rounded-xl border text-left flex items-center justify-between gap-3 cursor-pointer ${
                      active
                        ? 'bg-pink-50 dark:bg-pink-950/50 border-pink-500'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={pet.portraitUrl}
                        alt={pet.name}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-lg object-cover"
                      />
                      <div>
                        <div className="font-bold text-sm text-slate-900 dark:text-white">{pet.name}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{pet.perkLabel}</div>
                      </div>
                    </div>
                    {active && <Check className="w-5 h-5 text-pink-500 shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
