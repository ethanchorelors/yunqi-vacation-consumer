import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Download,
  Film,
  Link2,
  Music,
  Pause,
  Play,
  RefreshCw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { THEME_LIBRARY } from '../data/resortData';
import { BookingOrder, ThemeKey } from '../types/resort';
import { THEME_POSTER_PALETTES } from '../utils/generateProductPoster';
import { APPLE_EASE, APPLE_SPRING_SHEET } from '../utils/motionPrimitives';

interface MemoryFrame {
  orderId: string;
  destination: string;
  theme: ThemeKey;
  dateLabel: string;
  caption: string;
  poeticLine: string;
  highlightTag: string;
  photoDataUrl?: string;
}

interface VacationMemoryScript {
  movieTitle: string;
  moodSubtitle: string;
  bgmTrackName: string;
  bgmTempo: 'calm' | 'warm' | 'bright';
  closingQuote: string;
  frames: MemoryFrame[];
}

interface VacationMemoryModalProps {
  bookings: BookingOrder[];
  isOnline: boolean;
  onNotify: (msg: string, tone?: 'default' | 'warning') => void;
  onClose: () => void;
}

const FONT_SANS =
  '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const FONT_SERIF =
  '"Noto Serif SC", "Songti SC", "PingFang SC", Georgia, serif';

function buildFallbackMemoryScript(orders: BookingOrder[]): VacationMemoryScript {
  const frames: MemoryFrame[] = [];
  orders.slice(0, 4).forEach((order) => {
    const firstPhoto = order.photos?.[0]?.dataUrl;
    frames.push({
      orderId: order.id,
      destination: order.destination,
      theme: order.theme,
      dateLabel: `${order.checkInDate.slice(0, 7).replace('-', '.')} · ${order.destination}`,
      caption: order.packageTitle,
      poeticLine:
        order.review?.comment?.slice(0, 28) ||
        order.photos?.[0]?.caption ||
        `在${order.destination}的慢时光里，把风景藏进记忆胶片。`,
      highlightTag: `${THEME_LIBRARY[order.theme].name}拾光`,
      photoDataUrl: firstPhoto,
    });
  });

  return {
    movieTitle: '山海之间 · 云栖旅途胶片',
    moodSubtitle: `收录 ${orders.length} 段度假足迹与旅拍光影`,
    bgmTrackName: '林间晨雾 · 五声音阶原声琴音',
    bgmTempo: 'warm',
    closingQuote: '每一段从容出发的日子，都会成为往后余生的光。',
    frames,
  };
}

