/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  Gavel,
  Coins,
  Shield,
  Crosshair,
  Sparkles,
  User,
  Tag,
  PlusCircle,
  X,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { ARMORS, CHARACTERS, MAGIC_POWERS, WEAPONS } from '../data/missions';
import { STARTER_AUCTIONS } from '../data/worldData';
import {
  auth,
  bidAuctionCloud,
  buyoutAuctionCloud,
  createAuctionListingCloud,
  fetchOpenAuctions,
} from '../firebase';
import { synth } from '../audio/synthEngine';
import type { AgentProfile, AuctionListing } from '../types/game';

interface AuctionHouseOverlayProps {
  profile: AgentProfile;
  onBuyoutItem: (listing: AuctionListing, paidGold: number) => void;
  onSpendGoldBid: (goldCost: number, itemTitle: string) => void;
  onListGearForAuction: (
    kind: AuctionListing['itemKind'],
    itemId: string,
    itemTitle: string,
    rarity: AuctionListing['rarity'],
    buyoutGold: number
  ) => void;
  onClose: () => void;
}

const LOCAL_AUCTIONS_KEY = 'sektion_null_local_auctions_v1';

function loadLocalAuctions(): AuctionListing[] {
  try {
    const raw = localStorage.getItem(LOCAL_AUCTIONS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AuctionListing[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Fallback
  }
  return STARTER_AUCTIONS;
}

export const AuctionHouseOverlay: React.FC<AuctionHouseOverlayProps> = ({
  profile,
  onBuyoutItem,
  onSpendGoldBid,
  onListGearForAuction,
  onClose,
}) => {
  const [tab, setTab] = useState<'market' | 'sell'>('market');
  const [filterKind, setFilterKind] = useState<'all' | AuctionListing['itemKind']>('all');
  const [listings, setListings] = useState<AuctionListing[]>(() => loadLocalAuctions());
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Sell form state
  const [sellChoice, setSellChoice] = useState<string>('');
  const [sellPrice, setSellPrice] = useState('320');

  const refreshMarket = async () => {
    setLoading(true);
    try {
      const cloud = await fetchOpenAuctions();
      const local = loadLocalAuctions();
      const cloudIds = new Set(cloud.map((c) => c.id));
      const merged = [...cloud, ...local.filter((l) => !cloudIds.has(l.id) && l.status === 'open')];
      setListings(merged);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshMarket();
  }, []);

  const saveLocalAuctions = (next: AuctionListing[]) => {
    try {
      localStorage.setItem(LOCAL_AUCTIONS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage failure
    }
  };

  const getOwnedIcon = (kind: AuctionListing['itemKind']) => {
    if (kind === 'weapon') return <Crosshair className="w-4 h-4 text-sky-400" />;
    if (kind === 'armor') return <Shield className="w-4 h-4 text-emerald-400" />;
    if (kind === 'power') return <Sparkles className="w-4 h-4 text-purple-400" />;
    if (kind === 'character') return <User className="w-4 h-4 text-pink-400" />;
    return <Tag className="w-4 h-4 text-amber-400" />;
  };

  const isAlreadyOwned = (listing: AuctionListing): boolean => {
    if (listing.itemKind === 'weapon') return profile.unlockedWeapons.includes(listing.itemId);
    if (listing.itemKind === 'armor') return profile.unlockedArmors.includes(listing.itemId);
    if (listing.itemKind === 'power') return profile.unlockedPowers.includes(listing.itemId);
    if (listing.itemKind === 'character') return profile.unlockedCharacters.includes(listing.itemId);
    return false;
  };

  const handleBuyout = async (listing: AuctionListing) => {
    if (profile.gold < listing.priceGold) {
      setFeedback(`Nicht genug Gold! Du brauchst ${listing.priceGold} Gold.`);
      return;
    }
    if (listing.sellerUid === auth.currentUser?.uid && listing.sellerUid !== 'npc_vault') {
      setFeedback('Du kannst dein eigenes Angebot nicht selbst kaufen.');
      return;
    }

    synth.playRewardClaim();
    if (!listing.id.startsWith('npc_') && !listing.id.startsWith('local_') && auth.currentUser) {
      await buyoutAuctionCloud(listing.id, profile, listing.priceGold).catch(() => {});
    }

    const updated = listings.map((l) =>
      l.id === listing.id ? { ...l, status: 'sold' as const } : l
    );
    setListings(updated.filter((l) => l.status === 'open'));
    saveLocalAuctions(updated);
    onBuyoutItem(listing, listing.priceGold);
    setFeedback(`Sofortkauf erfolgreich: ${listing.itemTitle} gehört jetzt dir!`);
  };

  const handleBid = async (listing: AuctionListing) => {
    const nextBid = Math.min(listing.priceGold, Math.max(listing.highestBidGold + 25, 40));
    if (profile.gold < nextBid) {
      setFeedback(`Für dieses Gebot brauchst du ${nextBid} Gold.`);
      return;
    }
    if (listing.sellerUid === auth.currentUser?.uid && listing.sellerUid !== 'npc_vault') {
      setFeedback('Auf dein eigenes Angebot kannst du nicht bieten.');
      return;
    }

    synth.playClick();
    if (nextBid >= listing.priceGold) {
      await handleBuyout(listing);
      return;
    }

    if (!listing.id.startsWith('npc_') && !listing.id.startsWith('local_') && auth.currentUser) {
      await bidAuctionCloud(listing.id, profile, nextBid).catch(() => {});
    }

    const updated = listings.map((l) =>
      l.id === listing.id
        ? {
            ...l,
            highestBidGold: nextBid,
            highestBidderUid: profile.uid,
            highestBidderName: profile.displayName,
          }
        : l
    );
    setListings(updated);
    saveLocalAuctions(updated);
    onSpendGoldBid(25, listing.itemTitle);
    setFeedback(`Gebot von ${nextBid} Gold für ${listing.itemTitle} abgegeben!`);
  };

  // Sellable items from player's inventory
  const sellableOptions: {
    key: string;
    kind: AuctionListing['itemKind'];
    id: string;
    title: string;
    rarity: AuctionListing['rarity'];
  }[] = [
    ...WEAPONS.filter((w) => profile.unlockedWeapons.includes(w.id) && w.id !== 'emp_pistol').map(
      (w) => ({
        key: `weapon:${w.id}`,
        kind: 'weapon' as const,
        id: w.id,
        title: w.name,
        rarity: (w.costCredits >= 900 ? 'Legendär' : 'Episch') as AuctionListing['rarity'],
      })
    ),
    ...ARMORS.filter((a) => profile.unlockedArmors.includes(a.id) && a.id !== 'armor_standard').map(
      (a) => ({
        key: `armor:${a.id}`,
        kind: 'armor' as const,
        id: a.id,
        title: a.name,
        rarity: (a.costCredits >= 900 ? 'Legendär' : 'Selten') as AuctionListing['rarity'],
      })
    ),
    ...MAGIC_POWERS.filter((m) => profile.unlockedPowers.includes(m.id)).map((m) => ({
      key: `power:${m.id}`,
      kind: 'power' as const,
      id: m.id,
      title: `X-24 ${m.name}`,
      rarity: 'Episch' as const,
    })),
    ...CHARACTERS.filter(
      (c) => profile.unlockedCharacters.includes(c.id) && c.costGems >= 10
    ).map((c) => ({
      key: `character:${c.id}`,
      kind: 'character' as const,
      id: c.id,
      title: `Agenten-Vertrag: ${c.name}`,
      rarity: 'Legendär' as const,
    })),
  ];

  const handleCreateListing = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosen = sellableOptions.find((o) => o.key === sellChoice) || sellableOptions[0];
    if (!chosen) return;
    const price = Math.max(50, Math.min(50000, parseInt(sellPrice || '250', 10) || 250));

    synth.playRewardClaim();
    let created: AuctionListing | null = null;
    if (auth.currentUser) {
      created = await createAuctionListingCloud(
        profile,
        chosen.kind,
        chosen.id,
        chosen.title,
        chosen.rarity,
        price
      ).catch(() => null);
    }

    const finalListing: AuctionListing = created || {
      id: `local_auc_${Date.now()}`,
      sellerUid: profile.uid,
      sellerName: profile.displayName,
      itemKind: chosen.kind,
      itemId: chosen.id,
      itemTitle: chosen.title,
      rarity: chosen.rarity,
      priceGold: price,
      highestBidGold: Math.round(price * 0.5),
      highestBidderUid: '',
      highestBidderName: '',
      status: 'open',
    };

    const nextList = [finalListing, ...listings];
    setListings(nextList);
    saveLocalAuctions(nextList);
    onListGearForAuction(chosen.kind, chosen.id, chosen.title, chosen.rarity, price);
    setTab('market');
    setFeedback(`${chosen.title} für ${price} Gold ins Auktionshaus gestellt!`);
  };

  const visibleListings = listings.filter(
    (l) => l.status === 'open' && (filterKind === 'all' || l.itemKind === filterKind)
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-4xl w-full p-5 sm:p-7 shadow-2xl space-y-5 relative my-auto max-h-[92vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          aria-label="Schließen"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 pr-10">
          <div>
            <div className="text-xs font-mono text-amber-600 dark:text-amber-400 font-semibold">
              SCHATTEN-HANDEL · SELTENE AUSRÜSTUNG
            </div>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Gavel className="w-6 h-6 text-amber-500" />
              Auktionshaus
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Biete mit Gold auf seltene Pistolen, Panzerungen und X-24 Relikte oder versteigere eigene Funde an andere Spieler.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-300/70 dark:border-amber-700/70 px-4 py-2 rounded-xl font-mono">
              <span className="text-[10px] text-amber-700 dark:text-amber-300 block">DEIN GOLD</span>
              <span className="text-base font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1.5 tabular-nums">
                <Coins className="w-4 h-4" /> {profile.gold}
              </span>
            </div>
          </div>
        </div>

        {/* Navigation & Refresh */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex gap-2">
            <button
              onClick={() => setTab('market')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                tab === 'market'
                  ? 'bg-amber-500 text-slate-950 font-bold'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              Auktionen ({visibleListings.length})
            </button>
            <button
              onClick={() => setTab('sell')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                tab === 'sell'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              <PlusCircle className="w-3.5 h-3.5" /> Ausrüstung versteigern
            </button>
          </div>

          <button
            onClick={refreshMarket}
            className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Aktualisieren
          </button>
        </div>

        {feedback && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-xs text-amber-900 dark:text-amber-200 font-medium">
            {feedback}
          </div>
        )}

        {tab === 'market' && (
          <div className="space-y-4">
            {/* Kind Filter */}
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'all', label: 'Alle' },
                { id: 'weapon', label: 'Pistolen' },
                { id: 'armor', label: 'Rüstungen' },
                { id: 'power', label: 'X-24 Kräfte' },
                { id: 'character', label: 'Figuren' },
              ].map((f) => (
                <button
                  key={f.id}
                  onClick={() => setFilterKind(f.id as typeof filterKind)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                    filterKind === f.id
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {visibleListings.length === 0 ? (
              <div className="p-8 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-500">
                Keine passenden Angebote offen. Schalte neue Angebote frei oder stelle eigene Ausrüstung ein!
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {visibleListings.map((item) => {
                  const owned = isAlreadyOwned(item);
                  const nextBid = Math.min(item.priceGold, Math.max(item.highestBidGold + 25, 40));

                  return (
                    <div
                      key={item.id}
                      className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-mono">
                          <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                            {getOwnedIcon(item.itemKind)}
                            <span>{item.rarity}</span>
                          </span>
                          <span className="text-slate-500">Verkäufer: {item.sellerName}</span>
                        </div>
                        <h3 className="font-bold text-base text-slate-900 dark:text-white">
                          {item.itemTitle}
                        </h3>
                        <div className="text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                          Höchstgebot: {item.highestBidGold} Gold
                          {item.highestBidderName ? ` (${item.highestBidderName})` : ' · Noch offen'}
                        </div>
                      </div>

                      {owned ? (
                        <div className="py-2 rounded-lg bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4" /> Bereits in deinem Spind
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <button
                            onClick={() => handleBid(item)}
                            disabled={profile.gold < nextBid}
                            className="py-2 px-3 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-900 dark:text-white text-xs font-semibold cursor-pointer tabular-nums"
                          >
                            Bieten ({nextBid} G)
                          </button>
                          <button
                            onClick={() => handleBuyout(item)}
                            disabled={profile.gold < item.priceGold}
                            className="py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 text-xs font-bold cursor-pointer tabular-nums"
                          >
                            Sofortkauf ({item.priceGold} G)
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {tab === 'sell' && (
          <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <h3 className="font-bold text-base text-slate-900 dark:text-white">
              Eigene seltene Ausrüstung versteigern
            </h3>
            {sellableOptions.length === 0 ? (
              <p className="text-xs text-slate-500 leading-relaxed">
                Du besitzt aktuell noch keine zusätzliche seltene Ausrüstung (außer deiner Grundausstattung). Kaufe oder finde im Spiel neue Pistolen, Rüstungen oder X-24 Zauberkräfte, um sie hier für Gold zu versteigern!
              </p>
            ) : (
              <form onSubmit={handleCreateListing} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                    Gegenstand auswählen
                  </label>
                  <select
                    value={sellChoice || sellableOptions[0].key}
                    onChange={(e) => setSellChoice(e.target.value)}
                    className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                  >
                    {sellableOptions.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.title} ({opt.rarity})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                    Sofortkauf-Preis (Gold)
                  </label>
                  <input
                    type="number"
                    min={50}
                    max={50000}
                    value={sellPrice}
                    onChange={(e) => setSellPrice(e.target.value)}
                    className="w-40 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2 text-sm font-mono text-slate-900 dark:text-white tabular-nums"
                  />
                </div>

                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
                >
                  Auktion einstellen (Sofort +15% Einstell-Bonus Gold)
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
