import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Clock,
  Handshake,
  MapPin,
  MessageSquarePlus,
  Send,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { DESTINATIONS, PACKAGES, THEME_LIBRARY } from '../data/resortData';
import { BookingOrder, GuestStory, ThemeKey } from '../types/resort';

interface CloudSocialPlazaProps {
  bookings: BookingOrder[];
  stories: GuestStory[];
  preferredDestination?: string | null;
  embedded?: boolean;
  externalDest?: string;
}

interface PlazaSnippet {
  id: string;
  destination: string;
  theme: ThemeKey;
  anonAlias: string;
  stayLabel: string;
  timeAgo: string;
  excerpt: string;
  partnerVenue: string;
  partnerActivity: string;
  openSlots: string;
}

interface PartnerMatchRequest {
  snippetId: string;
  destination: string;
  anonAlias: string;
  partnerVenue: string;
  partnerActivity: string;
  timeSlot: string;
  partySize: string;
  note: string;
  createdAt: string;
}

const REQUEST_STORAGE_KEY = 'yunqi_social_plaza_requests_v1';

const ANON_PREFIXES = [
  '匿名海岛旅人',
  '匿名山居客',
  '匿名轻行者',
  '匿名营地小队',
  '匿名非遗迷',
  '匿名露营家',
];

function buildAnonymousSnippets(stories: GuestStory[]): PlazaSnippet[] {
  const pkgById = new Map(PACKAGES.map((p) => [p.id, p]));
  const result: PlazaSnippet[] = [];

  // 1. 将公共游记转化为同目的地匿名广场片段
  stories.forEach((story, idx) => {
    const linkedPkg = story.linkedPackageId
      ? pkgById.get(story.linkedPackageId)
      : PACKAGES.find((p) => p.theme === story.theme);
    const destination = linkedPkg?.destination ?? '东极岛';
    const firstActivity =
      linkedPkg?.services.find((s) => s.category === '玩' || s.category === '食') ??
      linkedPkg?.services[0];

    const code = `${String.fromCharCode(65 + (idx % 6))}${(idx * 7 + 12) % 89 + 10}`;
    result.push({
      id: `plaza-story-${story.id}`,
      destination,
      theme: story.theme,
      anonAlias: `${ANON_PREFIXES[idx % ANON_PREFIXES.length]} #${code}`,
      stayLabel: '同目的地在驻',
      timeAgo: idx === 0 ? '12分钟前' : idx === 1 ? '38分钟前' : '今日发布',
      excerpt: `${story.title}——${story.excerpt}`,
      partnerVenue: firstActivity?.merchant ?? `${destination}合作宿集`,
      partnerActivity: firstActivity?.title ?? `${destination}在地体验对接`,
      openSlots: idx % 2 === 0 ? '可约 2–4 人拼团' : '可约 4–6 人小队团建',
    });
  });

  // 2. 为尚未覆盖的热门目的地补充当前实时在驻匿名动态（均来自真实合作套餐点位）
  DESTINATIONS.forEach((dest, idx) => {
    if (result.some((item) => item.destination === dest.name)) return;
    const destPkg = PACKAGES.find((p) => p.destination === dest.name);
    const playSrv =
      destPkg?.services.find((s) => s.category === '玩') ?? destPkg?.services[0];
    const code = `K${(idx * 9 + 21) % 79 + 11}`;
    result.push({
      id: `plaza-dest-${dest.id}`,
      destination: dest.name,
      theme: dest.theme,
      anonAlias: `${ANON_PREFIXES[(idx + 2) % ANON_PREFIXES.length]} #${code}`,
      stayLabel: '当前在驻中',
      timeAgo: '刚刚',
      excerpt: `刚到${dest.name}安顿好，准备下午去「${
        playSrv?.merchant ?? dest.name
      }」体验${playSrv?.title ?? dest.tagline}。同在附近的朋友欢迎拼一场轻团建！`,
      partnerVenue: playSrv?.merchant ?? `${dest.name}云栖合作营地`,
      partnerActivity: playSrv?.title ?? dest.tagline,
      openSlots: '可约 2–5 人结伴',
    });
  });

  return result;
}

function loadSavedRequests(): PartnerMatchRequest[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(REQUEST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as PartnerMatchRequest[]) : [];
  } catch {
    return [];
  }
}

