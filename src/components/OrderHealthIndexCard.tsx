import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  CloudSun,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { BookingOrder, ItineraryStep } from '../types/resort';
import { ItineraryLocale } from '../utils/itineraryI18n';

interface HealthSuggestion {
  title: string;
  reason: string;
  actionType: 'reschedule' | 'verify' | 'weather_prep';
  targetStepId?: string;
  suggestedTime?: string;
}

interface HealthIndexResponse {
  overallScore: number;
  needsOptimization: boolean;
  statusLabel: string;
  summary: string;
  dimensions: {
    scheduleScore: number;
    scheduleNote: string;
    verificationScore: number;
    verificationNote: string;
    weatherScore: number;
    weatherNote: string;
  };
  weatherSummary: string;
  optimizationSuggestions: HealthSuggestion[];
}

export interface OrderStepContextMeta {
  scheduledDateYmd: string;
  isOverdue: boolean;
  conflictReason?: string;
}

interface OrderHealthIndexCardProps {
  order: BookingOrder;
  todayYmd: string;
  stepMetaById: Record<string, OrderStepContextMeta>;
  isOnline: boolean;
  locale: ItineraryLocale;
  onRequestReschedule: (step: ItineraryStep) => void;
  onJumpToStep: (stepId: string) => void;
  onOpenAiOptimize: (step: ItineraryStep) => void;
}

const healthCache = new Map<string, HealthIndexResponse>();

