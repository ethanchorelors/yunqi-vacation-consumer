import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Download,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Share2,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { getPackageGalleryByThemeOrId } from '../data/resortImagery';
import { BookingOrder, PackageItem, ThemeKey } from '../types/resort';
import { MotionSheet } from './MotionPrimitives';
import {
  AiProductPosterSpec,
  generatePosterDataUrl,
} from '../utils/posterEngine';

export type PosterShareModalProps =
  | {
      mode: 'product';
      pkg: PackageItem;
      appliedTheme: ThemeKey;
      isOnline?: boolean;
      aiSpecCache?: AiProductPosterSpec | null;
      onCacheAiSpec?: (pkgId: string, spec: AiProductPosterSpec) => void;
      onNotify: (msg: string, tone?: 'default' | 'warning') => void;
      onClose: () => void;
    }
  | {
      mode: 'order';
      order: BookingOrder;
      appliedTheme: ThemeKey;
      onNotify: (msg: string, tone?: 'default' | 'warning') => void;
      onClose: () => void;
    };

export const PosterShareModal: React.FC<PosterShareModalProps> = (props) => {
  const { mode, appliedTheme, onNotify, onClose } = props;

  const isProduct = mode === 'product';
  const pkg = isProduct ? props.pkg : null;
  const order = !isProduct ? props.order : null;
  const isOnline = isProduct ? (props.isOnline ?? true) : true;
  const aiSpecCache = isProduct ? props.aiSpecCache ?? null : null;
  const onCacheAiSpec = isProduct ? props.onCacheAiSpec : undefined;

  const [posterUrl, setPosterUrl] = useState<string | null>(null);
  const [aiSpec, setAiSpec] = useState<AiProductPosterSpec | null>(aiSpecCache);
  const [privacyMask, setPrivacyMask] = useState<boolean>(true);
  const [selectedPhotoIdx, setSelectedPhotoIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [aiRefreshing, setAiRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const galleryPhotos = useMemo(() => {
    if (isProduct && pkg) {
      return getPackageGalleryByThemeOrId(pkg.id, pkg.theme, pkg.destination);
    }
    if (order) {
      return getPackageGalleryByThemeOrId(
        order.packageId,
        appliedTheme,
        order.destination
      );
    }
    return [];
  }, [isProduct, pkg, order, appliedTheme]);

  const safePhotoIdx =
    galleryPhotos.length > 0
      ? Math.min(selectedPhotoIdx, galleryPhotos.length - 1)
      : 0;
  const activePhoto = galleryPhotos[safePhotoIdx];

  useEffect(() => {
    setSelectedPhotoIdx(0);
  }, [pkg?.id, order?.id]);

  const renderPoster = useCallback(
    async (specOverride?: AiProductPosterSpec | null, maskOverride?: boolean) => {
      setLoading(true);
      setError(null);
      try {
        if (isProduct && pkg) {
          const { dataUrl } = await generatePosterDataUrl({
            kind: 'product',
            pkg,
            aiSpec: specOverride !== undefined ? specOverride : aiSpec,
            photoSrc: activePhoto?.src,
            photoCaption: activePhoto?.caption,
          });
          setPosterUrl(dataUrl);
        } else if (order) {
          const { dataUrl } = await generatePosterDataUrl({
            kind: 'order',
            order,
            themeOverride: appliedTheme,
            privacyMask: maskOverride !== undefined ? maskOverride : privacyMask,
            photoSrc: activePhoto?.src,
            photoCaption: activePhoto?.caption,
          });
          setPosterUrl(dataUrl);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : '海报生成失败');
      } finally {
        setLoading(false);
      }
    },
    [
      isProduct,
      pkg,
      order,
      appliedTheme,
      aiSpec,
      privacyMask,
      activePhoto?.src,
      activePhoto?.caption,
    ]
  );

  useEffect(() => {
    setAiSpec(aiSpecCache ?? null);
  }, [pkg?.id, aiSpecCache]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    if (isProduct && pkg) {
      generatePosterDataUrl({
        kind: 'product',
        pkg,
        aiSpec,
        photoSrc: activePhoto?.src,
        photoCaption: activePhoto?.caption,
      })
        .then(({ dataUrl }) => {
          if (!cancelled) setPosterUrl(dataUrl);
        })
        .catch((err) => {
          if (!cancelled) {
            setError(err instanceof Error ? err.message : '海报生成失败');
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    } else if (order) {
      generatePosterDataUrl({
        kind: 'order',
        order,
        themeOverride: appliedTheme,
        privacyMask,
        photoSrc: activePhoto?.src,
        photoCaption: activePhoto?.caption,
      })
        .then(({ dataUrl }) => {
          if (!cancelled) setPosterUrl(dataUrl);
        })
        .catch((err) => {
          if (!cancelled) {
            setError(err instanceof Error ? err.message : '海报生成失败');
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }

    return () => {
      cancelled = true;
    };
  }, [
    isProduct,
    pkg,
    order,
    appliedTheme,
    aiSpec,
    privacyMask,
    activePhoto?.src,
    activePhoto?.caption,
  ]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleGenerateAiPoster = async () => {
    if (!isProduct || !pkg || aiRefreshing) return;
    if (!isOnline) {
      onNotify('离线状态暂无法调用 AI 定制诗意海报，已保留本地质感海报', 'warning');
      return;
    }
    setAiRefreshing(true);
    try {
      const res = await fetch('/api/discover/product-poster', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pkg }),
      });
      const json = (await res.json()) as {
        poster?: AiProductPosterSpec;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || 'AI 定制海报生成失败');
      if (json.poster) {
        setAiSpec(json.poster);
        onCacheAiSpec?.(pkg.id, json.poster);
        const { dataUrl } = await generatePosterDataUrl({
          kind: 'product',
          pkg,
          aiSpec: json.poster,
          photoSrc: activePhoto?.src,
          photoCaption: activePhoto?.caption,
        });
        setPosterUrl(dataUrl);
        onNotify(`已生成「${json.poster.moodTag}」AI 专属推荐海报`);
      }
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'AI 海报定制失败，已保留默认海报',
        'warning'
      );
    } finally {
      setAiRefreshing(false);
    }
  };

  const fileName = isProduct && pkg
    ? `云栖度假-${pkg.destination}-${pkg.title}.png`
    : order
    ? `云栖度假-行程海报-${privacyMask ? '分享脱敏版-' : ''}${order.id}.png`
    : '云栖度假-海报.png';

  const handleDownload = () => {
    if (!posterUrl) return;
    const link = document.createElement('a');
    link.href = posterUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    onNotify(
      isProduct
        ? '已保存高清套餐分享海报至本地相册/下载目录'
        : '已保存高清行程海报图片'
    );
  };

  const handleSystemShare = async () => {
    if (!posterUrl) return;
    try {
      const res = await fetch(posterUrl);
      const blob = await res.blob();
      const file = new File([blob], fileName, { type: 'image/png' });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title:
            isProduct && pkg
              ? `云栖度假推荐：${pkg.title}`
              : order
              ? `云栖度假行程单：${order.packageTitle}`
              : '云栖度假行程分享',
          text:
            isProduct && pkg
              ? `${pkg.destination} · ${pkg.duration} · ¥${pkg.price.toLocaleString()}`
              : order
              ? `${order.destination} · ${order.checkInDate} 入住`
              : '',
          files: [file],
        });
        onNotify('已唤起系统分享面板');
        return;
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
    }
    handleDownload();
  };

  return (
    <MotionSheet
      onClose={onClose}
      dataTheme={appliedTheme}
      ariaLabel={isProduct ? '分享产品海报' : '分享订单行程海报'}
      backdropClassName="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end justify-center"
      sheetClassName="bg-[var(--card)] text-[var(--tx)] w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] rounded-t-3xl px-4 sm:px-6 pt-2.5 pb-5 space-y-3 shadow-2xl border-t border-[var(--line)] max-h-[92vh] flex flex-col"
    >

        <div className="flex items-start justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)]">
              <Sparkles className="w-3.5 h-3.5 text-[var(--acc)]" />
              <span>
                {isProduct
                  ? aiSpec
                    ? `AI 定制版 · ${aiSpec.moodTag}`
                    : '套餐专属视觉长图海报'
                  : privacyMask
                  ? '行程长图海报 · 凭证脱敏保护已开启'
                  : '行程长图海报 · 完整核销凭证模式'}
              </span>
            </div>
            <h2 className="text-base font-extrabold text-[var(--tx)] mt-0.5 truncate">
              {isProduct && pkg ? pkg.title : order?.packageTitle}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭海报预览"
            className="w-8 h-8 rounded-full bg-[var(--bg)] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 订单模式：凭证脱敏开关 */}
        {!isProduct && (
          <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-[var(--bg)] border border-[var(--line)]">
            <div className="flex items-center gap-2 min-w-0">
              <ShieldCheck
                className={`w-4 h-4 shrink-0 ${
                  privacyMask ? 'text-emerald-600' : 'text-amber-600'
                }`}
              />
              <div className="min-w-0">
                <div className="text-[11px] font-extrabold text-[var(--tx)] truncate">
                  {privacyMask ? '隐私脱敏分享（推荐）' : '显示完整核销凭证'}
                </div>
                <div className="text-[10px] text-[var(--tx3)] truncate">
                  {privacyMask
                    ? '隐藏订单号与核销码原文，发朋友圈不泄露权益'
                    : '含完整核销码与通码，仅建议发给同行旅伴'}
                </div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={privacyMask}
              onClick={() => setPrivacyMask((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[10.5px] font-extrabold border cursor-pointer shrink-0 transition-colors ${
                privacyMask
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-[var(--card)] text-[var(--tx2)] border-[var(--line)]'
              }`}
            >
              {privacyMask ? (
                <>
                  <EyeOff className="w-3 h-3" />
                  <span>已脱敏</span>
                </>
              ) : (
                <>
                  <Eye className="w-3 h-3" />
                  <span>显全码</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* 海报预览区 */}
        <div className="relative flex-1 min-h-0 overflow-y-auto flex items-center justify-center rounded-2xl bg-[var(--bg)] border border-[var(--line)] p-3">
          {loading && !posterUrl ? (
            <div className="py-20 flex flex-col items-center gap-2 text-xs text-[var(--tx2)]">
              <Loader2 className="w-6 h-6 animate-spin text-[var(--pri)]" />
              <span>正在合成高清度假海报…</span>
            </div>
          ) : error && !posterUrl ? (
            <div className="py-16 text-center space-y-2">
              <p className="text-xs font-semibold text-red-700">{error}</p>
              <button
                type="button"
                onClick={() => void renderPoster()}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--pri-xl)] text-[var(--pri-d)] text-xs font-bold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>重新生成</span>
              </button>
            </div>
          ) : posterUrl ? (
            <div className="relative flex items-center justify-center">
              <img
                src={posterUrl}
                alt={
                  isProduct && pkg
                    ? `${pkg.title}分享海报`
                    : `${order?.packageTitle ?? '行程'}分享海报`
                }
                className={`w-full max-w-[270px] rounded-2xl shadow-lg border border-[var(--line2)] object-contain transition-opacity ${
                  loading ? 'opacity-65' : 'opacity-100'
                }`}
              />
              {loading && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/70 text-white text-[11px] font-bold shadow-md">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>正在重绘海报…</span>
                  </span>
                </div>
              )}
            </div>
          ) : null}
        </div>

        {/* 实景配图切换条 */}
        {galleryPhotos.length > 1 && (
          <div className="shrink-0 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-[var(--tx2)]">
              <span className="inline-flex items-center gap-1 font-semibold text-[var(--tx)]">
                <ImageIcon className="w-3.5 h-3.5 text-[var(--pri)]" />
                <span>海报实景配图</span>
              </span>
              <span className="truncate max-w-[180px] text-[var(--tx3)]">
                {activePhoto?.caption}
              </span>
            </div>
            <div
              className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5"
              role="radiogroup"
              aria-label="选择海报实景配图"
            >
              {galleryPhotos.map((ph, idx) => {
                const selected = idx === safePhotoIdx;
                return (
                  <button
                    key={`${ph.src}-${idx}`}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={`使用「${ph.caption}」作为海报配图`}
                    onClick={() => setSelectedPhotoIdx(idx)}
                    className={`relative shrink-0 min-h-[44px] w-16 h-11 rounded-xl overflow-hidden border transition-all cursor-pointer ${
                      selected
                        ? 'border-[var(--pri)] ring-2 ring-[var(--pri)]/40 opacity-100'
                        : 'border-[var(--line)] opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={ph.src}
                      alt={ph.alt || ph.caption}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute inset-x-0 bottom-0 px-1 py-0.5 bg-gradient-to-t from-black/80 to-transparent text-[9px] font-medium text-white truncate">
                      {ph.caption}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 操作栏 */}
        <div className="space-y-2 shrink-0">
          {isProduct && (
            <button
              type="button"
              disabled={aiRefreshing || loading}
              onClick={handleGenerateAiPoster}
              className="w-full py-2.5 px-3 rounded-2xl bg-[var(--pri-xl)] border border-[var(--pri)]/25 text-xs font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 min-h-[42px]"
            >
              {aiRefreshing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>正在创作专属诗意文案与配色…</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5 text-[var(--acc)]" />
                  <span>
                    {aiSpec
                      ? '换一套 AI 文案与配色风格'
                      : 'AI 一键生成专属文案与配色'}
                  </span>
                </>
              )}
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!posterUrl || loading}
              onClick={handleDownload}
              className="py-3 px-3 rounded-full bg-[var(--bg)] border border-[var(--line)] text-xs font-extrabold text-[var(--tx)] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 min-h-[44px]"
            >
              <Download className="w-4 h-4" />
              <span>保存海报图片</span>
            </button>

            <button
              type="button"
              disabled={!posterUrl || loading}
              onClick={handleSystemShare}
              className="py-3 px-3 rounded-full text-xs font-extrabold text-white flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 min-h-[44px]"
              style={{ backgroundColor: 'var(--pri-d)' }}
            >
              <Share2 className="w-4 h-4" />
              <span>分享给好友</span>
            </button>
          </div>
        </div>
    </MotionSheet>
  );
};
