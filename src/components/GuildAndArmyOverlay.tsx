/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  Shield,
  Users,
  Swords,
  Coins,
  Building2,
  Globe,
  UserCheck,
  Check,
  Handshake,
  Crown,
  Lock,
  MessageSquare,
  Send,
  PlusCircle,
  Gavel,
  X,
} from 'lucide-react';
import {
  COUNCIL_MEMBERS,
  HQ_STYLES,
  ARMY_UNIT_DEFS,
  NPC_GUILDS,
  calculateArmyPower,
  getAgentRankIndex,
} from '../data/worldData';
import { AGENT_RANKS } from '../data/missions';
import {
  auth,
  approveClanRequestCloud,
  createClanCloud,
  fetchClanMembersAndRequests,
  fetchClans,
  joinOpenClanCloud,
  rejectClanRequestCloud,
  requestJoinClanCloud,
  sendClanMessageCloud,
  subscribeClanMessages,
} from '../firebase';
import { synth } from '../audio/synthEngine';
import type {
  AgentProfile,
  ClanDoc,
  ClanMemberDoc,
  ClanMessageDoc,
  ClanRequestDoc,
  HQStyleId,
  WorldMode,
} from '../types/game';

interface GuildAndArmyOverlayProps {
  profile: AgentProfile;
  onChangeWorldMode: (mode: WorldMode) => void;
  onUpgradeHqStyle: (styleId: HQStyleId, costGold: number) => void;
  onRecruitUnit: (unit: 'recruits' | 'snipers' | 'drones' | 'shadows', costGold: number) => void;
  onHireWorker: () => void;
  onCollectPassiveGold: () => void;
  onAttackGuild: (guildId: string, power: number, rewardGold: number) => void;
  onBefriendGuild: (guildId: string) => void;
  onJoinOrCreateClan: (clanId: string, clanName: string, isLeader: boolean) => void;
  onLeaveClan: () => void;
  onArenaBattle: (tierLabel: string, rewardGold: number, isTraining: boolean) => void;
  onOpenAuction: () => void;
  onClose: () => void;
}

const STARTER_CLANS: ClanDoc[] = [
  {
    id: 'npc_clan_shadow',
    name: 'Nachtfalken Sektion Null',
    tag: 'NF0',
    leaderUid: 'npc_lyra',
    leaderName: 'Hauptfrau Lyra',
    description: 'Offener Einsteiger-Clan mit NPC-Kriegern & hilfsbereiten Agenten.',
    minRankIndex: 0,
    isOpen: true,
    memberCount: 6,
    power: 140,
    isKingAlliance: false,
    kingName: '',
  },
  {
    id: 'npc_clan_owls',
    name: 'Silberne Eulen',
    tag: 'OWL',
    leaderUid: 'npc_taro',
    leaderName: 'Meister Taro',
    description: 'Erfahrener Clan auf Anfrage. Fokus auf Schleich-Einsätze & Rang-Arenen.',
    minRankIndex: 2,
    isOpen: false,
    memberCount: 11,
    power: 490,
    isKingAlliance: false,
    kingName: '',
  },
  {
    id: 'npc_clan_king',
    name: 'Königsbund der Kronen',
    tag: 'KING',
    leaderUid: 'npc_soren',
    leaderName: 'Gildenkönig Soren',
    description: 'Zusammenschluss von drei Groß-Gilden unter einem Gildenkönig.',
    minRankIndex: 3,
    isOpen: false,
    memberCount: 24,
    power: 1280,
    isKingAlliance: true,
    kingName: 'Gildenkönig Soren',
  },
];

const NPC_WARRIOR_ROSTER: ClanMemberDoc[] = [
  { uid: 'npc_w1', agentName: 'NPC-Krieger Falk', rankTitle: 'Neuling', rankIndex: 0, role: 'member' },
  { uid: 'npc_w2', agentName: 'Wächterin Elena', rankTitle: 'Späher', rankIndex: 1, role: 'officer' },
  { uid: 'npc_w3', agentName: 'Schatten-Bote Kian', rankTitle: 'Feldagent', rankIndex: 2, role: 'member' },
];

