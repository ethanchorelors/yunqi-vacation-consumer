import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Car,
  CheckCircle2,
  Clock,
  Handshake,
  MapPin,
  MessageCircle,
  Plus,
  Send,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { DESTINATIONS, PACKAGES, THEME_LIBRARY } from '../data/resortData';
import { BookingOrder, GuestStory, ThemeKey } from '../types/resort';
import { triggerHapticFeedback } from '../utils/haptics';
import { CloudSocialPlaza } from './CloudSocialPlaza';

type DemandCategory = 'all' | 'carpool' | 'teambuilding' | 'activity';
type SocialHubTab = 'demands' | 'plaza';

interface PeerDemandFragment {
  id: string;
  destination: string;
  theme: ThemeKey;
  anonCode: string;
  category: Exclude<DemandCategory, 'all'>;
  categoryLabel: string;
  headline: string;
  detail: string;
  timeWindow: string;
  partnerVenue: string;
  partnerSpotDetail: string;
  slotsRemaining: string;
  postedAgo: string;
  isUserCreated?: boolean;
}

interface VenueChatMessage {
  id: string;
  sender: 'me' | 'peer' | 'venue';
  text: string;
  time: string;
}

interface BuddyApplicationRecord {
  fragmentId: string;
  destination: string;
  anonCode: string;
  partnerVenue: string;
  meetTime: string;
  partyCount: string;
  status: '待对方确认' | '合作点已留位';
  messages: VenueChatMessage[];
  updatedAt: string;
}

interface PeerBuddyModuleProps {
  bookings: BookingOrder[];
  stories?: GuestStory[];
  preferredDestination?: string | null;
}

const APPLICATIONS_STORAGE_KEY = 'yunqi_peer_buddy_applications_v1';
const CUSTOM_FRAGMENTS_STORAGE_KEY = 'yunqi_peer_buddy_custom_fragments_v1';

const CATEGORY_TABS: Array<{ key: DemandCategory; label: string }> = [
  { key: 'all', label: '全部需求' },
  { key: 'carpool', label: '寻找拼车' },
  { key: 'teambuilding', label: '团建邀约' },
  { key: 'activity', label: '拼船拼体验' },
];

const QUICK_GREETINGS = [
  '同在当地，方便在合作点碰面拼车吗？',
  '我们有 2 人，想加入下午的团建局并摊费用',
  '刚到合作接待台，可随时核对行程对接',
];

