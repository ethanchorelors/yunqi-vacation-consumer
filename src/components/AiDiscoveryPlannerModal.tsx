import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CalendarDays,
  Compass,
  Hotel,
  Info,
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
import { buildLocalDemoItineraryPlan } from '../utils/localDemoItinerary';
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
  source?: 'online' | 'local-demo';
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

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [plan, setPlan] = useState<AiDiscoveryPlanResponse | null>(cachedPlan);
  const [requestSeq, setRequestSeq] = useState(0);
  const [tripRequest, setTripRequest] = useState('');
  const tripRequestRef = useRef(tripRequest);
  tripRequestRef.current = tripRequest;
  const [planNotice, setPlanNotice] = useState(
    cachedPlan?.source === 'local-demo'
      ? '这是本机规则演示，仅使用示例套餐目录与本地偏好。'
      : ''
  );
  const [avoidPackageId, setAvoidPackageId] = useState<string | undefined>(
    undefined
  );

  const applyLocalPlan = useCallback((
    request: string,
    avoidId: string | undefined,
    notice: string
  ) => {
    const localPlan = buildLocalDemoItineraryPlan({
      browsingHistory,
      preferences,
      savedPackageIds,
      request,
      avoidPackageId: avoidId,
    });
    setPlan(localPlan);
    setErrorMsg(null);
    setPlanNotice(notice);
    setLoading(false);
    onSavePlanCache(localPlan);
  }, [browsingHistory, preferences, savedPackageIds, onSavePlanCache]);

  useEffect(() => {
    if (requestSeq === 0) return;

    if (!isOnline) {
      applyLocalPlan(
        tripRequestRef.current,
        avoidPackageId,
        '当前离线，已改用本机规则演示；不包含实时 AI、天气或库存结果。'
      );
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
        request: tripRequestRef.current,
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
          throw new Error('在线服务暂未返回完整的行程预览');
        }
        const validated: AiDiscoveryPlanResponse = {
          matchedPackageId: data.matchedPackageId,
          destination: data.destination ?? '热门目的地',
          planTitle: data.planTitle ?? '个性化度假行程建议',
          analysisSummary: data.analysisSummary ?? '',
          estimatedBudget: data.estimatedBudget ?? '',
          highlights: Array.isArray(data.highlights) ? data.highlights : [],
          days: data.days.slice(0, 3),
          source: 'online',
        };
        setPlan(validated);
        setPlanNotice('在线建议来自当前可用的规划服务；日期、余量与服务时间仍需以商家确认为准。');
        onSavePlanCache(validated);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        const reason = err instanceof Error ? err.message : '在线规划服务不可用';
        applyLocalPlan(
          tripRequestRef.current,
          avoidPackageId,
          `${reason}。已切换为本机规则演示；不包含实时 AI、天气或库存结果。`
        );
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
    applyLocalPlan,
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
    const nextAvoidId = plan?.matchedPackageId;
    setAvoidPackageId(nextAvoidId);
    if (plan?.source === 'local-demo') {
      applyLocalPlan(
        tripRequest,
        nextAvoidId,
        '已按本地规则避开上一个套餐重新整理；结果仍为演示，不代表实际可订。'
      );
      return;
    }
    setRequestSeq((s) => s + 1);
  };

  const handleLocalGenerate = (request = tripRequest) => {
    setTripRequest(request);
    setAvoidPackageId(undefined);
    applyLocalPlan(
      request,
      undefined,
      '本机规则演示：只读取套餐目录与本地偏好，不联网，不确认实际日期、天气或库存。'
    );
  };

  const handleRetryOnline = () => {
    setPlanNotice('');
    setErrorMsg(null);
    setLoading(true);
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
                <span>智能行程规划建议</span>
              </div>
              <h2 className="text-base font-extrabold text-[var(--tx)] mt-0.5 truncate">
                {loading
                  ? '正在整理适合你的度假路线…'
                  : plan?.planTitle ?? '个性化度假规划'}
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
              disabled={loading || !plan}
              onClick={handleRegenerate}
              className="inline-flex items-center gap-1 font-bold text-[var(--pri-d)] shrink-0 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`}
              />
              <span>换一方案</span>
            </button>
          </div>
          <p className="mt-2 flex items-start gap-1.5 text-[9.5px] leading-relaxed text-[var(--tx3)]">
            <Info className="w-3 h-3 shrink-0 mt-0.5" />
            <span>浏览足迹仅用于本次推荐。生成的行程是灵感预览，日期、天气、房态与服务时段需另行确认。</span>
          </p>
        </div>

        {/* 主体内容区 */}
        <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3.5">
          <section className="rounded-2xl border border-[var(--pri)]/25 bg-[var(--pri-xl)]/40 p-3 space-y-2.5" aria-label="输入出行偏好">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-extrabold text-[var(--tx)]">这次想怎么度假？</h3>
                <p className="mt-0.5 text-[9.5px] text-[var(--tx3)]">描述同行人、目的地、主题或预算</p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--pri)]/25 bg-[var(--card)] px-2 py-1 text-[9px] font-bold text-[var(--pri-d)]">
                <Sparkles className="h-3 w-3" /> 本地可演示
              </span>
            </div>
            <textarea
              value={tripRequest}
              onChange={(event) => setTripRequest(event.target.value.slice(0, 120))}
              maxLength={120}
              rows={2}
              aria-label="描述本次度假需求"
              placeholder="例如：周末带孩子去山里住两晚，预算 3000 元左右"
              className="w-full resize-none rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2.5 text-[11px] leading-relaxed text-[var(--tx)] outline-none transition-colors placeholder:text-[var(--tx3)] focus:border-[var(--pri)]"
            />
            <div className="flex flex-wrap gap-1.5">
              {['周末双人轻度假', '亲子自然体验', '海岛看日落', '预算 3000 元内'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleLocalGenerate(preset)}
                  className="min-h-[30px] rounded-full border border-[var(--line)] bg-[var(--card)] px-2.5 text-[9.5px] font-bold text-[var(--tx2)] transition-colors hover:border-[var(--pri)]/50 hover:text-[var(--pri-d)]"
                >
                  {preset}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => handleLocalGenerate()}
                className="min-h-[38px] flex-1 rounded-xl bg-[var(--pri-d)] px-3 text-[10.5px] font-extrabold text-white transition-opacity disabled:opacity-50"
              >
                按我的需求生成方案
              </button>
              {isOnline && (!plan || plan.source === 'local-demo') && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleRetryOnline}
                  className="min-h-[38px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[10px] font-bold text-[var(--tx2)] disabled:opacity-50"
                >
                  尝试在线规划
                </button>
              )}
            </div>
            <p className="text-[9px] leading-relaxed text-[var(--tx3)]">“按我的需求生成”使用本机套餐样例和偏好规则，不会上传输入或查询实时信息。在线规划仅在点击上方按钮后调用，会发送需求、浏览足迹与偏好到规划服务。</p>
          </section>
          <AnimatePresence mode="wait">
            {loading && (
              <motion.div
                key="ai-planner-skeleton"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2, ease: APPLE_EASE }}
              >
                <AiPlanSkeleton message="正在结合你的浏览足迹和可用套餐整理方案…" />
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
              <div className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-[9.5px] leading-relaxed ${plan.source === 'local-demo' ? 'border-amber-300/60 bg-amber-50 text-amber-900 dark:bg-amber-950/30 dark:text-amber-200' : 'border-emerald-300/50 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/25 dark:text-emerald-200'}`}>
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{plan.source === 'local-demo' ? (planNotice || '本机规则演示：使用本地套餐样例与偏好进行匹配，不代表实时 AI、天气、库存或可订状态。') : (planNotice || '在线规划服务返回的建议；日期、房态与服务时段仍需商家确认。')}</span>
              </div>
              {/* 热门目的地洞察 + 关联产品直达预览卡（点击直接跳转详情页） */}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPackageDetail(matchedPkg);
                }}
                className="w-full text-left rounded-2xl overflow-hidden border border-[var(--pri)]/35 bg-white shadow-xs hover:shadow-md transition-shadow cursor-pointer group"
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
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white text-[var(--pri-d)] text-[10.5px] font-extrabold shrink-0">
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
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-[var(--pri)]/20 text-[10px] font-bold text-[var(--pri-d)]"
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
                    <span>{plan.days.length}天{Math.max(0, plan.days.length - 1)}晚行程建议预览</span>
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