export const GuildAndArmyOverlay: React.FC<GuildAndArmyOverlayProps> = ({
  profile,
  onChangeWorldMode,
  onUpgradeHqStyle,
  onRecruitUnit,
  onHireWorker,
  onCollectPassiveGold,
  onAttackGuild,
  onBefriendGuild,
  onJoinOrCreateClan,
  onLeaveClan,
  onArenaBattle,
  onOpenAuction,
  onClose,
}) => {
  const [tab, setTab] = useState<'clans' | 'arenas' | 'guild' | 'fortress' | 'world'>('clans');
  const [clans, setClans] = useState<ClanDoc[]>(STARTER_CLANS);
  const [members, setMembers] = useState<ClanMemberDoc[]>(NPC_WARRIOR_ROSTER);
  const [requests, setRequests] = useState<ClanRequestDoc[]>([]);
  const [chatMsgs, setChatMsgs] = useState<ClanMessageDoc[]>([
    {
      id: 'welcome_1',
      uid: 'npc_w1',
      senderName: 'NPC-Krieger Falk',
      text: 'Willkommen im Clan-Kanal! Echte Spieler und wir NPC-Krieger trainieren hier gemeinsam.',
      floor: 1,
      x: 400,
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [clanFeedback, setClanFeedback] = useState<string | null>(null);

  // Create clan form
  const [showCreateClan, setShowCreateClan] = useState(false);
  const [newClanName, setNewClanName] = useState('');
  const [newClanTag, setNewClanTag] = useState('');
  const [newClanDesc, setNewClanDesc] = useState('');
  const [newClanOpen, setNewClanOpen] = useState(true);
  const [newClanMinRank, setNewClanMinRank] = useState(0);

  const myPower = calculateArmyPower(profile);
  const myRankIndex = getAgentRankIndex(profile.completedLevels.length);
  const myRank = AGENT_RANKS[myRankIndex] || AGENT_RANKS[0];
  const currentStyle = HQ_STYLES.find((s) => s.id === profile.hqStyle) || HQ_STYLES[0];
  const canRenovateHq =
    profile.currentSector >= 1 || (profile.sectorProgress['d1_s0'] || 0) >= 10 || profile.isAdmin;
  const kingArenaUnlocked =
    myRankIndex >= 3 || profile.superBossDefeated || profile.isBossOfGuild || profile.isAdmin;

  const passiveGoldReady = Math.max(
    0,
    Math.floor(
      ((Date.now() - profile.lastPassiveCollectAt) / 60000) *
        (12 + profile.guildWorkers * 18) *
        currentStyle.passiveBonus
    )
  );

  // Load Clans from Firestore + merge Starter NPC Clans
  const refreshClans = async () => {
    const cloud = await fetchClans();
    const ids = new Set(cloud.map((c) => c.id));
    setClans([...cloud, ...STARTER_CLANS.filter((s) => !ids.has(s.id))]);
  };

  useEffect(() => {
    refreshClans();
  }, []);

  // Load Members, Requests & Live Chat for current Clan
  useEffect(() => {
    if (!profile.clanId) return;
    const isNpcClan = profile.clanId.startsWith('npc_') || profile.clanId.startsWith('local_');
    if (isNpcClan) {
      setMembers([
        {
          uid: profile.uid,
          agentName: profile.displayName,
          rankTitle: myRank.title,
          rankIndex: myRankIndex,
          role: profile.ownsOwnGuild || profile.isBossOfGuild ? 'leader' : 'member',
        },
        ...NPC_WARRIOR_ROSTER,
      ]);
      return;
    }

    fetchClanMembersAndRequests(profile.clanId).then(({ members: m, requests: r }) => {
      setMembers(m.length > 0 ? [...m, NPC_WARRIOR_ROSTER[0]] : NPC_WARRIOR_ROSTER);
      setRequests(r);
    });

    const unsub = subscribeClanMessages(profile.clanId, (msgs) => {
      if (msgs.length > 0) setChatMsgs(msgs);
    });
    return () => unsub();
  }, [profile.clanId, profile.displayName, profile.uid, myRank.title, myRankIndex, profile.ownsOwnGuild, profile.isBossOfGuild]);

  const handleCreateClan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClanName.trim()) return;
    synth.playRewardClaim();
    let created: ClanDoc | null = null;
    if (auth.currentUser) {
      created = await createClanCloud(
        profile,
        newClanName,
        newClanTag || newClanName.slice(0, 3),
        newClanDesc || 'Neue Einsatz-Gilde von Sektion Null',
        newClanOpen,
        newClanMinRank,
        myRank.title,
        myRankIndex
      ).catch(() => null);
    }

    const fallbackId = created?.id || `local_clan_${Date.now()}`;
    const finalClan: ClanDoc = created || {
      id: fallbackId,
      name: newClanName.trim().slice(0, 40),
      tag: (newClanTag || newClanName.slice(0, 3)).toUpperCase().slice(0, 8),
      leaderUid: profile.uid,
      leaderName: profile.displayName,
      description: newClanDesc.trim() || 'Neue Gilde für echte Spieler & NPC-Krieger',
      minRankIndex: newClanMinRank,
      isOpen: newClanOpen,
      memberCount: 1,
      power: Math.max(50, myPower + 100),
      isKingAlliance: false,
      kingName: '',
    };

    setClans((prev) => [finalClan, ...prev]);
    onJoinOrCreateClan(finalClan.id, finalClan.name, true);
    setShowCreateClan(false);
    setNewClanName('');
    setNewClanTag('');
    setNewClanDesc('');
    setClanFeedback(`Clan „${finalClan.name}“ gegründet! Neue Spieler können jetzt beitreten.`);
  };

  const handleJoinOrRequest = async (clan: ClanDoc) => {
    if (myRankIndex < clan.minRankIndex && !profile.isAdmin) {
      const reqRank = AGENT_RANKS[clan.minRankIndex]?.title || `Rang ${clan.minRankIndex + 1}`;
      setClanFeedback(`Dieser Clan erfordert mindestens Rang „${reqRank}“.`);
      return;
    }

    synth.playClick();
    if (clan.isOpen) {
      if (!clan.id.startsWith('npc_') && !clan.id.startsWith('local_') && auth.currentUser) {
        await joinOpenClanCloud(clan.id, profile, myRank.title, myRankIndex).catch(() => {});
      }
      onJoinOrCreateClan(clan.id, clan.name, false);
      setClanFeedback(`Du bist dem Clan „${clan.name}“ beigetreten!`);
    } else {
      if (!clan.id.startsWith('npc_') && !clan.id.startsWith('local_') && auth.currentUser) {
        await requestJoinClanCloud(clan.id, profile, myRank.title, myRankIndex).catch(() => {});
        setClanFeedback(`Beitritts-Anfrage an „${clan.name}“ gesendet!`);
      } else {
        onJoinOrCreateClan(clan.id, clan.name, false);
        setClanFeedback(`Meister ${clan.leaderName} hat deine Anfrage für „${clan.name}“ angenommen!`);
      }
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text) return;
    setChatInput('');
    synth.playClick();

    const clanId = profile.clanId || 'local_lobby';
    if (!clanId.startsWith('npc_') && !clanId.startsWith('local_') && auth.currentUser) {
      await sendClanMessageCloud(clanId, profile, text, 1, 400).catch(() => {});
    } else {
      const localMsg: ClanMessageDoc = {
        id: `local_${Date.now()}`,
        uid: profile.uid,
        senderName: profile.displayName,
        text,
        floor: 1,
        x: 400,
      };
      setChatMsgs((prev) => [...prev.slice(-24), localMsg]);
      // NPC Warrior lively reply when solo
      setTimeout(() => {
        setChatMsgs((prev) => [
          ...prev.slice(-24),
          {
            id: `npc_reply_${Date.now()}`,
            uid: 'npc_w1',
            senderName: 'NPC-Krieger Falk',
            text: `Verstanden, ${profile.displayName}! Bin bereit für die nächste Trainingsarena oder Mission.`,
            floor: 1,
            x: 420,
          },
        ]);
      }, 650);
    }
  };

  const handleApproveReq = async (req: ClanRequestDoc) => {
    if (!profile.clanId) return;
    synth.playRewardClaim();
    await approveClanRequestCloud(profile.clanId, req).catch(() => {});
    setRequests((prev) => prev.filter((r) => r.uid !== req.uid));
    setMembers((prev) => [
      ...prev,
      {
        uid: req.uid,
        agentName: req.agentName,
        rankTitle: req.rankTitle,
        rankIndex: req.rankIndex,
        role: 'member',
      },
    ]);
    setClanFeedback(`${req.agentName} wurde in den Clan aufgenommen!`);
  };

  const handleRejectReq = async (reqUid: string) => {
    if (!profile.clanId) return;
    await rejectClanRequestCloud(profile.clanId, reqUid).catch(() => {});
    setRequests((prev) => prev.filter((r) => r.uid !== reqUid));
  };

  // Same-rank arena opponents (strict equal rank matching!)
  const rankArenaOpponents = [
    { name: 'NPC-Rekrut Linus', rankIndex: 0, power: 25, rewardGold: 45 },
    { name: 'NPC-Späher Kaito', rankIndex: 1, power: 75, rewardGold: 85 },
    { name: 'NPC-Feldagentin Mara', rankIndex: 2, power: 165, rewardGold: 150 },
    { name: 'NPC-Veteran Corvus', rankIndex: 3, power: 310, rewardGold: 260 },
    { name: 'NPC-Kommandant Vex', rankIndex: 4, power: 540, rewardGold: 420 },
    { name: 'NPC-Meister-Agent Sol', rankIndex: 5, power: 820, rewardGold: 640 },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-5xl w-full p-5 sm:p-7 shadow-2xl space-y-5 relative my-auto max-h-[92vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          aria-label="Schließen"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pr-10">
          <div>
            <div className="text-xs font-mono text-indigo-600 dark:text-indigo-400 font-semibold">
              Gilden & Clans · Live-Chat · 4 Arena-Stufen · Festung
            </div>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
              {profile.clanName
                ? `Clan: ${profile.clanName}`
                : profile.isBossOfGuild
                ? 'Deine Gilde (Du bist Chef!)'
                : 'Sektion Null · Gilde, Clans & Arenen'}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
            <button
              onClick={onOpenAuction}
              className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-600 dark:text-amber-300 font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Gavel className="w-3.5 h-3.5" /> Auktionshaus
            </button>
            <span className="text-amber-600 dark:text-amber-400 font-bold flex items-center gap-1 tabular-nums">
              <Coins className="w-4 h-4" /> {profile.gold} Gold
            </span>
            <span className="text-indigo-600 dark:text-indigo-400 font-bold flex items-center gap-1 tabular-nums">
              <Swords className="w-4 h-4" /> Stärke: {myPower}
            </span>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          {[
            { id: 'clans', label: 'Clans & Live-Chat' },
            { id: 'arenas', label: 'Arenen & Armee' },
            { id: 'guild', label: 'Rat & Mitarbeiter' },
            { id: 'fortress', label: canRenovateHq ? 'Festung ausbauen' : 'Festung (Gesperrt)' },
            { id: 'world', label: 'Welt-Modus' },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id as typeof tab)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap ${
                tab === item.id
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* TAB 1: BRAWL-STARS-STYLE CLANS + PLAYER RECRUITING + LIVE CHAT */}
        {tab === 'clans' && (
          <div className="space-y-5">
            {clanFeedback && (
              <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-300 dark:border-indigo-700 text-xs text-indigo-800 dark:text-indigo-200 font-medium">
                {clanFeedback}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Left: Your Clan / Roster / Live Chat */}
              <div className="space-y-4">
                <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-mono text-indigo-500 font-semibold">
                        DEIN CLAN-STATUS · RANG: {myRank.title}
                      </div>
                      <h3 className="font-bold text-base text-slate-900 dark:text-white">
                        {profile.clanName || 'Noch keinem Spieler-Clan beigetreten'}
                      </h3>
                    </div>
                    {profile.clanId && (
                      <button
                        onClick={() => {
                          onLeaveClan();
                          setClanFeedback('Du hast den Clan verlassen.');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-300 cursor-pointer"
                      >
                        Verlassen
                      </button>
                    )}
                  </div>

                  {/* Members List (Real Players + NPC Warriors) */}
                  <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                    {members.map((m) => (
                      <div
                        key={m.uid}
                        className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                      >
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {m.agentName}{' '}
                          <span className="text-[10px] font-mono text-slate-500">
                            ({m.role === 'leader' ? 'Anführer' : m.role === 'officer' ? 'Offizier' : 'Mitglied'})
                          </span>
                        </span>
                        <span className="text-[11px] font-mono text-indigo-500">{m.rankTitle}</span>
                      </div>
                    ))}
                  </div>

                  {/* Pending Join Requests (when Leader) */}
                  {requests.length > 0 && (
                    <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                      <div className="text-[11px] font-mono text-amber-500 font-bold">
                        NEUE SPIELER-BEWERBUNGEN ({requests.length})
                      </div>
                      {requests.map((r) => (
                        <div
                          key={r.uid}
                          className="flex items-center justify-between gap-2 text-xs bg-amber-50 dark:bg-amber-950/30 p-2 rounded-lg"
                        >
                          <span>
                            <strong>{r.agentName}</strong> ({r.rankTitle})
                          </span>
                          <div className="flex gap-1.5">
                            <button
                              onClick={() => handleApproveReq(r)}
                              className="px-2 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold cursor-pointer"
                            >
                              Annehmen
                            </button>
                            <button
                              onClick={() => handleRejectReq(r.uid)}
                              className="px-2 py-1 rounded bg-rose-600 text-white text-[11px] font-semibold cursor-pointer"
                            >
                              Ablehnen
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Live Clan Chat */}
                <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
                  <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-emerald-500" />
                    Echter Live-Clan-Chat
                  </div>
                  <div className="space-y-2 max-h-44 overflow-y-auto pr-1 text-xs">
                    {chatMsgs.map((msg) => (
                      <div
                        key={msg.id}
                        className={`p-2 rounded-xl ${
                          msg.uid === profile.uid
                            ? 'bg-indigo-600 text-white ml-6'
                            : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 mr-6'
                        }`}
                      >
                        <div className="text-[10px] opacity-75 font-mono mb-0.5">
                          {msg.senderName}
                        </div>
                        <div>{msg.text}</div>
                      </div>
                    ))}
                  </div>
                  <form onSubmit={handleSendChat} className="flex gap-2">
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      maxLength={160}
                      placeholder="Nachricht in den Clan-Chat schreiben..."
                      className="flex-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </form>
                </div>
              </div>

              {/* Right: Browse & Create Brawl-Stars-Style Clans */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                    Verfügbare Clans & Gilden
                  </h3>
                  <button
                    onClick={() => setShowCreateClan((v) => !v)}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <PlusCircle className="w-3.5 h-3.5" /> Clan gründen
                  </button>
                </div>

                {showCreateClan && (
                  <form
                    onSubmit={handleCreateClan}
                    className="bg-slate-50 dark:bg-slate-950 border border-emerald-500/50 rounded-2xl p-4 space-y-2.5"
                  >
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={newClanName}
                        onChange={(e) => setNewClanName(e.target.value)}
                        placeholder="Clan-Name..."
                        maxLength={36}
                        className="col-span-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                      />
                      <input
                        type="text"
                        value={newClanTag}
                        onChange={(e) => setNewClanTag(e.target.value)}
                        placeholder="TAG (z.B. S0)"
                        maxLength={6}
                        className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs font-mono uppercase text-slate-900 dark:text-white"
                      />
                    </div>
                    <input
                      type="text"
                      value={newClanDesc}
                      onChange={(e) => setNewClanDesc(e.target.value)}
                      placeholder="Beschreibung für neue Spieler..."
                      maxLength={140}
                      className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <label className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={newClanOpen}
                          onChange={(e) => setNewClanOpen(e.target.checked)}
                        />
                        Offen (direkt beitreten ohne Anfrage)
                      </label>
                      <select
                        value={newClanMinRank}
                        onChange={(e) => setNewClanMinRank(Number(e.target.value))}
                        className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1 text-xs"
                      >
                        {AGENT_RANKS.map((r, i) => (
                          <option key={r.title} value={i}>
                            Ab {r.title}
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                    >
                      Clan erstellen & andere Spieler aufnehmen
                    </button>
                  </form>
                )}

                <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                  {clans.map((c) => {
                    const isMine = profile.clanId === c.id;
                    const rankOk = myRankIndex >= c.minRankIndex || profile.isAdmin;
                    return (
                      <div
                        key={c.id}
                        className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 flex items-start justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                            <span className="font-mono text-xs text-indigo-500">[{c.tag}]</span>
                            <span className="truncate">{c.name}</span>
                            {c.isKingAlliance && <Crown className="w-4 h-4 text-amber-400 shrink-0" />}
                          </div>
                          <p className="text-[11px] text-slate-600 dark:text-slate-400">
                            {c.description}
                          </p>
                          <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                            {c.memberCount} Mitglieder · Stärke {c.power} · {c.isOpen ? 'Offen' : 'Auf Anfrage'} · Ab{' '}
                            {AGENT_RANKS[c.minRankIndex]?.title || 'Neuling'}
                          </div>
                        </div>

                        {isMine ? (
                          <span className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold shrink-0">
                            Mitglied
                          </span>
                        ) : (
                          <button
                            onClick={() => handleJoinOrRequest(c)}
                            disabled={!rankOk}
                            className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-[11px] font-semibold shrink-0 cursor-pointer"
                          >
                            {c.isOpen ? 'Beitreten' : 'Anfragen'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: 4-TIER ARENAS & ARMY BATTLES */}
        {tab === 'arenas' && (
          <div className="space-y-6">
            {/* 4 Arena Tiers */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* 1. Normal Guild Training Arena */}
              <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2.5">
                <div className="text-[11px] font-mono text-emerald-500 font-semibold">
                  STUFE 1 · EIGENE GILDE
                </div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  Normale Gilden-Trainingsarena
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Übe sicher mit NPC-Kriegern (damit du auch bei einem ganz neuen Spiel nicht allein bist) und Clan-Kameraden.
                </p>
                <button
                  onClick={() => {
                    synth.playClick();
                    onArenaBattle('Trainingsarena (Eigene Gilde)', 35, true);
                  }}
                  className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                >
                  Trainingskampf gegen NPC-Krieger Falk (+35 Gold)
                </button>
              </div>

              {/* 2. Inter-Guild Training Arena */}
              <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2.5">
                <div className="text-[11px] font-mono text-sky-500 font-semibold">
                  STUFE 2 · FREUNDLICHES TRAINING GEGEN ANDERE GILDEN
                </div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  Gilden-Trainingsarena
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Hier geht es um faires Training gegen andere Gilden ohne Schaden — der echte Kampf findet draußen statt!
                </p>
                <button
                  onClick={() => {
                    synth.playClick();
                    onArenaBattle('Gilden-Trainingsarena (Kobalt-Wacht)', 60, true);
                  }}
                  className="w-full py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold cursor-pointer"
                >
                  Sparring vs. Kobalt-Wacht (+60 Gold, kein Verlust)
                </button>
              </div>

              {/* 3. Higher Equal-Rank Arena (STRICT EQUAL RANK) */}
              <div className="bg-slate-50 dark:bg-slate-950 border border-indigo-400/50 rounded-2xl p-4 space-y-3">
                <div className="text-[11px] font-mono text-indigo-500 font-semibold">
                  STUFE 3 · HÖHERE GILDE · STRENG GLEICHER RANG ({myRank.title})
                </div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  Rang-Arena (Nur gleicher Rang!)
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  In diese Arena dürfen immer nur Agenten und NPC-Krieger auf exakt demselben Rang ({myRank.title}).
                </p>
                <div className="space-y-1.5 max-h-32 overflow-y-auto">
                  {rankArenaOpponents.map((opp) => {
                    const sameRank = opp.rankIndex === myRankIndex;
                    const rankTitle = AGENT_RANKS[opp.rankIndex]?.title || 'Agent';
                    return (
                      <div
                        key={opp.name}
                        className="flex items-center justify-between gap-2 text-xs p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                      >
                        <span>
                          <strong>{opp.name}</strong> · {rankTitle}
                        </span>
                        <button
                          onClick={() => {
                            if (!sameRank) return;
                            onArenaBattle(`Rang-Arena vs. ${opp.name}`, opp.rewardGold, false);
                          }}
                          disabled={!sameRank}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                            sameRank
                              ? 'bg-indigo-600 hover:bg-indigo-500 text-white'
                              : 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          {sameRank ? `Duell (+${opp.rewardGold} G)` : `Nur ${rankTitle}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 4. Guild Master / King Federation Arena (Locked initially) */}
              <div className="bg-slate-50 dark:bg-slate-950 border border-amber-400/50 rounded-2xl p-4 space-y-2.5">
                <div className="text-[11px] font-mono text-amber-500 font-semibold flex items-center gap-1.5">
                  <Crown className="w-3.5 h-3.5" />
                  STUFE 4 · KÖNIGSARENA (GILDEN-ZUSAMMENSCHLUSS)
                </div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  Gildenmeister- & Königsarena
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Ein Gildenkönig führt mehrere zusammengeschlossene Gilden an. Am Anfang gibt es noch keinen König über dich — ab Rang Schatten-Elite oder Sieg über Kael öffnet sich diese Arena.
                </p>
                {kingArenaUnlocked ? (
                  <button
                    onClick={() =>
                      onArenaBattle('Königsarena (Gilden-Zusammenschluss)', 420, false)
                    }
                    className="w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                  >
                    Gildenkönig Soren herausfordern (+420 Gold)
                  </button>
                ) : (
                  <div className="py-2 px-3 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-500 text-xs font-semibold flex items-center justify-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" /> Gesperrt bis Rang „Schatten-Elite“ oder Sieg über Kael
                  </div>
                )}
              </div>
            </div>

            {/* Army Units Recruitment */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {ARMY_UNIT_DEFS.map((u) => {
                const count = profile.armyUnits[u.id];
                return (
                  <div
                    key={u.id}
                    className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs font-mono">
                        <span className="text-slate-500">+{u.power} Stärke</span>
                        <span className="font-bold text-indigo-500">{count}x</span>
                      </div>
                      <h4 className="font-bold text-sm text-slate-900 dark:text-white mt-1">
                        {u.name}
                      </h4>
                      <p className="text-[11px] text-slate-500">{u.upkeepNote}</p>
                    </div>
                    <button
                      onClick={() => {
                        synth.playRewardClaim();
                        onRecruitUnit(u.id, u.costGold);
                      }}
                      disabled={profile.gold < u.costGold}
                      className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      Anwerben ({u.costGold} Gold)
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Real External Guild Battles (Outside the Training Arena) */}
            <div className="space-y-3">
              <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <Swords className="w-4 h-4 text-rose-500" />
                Echter Kampf außerhalb der Arena & Bündnisse ({profile.rivalVictories} Siege)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {NPC_GUILDS.map((g) => {
                  const isFriend = profile.friends.includes(g.id);
                  return (
                    <div
                      key={g.id}
                      className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-center gap-3.5"
                    >
                      <img
                        src={g.portraitUrl}
                        alt={g.name}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-xl object-cover shrink-0"
                      />
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="font-bold text-sm text-slate-900 dark:text-white truncate">
                          {g.name}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {g.sector} · Stärke {g.power} · {g.style}
                        </div>
                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            onClick={() => onAttackGuild(g.id, g.power, g.rewardGold)}
                            className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Echtes Gefecht (+{g.rewardGold} Gold)
                          </button>
                          <button
                            onClick={() => onBefriendGuild(g.id)}
                            disabled={isFriend}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                              isFriend
                                ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                                : 'bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            <Handshake className="w-3 h-3" />
                            {isFriend ? 'Verbündet' : 'Bündnis'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: High Council & Guild Workers */}
        {tab === 'guild' && (
          <div className="space-y-5">
            <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 p-5 text-white min-h-[140px] flex items-end">
              <img
                src="/src/assets/images/council_chamber_bg_1798196728721.jpg"
                alt="Kammer des Hohen Rates"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/70 to-slate-950/30" />
              <div className="relative z-10">
                <h3 className="text-lg font-bold">Der Hohe Rat über deiner Gilde</h3>
                <p className="text-xs text-slate-200">
                  Du bist dem Rat unterstellt — doch mit steigendem Rang bekommst du dein Teleport-Armband und eigene Mitarbeiter, die Gold für dich sammeln.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {COUNCIL_MEMBERS.map((m) => (
                <div
                  key={m.name}
                  className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-start gap-3"
                >
                  <img
                    src={m.portraitUrl}
                    alt={m.name}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-xl object-cover shrink-0 border border-slate-300 dark:border-slate-700"
                  />
                  <div>
                    <div className="font-bold text-sm text-slate-900 dark:text-white">{m.name}</div>
                    <div className="text-[11px] text-indigo-600 dark:text-indigo-400">{m.role}</div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{m.note}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-amber-500" />
                  Deine Agenten & Arbeiter ({profile.guildWorkers} aktiv)
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Leute, die für dich arbeiten, sammeln dauerhaft Gold für deine Festung (Bonus x{currentStyle.passiveBonus.toFixed(2)}).
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => {
                    synth.playGem();
                    onCollectPassiveGold();
                  }}
                  disabled={passiveGoldReady <= 0}
                  className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  +{passiveGoldReady} Gold abholen
                </button>
                <button
                  onClick={() => {
                    synth.playClick();
                    onHireWorker();
                  }}
                  disabled={profile.gold < 120}
                  className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
                >
                  Arbeiter einstellen (120 Gold)
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: GATED HQ INTERIOR RENOVATION */}
        {tab === 'fortress' && (
          <div className="space-y-4">
            {!canRenovateHq && (
              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-3">
                <Lock className="w-5 h-5 text-amber-500 shrink-0" />
                <span>
                  <strong>Noch nicht freigeschaltet:</strong> Als junger Neuling darfst du das Hauptquartier noch nicht umbauen! Schließe zuerst alle 10 Ebenen von <strong>Sektion Null</strong> ab (Sektion 1 erreichen), um Baustile freizuschalten.
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {HQ_STYLES.map((style) => {
                const isActive = profile.hqStyle === style.id;
                const lockedStyle = !canRenovateHq && style.id !== 'basic';
                return (
                  <div
                    key={style.id}
                    className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 ${
                      isActive
                        ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-400'
                        : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <h4 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                          <Building2 className="w-4 h-4 text-amber-500" /> {style.name}
                        </h4>
                        <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400">
                          Gold x{style.passiveBonus.toFixed(2)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        {style.description}
                      </p>
                    </div>
                    {isActive ? (
                      <div className="py-2 rounded-xl bg-amber-200/70 dark:bg-amber-900/50 text-amber-900 dark:text-amber-200 text-xs font-bold flex items-center justify-center gap-1.5">
                        <Check className="w-4 h-4" /> Aktiv in deinem Hauptquartier
                      </div>
                    ) : lockedStyle ? (
                      <div className="py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-500 text-xs font-semibold flex items-center justify-center gap-1.5">
                        <Lock className="w-3.5 h-3.5" /> Erst ab Sektion 1 erlaubte Umbaustufe
                      </div>
                    ) : (
                      <button
                        onClick={() => {
                          synth.playRewardClaim();
                          onUpgradeHqStyle(style.id, style.costGold);
                        }}
                        disabled={profile.gold < style.costGold}
                        className="w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
                      >
                        {style.costGold === 0
                          ? 'Auswählen'
                          : `Ausbauen für ${style.costGold} Gold`}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 5: World Mode Selector */}
        {tab === 'world' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                onClick={() => {
                  synth.playClick();
                  onChangeWorldMode('solo_npc');
                }}
                className={`p-5 rounded-2xl border text-left space-y-2 cursor-pointer ${
                  profile.worldMode === 'solo_npc'
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-500'
                    : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between">
                  <Shield className="w-5 h-5 text-indigo-500" />
                  {profile.worldMode === 'solo_npc' && <Check className="w-5 h-5 text-indigo-500" />}
                </div>
                <h4 className="font-bold text-base text-slate-900 dark:text-white">
                  Eigene Welt (mit lebenden NPCs)
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Du baust in Ruhe deine Festung & Armee aus. Kluge NPCs bewegen sich durch die Etagen, reagieren auf dich und kämpfen mit dir in Arenen.
                </p>
              </button>

              <button
                onClick={() => {
                  synth.playClick();
                  onChangeWorldMode('shared_world');
                }}
                className={`p-5 rounded-2xl border text-left space-y-2 cursor-pointer ${
                  profile.worldMode === 'shared_world'
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500'
                    : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between">
                  <Globe className="w-5 h-5 text-emerald-500" />
                  {profile.worldMode === 'shared_world' && <Check className="w-5 h-5 text-emerald-500" />}
                </div>
                <h4 className="font-bold text-base text-slate-900 dark:text-white">
                  Gemeinsame Welt (Festungen & Clans)
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Alle leben in derselben Welt mit eigenen Clans, Live-Chat, Auktionshaus und Bündnissen — inklusive NPC-Kriegern!
                </p>
              </button>
            </div>
            <div className="p-4 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 flex items-start gap-2.5">
              <UserCheck className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <span>
                <strong>Hybrid-Tipp:</strong> Deine Heimat-Festung bleibt geschützt, während du über Clans, Sprechblasen, Arenen und das Auktionshaus jederzeit mit anderen Spielern und NPCs interagierst.
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