export const OrderHealthIndexCard: React.FC<OrderHealthIndexCardProps> = ({
  order,
  todayYmd,
  stepMetaById,
  isOnline,
  locale,
  onRequestReschedule,
  onJumpToStep,
  onOpenAiOptimize,
}) => {
  const isEn = locale === 'en';

  const evalSignature = useMemo(() => {
    const stepSig = order.steps
      .map((s) => {
        const meta = stepMetaById[s.id];
        return `${s.id}:${s.day}:${s.time}:${s.verified ? 1 : 0}:${
          meta?.isOverdue ? 1 : 0
        }:${meta?.conflictReason ?? ''}`;
      })
      .join('|');
    return `${order.id}:${order.checkInDate}:${order.status}:${todayYmd}:${locale}:${stepSig}`;
  }, [order.id, order.checkInDate, order.status, order.steps, todayYmd, locale, stepMetaById]);

  const [result, setResult] = useState<HealthIndexResponse | null>(
    () => healthCache.get(evalSignature) ?? null
  );
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const runAssessment = useCallback(
    async (forceRefresh = false) => {
      if (!forceRefresh) {
        const cached = healthCache.get(evalSignature);
        if (cached) {
          setResult(cached);
          setErrorMsg(null);
          return;
        }
      }

      if (!isOnline) {
        setErrorMsg(
          isEn
            ? 'Offline mode. Reconnect to evaluate Itinerary Health Index with AI.'
            : '当前处于离线状态，联网后即可由 AI 评估行程健康度指数。'
        );
        return;
      }

      setLoading(true);
      setErrorMsg(null);

      try {
        const res = await fetch('/api/itinerary/health-index', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            todayYmd,
            locale,
            order: {
              id: order.id,
              packageTitle: order.packageTitle,
              destination: order.destination,
              theme: order.theme,
              checkInDate: order.checkInDate,
              guests: order.guests,
              status: order.status,
              steps: order.steps.map((s) => {
                const meta = stepMetaById[s.id];
                return {
                  id: s.id,
                  day: s.day,
                  time: s.time,
                  title: s.title,
                  merchant: s.merchant,
                  location: s.location,
                  verified: s.verified,
                  scheduledDateYmd: meta?.scheduledDateYmd ?? order.checkInDate,
                  isOverdue: Boolean(meta?.isOverdue),
                  conflictReason: meta?.conflictReason,
                };
              }),
            },
          }),
        });

        const data = (await res.json()) as Partial<HealthIndexResponse> & {
          error?: string;
        };

        if (!res.ok || typeof data.overallScore !== 'number') {
          throw new Error(
            data.error ||
              (isEn
                ? 'Failed to evaluate itinerary health index.'
                : '行程健康度评估失败，请稍后重试')
          );
        }

        const normalized = data as HealthIndexResponse;
        healthCache.set(evalSignature, normalized);
        setResult(normalized);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setErrorMsg(msg);
      } finally {
        setLoading(false);
      }
    },
    [evalSignature, isOnline, isEn, todayYmd, locale, order, stepMetaById]
  );

  useEffect(() => {
    void runAssessment(false);
  }, [runAssessment]);

  const score = result?.overallScore ?? 0;
  const isLowScore = Boolean(result && result.overallScore < 60);
  const isMidScore = Boolean(result && result.overallScore >= 60 && result.overallScore < 80);

  const ringColor = !result
    ? 'var(--pri-d)'
    : isLowScore
    ? '#d97706'
    : isMidScore
    ? 'var(--pri-d)'
    : '#047857';

  const ringRadius = 23;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference * (1 - Math.max(0, Math.min(100, score)) / 100);

  return (
    <div
      aria-label={isEn ? 'Itinerary Health Index' : '行程健康度指数'}
      className={`rounded-2xl border p-3.5 space-y-3 ${
        isLowScore
          ? 'bg-amber-50/55 border-amber-200'
          : 'bg-[var(--bg)]/65 border-[var(--line)]'
      }`}
    >
      {/* 标题行与重新评估 */}
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--tx)]">
          <Activity
            className={`w-4 h-4 shrink-0 ${
              isLowScore ? 'text-amber-700' : 'text-[var(--pri-d)]'
            }`}
          />
          <span>{isEn ? 'Itinerary Health Index' : '行程健康度指数'}</span>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void runAssessment(true)}
          className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[var(--pri-d)] cursor-pointer disabled:opacity-55"
        >
          <RefreshCw
            className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`}
          />
          <span>
            {loading
              ? isEn
                ? 'Evaluating...'
                : '评估中...'
              : isEn
              ? 'Re-evaluate'
              : '重新评估'}
          </span>
        </button>
      </div>

      {/* 加载中 */}
      {loading && !result ? (
        <div className="py-3 flex items-center gap-2 text-[11px] font-semibold text-[var(--tx2)]">
          <Loader2 className="w-4 h-4 animate-spin text-[var(--pri-d)] shrink-0" />
          <span>
            {isEn
              ? 'AI is evaluating schedule pace, verification progress & weather...'
              : 'AI 正在综合时间安排、核销进度与天气因素评估健康度...'}
          </span>
        </div>
      ) : errorMsg && !result ? (
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 space-y-2">
          <div className="flex items-start gap-2 text-[11px] text-amber-950">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => void runAssessment(true)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-bold text-white cursor-pointer"
            style={{ backgroundColor: 'var(--pri-d)' }}
          >
            <RefreshCw className="w-3 h-3" />
            <span>{isEn ? 'Retry Assessment' : '重试评估'}</span>
          </button>
        </div>
      ) : result ? (
        <>
          {/* 0-100 分圆形进度环 + 总评 */}
          <div className="flex items-center gap-3">
            <div className="relative w-[58px] h-[58px] shrink-0 flex items-center justify-center">
              <svg
                width={58}
                height={58}
                viewBox="0 0 58 58"
                className="-rotate-90"
                aria-hidden="true"
              >
                <circle
                  cx={29}
                  cy={29}
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(15, 23, 42, 0.08)"
                  strokeWidth={5}
                />
                <circle
                  cx={29}
                  cy={29}
                  r={ringRadius}
                  fill="none"
                  stroke={ringColor}
                  strokeWidth={5}
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-300"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                <span
                  className="text-[16px] font-extrabold tabular-nums"
                  style={{ color: ringColor }}
                >
                  {result.overallScore}
                </span>
                <span className="text-[8.5px] font-bold text-[var(--tx3)] mt-0.5">
                  / 100
                </span>
              </div>
            </div>

            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center gap-1.5">
                <span
                  className={`text-xs font-extrabold ${
                    isLowScore
                      ? 'text-amber-800'
                      : isMidScore
                      ? 'text-[var(--pri-d)]'
                      : 'text-emerald-800'
                  }`}
                >
                  {result.statusLabel}
                </span>
                <span className="text-[10px] font-semibold text-[var(--tx3)] tabular-nums">
                  · {result.weatherSummary}
                </span>
              </div>
              <p className="text-[11px] text-[var(--tx2)] leading-relaxed">
                {result.summary}
              </p>
            </div>
          </div>

          {/* 三维度拆解 */}
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--line2)]">
            <div className="space-y-0.5">
              <div className="flex items-center justify-between text-[10px] text-[var(--tx3)] font-semibold">
                <span className="inline-flex items-center gap-1">
                  <CalendarClock className="w-3 h-3 shrink-0" />
                  <span>{isEn ? 'Pace' : '时间安排'}</span>
                </span>
                <span className="font-extrabold text-[var(--tx)] tabular-nums">
                  {result.dimensions.scheduleScore}
                </span>
              </div>
              <p className="text-[10px] text-[var(--tx2)] leading-snug line-clamp-2">
                {result.dimensions.scheduleNote}
              </p>
            </div>

            <div className="space-y-0.5">
              <div className="flex items-center justify-between text-[10px] text-[var(--tx3)] font-semibold">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 shrink-0" />
                  <span>{isEn ? 'Verify' : '核销进度'}</span>
                </span>
                <span className="font-extrabold text-[var(--tx)] tabular-nums">
                  {result.dimensions.verificationScore}
                </span>
              </div>
              <p className="text-[10px] text-[var(--tx2)] leading-snug line-clamp-2">
                {result.dimensions.verificationNote}
              </p>
            </div>

            <div className="space-y-0.5">
              <div className="flex items-center justify-between text-[10px] text-[var(--tx3)] font-semibold">
                <span className="inline-flex items-center gap-1">
                  <CloudSun className="w-3 h-3 shrink-0" />
                  <span>{isEn ? 'Weather' : '天气因素'}</span>
                </span>
                <span className="font-extrabold text-[var(--tx)] tabular-nums">
                  {result.dimensions.weatherScore}
                </span>
              </div>
              <p className="text-[10px] text-[var(--tx2)] leading-snug line-clamp-2">
                {result.dimensions.weatherNote}
              </p>
            </div>
          </div>

          {/* 低于 60 分时显示『待优化建议』卡片引导用户微调 */}
          {result.overallScore < 60 && (
            <div
              role="region"
              aria-label={isEn ? 'Optimization Suggestions' : '待优化建议'}
              className="rounded-xl bg-white border border-amber-300 p-3 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-900">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>{isEn ? 'Optimization Suggestions' : '待优化建议'}</span>
                </div>
                <span className="text-[10px] font-bold text-amber-800 tabular-nums">
                  {isEn ? 'Score < 60 · Tune Now' : '健康度低于 60 分 · 建议微调'}
                </span>
              </div>

              <div className="divide-y divide-amber-100">
                {(result.optimizationSuggestions.length > 0
                  ? result.optimizationSuggestions
                  : [
                      {
                        title: isEn
                          ? 'Adjust overdue or tight step times'
                          : '微调已过期或间隔过紧的节点时段',
                        reason: isEn
                          ? 'Rescheduling pending items to upcoming time slots improves itinerary health.'
                          : '将未核销的过期节点改期至后续时段，可显著提升行程健康度。',
                        actionType: 'reschedule' as const,
                        targetStepId: order.steps.find((s) => !s.verified)?.id,
                      },
                    ]
                ).map((sug, idx) => {
                  const targetStep =
                    order.steps.find((s) => s.id === sug.targetStepId) ??
                    order.steps.find((s) => !s.verified) ??
                    order.steps[0];

                  return (
                    <div
                      key={`${sug.title}-${idx}`}
                      className="py-2 first:pt-0 last:pb-0 flex items-start justify-between gap-2.5"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="text-[11.5px] font-extrabold text-[var(--tx)]">
                          {sug.title}
                        </div>
                        <p className="text-[10.5px] text-[var(--tx2)] leading-snug">
                          {sug.reason}
                        </p>
                      </div>

                      {targetStep && (
                        <button
                          type="button"
                          onClick={() => {
                            if (sug.actionType === 'reschedule') {
                              onRequestReschedule(targetStep);
                            } else if (sug.actionType === 'verify') {
                              onJumpToStep(targetStep.id);
                            } else {
                              onOpenAiOptimize(targetStep);
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[10.5px] font-bold whitespace-nowrap shrink-0 cursor-pointer min-h-[32px]"
                        >
                          {sug.actionType === 'reschedule' ? (
                            <CalendarClock className="w-3 h-3 shrink-0" />
                          ) : sug.actionType === 'verify' ? (
                            <CheckCircle2 className="w-3 h-3 shrink-0" />
                          ) : (
                            <Sparkles className="w-3 h-3 shrink-0" />
                          )}
                          <span>
                            {sug.actionType === 'reschedule'
                              ? isEn
                                ? 'Reschedule'
                                : '微调时段'
                              : sug.actionType === 'verify'
                              ? isEn
                                ? 'Go Verify'
                                : '定位核销'
                              : isEn
                              ? 'AI Tune'
                              : 'AI 微调'}
                          </span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
};
