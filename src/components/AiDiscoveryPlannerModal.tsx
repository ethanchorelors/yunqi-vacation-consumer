import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CalendarDays,
  Compass,
  Hotel,
  MapPin,
  Moon,
  RefreshCw,
  Sparkles,
  Sun,
  Sunset,
  WifiOff,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { DESTINATIONS, PACKAGES, THEME_LIBRARY } from '../data/resortData';
import {
  BookingOrder,
  PackageItem,
  ThemeKey,
} from '../types/resort';
import { BrowsingHistoryEntry } from '../utils/browsingHistory';
import { buildUserTravelPreferences } from '../utils/userPreferences';
import { AiPlanSkeleton } from './ContentSkeleton';
import { MotionSheet } from './MotionPrimitives';
import { ThemeArtwork } from './ThemeArtwork';
import { APPLE_EASE } from '../utils/motionPrimitives';

export interface AiDiscoveryDayPlan {
  dayLabel: string;
  themeTitle: string;
  morning: string;
  afternoon: string;
  evening: string;
  stayNote: string;
}

export interface AiDiscoveryPlanResponse {
  matchedPackageId: string;
  destination: string;
  planTitle: string;
  analysisSummary: string;
  estimatedBudget: string;
  highlights: string[];
  days: AiDiscoveryDayPlan[];
}

interface AiDiscoveryPlannerModalProps {
  browsingHistory: BrowsingHistoryEntry[];
  bookings: BookingOrder[];
  savedPackageIds: string[];
  isOnline: boolean;
  cachedPlan: AiDiscoveryPlanResponse | null;
  onSavePlanCache: (plan: AiDiscoveryPlanResponse) => void;
  onOpenPackageDetail: (pkg: PackageItem) => void;
  onClose: () => void;
}

