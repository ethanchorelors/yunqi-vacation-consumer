import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CloudSun,
  Compass,
  MapPin,
  RefreshCw,
  Route,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import { BookingOrder, ItineraryStep, ThemeKey } from '../types/resort';
import { MotionSheet } from './MotionPrimitives';
import { UserTravelPreferences } from '../utils/userPreferences';
import { getStepWeatherSnapshot } from '../utils/weatherForecast';

interface AiRecommendation {
  type: 'route' | 'spot';
  badge: string;
  title: string;
  suggestedTime: string;
  distanceOrDuration: string;
  reason: string;
  weatherTip: string;
  preferenceMatch: string;
}

interface AiOptimizeResponse {
  insightSummary: string;
  recommendations: AiRecommendation[];
}

interface AiStepOptimizeModalProps {
  order: BookingOrder;
  step: ItineraryStep;
  appliedTheme: ThemeKey;
  preferences: UserTravelPreferences;
  isOnline: boolean;
  onApplySuggestedTime: (
    orderId: string,
    stepId: string,
    dateYmd: string,
    newTime: string
  ) => void;
  onNotify: (msg: string, tone?: 'default' | 'warning') => void;
  onClose: () => void;
}

export const AiStepOptimizeModal: React.FC<AiStepOptimizeModalProps> = ({
  order,
  step,
  appliedTheme,
  preferences,
  isOnline,
  onApplySuggestedTime,
  onNotify,
  onClose,
}) => {
  const weather = useMemo(
    () => getStepWeatherSnapshot(order, step.day),
    [order, step.day]
  );

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<AiOptimizeResponse | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [savedSpotTitles, setSavedSpotTitles] = useState<string[]>([]);

  useEffect(() => {
    if (!isOnline) {
      setLoading(false);
      setErrorMsg('当前处于断网状态，无法调用 AI 优化服务，请联网后重试');
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setErrorMsg(null);

    fetch('/api/itinerary/optimize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        order: {
          id: order.id,
          packageTitle: order.packageTitle,
          destination: order.destination,
          theme: order.theme,
          checkInDate: order.checkInDate,
          guests: order.guests,
          steps: order.steps.map((s) => ({
            day: s.day,
            time: s.time,
            title: s.title,
            merchant: s.merchant,
            location: s.location,
            verified: s.verified,
          })),
        },
        step: {
          id: step.id,
          day: step.day,
          time: step.time,
          title: step.title,
          merchant: step.merchant,
          location: step.location,
          verified: step.verified,
        },
        weather,
        preferences,
      }),
    })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as Partial<AiOptimizeResponse> & {
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || `请求失败（${res.status}）`);
        }
        if (!Array.isArray(data.recommendations) || data.recommendations.length === 0) {
          throw new Error('暂未获取到推荐结果，请重新尝试');
        }
        setResult({
          insightSummary: data.insightSummary ?? '',
          recommendations: data.recommendations.slice(0, 2),
        });
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        const msg = err instanceof Error ? err.message : '生成优化建议失败';
        setErrorMsg(msg);
      })
      .finally(() => {
        setLoading(false);
      });

    return () => controller.abort();
  }, [order, step, weather, preferences, isOnline, retryCount]);

  return (
    <MotionSheet
      key="ai-optimize-sheet"
      onClose={onClose}
      dataTheme={appliedTheme}
      ariaLabel="AI 智能优化建议"
      sheetClassName="bg-[var(--card)] text-[var(--tx)] w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] rounded-t-3xl px-4 sm:px-6 pt-2.5 pb-5 space-y-3.5 shadow-2xl border-t border-[var(--line)] max-h-[88vh] overflow-y-auto"
    >

        {/* 标题栏 */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[var(--pri-d)]">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>AI 智能优化建议</span>
            </div>
            <h2 className="text-base font-extrabold text-[var(--tx)] mt-0.5 truncate">
              {step.title}
            </h2>
            <p className="text-[11px] text-[var(--tx2)] mt-0.5 truncate tabular-nums">
              {step.day} {step.time} · {step.merchant}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭 AI 优化建议"
            className="w-8 h-8 rounded-full bg-[var(--bg)] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 偏好 / 位置 / 天气 三维上下文摘要 */}
        <div className="rounded-2xl bg-[var(--pri-xl)]/75 border border-[var(--pri)]/20 p-3 space-y-1.5 text-[11px]">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 font-bold text-[var(--tx)] truncate">
              <MapPin className="w-3.5 h-3.5 text-[var(--pri-d)] shrink-0" />
              <span className="truncate">
                {order.destination} · {step.location}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 font-extrabold text-[var(--pri-d)] shrink-0 tabular-nums">
              <CloudSun className="w-3.5 h-3.5 shrink-0" />
              <span>
                {weather.condition} {weather.tempMin}°~{weather.tempMax}°C
              </span>
            </span>
          </div>

          <div className="text-[10.5px] text-[var(--tx2)] leading-relaxed">
            <span className="font-bold text-[var(--pri-d)]">历史偏好：</span>
            <span>{preferences.summary}</span>
          </div>
        </div>

        {/* 加载状态 */}
        {loading && (
          <div className="space-y-2.5 py-2" aria-live="polite">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--pri-d)]">
              <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
              <span>正在结合您的偏好、地理动线与天气计算最佳方案...</span>
            </div>
            {[0, 1].map((idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3.5 space-y-2 animate-pulse"
              >
                <div className="h-3.5 w-28 rounded bg-slate-200" />
                <div className="h-4 w-48 rounded bg-slate-200" />
                <div className="h-3 w-full rounded bg-slate-200" />
                <div className="h-3 w-3/4 rounded bg-slate-200" />
              </div>
            ))}
          </div>
        )}

        {/* 错误状态 */}
        {!loading && errorMsg && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 space-y-2.5">
            <div className="flex items-start gap-2 text-xs font-bold text-amber-900">
              {!isOnline ? (
                <WifiOff className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span className="leading-relaxed">{errorMsg}</span>
            </div>

            <button
              type="button"
              onClick={() => setRetryCount((c) => c + 1)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-amber-300 text-[11px] font-extrabold text-amber-900 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>重新获取建议</span>
            </button>
          </div>
        )}

        {/* 推荐结果（2 个最优调整路径或附近推荐打卡点） */}
        {!loading && !errorMsg && result && (
          <div className="space-y-3">
            {result.insightSummary && (
              <p className="text-[11.5px] font-semibold text-[var(--tx2)] leading-relaxed px-0.5">
                {result.insightSummary}
              </p>
            )}

            <div className="space-y-2.5">
              {result.recommendations.map((rec, idx) => {
                const isRoute = rec.type === 'route';
                const timeMatch = /^(\d{1,2}:\d{2})$/.exec(rec.suggestedTime.trim());
                const canApplyTime = isRoute && !step.verified && Boolean(timeMatch);
                const isSavedSpot = savedSpotTitles.includes(rec.title);

                return (
                  <div
                    key={`${rec.title}-${idx}`}
                    className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                          isRoute
                            ? 'bg-[var(--pri-d)] text-white'
                            : 'bg-white border border-[var(--pri)]/30 text-[var(--pri-d)]'
                        }`}
                      >
                        {isRoute ? (
                          <Route className="w-3 h-3 shrink-0" />
                        ) : (
                          <Compass className="w-3 h-3 shrink-0" />
                        )}
                        <span>{rec.badge || (isRoute ? '最优调整路径' : '附近推荐打卡')}</span>
                      </span>

                      <span className="text-[10px] font-bold text-[var(--tx3)] tabular-nums truncate">
                        {rec.distanceOrDuration}
                      </span>
                    </div>

                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-sm font-extrabold text-[var(--tx)]">
                        {idx + 1}. {rec.title}
                      </h3>
                      <span className="text-[10.5px] font-bold text-[var(--pri-d)] shrink-0 tabular-nums">
                        {rec.suggestedTime}
                      </span>
                    </div>

                    <p className="text-xs text-[var(--tx2)] leading-relaxed">
                      {rec.reason}
                    </p>

                    <div className="pt-1.5 border-t border-[var(--line2)] flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-0.5 min-w-0">
                        <div className="text-[10px] font-semibold text-[var(--pri-d)]">
                          契合：{rec.preferenceMatch}
                        </div>
                        <div className="text-[10px] text-[var(--tx3)]">
                          天气贴士：{rec.weatherTip}
                        </div>
                      </div>

                      {canApplyTime && timeMatch ? (
                        <button
                          type="button"
                          onClick={() => {
                            const [hh, mm] = timeMatch[1].split(':');
                            const normalizedTime = `${hh.padStart(2, '0')}:${mm}`;
                            onApplySuggestedTime(
                              order.id,
                              step.id,
                              weather.dateYmd,
                              normalizedTime
                            );
                            onClose();
                          }}
                          className="px-3 py-1.5 rounded-full text-[11px] font-extrabold text-white cursor-pointer shrink-0"
                          style={{ backgroundColor: 'var(--pri-d)' }}
                        >
                          采纳时段 {timeMatch[1]}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (!isSavedSpot) {
                              setSavedSpotTitles((prev) => [...prev, rec.title]);
                              onNotify(`已将「${rec.title}」加入本单行程灵感备忘`);
                            }
                          }}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold border cursor-pointer shrink-0 ${
                            isSavedSpot
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                              : 'bg-white border-[var(--line)] text-[var(--pri-d)]'
                          }`}
                        >
                          {isSavedSpot && <Check className="w-3 h-3" />}
                          <span>{isSavedSpot ? '已记入备忘' : '记入行程备忘'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-[10px] text-[var(--tx3)]">
                由云栖 AI 结合实时位置与气象推理生成
              </span>
              <button
                type="button"
                onClick={() => setRetryCount((c) => c + 1)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--pri-d)] hover:underline cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>换一组建议</span>
              </button>
            </div>
          </div>
        )}
    </MotionSheet>
  );
};