const BASE_FRAGMENTS: PeerDemandFragment[] = [
  {
    id: 'buddy-moganshan-carpool',
    destination: '莫干山',
    theme: 'forest',
    anonCode: '匿名旅人 #M14',
    category: 'carpool',
    categoryLabel: '寻找拼车',
    headline: '德清高铁站 → 莫干山云境宿集商务专车拼车（缺 2 位）',
    detail:
      '今日 14:30 高铁到德清站，已约云栖合作七座车上山，现有空余 2 座，平摊接驳费每人更省心。',
    timeWindow: '今日 14:30 出发',
    partnerVenue: '莫干山接驳车队',
    partnerSpotDetail: '德清高铁站东广场 · 云栖接驳服务台集合',
    slotsRemaining: '余 2 席',
    postedAgo: '8分钟前',
  },
  {
    id: 'buddy-anji-team',
    destination: '安吉',
    theme: 'forest',
    anonCode: '匿名策划师 #A09',
    category: 'teambuilding',
    categoryLabel: '团建邀约',
    headline: '安吉竹海轻团建飞盘+围炉煮茶邀约（寻 3–5 人小队合局）',
    detail:
      '我们 6 人互联网设计小团队已包场营地草坪，欢迎同住在附近的旅友或小型创业团队一起来一场轻松破冰局。',
    timeWindow: '今日 16:00–18:30',
    partnerVenue: '山野自然营地',
    partnerSpotDetail: '安吉竹海合作草坪区 · 3号天幕接待点',
    slotsRemaining: '可并入 3–5 人',
    postedAgo: '19分钟前',
  },
  {
    id: 'buddy-dongji-boat',
    destination: '东极岛',
    theme: 'ocean',
    anonCode: '匿名海钓客 #D27',
    category: 'activity',
    categoryLabel: '拼船拼体验',
    headline: '老陈渔船近海海钓 + 日落沙滩烧烤拼桌（缺 2 人成行）',
    detail:
      '下午约了老船长出庙子湖近海海钓，渔获可直接在屿岸海风餐厅免费清蒸加工，差 2 位伙伴凑齐包船体验。',
    timeWindow: '今日 15:30 登船',
    partnerVenue: '老陈渔船俱乐部',
    partnerSpotDetail: '庙子湖码头 · 东极海运服务中心旁合作泊位',
    slotsRemaining: '余 2 席',
    postedAgo: '26分钟前',
  },
  {
    id: 'buddy-hongcun-carpool',
    destination: '宏村',
    theme: 'heritage',
    anonCode: '匿名古村行者 #H31',
    category: 'carpool',
    categoryLabel: '寻找拼车',
    headline: '宏村月沼返回黄山北站专车拼乘 + 徽墨工坊同行',
    detail:
      '明日上午先去老胡开文工坊描徽墨，午饭后 13:40 专车回黄山北站赶高铁，同路朋友欢迎一起拼车分摊。',
    timeWindow: '明日 13:40 返程',
    partnerVenue: '云栖皖南车队',
    partnerSpotDetail: '月沼书院别院前台 · 云栖徽州管家站',
    slotsRemaining: '余 2 席',
    postedAgo: '34分钟前',
  },
  {
    id: 'buddy-changbai-carpool',
    destination: '长白山',
    theme: 'snow',
    anonCode: '匿名滑雪搭子 #C18',
    category: 'carpool',
    categoryLabel: '寻找拼车',
    headline: '长白山机场 → 北坡雪场四驱接送拼车 + 夜泡火山汤泉',
    detail:
      '带儿童安全座椅四驱越野车还有 2 个座位，晚上准备去聚龙火山汤泉夜场看雪，顺路拼伴互相照应。',
    timeWindow: '今日 17:00 接机',
    partnerVenue: '雪原出行保障队',
    partnerSpotDetail: '长白松雪度假酒店大堂礼宾合作柜台',
    slotsRemaining: '余 2 席',
    postedAgo: '42分钟前',
  },
  {
    id: 'buddy-hulun-team',
    destination: '呼伦贝尔',
    theme: 'grassland',
    anonCode: '匿名牧野队 #N05',
    category: 'teambuilding',
    categoryLabel: '团建邀约',
    headline: '莫尔格勒河腹地越野穿越 + 星空篝火烤全羊拼局',
    detail:
      '现有一台硬派越野和牧场篝火席位空余，诚邀同在额尔古纳营地附近的朋友晚上一起烤全羊、拍银河。',
    timeWindow: '今晚 19:00 篝火',
    partnerVenue: '额尔古纳牧歌营地',
    partnerSpotDetail: '草原迎宾大帐 · 北疆草原车队营地驻点',
    slotsRemaining: '余 3 席',
    postedAgo: '55分钟前',
  },
  {
    id: 'buddy-tengger-activity',
    destination: '腾格里',
    theme: 'desert',
    anonCode: '匿名观星客 #T12',
    category: 'activity',
    categoryLabel: '拼船拼体验',
    headline: '沙海日落冲浪车 + 夜间深空望远镜观星拼团',
    detail:
      '已预约沙漠营地专业星空导师讲解，欢迎 2–3 位同住沙海营地的旅友加入一起拼越野冲沙与热红酒围炉。',
    timeWindow: '今日 17:40 日落场',
    partnerVenue: '腾格里星空宿营站',
    partnerSpotDetail: '沙海绿洲营地 · 观星台合作集合区',
    slotsRemaining: '余 3 席',
    postedAgo: '1小时前',
  },
];

function loadApplications(): Record<string, BuddyApplicationRecord> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(APPLICATIONS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, BuddyApplicationRecord>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function loadCustomFragments(): PeerDemandFragment[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_FRAGMENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as PeerDemandFragment[]) : [];
  } catch {
    return [];
  }
}

