import React, { useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Loader2,
  PhoneCall,
  ShieldCheck,
} from 'lucide-react';
import { BookingOrder } from '../types/resort';
import { ItineraryLocale } from '../utils/itineraryI18n';

interface SafetyAlertsResponse {
  destination: string;
  alerts: Array<{
    title: string;
    detail: string;
    severity: string;
  }>;
  emergencyContacts: Array<{
    label: string;
    phone: string;
  }>;
}

interface OrderSafetyAlertsCardProps {
  order: BookingOrder;
  isOnline: boolean;
  locale: ItineraryLocale;
}

const safetyCache = new Map<string, SafetyAlertsResponse>();

export const OrderSafetyAlertsCard: React.FC<OrderSafetyAlertsCardProps> = ({
  order,
  isOnline,
  locale,
}) => {
  const isEn = locale === 'en';
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [data, setData] = useState<SafetyAlertsResponse | null>(
    () => safetyCache.get(order.id) ?? null
  );

  const loadSafetyAlerts = async () => {
    const cached = safetyCache.get(order.id);
    if (cached) {
      setData(cached);
      setErrorMsg(null);
      return;
    }
    if (!isOnline) {
      setErrorMsg(
        isEn
          ? 'Offline mode. Reconnect to fetch AI safety alerts.'
          : '当前处于离线状态，联网后可获取目的地安全与规范提示。'
      );
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/itinerary/safety-alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destination: order.destination,
          theme: order.theme,
          checkInDate: order.checkInDate,
          stepsSummary: order.steps
            .map((s) => `${s.day} ${s.title}`)
            .slice(0, 4)
            .join('；'),
        }),
      });
      const json = (await res.json()) as Partial<SafetyAlertsResponse> & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || '安全提醒加载失败，请重试');
      }
      const result: SafetyAlertsResponse = {
        destination: json.destination || order.destination,
        alerts: Array.isArray(json.alerts) ? json.alerts : [],
        emergencyContacts: Array.isArray(json.emergencyContacts)
          ? json.emergencyContacts
          : [],
      };
      safetyCache.set(order.id, result);
      setData(result);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = () => {
    const next = !expanded;
    setExpanded(next);
    if (next && !data && !loading) {
      void loadSafetyAlerts();
    }
  };

  return (
    <div className="rounded-2xl bg-[var(--bg)] border border-[var(--line)] overflow-hidden">
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={expanded}
        className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer min-h-[44px]"
      >
        <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)]">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>
            {isEn
              ? `${order.destination} Safety & Emergency Guide`
              : `${order.destination} 安全合规提醒 & 应急联络`}
          </span>
        </div>
        <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[var(--tx3)] shrink-0">
          <span>{expanded ? (isEn ? 'Hide' : '收起') : isEn ? 'View' : '查看'}</span>
          {expanded ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </span>
      </button>

      {expanded && (
        <div className="px-3 pb-3 pt-1 border-t border-[var(--line2)] space-y-2.5">
          {loading && (
            <div className="py-2 flex items-center gap-2 text-[11px] font-semibold text-[var(--tx2)]">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--pri-d)]" />
              <span>Gemini 正在整理目的地安全注意事项...</span>
            </div>
          )}

          {errorMsg && !loading && (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-700/40 p-2.5 space-y-1.5 text-[11px] text-amber-900 dark:text-amber-200">
              <div className="flex items-start gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => void loadSafetyAlerts()}
                className="px-3 py-1 rounded-full bg-amber-900 text-white text-[10.5px] font-bold cursor-pointer"
              >
                重试获取
              </button>
            </div>
          )}

          {data && !loading && (
            <>
              <div className="space-y-1.5">
                {data.alerts.map((al, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-[var(--card)] border border-[var(--line)] p-2.5 space-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold text-[var(--tx)]">
                        {al.title}
                      </span>
                      <span className="text-[9.5px] font-bold text-[var(--acc)]">
                        {al.severity === 'high' ? '重点注意' : '常规提示'}
                      </span>
                    </div>
                    <p className="text-[10.5px] text-[var(--tx2)] leading-relaxed">
                      {al.detail}
                    </p>
                  </div>
                ))}
              </div>

              {data.emergencyContacts.length > 0 && (
                <div className="pt-1 flex flex-wrap gap-1.5">
                  {data.emergencyContacts.map((c, idx) => (
                    <a
                      key={idx}
                      href={`tel:${c.phone.replace(/[^0-9+]/g, '')}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--pri-xl)] border border-[var(--pri)]/25 text-[10.5px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)] tabular-nums"
                    >
                      <PhoneCall className="w-3 h-3 shrink-0" />
                      <span>
                        {c.label} {c.phone}
                      </span>
                    </a>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