export const AiDiscoveryPlannerModal: React.FC<AiDiscoveryPlannerModalProps> = ({
  browsingHistory,
  bookings,
  savedPackageIds,
  isOnline,
  cachedPlan,
  onSavePlanCache,
  onOpenPackageDetail,
  onClose,
}) => {
  const preferences = useMemo(
    () => buildUserTravelPreferences(bookings, savedPackageIds),
    [bookings, savedPackageIds]
  );

  const [loading, setLoading] = useState(!cachedPlan);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [plan, setPlan] = useState<AiDiscoveryPlanResponse | null>(cachedPlan);
  const [requestSeq, setRequestSeq] = useState(cachedPlan ? 0 : 1);
  const [avoidPackageId, setAvoidPackageId] = useState<string | undefined>(
    undefined
  );

  useEffect(() => {
    if (requestSeq === 0) return;

    if (!isOnline) {
      setLoading(false);
      setErrorMsg('当前处于断网状态，无法获取智能规划建议，请联网后重试');
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setErrorMsg(null);

    fetch('/api/discover/ai-itinerary-plan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        browsingHistory: browsingHistory.slice(0, 8),
        preferences,
        hotDestinations: DESTINATIONS.slice()
          .sort((a, b) => b.packageCount - a.packageCount)
          .map((d) => ({
            name: d.name,
            region: d.region,
            packageCount: d.packageCount,
            theme: d.theme,
            tagline: d.tagline,
          })),
        catalogPackages: PACKAGES.map((p) => ({
          id: p.id,
          title: p.title,
          destination: p.destination,
          theme: p.theme,
          sceneTag: p.sceneTag,
          duration: p.duration,
          price: p.price,
          unit: p.unit,
          rating: p.rating,
          soldCount: p.soldCount,
          summary: p.summary,
        })),
        avoidPackageId,
      }),
    })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as Partial<
          AiDiscoveryPlanResponse
        > & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || `请求失败（${res.status}）`);
        }
        if (!data.matchedPackageId || !Array.isArray(data.days) || data.days.length === 0) {
          throw new Error('暂未生成完整的 3 天 2 晚规划预览，请重试');
        }
        const validated: AiDiscoveryPlanResponse = {
          matchedPackageId: data.matchedPackageId,
          destination: data.destination ?? '热门目的地',
          planTitle: data.planTitle ?? '3天2晚度假行程建议预览',
          analysisSummary: data.analysisSummary ?? '',
          estimatedBudget: data.estimatedBudget ?? '',
          highlights: Array.isArray(data.highlights) ? data.highlights : [],
          days: data.days.slice(0, 3),
        };
        setPlan(validated);
        onSavePlanCache(validated);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setErrorMsg(err instanceof Error ? err.message : '生成规划建议失败');
      })
      .finally(() => {
        setLoading(false);
      });

    return () => controller.abort();
  }, [
    requestSeq,
    isOnline,
    browsingHistory,
    preferences,
    avoidPackageId,
    onSavePlanCache,
  ]);

  const matchedPkg = useMemo(() => {
    if (!plan) return null;
    return (
      PACKAGES.find((p) => p.id === plan.matchedPackageId) ??
      PACKAGES.find((p) => p.destination === plan.destination) ??
      PACKAGES[0]
    );
  }, [plan]);

  const appliedTheme: ThemeKey = matchedPkg?.theme ?? 'forest';

  const recentSignals = useMemo(() => {
    if (browsingHistory.length > 0) {
      return browsingHistory
        .slice(0, 4)
        .map((item) => item.destination || item.title)
        .filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx);
    }
    return preferences.recentDestinations.length > 0
      ? preferences.recentDestinations
      : ['东极岛', '莫干山', '宏村'];
  }, [browsingHistory, preferences.recentDestinations]);

  const handleRegenerate = () => {
    setAvoidPackageId(plan?.matchedPackageId);
    setRequestSeq((s) => s + 1);
  };

  return (
    <MotionSheet
      key="ai-discovery-planner-sheet"
      onClose={onClose}
      dataTheme={appliedTheme}
      ariaLabel="AI 智能行程规划建议"
      sheetClassName="bg-[var(--card)] w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] rounded-t-3xl overflow-hidden flex flex-col max-h-[90vh] shadow-2xl border-t border-[var(--line)]"
    >
        {/* 标题栏 */}
        <div className="px-4 pt-2 pb-3 border-b border-[var(--line2)] shrink-0">

          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[var(--pri-d)]">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>AI 智能行程规划建议 · 3天2晚预览</span>
              </div>
              <h2 className="text-base font-extrabold text-[var(--tx)] mt-0.5 truncate">
                {loading
                  ? '正在为您定制 3天2晚路线...'
                  : plan?.planTitle ?? '个性化 3天2晚度假规划'}
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="关闭 AI 行程规划建议"
              className="w-8 h-8 rounded-full bg-[var(--bg)] flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 浏览历史分析条 */}
          <div className="mt-2.5 rounded-xl bg-[var(--pri-xl)]/75 border border-[var(--pri)]/20 px-3 py-2 flex items-center justify-between gap-2 text-[10.5px]">
            <div className="min-w-0 truncate text-[var(--tx2)]">
              <span className="font-extrabold text-[var(--pri-d)]">
                {browsingHistory.length > 0 ? '浏览足迹分析：' : '偏好风向：'}
              </span>
              <span>{recentSignals.join(' · ')}</span>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={handleRegenerate}
              className="inline-flex items-center gap-1 font-bold text-[var(--pri-d)] shrink-0 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`}
              />
              <span>换一方案</span>
            </button>
          </div>
        </div>

        {/* 主体内容区 */}
        <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3.5">
          <AnimatePresence mode="wait">
            {loading && (
              <motion.div
                key="ai-planner-skeleton"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2, ease: APPLE_EASE }}
              >
                <AiPlanSkeleton message="正在结合您的浏览历史与热门目的地生成 3天2晚方案..." />
              </motion.div>
            )}

            {!loading && errorMsg && (
              <motion.div
                key="ai-planner-error"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2, ease: APPLE_EASE }}
                className="rounded-2xl border border-amber-200 dark:border-amber-700/40 bg-amber-50 dark:bg-amber-950/35 p-4 space-y-3"
              >
                <div className="flex items-start gap-2 text-xs font-bold text-amber-900 dark:text-amber-200">
                  {!isOnline ? (
                    <WifiOff className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span className="leading-relaxed">{errorMsg}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setRequestSeq((s) => s + 1)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--card)] border border-amber-300 dark:border-amber-700/50 text-xs font-extrabold text-amber-900 dark:text-amber-200 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>重新生成建议</span>
                </button>
              </motion.div>
            )}

            {!loading && !errorMsg && plan && matchedPkg && (
              <motion.div
                key={`ai-planner-content-${plan.matchedPackageId}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2, ease: APPLE_EASE }}
                className="space-y-3.5"
              >
              {/* 热门目的地洞察 + 关联产品直达预览卡（点击直接跳转详情页） */}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPackageDetail(matchedPkg);
                }}
                className="w-full text-left rounded-2xl overflow-hidden border border-[var(--pri)]/35 bg-[var(--card)] shadow-xs hover:shadow-md transition-shadow cursor-pointer group"
              >
                <div className="relative h-28 overflow-hidden">
                  <ThemeArtwork
                    theme={matchedPkg.theme}
                    gradient={matchedPkg.gradient}
                    compact
                    className="w-full h-full transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />

                  <div className="absolute top-2.5 left-3 right-3 flex items-center justify-between text-[10.5px] font-bold text-white">
                    <span className="inline-flex items-center gap-1 bg-black/40 backdrop-blur-xs px-2 py-0.5 rounded-full">
                      <MapPin className="w-3 h-3" />
                      <span>热门目的地 · {plan.destination}</span>
                    </span>
                    <span className="bg-[var(--acc)] px-2 py-0.5 rounded-full tabular-nums">
                      {plan.estimatedBudget}
                    </span>
                  </div>

                  <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between gap-2 text-white">
                    <div className="min-w-0">
                      <div className="text-[10px] text-white/85 font-semibold">
                        {THEME_LIBRARY[matchedPkg.theme].name}主题 · ★{' '}
                        {matchedPkg.rating.toFixed(1)} · 已售{' '}
                        {matchedPkg.soldCount}
                      </div>
                      <div className="text-sm font-extrabold truncate">
                        {matchedPkg.title}
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-md text-white border border-white/25 text-[10.5px] font-extrabold shrink-0">
                      <span>详情页</span>
                      <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>

                <div className="p-3 bg-[var(--pri-xl)]/45 space-y-2">
                  <p className="text-[11.5px] text-[var(--tx)] font-medium leading-relaxed">
                    {plan.analysisSummary}
                  </p>
                  {plan.highlights.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {plan.highlights.map((hl, idx) => (
                        <span
                          key={`${hl}-${idx}`}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--card)] border border-[var(--pri)]/20 text-[10px] font-bold text-[var(--pri-d)]"
                        >
                          <Compass className="w-2.5 h-2.5 shrink-0" />
                          <span>{hl}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </button>

              {/* 3天2晚行程安排逐日预览 */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs font-extrabold text-[var(--tx)]">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="w-4 h-4 text-[var(--pri-d)]" />
                    <span>3天2晚行程建议预览</span>
                  </span>
                  <span className="text-[10.5px] font-semibold text-[var(--tx3)]">
                    点击上方卡片或底部按钮直达详情
                  </span>
                </div>

                {plan.days.map((day, idx) => (
                  <div
                    key={`${day.dayLabel}-${idx}`}
                    className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-[var(--pri-d)] text-white text-[10.5px] font-extrabold">
                        {day.dayLabel}
                      </span>
                      <span className="text-[11px] font-bold text-[var(--pri-d)] truncate">
                        {day.themeTitle}
                      </span>
                    </div>

                    <div className="space-y-1.5 text-[11px] text-[var(--tx2)]">
                      <div className="flex items-start gap-2">
                        <Sun className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold text-[var(--tx)]">上午：</span>
                          <span>{day.morning}</span>
                        </div>
                      </div>
                      <div className="flex items-start gap-2">
                        <Sunset className="w-3.5 h-3.5 text-orange-500 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold text-[var(--tx)]">下午：</span>
                          <span>{day.afternoon}</span>
                        </div>
                      </div>
                      <div className="flex items-start gap-2">
                        <Moon className="w-3.5 h-3.5 text-indigo-500 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold text-[var(--tx)]">晚间：</span>
                          <span>{day.evening}</span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-1.5 border-t border-[var(--line2)] flex items-center gap-1.5 text-[10.5px] font-semibold text-[var(--tx3)]">
                      <Hotel className="w-3 h-3 text-[var(--pri-d)] shrink-0" />
                      <span>{day.stayNote}</span>
                    </div>
                  </div>
                ))}
              </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* 底部固定操作栏：直达产品详情页 */}
        {!loading && !errorMsg && matchedPkg && (
          <div className="px-4 py-3 border-t border-[var(--line2)] bg-[var(--card)] shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenPackageDetail(matchedPkg);
              }}
              className="w-full py-3 rounded-full text-xs font-extrabold text-white shadow-md active:scale-[0.99] transition-transform cursor-pointer min-h-[44px] inline-flex items-center justify-center gap-1.5"
              style={{ backgroundColor: 'var(--pri-d)' }}
            >
              <span>查看「{matchedPkg.title}」详情并预订</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
    </MotionSheet>
  );
};