export const PeerBuddyModule: React.FC<PeerBuddyModuleProps> = ({
  bookings,
  stories = [],
  preferredDestination,
}) => {
  const defaultDestFilter = useMemo(() => {
    if (
      preferredDestination &&
      DESTINATIONS.some((d) => d.name === preferredDestination)
    ) {
      return preferredDestination;
    }
    return 'all';
  }, [preferredDestination]);

  const [hubTab, setHubTab] = useState<SocialHubTab>('demands');
  const [selectedDest, setSelectedDest] = useState<string>(defaultDestFilter);
  const [selectedCategory, setSelectedCategory] =
    useState<DemandCategory>('all');
  const [applications, setApplications] = useState<
    Record<string, BuddyApplicationRecord>
  >(() => loadApplications());
  const [customFragments, setCustomFragments] = useState<PeerDemandFragment[]>(
    () => loadCustomFragments()
  );

  const [connectTarget, setConnectTarget] =
    useState<PeerDemandFragment | null>(null);
  const [chosenVenue, setChosenVenue] = useState('');
  const [chosenTime, setChosenTime] = useState('今日 16:00');
  const [chosenParty, setChosenParty] = useState('2人同行');
  const [draftMsg, setDraftMsg] = useState('');

  const [publishOpen, setPublishOpen] = useState(false);
  const [pubDest, setPubDest] = useState<string>(
    bookings.find((b) => b.status === 'active')?.destination ||
      DESTINATIONS[0]?.name ||
      '莫干山'
  );
  const [pubCategory, setPubCategory] =
    useState<Exclude<DemandCategory, 'all'>>('carpool');
  const [pubHeadline, setPubHeadline] = useState('');
  const [pubTimeWindow, setPubTimeWindow] = useState('今日 16:30');
  const [pubSlots, setPubSlots] = useState('余 2 席');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    if (
      preferredDestination &&
      DESTINATIONS.some((d) => d.name === preferredDestination)
    ) {
      setSelectedDest(preferredDestination);
    }
  }, [preferredDestination]);

  const allFragments = useMemo(
    () => [...customFragments, ...BASE_FRAGMENTS],
    [customFragments]
  );

  const hotDestinations = useMemo(() => {
    const names = Array.from(new Set(allFragments.map((f) => f.destination)));
    return names;
  }, [allFragments]);

  const visibleFragments = useMemo(() => {
    return allFragments.filter((item) => {
      if (selectedDest !== 'all' && item.destination !== selectedDest) {
        return false;
      }
      if (selectedCategory !== 'all' && item.category !== selectedCategory) {
        return false;
      }
      return true;
    });
  }, [allFragments, selectedDest, selectedCategory]);

  const partnerVenuesForFragment = useMemo(() => {
    if (!connectTarget) return [];
    const destPkgs = PACKAGES.filter(
      (p) => p.destination === connectTarget.destination
    );
    const list: Array<{ merchant: string; spot: string }> = [
      {
        merchant: connectTarget.partnerVenue,
        spot: connectTarget.partnerSpotDetail,
      },
    ];
    destPkgs.forEach((p) => {
      p.services.forEach((srv) => {
        if (!list.some((x) => x.merchant === srv.merchant)) {
          list.push({
            merchant: srv.merchant,
            spot: `${srv.title} · ${srv.detail}`,
          });
        }
      });
    });
    return list.slice(0, 4);
  }, [connectTarget]);

  const saveApplications = (next: Record<string, BuddyApplicationRecord>) => {
    setApplications(next);
    try {
      window.localStorage.setItem(
        APPLICATIONS_STORAGE_KEY,
        JSON.stringify(next)
      );
    } catch {
      // ignore quota errors
    }
  };

  const openConnectModal = (fragment: PeerDemandFragment) => {
    triggerHapticFeedback('tap');
    const existing = applications[fragment.id];
    setConnectTarget(fragment);
    setChosenVenue(existing?.partnerVenue || fragment.partnerVenue);
    setChosenTime(existing?.meetTime || fragment.timeWindow);
    setChosenParty(existing?.partyCount || '2人同行');
    setDraftMsg('');
  };

  const handleSubmitConnection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!connectTarget) return;
    triggerHapticFeedback('verify');

    const nowTime = new Date().toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const messageBody =
      draftMsg.trim() ||
      `你好！我在${connectTarget.destination}，申请在「${
        chosenVenue || connectTarget.partnerVenue
      }」与您对接「${connectTarget.categoryLabel}」。`;

    const prev = applications[connectTarget.id];
    const nextMessages: VenueChatMessage[] = prev
      ? [
          ...prev.messages,
          {
            id: `msg-${Date.now()}`,
            sender: 'me',
            text: messageBody,
            time: nowTime,
          },
        ]
      : [
          {
            id: `msg-me-${Date.now()}`,
            sender: 'me',
            text: messageBody,
            time: nowTime,
          },
          {
            id: `msg-venue-${Date.now() + 1}`,
            sender: 'venue',
            text: `「${
              chosenVenue || connectTarget.partnerVenue
            }」合作点已收到对接申请，已向 ${connectTarget.anonCode} 发送匿名碰面提醒（${chosenTime} · ${chosenParty}）。`,
            time: nowTime,
          },
        ];

    const updatedRecord: BuddyApplicationRecord = {
      fragmentId: connectTarget.id,
      destination: connectTarget.destination,
      anonCode: connectTarget.anonCode,
      partnerVenue: chosenVenue || connectTarget.partnerVenue,
      meetTime: chosenTime,
      partyCount: chosenParty,
      status: prev ? '合作点已留位' : '合作点已留位',
      messages: nextMessages,
      updatedAt: nowTime,
    };

    const nextMap = { ...applications, [connectTarget.id]: updatedRecord };
    saveApplications(nextMap);
    setDraftMsg('');
    setToastMsg(
      `已向 ${connectTarget.anonCode} 发送「${updatedRecord.partnerVenue}」对接申请`
    );
    window.setTimeout(() => setToastMsg(null), 3500);
  };

  const handleCancelApplication = (fragmentId: string) => {
    const next = { ...applications };
    delete next[fragmentId];
    saveApplications(next);
    if (connectTarget?.id === fragmentId) {
      setConnectTarget(null);
    }
  };

  const handlePublishFragment = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = pubHeadline.trim();
    if (!cleanTitle) return;
    triggerHapticFeedback('verify');

    const destMeta =
      DESTINATIONS.find((d) => d.name === pubDest) ?? DESTINATIONS[0];
    const destPkg = PACKAGES.find((p) => p.destination === pubDest);
    const partnerSrv =
      destPkg?.services.find((s) =>
        pubCategory === 'carpool' ? s.category === '行' : s.category === '玩'
      ) ?? destPkg?.services[0];

    const categoryLabel =
      pubCategory === 'carpool'
        ? '寻找拼车'
        : pubCategory === 'teambuilding'
        ? '团建邀约'
        : '拼船拼体验';

    const newFragment: PeerDemandFragment = {
      id: `buddy-user-${Date.now()}`,
      destination: pubDest,
      theme: destMeta?.theme ?? 'forest',
      anonCode: '我的匿名碎片 #ME',
      category: pubCategory,
      categoryLabel,
      headline: cleanTitle,
      detail: `已在${pubDest}当地合作点登记需求，仅展示匿名代号，对接后可在合作前台碰面核验。`,
      timeWindow: pubTimeWindow,
      partnerVenue: partnerSrv?.merchant ?? `${pubDest}云栖合作驿站`,
      partnerSpotDetail:
        partnerSrv?.detail ?? `${pubDest}合作点礼宾台集合对接`,
      slotsRemaining: pubSlots,
      postedAgo: '刚刚发布',
      isUserCreated: true,
    };

    const nextCustom = [newFragment, ...customFragments].slice(0, 8);
    setCustomFragments(nextCustom);
    try {
      window.localStorage.setItem(
        CUSTOM_FRAGMENTS_STORAGE_KEY,
        JSON.stringify(nextCustom)
      );
    } catch {
      // ignore quota errors
    }

    setSelectedDest(pubDest);
    setSelectedCategory('all');
    setPubHeadline('');
    setPublishOpen(false);
    setToastMsg(`已发布「${pubDest} · ${categoryLabel}」匿名需求碎片`);
    window.setTimeout(() => setToastMsg(null), 3500);
  };

  const activeConnection = connectTarget
    ? applications[connectTarget.id]
    : undefined;

  return (
    <section
      aria-label="同行结伴与社交广场"
      className="w-full min-w-0 pt-3 border-t border-[var(--line)] space-y-3"
    >
      {/* 标题与发布按钮 */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Car className="w-4 h-4 text-[var(--acc)] shrink-0" />
            <h2 className="text-[17px] font-extrabold text-[var(--tx)]">
              同行结伴 · 社交广场
            </h2>
          </div>
          <p className="text-[11px] text-[var(--tx3)] mt-0.5 flex items-center gap-1">
            <ShieldCheck className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>热门目的地匿名拼车/团建与住客动态 · 合作点对接</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            triggerHapticFeedback('tap');
            setPublishOpen(true);
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--pri-xl)] hover:bg-[var(--pri-l)] border border-[var(--pri)]/25 text-[11px] font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)] whitespace-nowrap shrink-0 cursor-pointer min-h-[36px]"
        >
          <Plus className="w-3.5 h-3.5 shrink-0" />
          <span>发需求</span>
        </button>
      </div>

      {/* 顶层双模式切换：结伴需求 vs 同地游记片段 */}
      <div
        role="tablist"
        aria-label="社交模式切换"
        className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--bg)] border border-[var(--line2)]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={hubTab === 'demands'}
          onClick={() => setHubTab('demands')}
          className={`py-1.5 rounded-lg text-[11.5px] font-extrabold transition-colors cursor-pointer ${
            hubTab === 'demands'
              ? 'bg-[var(--card)] text-[var(--tx)] shadow-2xs border border-[var(--line2)]'
              : 'text-[var(--tx2)]'
          }`}
        >
          拼车与团建 ({allFragments.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={hubTab === 'plaza'}
          onClick={() => setHubTab('plaza')}
          className={`py-1.5 rounded-lg text-[11.5px] font-extrabold transition-colors cursor-pointer ${
            hubTab === 'plaza'
              ? 'bg-[var(--card)] text-[var(--tx)] shadow-2xs border border-[var(--line2)]'
              : 'text-[var(--tx2)]'
          }`}
        >
          同地住客动态
        </button>
      </div>

      {/* 目的地筛选条 */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="w-full min-w-0 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
      >
        <button
          type="button"
          aria-pressed={selectedDest === 'all'}
          onClick={() => setSelectedDest('all')}
          className={`px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap shrink-0 border transition-colors cursor-pointer min-h-[36px] ${
            selectedDest === 'all'
              ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)]'
              : 'bg-[var(--card)] text-[var(--tx2)] border-[var(--line)] hover:border-[var(--pri)]/45'
          }`}
        >
          全部热门地 ({allFragments.length})
        </button>

        {hotDestinations.map((destName) => {
          const active = selectedDest === destName;
          const destMeta = DESTINATIONS.find((d) => d.name === destName);
          const swatch =
            (destMeta && THEME_LIBRARY[destMeta.theme]?.swatch) || '#10786c';
          return (
            <button
              key={destName}
              type="button"
              aria-pressed={active}
              onClick={() => setSelectedDest(destName)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap shrink-0 border transition-colors cursor-pointer min-h-[36px] ${
                active
                  ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)]'
                  : 'bg-[var(--card)] text-[var(--tx2)] border-[var(--line)] hover:border-[var(--pri)]/45'
              }`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: swatch }}
              />
              <span>{destName}</span>
            </button>
          );
        })}
      </div>

      {hubTab === 'plaza' ? (
        <CloudSocialPlaza
          bookings={bookings}
          stories={stories}
          preferredDestination={preferredDestination}
          embedded
          externalDest={selectedDest}
        />
      ) : (
        <>
          {/* 需求类型切换（拼车 / 团建 / 拼体验） */}
          <div
            role="tablist"
            aria-label="结伴需求分类"
            onPointerDown={(e) => e.stopPropagation()}
            className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bg)] border border-[var(--line2)] overflow-x-auto no-scrollbar"
          >
            {CATEGORY_TABS.map((tab) => {
              const active = selectedCategory === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(tab.key)}
                  className={`flex-1 py-1.5 px-2.5 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--card)] text-[var(--tx)] shadow-2xs border border-[var(--line2)]'
                      : 'text-[var(--tx2)] hover:text-[var(--tx)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {toastMsg && (
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3 py-2 flex items-center gap-2 text-[11px] font-bold text-emerald-800 dark:text-emerald-200">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{toastMsg}</span>
            </div>
          )}

          {/* 匿名需求碎片卡片列表 */}
          {visibleFragments.length === 0 ? (
        <div className="rounded-2xl bg-[var(--card)] border border-[var(--line)] p-5 text-center space-y-2">
          <p className="text-xs font-bold text-[var(--tx2)]">
            该筛选条件下暂无同行需求碎片
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedDest('all');
              setSelectedCategory('all');
            }}
            className="px-3 py-1.5 rounded-lg bg-[var(--pri-xl)] text-[11px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer"
          >
            查看全部热门目的地需求
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {visibleFragments.map((item) => {
            const applied = applications[item.id];
            return (
              <article
                key={item.id}
                data-theme={item.theme}
                className="rounded-2xl bg-[var(--card)] border border-[var(--line)] p-3.5 space-y-2.5"
              >
                {/* 顶部纯文本排版元数据（遵循无静态胶囊规范） */}
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-extrabold text-[var(--tx)] truncate">
                      {item.anonCode}
                    </span>
                    <span className="text-[var(--tx3)]" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-bold text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0">
                      {item.destination}
                    </span>
                    <span className="text-[var(--tx3)]" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-bold text-[var(--acc)] shrink-0">
                      {item.categoryLabel}
                    </span>
                  </div>
                  <span className="text-[10px] text-[var(--tx3)] tabular-nums shrink-0">
                    {item.postedAgo}
                  </span>
                </div>

                {/* 需求核心描述 */}
                <div className="space-y-1">
                  <h3 className="text-[13px] font-extrabold text-[var(--tx)] leading-snug">
                    {item.headline}
                  </h3>
                  <p className="text-[11.5px] text-[var(--tx2)] leading-relaxed">
                    {item.detail}
                  </p>
                </div>

                {/* 合作点与时间窗 */}
                <div className="pt-2 border-t border-[var(--line2)] flex items-center justify-between gap-2 text-[10.5px] text-[var(--tx2)]">
                  <div className="flex items-center gap-1 min-w-0">
                    <MapPin className="w-3.5 h-3.5 text-[var(--acc)] shrink-0" />
                    <span className="truncate font-semibold">
                      合作点：{item.partnerVenue} · {item.timeWindow}
                    </span>
                  </div>
                  <span className="font-bold text-[var(--tx)] tabular-nums shrink-0">
                    {item.slotsRemaining}
                  </span>
                </div>

                {/* 对接状态与「申请对接」交互按钮 */}
                {applied ? (
                  <div className="rounded-xl bg-[var(--pri-xl)] border border-[var(--pri)]/25 p-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)] flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span className="truncate">
                          {applied.status} · {applied.partnerVenue}
                        </span>
                      </div>
                      <div className="text-[10px] text-[var(--tx2)] truncate mt-0.5 tabular-nums">
                        {applied.meetTime} · {applied.partyCount} ·{' '}
                        {applied.messages.length} 条互动留言
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openConnectModal(item)}
                        className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-[var(--card)] border border-[var(--pri)]/30 text-[11px] font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer whitespace-nowrap"
                      >
                        去互动
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCancelApplication(item.id)}
                        className="min-h-[36px] px-2 py-1.5 text-[10.5px] font-bold text-[var(--tx3)] hover:text-[var(--acc)] cursor-pointer whitespace-nowrap"
                      >
                        撤销
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => openConnectModal(item)}
                    className="w-full min-h-[44px] py-2 px-4 rounded-xl bg-[var(--acc-l)] hover:bg-[var(--acc)]/15 border border-[var(--acc)]/30 text-xs font-extrabold text-[var(--acc)] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Handshake className="w-4 h-4 shrink-0" />
                    <span>申请对接 · 约定当地合作点互动</span>
                  </button>
                )}
              </article>
            );
          })}
        </div>
          )}
        </>
      )}

      {/* 「申请对接」合作点互动弹窗 */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {connectTarget && (
              <motion.div
                key="peer-buddy-connect-backdrop"
                data-theme={connectTarget.theme}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                onClick={() => setConnectTarget(null)}
                onPointerDown={(e) => e.stopPropagation()}
                className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
                role="dialog"
                aria-modal="true"
                aria-label="申请同行对接与合作点互动"
              >
                <motion.div
                  initial={{ y: 36, opacity: 0.7 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: 32, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] bg-[var(--card)] rounded-t-3xl sm:rounded-3xl border border-[var(--line)] px-4 sm:px-6 pt-3 pb-5 space-y-3.5 shadow-2xl max-h-[88vh] overflow-y-auto"
                >
                  <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-600 mx-auto sm:hidden" />

                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-extrabold text-[var(--acc)]">
                        {connectTarget.destination} · {connectTarget.categoryLabel}对接
                      </div>
                      <h3 className="text-sm font-extrabold text-[var(--tx)] mt-0.5 truncate">
                        与 {connectTarget.anonCode} 在合作点互动
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setConnectTarget(null)}
                      aria-label="关闭对接弹窗"
                      className="w-9 h-9 rounded-full bg-[var(--bg)] border border-[var(--line)] flex items-center justify-center text-[var(--tx2)] cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* 对方需求概要 */}
                  <div className="rounded-2xl bg-[var(--bg)] border border-[var(--line)] p-3 space-y-1">
                    <div className="text-xs font-extrabold text-[var(--tx)]">
                      {connectTarget.headline}
                    </div>
                    <div className="text-[11px] text-[var(--tx2)]">
                      {connectTarget.partnerSpotDetail} · {connectTarget.timeWindow}
                    </div>
                  </div>

                  {/* 如果已提交，展示当地合作点即时互动记录 */}
                  {activeConnection && (
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)]">
                        <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>合作点互动消息记录</span>
                      </div>
                      <div className="rounded-2xl bg-[var(--bg)] border border-[var(--line)] p-2.5 space-y-2 max-h-40 overflow-y-auto">
                        {activeConnection.messages.map((m) => (
                          <div
                            key={m.id}
                            className={`rounded-xl px-2.5 py-2 text-[11px] leading-relaxed ${
                              m.sender === 'me'
                                ? 'bg-[var(--pri-xl)] text-[var(--tx)] ml-4'
                                : 'bg-[var(--card)] border border-[var(--line2)] text-[var(--tx2)] mr-4'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 text-[9.5px] font-bold text-[var(--tx3)] mb-0.5">
                              <span>
                                {m.sender === 'me'
                                  ? '我（匿名）'
                                  : `${activeConnection.partnerVenue} · 合作点核验台`}
                              </span>
                              <span className="tabular-nums">{m.time}</span>
                            </div>
                            <p>{m.text}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 对接表单 */}
                  <form onSubmit={handleSubmitConnection} className="space-y-3">
                    {!activeConnection && (
                      <>
                        <div className="space-y-1.5">
                          <label className="text-xs font-extrabold text-[var(--tx)] block">
                            1. 选择当地合作碰面点位
                          </label>
                          <div className="space-y-1.5">
                            {partnerVenuesForFragment.map((v) => {
                              const selected = chosenVenue === v.merchant;
                              return (
                                <button
                                  key={v.merchant}
                                  type="button"
                                  onClick={() => setChosenVenue(v.merchant)}
                                  className={`w-full text-left rounded-xl border p-2.5 transition-colors cursor-pointer ${
                                    selected
                                      ? 'border-[var(--pri)] bg-[var(--pri-xl)]'
                                      : 'border-[var(--line)] bg-[var(--bg)]'
                                  }`}
                                >
                                  <div className="text-xs font-extrabold text-[var(--tx)]">
                                    {v.merchant}
                                  </div>
                                  <div className="text-[10.5px] text-[var(--tx2)] mt-0.5 line-clamp-1">
                                    {v.spot}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <div className="space-y-1">
                            <label className="text-[11px] font-extrabold text-[var(--tx)] flex items-center gap-1">
                              <Clock className="w-3 h-3 text-[var(--pri)]" />
                              <span>约定对接时间</span>
                            </label>
                            <select
                              value={chosenTime}
                              onChange={(e) => setChosenTime(e.target.value)}
                              className="w-full min-h-[40px] rounded-xl bg-[var(--bg)] border border-[var(--line)] px-2.5 text-xs font-bold text-[var(--tx)]"
                            >
                              <option value={connectTarget.timeWindow}>
                                {connectTarget.timeWindow}
                              </option>
                              <option value="30分钟后合作点见">
                                30分钟后合作点见
                              </option>
                              <option value="今日 16:00">今日 16:00</option>
                              <option value="明日 09:30">明日 09:30</option>
                            </select>
                          </div>

                          <div className="space-y-1">
                            <label className="text-[11px] font-extrabold text-[var(--tx)] flex items-center gap-1">
                              <Users className="w-3 h-3 text-[var(--pri)]" />
                              <span>己方人数</span>
                            </label>
                            <select
                              value={chosenParty}
                              onChange={(e) => setChosenParty(e.target.value)}
                              className="w-full min-h-[40px] rounded-xl bg-[var(--bg)] border border-[var(--line)] px-2.5 text-xs font-bold text-[var(--tx)]"
                            >
                              <option value="1人独行">1人独行</option>
                              <option value="2人同行">2人同行</option>
                              <option value="3–4人小队">3–4人小队</option>
                            </select>
                          </div>
                        </div>
                      </>
                    )}

                    {/* 快捷招呼语 + 自定义输入 */}
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-extrabold text-[var(--tx)] block">
                        {activeConnection
                          ? '继续发送合作点匿名互动留言'
                          : '2. 匿名问候与对接说明'}
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {QUICK_GREETINGS.map((phrase) => (
                          <button
                            key={phrase}
                            type="button"
                            onClick={() => setDraftMsg(phrase)}
                            className="px-2 py-1 rounded-lg bg-[var(--bg)] border border-[var(--line)] text-[10px] font-bold text-[var(--tx2)] hover:border-[var(--pri)] cursor-pointer text-left"
                          >
                            {phrase}
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        maxLength={72}
                        value={draftMsg}
                        onChange={(e) => setDraftMsg(e.target.value)}
                        placeholder="输入在当地合作点碰面或分摊细节（全程匿名保护）"
                        className="w-full min-h-[42px] rounded-xl bg-[var(--bg)] border border-[var(--line)] px-3 text-xs text-[var(--tx)] placeholder:text-[var(--tx3)]"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full min-h-[44px] py-2.5 px-4 rounded-xl text-xs font-extrabold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                      style={{
                        backgroundColor: 'var(--acc)',
                      }}
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>
                        {activeConnection
                          ? '发送互动留言至合作点'
                          : '确认申请对接并在合作点留位'}
                      </span>
                    </button>
                  </form>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* 「发拼车/邀约」匿名需求碎片发布弹窗 */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {publishOpen && (
              <motion.div
                key="peer-buddy-publish-backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                onClick={() => setPublishOpen(false)}
                onPointerDown={(e) => e.stopPropagation()}
                className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
                role="dialog"
                aria-modal="true"
                aria-label="发布同行结伴匿名需求"
              >
                <motion.form
                  initial={{ y: 36, opacity: 0.7 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: 32, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  onClick={(e) => e.stopPropagation()}
                  onSubmit={handlePublishFragment}
                  className="w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] bg-[var(--card)] rounded-t-3xl sm:rounded-3xl border border-[var(--line)] px-4 sm:px-6 pt-3 pb-5 space-y-3 shadow-2xl"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-extrabold text-[var(--tx)]">
                      发布我的匿名结伴需求碎片
                    </h3>
                    <button
                      type="button"
                      onClick={() => setPublishOpen(false)}
                      aria-label="关闭发布弹窗"
                      className="w-9 h-9 rounded-full bg-[var(--bg)] border border-[var(--line)] flex items-center justify-center text-[var(--tx2)] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label className="text-[11px] font-extrabold text-[var(--tx)] block">
                        热门目的地
                      </label>
                      <select
                        value={pubDest}
                        onChange={(e) => setPubDest(e.target.value)}
                        className="w-full min-h-[40px] rounded-xl bg-[var(--bg)] border border-[var(--line)] px-2.5 text-xs font-bold text-[var(--tx)]"
                      >
                        {DESTINATIONS.map((d) => (
                          <option key={d.id} value={d.name}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-extrabold text-[var(--tx)] block">
                        需求类型
                      </label>
                      <select
                        value={pubCategory}
                        onChange={(e) =>
                          setPubCategory(
                            e.target.value as Exclude<DemandCategory, 'all'>
                          )
                        }
                        className="w-full min-h-[40px] rounded-xl bg-[var(--bg)] border border-[var(--line)] px-2.5 text-xs font-bold text-[var(--tx)]"
                      >
                        <option value="carpool">寻找拼车</option>
                        <option value="teambuilding">团建邀约</option>
                        <option value="activity">拼船拼体验</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-extrabold text-[var(--tx)] block">
                      需求描述（如路线、时间或团建主题）
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={48}
                      value={pubHeadline}
                      onChange={(e) => setPubHeadline(e.target.value)}
                      placeholder="例：明日下午山脚高铁站拼车上山，缺 2 人"
                      className="w-full min-h-[42px] rounded-xl bg-[var(--bg)] border border-[var(--line)] px-3 text-xs text-[var(--tx)] placeholder:text-[var(--tx3)]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label className="text-[11px] font-extrabold text-[var(--tx)] block">
                        期望时间窗
                      </label>
                      <input
                        type="text"
                        maxLength={16}
                        value={pubTimeWindow}
                        onChange={(e) => setPubTimeWindow(e.target.value)}
                        className="w-full min-h-[40px] rounded-xl bg-[var(--bg)] border border-[var(--line)] px-2.5 text-xs font-bold text-[var(--tx)]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-extrabold text-[var(--tx)] block">
                        空余名额
                      </label>
                      <input
                        type="text"
                        maxLength={12}
                        value={pubSlots}
                        onChange={(e) => setPubSlots(e.target.value)}
                        className="w-full min-h-[40px] rounded-xl bg-[var(--bg)] border border-[var(--line)] px-2.5 text-xs font-bold text-[var(--tx)]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full min-h-[44px] py-2.5 px-4 rounded-xl text-xs font-extrabold text-white cursor-pointer"
                    style={{ backgroundColor: 'var(--pri-d)' }}
                  >
                    匿名发布至同行结伴广场
                  </button>
                </motion.form>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </section>
  );
};
