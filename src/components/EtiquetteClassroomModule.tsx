import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Leaf,
  Loader2,
  MessageCircleHeart,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { PACKAGES } from '../data/resortData';

interface EtiquetteGuideData {
  destination: string;
  culturalEtiquette: string[];
  ecoTips: string[];
  localGreeting: string;
}

interface EtiquetteClassroomModuleProps {
  isOnline: boolean;
}

export const EtiquetteClassroomModule: React.FC<
  EtiquetteClassroomModuleProps
> = ({ isOnline }) => {
  const featuredChoices = useMemo(() => PACKAGES.slice(0, 6), []);
  const [selectedPkgId, setSelectedPkgId] = useState(featuredChoices[0]?.id ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cacheByDest, setCacheByDest] = useState<
    Record<string, EtiquetteGuideData>
  >({});

  const selectedPkg =
    featuredChoices.find((p) => p.id === selectedPkgId) ?? featuredChoices[0];
  const guide = selectedPkg ? cacheByDest[selectedPkg.destination] : undefined;

  const handleLoadGuide = async (forceRefresh = false) => {
    if (!selectedPkg) return;
    if (!forceRefresh && cacheByDest[selectedPkg.destination]) return;
    if (!isOnline) {
      setError('当前处于离线状态，联网后可由 Gemini 生成当地人文礼仪与环保贴士。');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/discover/etiquette-guide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destination: selectedPkg.destination,
          theme: selectedPkg.theme,
          packageTitle: selectedPkg.title,
          highlights: selectedPkg.highlights,
        }),
      });
      const data = (await res.json()) as Partial<EtiquetteGuideData> & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || '生成度假礼仪小课堂失败');
      }
      const nextGuide: EtiquetteGuideData = {
        destination: data.destination || selectedPkg.destination,
        culturalEtiquette: Array.isArray(data.culturalEtiquette)
          ? data.culturalEtiquette
          : [],
        ecoTips: Array.isArray(data.ecoTips) ? data.ecoTips : [],
        localGreeting:
          data.localGreeting || '入乡随俗，微笑致意即是当地最美的问候。',
      };
      setCacheByDest((prev) => ({
        ...prev,
        [selectedPkg.destination]: nextGuide,
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      aria-label="度假礼仪小课堂"
      className="rounded-3xl bg-[var(--card)] border border-[var(--line)] p-4 space-y-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)]">
            <BookOpen className="w-4 h-4 text-[var(--acc)] shrink-0" />
            <span>度假礼仪小课堂</span>
          </div>
          <h2 className="text-[16px] font-extrabold text-[var(--tx)] mt-0.5">
            出发前读懂在地人文与无痕旅行
          </h2>
          <p className="text-[11px] text-[var(--tx2)] mt-0.5 leading-snug">
            选择目标产品目的地，由 Gemini 即时生成人文礼仪与生态保护小贴士
          </p>
        </div>
      </div>

      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="w-full min-w-0 flex items-center gap-1.5 overflow-x-auto no-scrollbar"
      >
        {featuredChoices.map((pkg) => {
          const active = pkg.id === selectedPkg?.id;
          return (
            <button
              key={pkg.id}
              type="button"
              onClick={() => {
                setSelectedPkgId(pkg.id);
                setError(null);
              }}
              className={`min-h-[36px] px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                active
                  ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)]'
                  : 'bg-[var(--bg)] text-[var(--tx2)] border-[var(--line)]'
              }`}
            >
              {pkg.destination}
            </button>
          );
        })}
      </div>

      {!guide && !loading && (
        <button
          type="button"
          onClick={() => void handleLoadGuide(false)}
          className="w-full min-h-[44px] py-2.5 px-4 rounded-2xl text-xs font-extrabold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
          style={{ backgroundColor: 'var(--pri-d)' }}
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-200 shrink-0" />
          <span>获取「{selectedPkg?.destination}」礼仪与环保贴士</span>
        </button>
      )}

      {loading && (
        <div className="py-5 flex items-center justify-center gap-2 text-xs font-bold text-[var(--pri-d)] dark:text-[var(--pri)]">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>正在整理 {selectedPkg?.destination} 人文风俗与生态建议...</span>
        </div>
      )}

      {error && (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-700/40 p-3 flex items-start justify-between gap-2 text-[11px] text-amber-900 dark:text-amber-200">
          <div className="flex items-start gap-1.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void handleLoadGuide(true)}
            className="px-2.5 py-1 rounded-full bg-amber-900 text-white text-[10.5px] font-bold shrink-0 cursor-pointer"
          >
            重试
          </button>
        </div>
      )}

      {guide && !loading && (
        <div className="space-y-2.5 pt-1">
          <div className="rounded-2xl bg-[var(--pri-xl)] border border-[var(--pri)]/25 p-3 flex items-start justify-between gap-2">
            <div className="space-y-0.5">
              <div className="inline-flex items-center gap-1 text-[10.5px] font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)]">
                <MessageCircleHeart className="w-3.5 h-3.5 shrink-0" />
                <span>在地暖心问候</span>
              </div>
              <p className="text-xs font-bold text-[var(--tx)] leading-snug">
                {guide.localGreeting}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleLoadGuide(true)}
              aria-label="刷新礼仪贴士"
              className="w-8 h-8 rounded-full bg-[var(--card)] border border-[var(--line)] flex items-center justify-center text-[var(--tx2)] shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2">
            <div className="rounded-2xl bg-[var(--bg)] border border-[var(--line)] p-3 space-y-1.5">
              <div className="text-[11px] font-extrabold text-[var(--tx)]">
                人文社交礼仪
              </div>
              <ul className="space-y-1">
                {guide.culturalEtiquette.map((tip, i) => (
                  <li
                    key={i}
                    className="text-[11px] text-[var(--tx2)] leading-relaxed flex items-start gap-1.5"
                  >
                    <span className="font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)] tabular-nums shrink-0">
                      0{i + 1}
                    </span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl bg-[var(--bg)] border border-[var(--line)] p-3 space-y-1.5">
              <div className="inline-flex items-center gap-1 text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300">
                <Leaf className="w-3.5 h-3.5 shrink-0" />
                <span>无痕环保出行</span>
              </div>
              <ul className="space-y-1">
                {guide.ecoTips.map((tip, i) => (
                  <li
                    key={i}
                    className="text-[11px] text-[var(--tx2)] leading-relaxed flex items-start gap-1.5"
                  >
                    <span className="font-extrabold text-emerald-700 dark:text-emerald-300 shrink-0">
                      ·
                    </span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