function drawRounded(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export const VacationMemoryModal: React.FC<VacationMemoryModalProps> = ({
  bookings,
  isOnline,
  onNotify,
  onClose,
}) => {
  const sourceOrders = useMemo(
    () => bookings.filter((b) => b.status !== 'cancelled'),
    [bookings]
  );

  const [script, setScript] = useState<VacationMemoryScript | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isLocalPreview, setIsLocalPreview] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  const [progress, setProgress] = useState(0);
  const [exportingVideo, setExportingVideo] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImagesRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const progressRef = useRef(0);
  const playingRef = useRef(true);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioDestRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const audioTimerRef = useRef<number | null>(null);

  playingRef.current = playing;

  const photoByOrderId = useMemo(() => {
    const map = new Map<string, string[]>();
    sourceOrders.forEach((o) => {
      map.set(
        o.id,
        (o.photos ?? []).map((p) => p.dataUrl).filter(Boolean)
      );
    });
    return map;
  }, [sourceOrders]);

  const attachPhotos = useCallback(
    (raw: VacationMemoryScript): VacationMemoryScript => {
      const usedCount = new Map<string, number>();
      return {
        ...raw,
        frames: (raw.frames ?? []).map((f) => {
          const validTheme =
            f.theme && f.theme in THEME_LIBRARY ? (f.theme as ThemeKey) : 'forest';
          const list = photoByOrderId.get(f.orderId) ?? [];
          const idx = usedCount.get(f.orderId) ?? 0;
          usedCount.set(f.orderId, idx + 1);
          return {
            ...f,
            theme: validTheme,
            photoDataUrl: f.photoDataUrl || list[idx % Math.max(1, list.length)],
          };
        }),
      };
    },
    [photoByOrderId]
  );

  const handleUseOfflineTemplate = useCallback(() => {
    const fb = attachPhotos(buildFallbackMemoryScript(sourceOrders));
    setScript(fb);
    setIsLocalPreview(true);
    setErrorMsg(null);
    setProgress(0);
    progressRef.current = 0;
    setLoading(false);
  }, [attachPhotos, sourceOrders]);

  const generateScript = useCallback(async () => {
    if (sourceOrders.length === 0) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    setIsLocalPreview(false);

    if (!isOnline) {
      handleUseOfflineTemplate();
      return;
    }

    const photoSamples: Array<{
      orderId: string;
      day: string;
      caption?: string;
      mimeType: string;
      data: string;
    }> = [];

    for (const order of sourceOrders) {
      for (const photo of order.photos ?? []) {
        if (photoSamples.length >= 3) break;
        const m = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(
          photo.dataUrl
        );
        if (m && m[2].length < 360_000) {
          photoSamples.push({
            orderId: order.id,
            day: photo.day,
            caption: photo.caption,
            mimeType: m[1].toLowerCase(),
            data: m[2],
          });
        }
      }
      if (photoSamples.length >= 3) break;
    }

    try {
      const res = await fetch('/api/profile/vacation-memory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orders: sourceOrders.map((o) => ({
            id: o.id,
            packageTitle: o.packageTitle,
            destination: o.destination,
            theme: o.theme,
            checkInDate: o.checkInDate,
            guests: o.guests,
            stepsSummary: o.steps
              .slice(0, 4)
              .map((s) => `${s.day} ${s.title}`)
              .join('；'),
            reviewComment: o.review?.comment,
            reviewRating: o.review?.rating,
            photoNotes: (o.photos ?? []).map((p) => ({
              day: p.day,
              caption: p.caption,
            })),
          })),
          photoSamples,
        }),
      });

      const data = (await res.json()) as Partial<VacationMemoryScript> & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Gemini 记忆短片生成服务暂不可用');
      }
      if (!Array.isArray(data.frames) || data.frames.length === 0) {
        throw new Error('未能解析出有效的幻灯片分镜脚本');
      }
      setScript(attachPhotos(data as VacationMemoryScript));
      setProgress(0);
      progressRef.current = 0;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMsg(msg);
      setScript(null);
    } finally {
      setLoading(false);
    }
  }, [sourceOrders, isOnline, attachPhotos, handleUseOfflineTemplate]);

  useEffect(() => {
    void generateScript();
  }, [generateScript]);

  // 预加载用户上传照片到 Image 缓存中
  useEffect(() => {
    if (!script) return;
    script.frames.forEach((frame) => {
      if (!frame.photoDataUrl || loadedImagesRef.current.has(frame.photoDataUrl)) {
        return;
      }
      const img = new Image();
      img.onload = () => {
        if (frame.photoDataUrl) {
          loadedImagesRef.current.set(frame.photoDataUrl, img);
        }
      };
      img.src = frame.photoDataUrl;
    });
  }, [script]);

  // Web Audio API 模拟背景音乐旋律合成器（同时支持导出到 MediaStream 音轨）
  const stopBgm = useCallback(() => {
    if (audioTimerRef.current !== null) {
      window.clearInterval(audioTimerRef.current);
      audioTimerRef.current = null;
    }
    audioDestRef.current = null;
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!script || !playing || muted || loading) {
      stopBgm();
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    let ctx: AudioContext | null = null;
    try {
      ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const dest =
        typeof ctx.createMediaStreamDestination === 'function'
          ? ctx.createMediaStreamDestination()
          : null;
      audioDestRef.current = dest;

      const scale =
        script.bgmTempo === 'bright'
          ? [329.63, 392.0, 440.0, 523.25, 587.33, 659.25]
          : script.bgmTempo === 'calm'
          ? [220.0, 261.63, 293.66, 329.63, 392.0, 440.0]
          : [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
      let step = 0;

      const playNote = () => {
        if (!ctx || ctx.state === 'closed') return;
        if (ctx.state === 'suspended') {
          void ctx.resume().catch(() => undefined);
        }
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(
          scale[(step * 2 + (step % 3)) % scale.length],
          now
        );

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.045, now + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);

        osc.connect(gain);
        gain.connect(ctx.destination);
        if (dest) {
          gain.connect(dest);
        }
        osc.start(now);
        osc.stop(now + 1.2);
        step += 1;
      };

      playNote();
      const intervalMs =
        script.bgmTempo === 'bright' ? 520 : script.bgmTempo === 'calm' ? 880 : 680;
      audioTimerRef.current = window.setInterval(playNote, intervalMs);
    } catch {
      stopBgm();
    }

    return () => {
      stopBgm();
    };
  }, [script, playing, muted, loading, stopBgm]);

  // 幻灯片 Canvas 动画渲染循环（每帧 3 秒平滑转场）
  useEffect(() => {
    if (!script || script.frames.length === 0 || loading) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const totalDurationMs = Math.max(10000, script.frames.length * 3000);
    let lastTs = performance.now();
    let rafId = 0;

    const draw = (nowTs: number) => {
      const dt = nowTs - lastTs;
      lastTs = nowTs;

      if (playingRef.current) {
        progressRef.current = (progressRef.current + dt / totalDurationMs) % 1;
        setProgress(progressRef.current);
      }

      const p = progressRef.current;
      const frames = script.frames;
      const frameFloat = p * frames.length;
      const idx = Math.min(frames.length - 1, Math.floor(frameFloat));
      const localT = frameFloat - idx;
      const frame = frames[idx];
      const palette =
        THEME_POSTER_PALETTES[frame.theme] ?? THEME_POSTER_PALETTES.forest;

      const w = canvas.width;
      const h = canvas.height;

      // 1. 主题底色渐变 + Ken Burns 动态缩放
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, palette.g1b);
      bg.addColorStop(0.55, palette.g1c);
      bg.addColorStop(1, palette.priDark);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const loadedImg = frame.photoDataUrl
        ? loadedImagesRef.current.get(frame.photoDataUrl)
        : undefined;

      if (loadedImg && loadedImg.complete && loadedImg.naturalWidth > 0) {
        const zoom = 1.04 + localT * 0.08;
        const panX = (localT - 0.5) * 18;
        const imgAspect = loadedImg.naturalWidth / loadedImg.naturalHeight;
        const canvasAspect = w / h;
        let dw = w * zoom;
        let dh = h * zoom;
        if (imgAspect > canvasAspect) {
          dw = dh * imgAspect;
        } else {
          dh = dw / imgAspect;
        }
        ctx.save();
        ctx.globalAlpha = 0.92;
        ctx.drawImage(
          loadedImg,
          (w - dw) / 2 + panX,
          (h - dh) / 2,
          dw,
          dh
        );
        ctx.restore();
      } else {
        // 主题意境动效底图（随播放时间流动）
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.beginPath();
        ctx.arc(w * (0.78 - localT * 0.08), 112, 62, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.beginPath();
        ctx.moveTo(0, 310);
        ctx.quadraticCurveTo(w * 0.3, 240 - localT * 18, w * 0.65, 290);
        ctx.quadraticCurveTo(w * 0.85, 320, w, 265);
        ctx.lineTo(w, h);
        ctx.lineTo(0, h);
        ctx.closePath();
        ctx.fill();
      }

      // 暗角字幕渐变遮罩
      const shade = ctx.createLinearGradient(0, 0, 0, h);
      shade.addColorStop(0, 'rgba(10, 18, 18, 0.45)');
      shade.addColorStop(0.45, 'rgba(10, 18, 18, 0.12)');
      shade.addColorStop(1, 'rgba(10, 18, 18, 0.84)');
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, w, h);

      // 2. 顶部片名与分镜角标
      drawRounded(ctx, 24, 22, 128, 30, 15);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fill();
      ctx.font = `700 13px ${FONT_SANS}`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(frame.highlightTag, 38, 42);

      ctx.textAlign = 'right';
      ctx.font = `600 13px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.fillText(`${idx + 1} / ${frames.length} · ${frame.dateLabel}`, w - 24, 42);
      ctx.textAlign = 'left';

      // 3. 底部电影字幕与标题
      const fadeAlpha =
        localT < 0.14 ? localT / 0.14 : localT > 0.88 ? (1 - localT) / 0.12 : 1;
      ctx.save();
      ctx.globalAlpha = Math.max(0.15, Math.min(1, fadeAlpha));

      ctx.font = `700 14px ${FONT_SANS}`;
      ctx.fillStyle = palette.g1a;
      ctx.fillText(`${script.movieTitle} · ${frame.destination}`, 26, h - 102);

      ctx.font = `700 28px ${FONT_SERIF}`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(frame.caption, 26, h - 66);

      ctx.font = `500 16px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fillText(frame.poeticLine, 26, h - 34);
      ctx.restore();

      // 底部动态 BGM 频谱条
      const eqCount = 8;
      for (let i = 0; i < eqCount; i++) {
        const barH = playingRef.current
          ? 5 + Math.abs(Math.sin(nowTs / 180 + i * 0.7)) * 14
          : 5;
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.fillRect(w - 26 - (eqCount - i) * 6, h - 26 - barH, 3.5, barH);
      }

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [script, loading]);

  const activeFrameIdx = useMemo(() => {
    if (!script || script.frames.length === 0) return 0;
    return Math.min(
      script.frames.length - 1,
      Math.floor(progress * script.frames.length)
    );
  }, [script, progress]);

  const jumpToFrame = (idx: number) => {
    if (!script || script.frames.length === 0) return;
    const nextProgress = (idx + 0.05) / script.frames.length;
    progressRef.current = Math.min(0.99, Math.max(0, nextProgress));
    setProgress(progressRef.current);
  };

  const handleDownloadVideoOrStrip = async () => {
    const canvas = canvasRef.current;
    if (!canvas || exportingVideo) return;

    const canRecord =
      typeof canvas.captureStream === 'function' &&
      typeof MediaRecorder !== 'undefined';

    if (!canRecord) {
      const link = document.createElement('a');
      link.href = canvas.toDataURL('image/png');
      link.download = `${script?.movieTitle || '云栖度假记忆'}-剧照.png`;
      link.click();
      onNotify('已导出高清纪念帧剧照 PNG');
      return;
    }

    setExportingVideo(true);
    setPlaying(true);
    progressRef.current = 0;
    onNotify('正在合成带配乐的动态幻灯片短片（约 5 秒）...');

    try {
      const canvasStream = canvas.captureStream(30);
      const audioTracks =
        !muted && audioDestRef.current
          ? audioDestRef.current.stream.getAudioTracks()
          : [];
      const combinedStream = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...audioTracks,
      ]);

      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';

      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(combinedStream, { mimeType });
      } catch {
        recorder = new MediaRecorder(canvasStream);
      }

      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const blob = await new Promise<Blob>((resolve) => {
        recorder.onstop = () => {
          resolve(new Blob(chunks, { type: recorder.mimeType || 'video/webm' }));
        };
        recorder.start();
        window.setTimeout(() => {
          if (recorder.state !== 'inactive') recorder.stop();
        }, 5200);
      });

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(script?.movieTitle || '云栖度假记忆').replace(/\s+/g, '_')}.webm`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      onNotify('度假记忆动态视频（.webm）已保存至设备');
    } catch {
      const link = document.createElement('a');
      link.href = canvas.toDataURL('image/png');
      link.download = `${script?.movieTitle || '云栖度假记忆'}-剧照.png`;
      link.click();
      onNotify('已导出高清纪念剧照图片');
    } finally {
      setExportingVideo(false);
    }
  };

  const handleCopyShareLink = async () => {
    const shareUrl = new URL(window.location.href);
    shareUrl.searchParams.set('tab', 'profile');
    shareUrl.searchParams.set('memory', '1');
    const urlStr = shareUrl.toString();
    try {
      await navigator.clipboard.writeText(
        `【${script?.movieTitle ?? '云栖度假记忆'}】${script?.moodSubtitle ?? ''} ${urlStr}`
      );
      setCopiedLink(true);
      onNotify('度假记忆分享链接已复制，可直接发给同行亲友');
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      onNotify(`分享链接：${urlStr}`);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      onClick={onClose}
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="度假记忆生成器"
    >
      <motion.div
        data-theme="neutral"
        initial={{ y: 44, opacity: 0.72 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 36, opacity: 0, transition: { duration: 0.18, ease: APPLE_EASE } }}
        transition={APPLE_SPRING_SHEET}
        onClick={(e) => e.stopPropagation()}
        className="bg-[var(--card)] text-[var(--tx)] w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] rounded-t-3xl px-4 sm:px-6 pt-2.5 pb-5 space-y-3.5 shadow-2xl border-t border-[var(--line)] max-h-[92vh] overflow-y-auto"
      >
        <div className="w-10 h-1 rounded-full bg-slate-300 mx-auto" />

        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[var(--pri-d)]">
              <Film className="w-3.5 h-3.5 text-[var(--acc)] shrink-0" />
              <span>
                Gemini 度假记忆生成器
                {isLocalPreview ? ' · 离线模板' : ''}
              </span>
            </div>
            <h2 className="text-base font-extrabold text-[var(--tx)] mt-0.5 truncate">
              {script?.movieTitle ??
                (errorMsg ? '记忆短片生成受阻' : '正在编排您的旅途记忆短片...')}
            </h2>
            {script && (
              <p className="text-[11px] text-[var(--tx2)] mt-0.5 truncate">
                {script.moodSubtitle}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭度假记忆生成器"
            className="w-8 h-8 rounded-full bg-[var(--bg)] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 动态幻灯片视频画布播放器 */}
        {sourceOrders.length === 0 ? (
          <div className="rounded-2xl bg-[var(--bg)] border border-[var(--line)] p-8 text-center text-xs text-[var(--tx2)]">
            暂无可用历史行程记录，预订或核销任意度假行程后即可一键合成专属旅拍短片。
          </div>
        ) : loading ? (
          <div className="rounded-2xl bg-[#182625] text-white h-[240px] flex flex-col items-center justify-center gap-2.5 px-4 text-center">
            <RefreshCw className="w-6 h-6 animate-spin text-amber-300" />
            <div className="text-xs font-extrabold">
              Gemini 正在分析您的历史照片与行程记录...
            </div>
            <p className="text-[11px] text-white/70">
              自动编排转场字幕、旅途金句与模拟原声背景音乐
            </p>
          </div>
        ) : errorMsg && !script ? (
          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 space-y-3">
            <div className="flex items-start gap-2 text-xs text-amber-950">
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-extrabold">AI 记忆短片脚本生成失败</div>
                <p className="text-[11px] text-amber-900 leading-relaxed">
                  {errorMsg}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void generateScript()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs font-extrabold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--pri-d)' }}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>重试 Gemini 生成</span>
              </button>
              <button
                type="button"
                onClick={handleUseOfflineTemplate}
                className="py-2 px-3 rounded-full text-xs font-bold bg-white border border-amber-300 text-amber-950 cursor-pointer"
              >
                离线模板预览
              </button>
            </div>
          </div>
        ) : script ? (
          <>
            <div className="relative rounded-2xl overflow-hidden bg-black border border-[var(--line)] shadow-lg">
              <canvas
                ref={canvasRef}
                width={640}
                height={420}
                className="w-full h-auto block"
              />

              {/* 播放进度条 */}
              <div className="absolute bottom-0 inset-x-0 h-1 bg-white/25">
                <div
                  className="h-full bg-amber-300 transition-[width] duration-75"
                  style={{ width: `${Math.round(progress * 100)}%` }}
                />
              </div>
            </div>

            {/* 可点击分镜故事板导航 */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {script.frames.map((frame, idx) => {
                const isActive = idx === activeFrameIdx;
                return (
                  <button
                    key={`${frame.orderId}-${idx}`}
                    type="button"
                    onClick={() => jumpToFrame(idx)}
                    className={`shrink-0 px-2.5 py-1.5 rounded-xl text-left border transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)]'
                        : 'bg-[var(--bg)] text-[var(--tx2)] border-[var(--line)] hover:border-[var(--pri)]/45'
                    }`}
                  >
                    <div className="text-[10px] font-extrabold tabular-nums whitespace-nowrap">
                      0{idx + 1} · {frame.destination}
                    </div>
                    <div
                      className={`text-[9.5px] truncate max-w-[96px] ${
                        isActive ? 'text-white/85' : 'text-[var(--tx3)]'
                      }`}
                    >
                      {frame.caption}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* 配乐与播放控制条 */}
            <div className="rounded-2xl bg-[var(--pri-xl)] border border-[var(--line)] px-3 py-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  aria-label={playing ? '暂停记忆短片' : '播放记忆短片'}
                  className="w-8 h-8 rounded-full bg-[var(--pri-d)] text-white flex items-center justify-center cursor-pointer shrink-0"
                >
                  {playing ? (
                    <Pause className="w-3.5 h-3.5" />
                  ) : (
                    <Play className="w-3.5 h-3.5 ml-0.5" />
                  )}
                </button>
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--pri-d)] truncate">
                    <Music className="w-3 h-3 shrink-0" />
                    <span className="truncate">{script.bgmTrackName}</span>
                  </div>
                  <div className="text-[10px] text-[var(--tx3)] truncate">
                    {script.closingQuote}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  aria-label={muted ? '开启背景音乐' : '静音背景音乐'}
                  className="w-8 h-8 rounded-full bg-white border border-[var(--line)] flex items-center justify-center text-[var(--tx2)] cursor-pointer"
                >
                  {muted ? (
                    <VolumeX className="w-3.5 h-3.5" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 text-[var(--pri-d)]" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => void generateScript()}
                  aria-label="重新生成记忆脚本"
                  className="w-8 h-8 rounded-full bg-white border border-[var(--line)] flex items-center justify-center text-[var(--tx2)] cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[var(--acc)]" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={exportingVideo}
                onClick={handleDownloadVideoOrStrip}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-full text-xs font-extrabold text-white cursor-pointer min-h-[42px] disabled:opacity-60"
                style={{ backgroundColor: 'var(--pri-d)' }}
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {exportingVideo ? '正在导出视频...' : '下载纪念视频'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleCopyShareLink}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-full text-xs font-bold bg-[var(--bg)] border border-[var(--line)] text-[var(--pri-d)] cursor-pointer min-h-[42px]"
              >
                {copiedLink ? (
                  <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                ) : (
                  <Link2 className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{copiedLink ? '链接已复制' : '复制分享链接'}</span>
              </button>
            </div>
          </>
        ) : null}
      </motion.div>
    </motion.div>
  );
};
