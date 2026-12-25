/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Gem,
  ShoppingBag,
  Shield,
  Crosshair,
  Sparkles,
  Zap,
  Check,
  KeyRound,
  Trees,
  Heart,
  Gift,
} from 'lucide-react';
import {
  CHARACTERS,
  ARMORS,
  WEAPONS,
  MAGIC_POWERS,
  GADGETS,
  GEM_PACKS,
  PETS,
  WINTER_MILESTONES,
} from '../data/missions';
import { verifySeasonUnlockCode } from '../utils/crypto';
import { getRealSeasonId, SEASONS } from '../data/worldData';
import { synth } from '../audio/synthEngine';
import type { AgentProfile } from '../types/game';

interface ShopViewProps {
  profile: AgentProfile;
  onBuyCharacter: (id: string, gemCost: number) => void;
  onBuyArmor: (id: string, creditCost: number) => void;
  onBuyWeapon: (id: string, creditCost: number) => void;
  onBuyPower: (id: string, creditCost: number) => void;
  onBuyGadget: (id: string, creditCost: number) => void;
  onBuyGems: (amount: number) => void;
  onOpenAuction?: () => void;
}

export const ShopView: React.FC<ShopViewProps> = ({
  profile,
  onBuyCharacter,
  onBuyArmor,
  onBuyWeapon,
  onBuyPower,
  onBuyGadget,
  onBuyGems,
  onOpenAuction,
}) => {
  const [activeTab, setActiveTab] = useState<'chars' | 'gems' | 'gear' | 'magic'>('chars');
  const [showGemCodeBox, setShowGemCodeBox] = useState(false);
  const [gemCodeInput, setGemCodeInput] = useState('');
  const [customGemAmount, setCustomGemAmount] = useState('50');
  const [gemCodeUnlocked, setGemCodeUnlocked] = useState(false);
  const [gemCodeErr, setGemCodeErr] = useState('');

  const handleVerifyGemCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await verifySeasonUnlockCode(gemCodeInput);
    if (ok) {
      synth.playRewardClaim();
      setGemCodeUnlocked(true);
      setGemCodeErr('');
    } else {
      setGemCodeErr('Ungültiger Code.');
    }
  };

  const handleGrantFreeGems = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Math.min(100000, Math.max(1, parseInt(customGemAmount || '10', 10) || 10));
    synth.playGem();
    onBuyGems(qty);
    setShowGemCodeBox(false);
    setGemCodeUnlocked(false);
    setGemCodeInput('');
  };

  return (
    <div className="w-full max-w-5xl mx-auto space-y-6">
      {/* Header & Balances */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div>
          <div className="text-xs font-mono text-indigo-600 dark:text-indigo-400 font-semibold">
            SEKTION NULL · AGENTEN-SHOP & WAFFENKAMMER
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ShoppingBag className="w-7 h-7 text-indigo-500" />
            <span>
              Edelsteine e
              <span
                onClick={() => {
                  setShowGemCodeBox((v) => !v);
                  setActiveTab('gems');
                  setGemCodeErr('');
                }}
                className="cursor-pointer select-none"
              >
                i
              </span>
              nkaufen & Ausrüstung
            </span>
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Nutze deine Bezahlung (Credits) für Rüstungen, Pistolen & Zauberkräfte — und seltene Edelsteine für neue Figuren!
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {onOpenAuction && (
            <button
              onClick={() => {
                synth.playClick();
                onOpenAuction();
              }}
              className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
            >
              Zum Auktionshaus (Gold)
            </button>
          )}
          <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 px-4 py-2 rounded-xl font-mono">
            <span className="text-[10px] text-amber-700 dark:text-amber-300 block">CREDITS</span>
            <span className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
              {profile.credits}
            </span>
          </div>
          <div className="bg-pink-50 dark:bg-pink-950/40 border border-pink-200 dark:border-pink-800/70 px-4 py-2 rounded-xl font-mono">
            <span className="text-[10px] text-pink-700 dark:text-pink-300 block">EDELSTEINE</span>
            <span className="text-lg font-bold text-pink-600 dark:text-pink-400 tabular-nums flex items-center gap-1">
              <Gem className="w-4 h-4" /> {profile.gems}
            </span>
          </div>
        </div>
      </div>

      {/* Secret Gem Generator Box (triggered by clicking 'i' in einkaufen) */}
      {showGemCodeBox && (
        <div className="bg-pink-50 dark:bg-pink-950/40 border border-pink-300 dark:border-pink-800 rounded-xl p-4 space-y-3">
          <div className="text-xs font-bold text-pink-800 dark:text-pink-200 flex items-center gap-2">
            <KeyRound className="w-4 h-4" /> Sonder-Freischaltung: Edelstein-Tresor
          </div>
          {!gemCodeUnlocked ? (
            <form onSubmit={handleVerifyGemCode} className="flex flex-wrap gap-2">
              <input
                type="password"
                value={gemCodeInput}
                onChange={(e) => setGemCodeInput(e.target.value)}
                placeholder="Autorisierungs-Code eingeben..."
                className="flex-1 min-w-[180px] bg-white dark:bg-slate-950 border border-pink-300 dark:border-pink-700 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                autoFocus
              />
              <button
                type="submit"
                className="px-4 py-1.5 bg-pink-600 hover:bg-pink-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                Prüfen
              </button>
              {gemCodeErr && <span className="text-xs text-rose-500 w-full">{gemCodeErr}</span>}
            </form>
          ) : (
            <form onSubmit={handleGrantFreeGems} className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-emerald-700 dark:text-emerald-300 font-semibold">
                Code akzeptiert! Beliebige Anzahl Edelsteine wählen:
              </span>
              <input
                type="number"
                min={1}
                max={100000}
                value={customGemAmount}
                onChange={(e) => setCustomGemAmount(e.target.value)}
                className="w-28 bg-white dark:bg-slate-950 border border-emerald-400 rounded-lg px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-white"
              />
              <button
                type="submit"
                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                Kostenlos gutschreiben
              </button>
            </form>
          )}
        </div>
      )}

      {/* Shop Category Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'chars', label: 'Figuren (Edelsteine)' },
          { id: 'gear', label: 'Rüstungen & Pistolen' },
          { id: 'magic', label: 'X-24 Zauberkräfte & Gadgets' },
          { id: 'gems', label: 'Edelsteine kaufen' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as 'chars' | 'gems' | 'gear' | 'magic')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
              activeTab === tab.id
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Characters */}
      {activeTab === 'chars' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {CHARACTERS.map((ch) => {
            const owned = profile.unlockedCharacters.includes(ch.id);
            const canAfford = profile.gems >= ch.costGems;
            return (
              <div
                key={ch.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-sm"
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-3.5">
                    <img
                      src={ch.portraitUrl}
                      alt={ch.name}
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-xl object-cover border border-slate-300 dark:border-slate-700 shrink-0"
                    />
                    <div>
                      <span className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400 font-semibold">
                        {ch.category}
                      </span>
                      <h3 className="font-bold text-lg text-slate-900 dark:text-white">{ch.name}</h3>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {ch.description}
                  </p>
                  <div className="text-xs font-mono text-emerald-600 dark:text-emerald-400">
                    Bonus: {ch.perk}
                  </div>
                </div>

                {owned ? (
                  <div className="w-full py-2.5 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5">
                    <Check className="w-4 h-4" /> Im Spind verfügbar
                  </div>
                ) : (
                  <button
                    onClick={() => {
                      if (!canAfford) return;
                      synth.playGem();
                      onBuyCharacter(ch.id, ch.costGems);
                    }}
                    disabled={!canAfford}
                    className={`w-full py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                      canAfford
                        ? 'bg-pink-600 hover:bg-pink-500 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    <Gem className="w-3.5 h-3.5" /> Für {ch.costGems} Edelsteine kaufen
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Tab 2: Armors & Weapons */}
      {activeTab === 'gear' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <h3 className="font-bold text-lg text-slate-900 dark:text-white flex items-center gap-2">
              <Shield className="w-5 h-5 text-emerald-500" /> Rüstungen (Credits)
            </h3>
            {ARMORS.map((ar) => {
              const owned = profile.unlockedArmors.includes(ar.id);
              const canAfford = profile.credits >= ar.costCredits;
              return (
                <div
                  key={ar.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-slate-900 dark:text-white">{ar.name}</h4>
                    <span className="text-xs font-mono text-emerald-500">{ar.maxHp} HP</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">{ar.description}</p>
                  {owned ? (
                    <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <Check className="w-4 h-4" /> Freigeschaltet
                    </div>
                  ) : (
                    <button
                      onClick={() => {
                        if (!canAfford) return;
                        synth.playRewardClaim();
                        onBuyArmor(ar.id, ar.costCredits);
                      }}
                      disabled={!canAfford}
                      className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      Für {ar.costCredits} Credits kaufen
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="space-y-4">
            <h3 className="font-bold text-lg text-slate-900 dark:text-white flex items-center gap-2">
              <Crosshair className="w-5 h-5 text-sky-500" /> Pistolen & Waffen (Credits)
            </h3>
            {WEAPONS.map((wp) => {
              const owned = profile.unlockedWeapons.includes(wp.id);
              const canAfford = profile.credits >= wp.costCredits;
              return (
                <div
                  key={wp.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-slate-900 dark:text-white">{wp.name}</h4>
                    <span className="text-xs font-mono text-sky-500">
                      {wp.spreadCount > 1 ? `${wp.spreadCount}x Streuung` : 'Präzision'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">{wp.description}</p>
                  {owned ? (
                    <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <Check className="w-4 h-4" /> Freigeschaltet
                    </div>
                  ) : (
                    <button
                      onClick={() => {
                        if (!canAfford) return;
                        synth.playRewardClaim();
                        onBuyWeapon(wp.id, wp.costCredits);
                      }}
                      disabled={!canAfford}
                      className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      Für {wp.costCredits} Credits kaufen
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 3: Magic Powers & Gadgets */}
      {activeTab === 'magic' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <h3 className="font-bold text-lg text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-purple-500" /> Substanz X-24 Zauberkräfte
            </h3>
            {MAGIC_POWERS.map((pw) => {
              const owned = profile.unlockedPowers.includes(pw.id);
              const canAfford = profile.credits >= pw.costCredits;
              return (
                <div
                  key={pw.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
                >
                  <h4 className="font-bold text-slate-900 dark:text-white">{pw.name}</h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400">{pw.description}</p>
                  {owned ? (
                    <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <Check className="w-4 h-4" /> Freigeschaltet
                    </div>
                  ) : (
                    <button
                      onClick={() => {
                        if (!canAfford) return;
                        synth.playMagic();
                        onBuyPower(pw.id, pw.costCredits);
                      }}
                      disabled={!canAfford}
                      className="px-4 py-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      Für {pw.costCredits} Credits erforschen
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="space-y-4">
            <h3 className="font-bold text-lg text-slate-900 dark:text-white flex items-center gap-2">
              <Zap className="w-5 h-5 text-amber-500" /> Physik-Gadgets
            </h3>
            {GADGETS.map((g) => {
              const owned = profile.unlockedGadgets.includes(g.id);
              const canAfford = profile.credits >= g.cost;
              return (
                <div
                  key={g.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-slate-900 dark:text-white">{g.name}</h4>
                    <span className="text-xs font-mono text-slate-500">{g.keyHint}</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">{g.description}</p>
                  {owned ? (
                    <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <Check className="w-4 h-4" /> Aktiviert
                    </div>
                  ) : (
                    <button
                      onClick={() => {
                        if (!canAfford) return;
                        synth.playRewardClaim();
                        onBuyGadget(g.id, g.cost);
                      }}
                      disabled={!canAfford}
                      className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      Für {g.cost} Credits kaufen
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 4: Gem Packs */}
      {activeTab === 'gems' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 text-xs text-slate-600 dark:text-slate-400">
            <span>
              Edelsteine sind selten und können in schweren Sektoren gefunden, über die Tagesserie gewonnen oder hier über{' '}
              <button
                onClick={() => setShowGemCodeBox((v) => !v)}
                className="underline font-semibold text-pink-600 dark:text-pink-400 cursor-pointer"
              >
                Edelsteine kaufen (i)
              </button>{' '}
              im Demo-Paket geholt werden.
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {GEM_PACKS.map((pack) => (
              <div
                key={pack.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4 text-center shadow-sm"
              >
                <div className="space-y-2">
                  <div className="w-12 h-12 mx-auto rounded-xl bg-pink-100 dark:bg-pink-950/60 text-pink-600 dark:text-pink-400 flex items-center justify-center">
                    <Gem className="w-6 h-6" />
                  </div>
                  <div className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
                    {pack.gems} Edelsteine
                  </div>
                  <div className="text-xs text-slate-500">{pack.label}</div>
                </div>
                <button
                  onClick={() => {
                    synth.playGem();
                    onBuyGems(pack.gems);
                  }}
                  className="w-full py-2.5 bg-pink-600 hover:bg-pink-500 text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  {pack.priceEur}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

interface EventsAndPetsViewProps {
  profile: AgentProfile;
  onClaimWinterTier: (tierId: string) => void;
  onEquipPet: (petId: string) => void;
}

export const EventsAndPetsView: React.FC<EventsAndPetsViewProps> = ({
  profile,
  onClaimWinterTier,
  onEquipPet,
}) => {
  const season = SEASONS[getRealSeasonId()];

  return (
    <div className="w-full max-w-5xl mx-auto space-y-8">
      {/* Dynamic Seasonal Event Hero */}
      <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-xl min-h-[240px] flex items-end">
        <img
          src={season.bannerUrl}
          alt={season.eventTitle}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/70 to-transparent" />
        <div className="relative z-10 w-full p-6 sm:p-8 flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-mono text-emerald-300 font-semibold">
              Aktuelles Saison-Event · {season.name} (automatisch nach Monat)
            </div>
            <h2 className="text-2xl sm:text-4xl font-extrabold font-display text-white">
              {season.eventTitle}
            </h2>
            <p className="text-slate-200 text-xs sm:text-sm max-w-xl">
              {season.description}
            </p>
          </div>

          <div className="bg-slate-950/85 border border-emerald-500/60 px-5 py-3 rounded-xl font-mono text-center">
            <span className="text-[10px] text-emerald-300 block">GESAMMELT</span>
            <span className="text-2xl font-bold text-white flex items-center gap-2">
              <Trees className="w-5 h-5 text-emerald-400" /> {profile.seasonalTrees} {season.collectiblePlural}
            </span>
          </div>
        </div>
      </div>

      {/* Winter Event Milestones */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {WINTER_MILESTONES.map((tier) => {
          const claimed = profile.claimedEventTiers.includes(tier.id);
          const ready = profile.seasonalTrees >= tier.treesRequired && !claimed;

          return (
            <div
              key={tier.id}
              className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 ${
                claimed
                  ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-400 dark:border-emerald-700'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="space-y-2">
                <div className="text-xs font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                  {tier.treesRequired} TANNENBÄUME
                </div>
                <h3 className="font-bold text-lg text-slate-900 dark:text-white">{tier.title}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">{tier.rewardLabel}</p>
              </div>

              {claimed ? (
                <div className="py-2 rounded-lg bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5">
                  <Check className="w-4 h-4" /> Belohnung erhalten
                </div>
              ) : (
                <button
                  onClick={() => {
                    if (!ready) return;
                    synth.playRewardClaim();
                    onClaimWinterTier(tier.id);
                  }}
                  disabled={!ready}
                  className={`py-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                    ready
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <Gift className="w-4 h-4" />
                  {ready
                    ? 'Jetzt abholen!'
                    : `Noch ${tier.treesRequired - profile.seasonalTrees} Bäume fehlen`}
                </button>
              )}
            </div>
          );
        })}
      </section>

      {/* Companion Pets Section */}
      <section className="space-y-4">
        <div>
          <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Heart className="w-6 h-6 text-pink-500" /> Haustiere & Begleiter
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            Schalte treue Gefährten durch besondere Aufgaben frei — sie folgen dir im Spiel und geben starke Boni!
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {PETS.map((pet) => {
            const unlocked = profile.unlockedPets.includes(pet.id);
            const equipped = profile.equippedPet === pet.id;

            return (
              <div
                key={pet.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex items-center gap-4 shadow-sm"
              >
                <img
                  src={pet.portraitUrl}
                  alt={pet.name}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-xl object-cover shrink-0 border border-slate-300 dark:border-slate-700"
                />
                <div className="flex-1 space-y-1">
                  <div className="text-[11px] font-mono text-pink-600 dark:text-pink-400 font-semibold">
                    {pet.species} · {pet.perkLabel}
                  </div>
                  <h4 className="font-bold text-slate-900 dark:text-white">{pet.name}</h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400">{pet.description}</p>
                  <div className="pt-1">
                    {unlocked ? (
                      <button
                        onClick={() => {
                          synth.playClick();
                          onEquipPet(equipped ? '' : pet.id);
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                          equipped
                            ? 'bg-emerald-600 text-white'
                            : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                        }`}
                      >
                        {equipped ? 'Aktiv im Einsatz (Ablegen)' : 'Als Begleiter ausrüsten'}
                      </button>
                    ) : (
                      <span className="text-[11px] font-mono text-amber-600 dark:text-amber-400">
                        Aufgabe: {pet.unlockRequirement}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