export const CloudSocialPlaza: React.FC<CloudSocialPlazaProps> = ({
  bookings,
  stories,
  preferredDestination,
  embedded = false,
  externalDest,
}) => {
  const defaultDestination = useMemo(() => {
    if (
      preferredDestination &&
      DESTINATIONS.some((d) => d.name === preferredDestination)
    ) {
      return preferredDestination;
    }
    const activeOrder = bookings.find((b) => b.status === 'active');
    if (activeOrder) return activeOrder.destination;
    return DESTINATIONS[0]?.name ?? '东极岛';
  }, [preferredDestination, bookings]);

  const [selectedDest, setSelectedDest] = useState<string>(defaultDestination);

  useEffect(() => {
    if (
      preferredDestination &&
      DESTINATIONS.some((d) => d.name === preferredDestination)
    ) {
      setSelectedDest(preferredDestination);
    }
  }, [preferredDestination]);

  const allSnippets = useMemo(() => buildAnonymousSnippets(stories), [stories]);

  const activeDestFilter =
    embedded && externalDest ? externalDest : selectedDest;

  const destinationSnippets = useMemo(
    () =>
      activeDestFilter === 'all'
        ? allSnippets
        : allSnippets.filter((s) => s.destination === activeDestFilter),
    [allSnippets, activeDestFilter]
  );

  const [requests, setRequests] = useState<PartnerMatchRequest[]>(() =>
    loadSavedRequests()
  );
  const [modalTarget, setModalTarget] = useState<PlazaSnippet | null>(null);
  const [draftVenueIdx, setDraftVenueIdx] = useState(0);
  const [draftTimeSlot, setDraftTimeSlot] = useState('今日 16:00');
  const [draftPartySize, setDraftPartySize] = useState('2–4人结伴');
  const [draftNote, setDraftNote] = useState('');
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  const persistRequests = (next: PartnerMatchRequest[]) => {
    setRequests(next);
    try {
      window.localStorage.setItem(REQUEST_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const venueOptionsForTarget = useMemo(() => {
    if (!modalTarget) return [];
    const destPkgs = PACKAGES.filter(
      (p) => p.destination === modalTarget.destination
    );
    const items: Array<{ merchant: string; title: string; detail: string }> = [];
    destPkgs.forEach((p) => {
      p.services.forEach((srv) => {
        if (srv.category === '玩' || srv.category === '食' || srv.category === '管家') {
          items.push({
            merchant: srv.merchant,
            title: srv.title,
            detail: srv.detail,
          });
        }
      });
    });
    if (items.length === 0) {
      items.push({
        merchant: modalTarget.partnerVenue,
        title: modalTarget.partnerActivity,
        detail: `${modalTarget.destination}合作体验点位`,
      });
    }
    return items.slice(0, 4);
  }, [modalTarget]);

  const openPartnerModal = (snippet: PlazaSnippet) => {
    setModalTarget(snippet);
    setDraftVenueIdx(0);
    setDraftTimeSlot('今日 16:00');
    setDraftPartySize('2–4人结伴');
    setDraftNote('');
  };

  const handleSubmitRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalTarget) return;
    const chosenVenue = venueOptionsForTarget[draftVenueIdx] ?? {
      merchant: modalTarget.partnerVenue,
      title: modalTarget.partnerActivity,
    };

    const nextReq: PartnerMatchRequest = {
      snippetId: modalTarget.id,
      destination: modalTarget.destination,
      anonAlias: modalTarget.anonAlias,
      partnerVenue: chosenVenue.merchant,
      partnerActivity: chosenVenue.title,
      timeSlot: draftTimeSlot,
      partySize: draftPartySize,
      note:
        draftNote.trim() ||
        `同在${modalTarget.destination}度假，想约在「${chosenVenue.merchant}」一起体验${chosenVenue.title}。`,
      createdAt: new Date().toLocaleTimeString('zh-CN', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    const updated = [
      nextReq,
      ...requests.filter((r) => r.snippetId !== modalTarget.id),
    ];
    persistRequests(updated);
    setModalTarget(null);
    setFeedbackBanner(
      `已向「${nextReq.anonAlias}」发送 ${nextReq.partnerVenue} 团建对接申请`
    );
    window.setTimeout(() => setFeedbackBanner(null), 3600);
  };

  const handleCancelRequest = (snippetId: string) => {
    persistRequests(requests.filter((r) => r.snippetId !== snippetId));
  };

  return (
    <div
      className={
        embedded ? 'space-y-2.5' : 'pt-3 border-t border-[var(--line)] space-y-3'
      }
    >
      {!embedded && (
        <>
          {/* 标题与匿名隐私保护说明 */}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[var(--pri)] shrink-0" />
                <h2 className="text-[17px] font-extrabold text-[var(--tx)]">
                  云栖度假·社交广场
                </h2>
              </div>
              <p className="text-[11px] text-[var(--tx3)] mt-0.5 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-emerald-600 shrink-0" />
                <span>同目的地住客匿名游记片段 · 支持当地合作点结伴团建</span>
              </p>
            </div>
            <span className="text-[10.5px] font-bold text-[var(--pri-d)] tabular-nums shrink-0">
              {destinationSnippets.length} 条同地动态
            </span>
          </div>

          {/* 同目的地切换条 */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="w-full min-w-0 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
          >
            {DESTINATIONS.map((dest) => {
              const active = selectedDest === dest.name;
              const swatch = THEME_LIBRARY[dest.theme]?.swatch ?? '#10786c';
              const isUserCurrent = defaultDestination === dest.name;
              return (
                <button
                  key={dest.id}
                  type="button"
                  onClick={() => setSelectedDest(dest.name)}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap shrink-0 border transition-colors cursor-pointer min-h-[36px] ${
                    active
                      ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)] shadow-xs'
                      : 'bg-[var(--card)] text-[var(--tx2)] border-[var(--line)] hover:border-[var(--pri)]/45'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: swatch }}
                  />
                  <span>{dest.name}</span>
                  {isUserCurrent && (
                    <span className={active ? 'text-amber-200' : 'text-[var(--acc)]'}>
                      ·同地
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </>
      )}

      {/* 提交反馈提示 */}
      {feedbackBanner && (
        <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800 px-3 py-2 flex items-center gap-2 text-[11px] font-bold text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedbackBanner}</span>
        </div>
      )}

      {/* 同目的地匿名公共游记卡片列表 */}
      <div className="space-y-2.5">
        {destinationSnippets.map((snippet) => {
          const themeMeta = THEME_LIBRARY[snippet.theme];
          const sentReq = requests.find((r) => r.snippetId === snippet.id);

          return (
            <article
              key={snippet.id}
              data-theme={snippet.theme}
              className="rounded-2xl bg-[var(--card)] border border-[var(--line)] p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: themeMeta.swatch }}
                  />
                  <span className="font-extrabold text-[var(--tx)] truncate">
                    {snippet.anonAlias}
                  </span>
                  <span className="text-[var(--tx3)]" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-[var(--pri-d)] font-semibold shrink-0">
                    {snippet.stayLabel}
                  </span>
                </div>
                <span className="text-[10px] text-[var(--tx3)] tabular-nums shrink-0">
                  {snippet.timeAgo}
                </span>
              </div>

              <p className="text-xs text-[var(--tx)] leading-relaxed line-clamp-3">
                {snippet.excerpt}
              </p>

              <div className="flex items-center justify-between gap-2 text-[10.5px] text-[var(--tx2)] pt-1 border-t border-[var(--line2)]">
                <div className="flex items-center gap-1 min-w-0">
                  <MapPin className="w-3.5 h-3.5 text-[var(--acc)] shrink-0" />
                  <span className="truncate font-semibold">
                    合作点：{snippet.partnerVenue} · {snippet.partnerActivity}
                  </span>
                </div>
                <span className="text-[10px] font-bold text-[var(--tx3)] shrink-0">
                  {snippet.openSlots}
                </span>
              </div>

              {sentReq ? (
                <div className="rounded-xl bg-[var(--pri-xl)] border border-[var(--pri)]/25 px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
                  <div className="min-w-0">
                    <div className="font-extrabold text-[var(--pri-d)] flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="truncate">
                        已申请对接：{sentReq.partnerVenue}（{sentReq.timeSlot}）
                      </span>
                    </div>
                    <div className="text-[10px] text-[var(--tx2)] truncate mt-0.5">
                      {sentReq.partySize} · {sentReq.note}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCancelRequest(snippet.id)}
                    className="text-[10.5px] font-bold text-[var(--tx3)] hover:text-[var(--acc)] shrink-0 cursor-pointer px-2 py-1"
                  >
                    撤销
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => openPartnerModal(snippet)}
                  className="w-full min-h-[44px] py-2 px-3 rounded-xl bg-[var(--pri-xl)] hover:bg-[var(--pri-l)] border border-[var(--pri)]/25 text-xs font-extrabold text-[var(--pri-d)] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Handshake className="w-4 h-4 text-[var(--acc)] shrink-0" />
                  <span>结伴同行 · 预约合作点团建对接</span>
                </button>
              )}
            </article>
          );
        })}
      </div>

      {/* 结伴同行合作点团建对接弹窗 */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {modalTarget && (
              <motion.div
                key="plaza-partner-backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                onClick={() => setModalTarget(null)}
                onPointerDown={(e) => e.stopPropagation()}
                className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end justify-center"
                role="dialog"
                aria-modal="true"
                aria-label="结伴同行团建对接申请"
              >
                <motion.form
                  initial={{ y: 36, opacity: 0.7 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: 32, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  onClick={(e) => e.stopPropagation()}
                  onSubmit={handleSubmitRequest}
                  className="w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] bg-[var(--card)] rounded-t-3xl border-t border-[var(--line)] px-4 sm:px-6 pt-3 pb-6 space-y-3.5 shadow-2xl max-h-[88vh] overflow-y-auto"
                >
                  <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-600 mx-auto" />

                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[var(--acc)]">
                        <Handshake className="w-3.5 h-3.5 shrink-0" />
                        <span>{modalTarget.destination} · 合作点团建活动对接</span>
                      </div>
                      <h3 className="text-base font-extrabold text-[var(--tx)] mt-0.5">
                        向 {modalTarget.anonAlias} 发起结伴同行
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setModalTarget(null)}
                      aria-label="关闭结伴同行弹窗"
                      className="w-9 h-9 rounded-full bg-[var(--bg)] flex items-center justify-center text-[var(--tx2)] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* 选择当地合作点 */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-extrabold text-[var(--tx)] block">
                      1. 选择当地云栖合作点团建活动
                    </label>
                    <div className="space-y-1.5">
                      {venueOptionsForTarget.map((opt, idx) => {
                        const selected = draftVenueIdx === idx;
                        return (
                          <button
                            key={`${opt.merchant}-${idx}`}
                            type="button"
                            onClick={() => setDraftVenueIdx(idx)}
                            className={`w-full text-left rounded-xl border p-2.5 transition-colors cursor-pointer ${
                              selected
                                ? 'border-[var(--pri)] bg-[var(--pri-xl)]'
                                : 'border-[var(--line)] bg-[var(--bg)]'
                            }`}
                          >
                            <div className="text-xs font-extrabold text-[var(--tx)]">
                              {opt.merchant} · {opt.title}
                            </div>
                            <div className="text-[10.5px] text-[var(--tx2)] mt-0.5 line-clamp-1">
                              {opt.detail}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 选择对接时段与人数 */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label className="text-[11px] font-extrabold text-[var(--tx)] flex items-center gap-1">
                        <Clock className="w-3 h-3 text-[var(--pri)]" />
                        <span>期望对接时段</span>
                      </label>
                      <select
                        value={draftTimeSlot}
                        onChange={(e) => setDraftTimeSlot(e.target.value)}
                        className="w-full min-h-[40px] rounded-xl bg-[var(--bg)] border border-[var(--line)] px-2.5 text-xs font-bold text-[var(--tx)]"
                      >
                        <option value="今日 16:00">今日 16:00</option>
                        <option value="今日 19:30">今日 19:30</option>
                        <option value="明日 10:00">明日 10:00</option>
                        <option value="明日 15:00">明日 15:00</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-extrabold text-[var(--tx)] flex items-center gap-1">
                        <Users className="w-3 h-3 text-[var(--pri)]" />
                        <span>结伴人数规模</span>
                      </label>
                      <select
                        value={draftPartySize}
                        onChange={(e) => setDraftPartySize(e.target.value)}
                        className="w-full min-h-[40px] rounded-xl bg-[var(--bg)] border border-[var(--line)] px-2.5 text-xs font-bold text-[var(--tx)]"
                      >
                        <option value="2–4人结伴">2–4人结伴</option>
                        <option value="5–8人轻团建">5–8人轻团建</option>
                        <option value="亲子家庭拼团">亲子家庭拼团</option>
                      </select>
                    </div>
                  </div>

                  {/* 匿名问候留言 */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-extrabold text-[var(--tx)] flex items-center gap-1">
                      <MessageSquarePlus className="w-3 h-3 text-[var(--pri)]" />
                      <span>匿名招呼留言（保护双方隐私）</span>
                    </label>
                    <input
                      type="text"
                      maxLength={60}
                      value={draftNote}
                      onChange={(e) => setDraftNote(e.target.value)}
                      placeholder={`例如：同住${modalTarget.destination}，下午方便一起拼桌体验吗？`}
                      className="w-full min-h-[42px] rounded-xl bg-[var(--bg)] border border-[var(--line)] px-3 text-xs text-[var(--tx)] placeholder:text-[var(--tx3)]"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full min-h-[44px] py-2.5 px-4 rounded-xl text-xs font-extrabold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                    style={{
                      background:
                        'linear-gradient(135deg, var(--pri-d), var(--acc))',
                    }}
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>发送结伴同行对接申请</span>
                  </button>
                </motion.form>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
};
