import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { geoMercator, geoPath } from 'd3';
import {
  AlertCircle,
  Calendar,
  Check,
  Compass,
  Download,
  Film,
  Link2,
  Loader2,
  MapPin,
  Minus,
  Navigation,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { THEME_LIBRARY } from '../data/resortData';
import { BookingOrder, ThemeKey } from '../types/resort';
import { THEME_POSTER_PALETTES } from '../utils/generateProductPoster';
import { DESTINATION_WEATHER_PROFILES } from '../utils/weatherForecast';
import { ThemeArtwork } from './ThemeArtwork';

const CHINA_SIMPLIFIED_GEOJSON = {
  type: 'Feature' as const,
  properties: { name: 'China' },
  geometry: {
    type: 'Polygon' as const,
    coordinates: [
      [
        [75.5, 39.5],
        [79.5, 42.2],
        [83.5, 46.8],
        [87.6, 49.0],
        [91.0, 47.6],
        [96.5, 44.5],
        [102.0, 42.5],
        [111.0, 43.8],
        [119.5, 49.5],
        [123.5, 53.3],
        [127.8, 49.8],
        [134.5, 48.2],
        [131.5, 43.0],
        [125.0, 40.0],
        [121.8, 38.8],
        [118.2, 39.1],
        [119.5, 37.5],
        [122.4, 37.1],
        [120.2, 35.6],
        [121.9, 31.3],
        [122.5, 29.8],
        [120.8, 27.6],
        [119.4, 25.4],
        [117.2, 23.6],
        [114.2, 22.3],
        [110.4, 20.1],
        [109.5, 18.2],
        [108.6, 21.5],
        [105.5, 22.8],
        [101.0, 21.6],
        [98.2, 24.4],
        [97.4, 28.1],
        [91.8, 27.8],
        [86.5, 28.0],
        [81.2, 30.8],
        [78.5, 34.4],
        [75.5, 39.5],
      ],
    ],
  },
};

const CHINA_COORDINATE_RING: [number, number][] =
  CHINA_SIMPLIFIED_GEOJSON.geometry.coordinates[0] as [number, number][];

interface RouteVideoChapter {
  destination: string;
  theme: ThemeKey;
  caption: string;
  durationSec: number;
}

interface RouteVideoScript {
  videoTitle: string;
  narrationScript: string;
  shareSlug: string;
  chapters: RouteVideoChapter[];
}

interface TravelFootprintMapProps {
  bookings: BookingOrder[];
  isOnline: boolean;
  powerSavingMode?: boolean;
  onNotify: (msg: string, tone?: 'default' | 'warning') => void;
  onGoToItinerary: () => void;
}

interface VisitedSpot {
  destination: string;
  theme: ThemeKey;
  swatch: string;
  regionLabel: string;
  x: number;
  y: number;
  orders: BookingOrder[];
  totalSpent: number;
}

const FONT_SANS =
  '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const FONT_SERIF =
  '"Noto Serif SC", "Songti SC", "PingFang SC", Georgia, serif';

export const TravelFootprintMap: React.FC<TravelFootprintMapProps> = ({
  bookings,
  isOnline,
  powerSavingMode = false,
  onNotify,
  onGoToItinerary,
}) => {
  const [zoomScale, setZoomScale] = useState(1);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
    moved: false,
  });

  const [selectedDestination, setSelectedDestination] = useState<string | null>(null);
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [videoLoading, setVideoLoading] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [videoScript, setVideoScript] = useState<RouteVideoScript | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [playProgress, setPlayProgress] = useState(0);
  const [exportingVideo, setExportingVideo] = useState(false);
  const [copiedShareUrl, setCopiedShareUrl] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const playingRef = useRef(true);
  const progressRef = useRef(0);

  playingRef.current = isPlaying;

  const nonCancelledOrders = useMemo(
    () =>
      bookings
        .filter((b) => b.status !== 'cancelled')
        .slice()
        .sort((a, b) => a.checkInDate.localeCompare(b.checkInDate)),
    [bookings]
  );

  const projection = useMemo(
    () =>
      geoMercator()
        .center([104.8, 35.8])
        .scale(345)
        .translate([172, 108]),
    []
  );

  const chinaOutlinePath = useMemo(() => {
    const pathGen = geoPath(projection);
    return pathGen(CHINA_SIMPLIFIED_GEOJSON) || '';
  }, [projection]);

  const visitedSpots = useMemo<VisitedSpot[]>(() => {
    const byDest = new Map<string, BookingOrder[]>();
    nonCancelledOrders.forEach((order) => {
      const list = byDest.get(order.destination) ?? [];
      list.push(order);
      byDest.set(order.destination, list);
    });

    const spots: VisitedSpot[] = [];
    byDest.forEach((orders, destination) => {
      const geo = DESTINATION_WEATHER_PROFILES[destination];
      const coords = geo ? projection([geo.lon, geo.lat]) : null;
      const latestOrder = orders[orders.length - 1];
      const theme = latestOrder?.theme ?? 'forest';
      spots.push({
        destination,
        theme,
        swatch: THEME_LIBRARY[theme]?.swatch ?? '#10786c',
        regionLabel: geo?.regionLabel ?? '云栖精选目的地',
        x: coords?.[0] ?? 172,
        y: coords?.[1] ?? 108,
        orders,
        totalSpent: orders.reduce((s, o) => s + o.totalPrice, 0),
      });
    });

    return spots;
  }, [nonCancelledOrders, projection]);

  const trajectorySegments = useMemo(() => {
    if (nonCancelledOrders.length < 2) return [];
    const segs: Array<{
      id: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      cx: number;
      cy: number;
      color: string;
    }> = [];
    for (let i = 0; i < nonCancelledOrders.length - 1; i++) {
      const from = nonCancelledOrders[i];
      const to = nonCancelledOrders[i + 1];
      const geo1 = DESTINATION_WEATHER_PROFILES[from.destination];
      const geo2 = DESTINATION_WEATHER_PROFILES[to.destination];
      const p1 = geo1 ? projection([geo1.lon, geo1.lat]) : [172, 108];
      const p2 = geo2 ? projection([geo2.lon, geo2.lat]) : [172, 108];
      if (!p1 || !p2) continue;
      if (Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) < 2) continue;
      segs.push({
        id: `${from.id}-${to.id}`,
        x1: p1[0],
        y1: p1[1],
        x2: p2[0],
        y2: p2[1],
        cx: (p1[0] + p2[0]) / 2,
        cy: Math.min(p1[1], p2[1]) - 18,
        color: THEME_LIBRARY[to.theme]?.swatch ?? '#fbbf24',
      });
    }
    return segs;
  }, [nonCancelledOrders, projection]);

  const activeSpot = useMemo(
    () =>
      visitedSpots.find((s) => s.destination === selectedDestination) ?? null,
    [visitedSpots, selectedDestination]
  );

  const handleZoom = (delta: number) => {
    setZoomScale((prev) => {
      const next = Math.min(2.6, Math.max(1, Number((prev + delta).toFixed(2))));
      if (next === 1) {
        setPanOffset({ x: 0, y: 0 });
      }
      return next;
    });
  };

  const handleResetView = () => {
    setZoomScale(1);
    setPanOffset({ x: 0, y: 0 });
  };

  const requestRouteVideoScript = useCallback(async () => {
    if (nonCancelledOrders.length === 0) {
      setVideoError('暂无历史度假订单，预订行程后即可生成路线轨迹短视频。');
      return;
    }

    if (!isOnline) {
      setVideoError('当前处于离线状态，联网后可调用 Gemini 生成行程路线轨迹视频。');
      return;
    }

    setVideoLoading(true);
    setVideoError(null);

    try {
      const res = await fetch('/api/profile/route-video-script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orders: nonCancelledOrders.map((o) => ({
            id: o.id,
            destination: o.destination,
            theme: o.theme,
            packageTitle: o.packageTitle,
            checkInDate: o.checkInDate,
            steps: o.steps.slice(0, 4).map((s) => ({
              title: s.title,
              location: s.location,
            })),
          })),
        }),
      });

      const data = (await res.json()) as Partial<RouteVideoScript> & {
        error?: string;
      };

      if (!res.ok || !Array.isArray(data.chapters) || data.chapters.length === 0) {
        throw new Error(data.error || '生成行程路线轨迹视频失败，请稍后重试。');
      }

      const normalizedChapters: RouteVideoChapter[] = data.chapters.map((c, idx) => {
        const fallbackOrder = nonCancelledOrders[idx] ?? nonCancelledOrders[0];
        const rawTheme = c.theme as ThemeKey;
        const theme: ThemeKey =
          rawTheme && rawTheme in THEME_LIBRARY
            ? rawTheme
            : fallbackOrder?.theme ?? 'forest';
        return {
          destination: c.destination || fallbackOrder?.destination || '上海',
          theme,
          caption: c.caption || '云栖山海轨迹漫游',
          durationSec: Math.max(3, Math.min(6, Math.round(Number(c.durationSec) || 4))),
        };
      });

      setVideoScript({
        videoTitle: data.videoTitle || '山海云栖 · 足迹轨迹短片',
        narrationScript:
          data.narrationScript || '循着目的地主题色彩前行，串联每一次难忘抵达。',
        shareSlug: data.shareSlug || `yq-${Date.now().toString(36)}`,
        chapters: normalizedChapters,
      });
      progressRef.current = 0;
      setPlayProgress(0);
      setIsPlaying(!powerSavingMode);
    } catch (err) {
      setVideoError(err instanceof Error ? err.message : String(err));
      setVideoScript(null);
    } finally {
      setVideoLoading(false);
    }
  }, [nonCancelledOrders, isOnline, powerSavingMode]);

  const handleOpenVideoGenerator = () => {
    setVideoModalOpen(true);
    setCopiedShareUrl(false);
    void requestRouteVideoScript();
  };

  // HTML5 Canvas 路线轨迹动画渲染循环
  useEffect(() => {
    if (!videoModalOpen || !videoScript || videoLoading) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const chapters = videoScript.chapters;
    const totalMs = Math.max(
      9000,
      chapters.reduce((sum, c) => sum + c.durationSec * 1000, 0)
    );

    const canvasProj = geoMercator()
      .center([104.8, 35.8])
      .scale(535)
      .translate([canvas.width * 0.5, canvas.height * 0.48]);

    const outlinePoints = CHINA_COORDINATE_RING.map(
      (pt) => canvasProj(pt) ?? [canvas.width * 0.5, canvas.height * 0.5]
    );

    const stopPoints = chapters.map((ch) => {
      const geo = DESTINATION_WEATHER_PROFILES[ch.destination];
      const xy = geo ? canvasProj([geo.lon, geo.lat]) : null;
      return {
        ...ch,
        x: xy?.[0] ?? canvas.width * 0.5,
        y: xy?.[1] ?? canvas.height * 0.5,
        palette:
          THEME_POSTER_PALETTES[ch.theme] ?? THEME_POSTER_PALETTES.forest,
        swatch: THEME_LIBRARY[ch.theme]?.swatch ?? '#10786c',
      };
    });

    let lastTs = performance.now();
    let rafId = 0;

    const renderFrame = (nowTs: number) => {
      const dt = nowTs - lastTs;
      lastTs = nowTs;

      if (playingRef.current) {
        progressRef.current = (progressRef.current + dt / totalMs) % 1;
        setPlayProgress(progressRef.current);
      }

      const p = progressRef.current;
      const w = canvas.width;
      const h = canvas.height;

      const idxFloat = p * stopPoints.length;
      const activeIdx = Math.min(stopPoints.length - 1, Math.floor(idxFloat));
      const localT = idxFloat - activeIdx;
      const currentStop = stopPoints[activeIdx];
      const nextStop = stopPoints[Math.min(stopPoints.length - 1, activeIdx + 1)];

      // 1. 当前章节主题色渐变视觉背景
      const bgGrad = ctx.createLinearGradient(0, 0, w, h);
      bgGrad.addColorStop(0, '#0b1414');
      bgGrad.addColorStop(0.55, currentStop.palette.priDark);
      bgGrad.addColorStop(1, currentStop.palette.g1c);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // 主题色氛围光晕
      const glow = ctx.createRadialGradient(
        currentStop.x,
        currentStop.y,
        6,
        currentStop.x,
        currentStop.y,
        175
      );
      glow.addColorStop(0, `${currentStop.swatch}66`);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      // 2. 中国版图轮廓
      if (outlinePoints.length > 1) {
        ctx.beginPath();
        outlinePoints.forEach(([ox, oy], i) => {
          if (i === 0) ctx.moveTo(ox, oy);
          else ctx.lineTo(ox, oy);
        });
        ctx.closePath();
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      // 3. 绘制所有路段虚线底轨
      for (let i = 0; i < stopPoints.length - 1; i++) {
        const a = stopPoints[i];
        const b = stopPoints[i + 1];
        const cx = (a.x + b.x) / 2;
        const cy = Math.min(a.y, b.y) - 32;
        ctx.save();
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(cx, cy, b.x, b.y);
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }

      // 4. 已走过与当前激活的平滑发光移动轨迹
      for (let i = 0; i <= activeIdx && i < stopPoints.length - 1; i++) {
        const a = stopPoints[i];
        const b = stopPoints[i + 1];
        const cx = (a.x + b.x) / 2;
        const cy = Math.min(a.y, b.y) - 32;
        const segT = i < activeIdx ? 1 : Math.min(1, localT * 1.15);

        ctx.beginPath();
        const steps = 28;
        const maxSteps = Math.max(1, Math.floor(steps * segT));
        for (let s = 0; s <= maxSteps; s++) {
          const t = s / steps;
          const qx = (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * cx + t * t * b.x;
          const qy = (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * cy + t * t * b.y;
          if (s === 0) ctx.moveTo(qx, qy);
          else ctx.lineTo(qx, qy);
        }
        ctx.strokeStyle = b.swatch;
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      // 5. 移动光点（沿二次贝塞尔曲线平滑移动）
      const tMover = Math.min(1, localT * 1.15);
      const mCx = (currentStop.x + nextStop.x) / 2;
      const mCy = Math.min(currentStop.y, nextStop.y) - 32;
      const moverX =
        stopPoints.length > 1 && activeIdx < stopPoints.length - 1
          ? (1 - tMover) * (1 - tMover) * currentStop.x +
            2 * (1 - tMover) * tMover * mCx +
            tMover * tMover * nextStop.x
          : currentStop.x;
      const moverY =
        stopPoints.length > 1 && activeIdx < stopPoints.length - 1
          ? (1 - tMover) * (1 - tMover) * currentStop.y +
            2 * (1 - tMover) * tMover * mCy +
            tMover * tMover * nextStop.y
          : currentStop.y;

      // 各目的地坐标节点
      stopPoints.forEach((sp, idx) => {
        const visited = idx <= activeIdx;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, idx === activeIdx ? 6.5 : 4.5, 0, Math.PI * 2);
        ctx.fillStyle = visited ? sp.swatch : 'rgba(255,255,255,0.45)';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = idx === activeIdx ? 2 : 1;
        ctx.stroke();

        ctx.font = `700 11px ${FONT_SANS}`;
        ctx.fillStyle = visited ? '#ffffff' : 'rgba(255,255,255,0.72)';
        ctx.fillText(sp.destination, sp.x + 8, sp.y + 4);
      });

      // 移动轨迹飞行光标
      ctx.beginPath();
      ctx.arc(moverX, moverY, 8, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.35)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(moverX, moverY, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = '#fef08a';
      ctx.fill();

      // 6. 顶部标题 & 主题角标 + 底部字幕遮罩
      const shade = ctx.createLinearGradient(0, h - 108, 0, h);
      shade.addColorStop(0, 'rgba(8, 14, 14, 0)');
      shade.addColorStop(1, 'rgba(8, 14, 14, 0.9)');
      ctx.fillStyle = shade;
      ctx.fillRect(0, h - 108, w, 108);

      ctx.font = `700 12px ${FONT_SANS}`;
      ctx.fillStyle = currentStop.palette.g1a;
      ctx.fillText(
        `${videoScript.videoTitle} · 第 ${activeIdx + 1}/${stopPoints.length} 站`,
        22,
        30
      );

      ctx.font = `700 22px ${FONT_SERIF}`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(
        `${currentStop.destination} · ${currentStop.palette.themeName}主题色`,
        22,
        h - 54
      );

      ctx.font = `500 13.5px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.fillText(currentStop.caption, 22, h - 26);

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [videoModalOpen, videoScript, videoLoading]);

  const shareUrl = useMemo(() => {
    if (!videoScript || typeof window === 'undefined') return '';
    return `${window.location.origin}/?tab=profile&footprint=share&slug=${encodeURIComponent(
      videoScript.shareSlug
    )}`;
  }, [videoScript]);

  const handleCopyShareUrl = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedShareUrl(true);
      onNotify('短视频分享链接已复制，可直接分享至社交平台');
      window.setTimeout(() => setCopiedShareUrl(false), 2400);
    } catch {
      onNotify('链接已生成，请长按复制分享地址', 'warning');
    }
  };

  const handleExportRouteVideo = async () => {
    const canvas = canvasRef.current;
    if (!canvas || exportingVideo || !videoScript) return;

    const canRecord =
      typeof canvas.captureStream === 'function' &&
      typeof MediaRecorder !== 'undefined';

    if (!canRecord) {
      const link = document.createElement('a');
      link.href = canvas.toDataURL('image/png');
      link.download = `${videoScript.videoTitle}-轨迹封面.png`;
      link.click();
      onNotify('当前浏览器暂不支持录制视频流，已保存高清轨迹帧 PNG');
      return;
    }

    setExportingVideo(true);
    setIsPlaying(true);
    progressRef.current = 0;
    onNotify('正在合成路线轨迹短视频（约 5 秒）...');

    try {
      const stream = canvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(stream, { mimeType });
      } catch {
        recorder = new MediaRecorder(stream);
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
        }, 5000);
      });

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${videoScript.videoTitle.replace(/\s+/g, '_')}.webm`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      onNotify('行程路线轨迹短视频（.webm）已导出至本地');
    } catch {
      onNotify('视频合成受限，请直接复制下方短视频分享链接', 'warning');
    } finally {
      setExportingVideo(false);
    }
  };

  return (
    <section
      aria-label="度假足迹地图"
      className="bg-white dark:bg-[#131d1b] border border-[var(--line)] rounded-3xl p-4 space-y-3"
    >
      {/* 标题与操作 */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Compass className="w-4 h-4 text-[var(--pri)] shrink-0" />
            <h2 className="text-[15px] font-extrabold text-[var(--tx)]">
              度假足迹地图
            </h2>
          </div>
          <p className="text-[11px] text-[var(--tx3)] mt-0.5 tabular-nums">
            已点亮 {visitedSpots.length} 座目的地 · 共 {nonCancelledOrders.length} 段行程（支持缩放与点击查看）
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenVideoGenerator}
          disabled={nonCancelledOrders.length === 0}
          className="inline-flex items-center gap-1 px-3 py-2 rounded-full text-[11px] font-extrabold text-white shrink-0 cursor-pointer disabled:opacity-45 min-h-[44px]"
          style={{
            background: 'linear-gradient(135deg, var(--pri-d), var(--acc))',
          }}
        >
          <Film className="w-3.5 h-3.5 shrink-0" />
          <span className="whitespace-nowrap">生成行程路线轨迹视频</span>
        </button>
      </div>

      {/* 可缩放中国足迹版图 */}
      <div className="relative rounded-2xl overflow-hidden bg-[#0e1b19] border border-white/10">
        {/* 右上角缩放控制栏 */}
        <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1 bg-black/55 backdrop-blur-sm rounded-xl p-1 border border-white/15">
          <button
            type="button"
            onClick={() => handleZoom(0.35)}
            aria-label="放大足迹地图"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-white hover:bg-white/15 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleZoom(-0.35)}
            aria-label="缩小足迹地图"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-white hover:bg-white/15 cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          {zoomScale > 1 && (
            <button
              type="button"
              onClick={handleResetView}
              aria-label="重置足迹地图视角"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-amber-200 hover:bg-white/15 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div
          className="touch-none select-none cursor-grab active:cursor-grabbing"
          onPointerDown={(e) => {
            dragStateRef.current = {
              active: true,
              startX: e.clientX,
              startY: e.clientY,
              origX: panOffset.x,
              origY: panOffset.y,
              moved: false,
            };
          }}
          onPointerMove={(e) => {
            if (!dragStateRef.current.active || zoomScale <= 1) return;
            const dx = e.clientX - dragStateRef.current.startX;
            const dy = e.clientY - dragStateRef.current.startY;
            if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
              dragStateRef.current.moved = true;
            }
            setPanOffset({
              x: Math.max(-110, Math.min(110, dragStateRef.current.origX + dx)),
              y: Math.max(-75, Math.min(75, dragStateRef.current.origY + dy)),
            });
          }}
          onPointerUp={() => {
            dragStateRef.current.active = false;
          }}
          onPointerLeave={() => {
            dragStateRef.current.active = false;
          }}
        >
          <svg
            viewBox="0 0 344 210"
            className="w-full h-auto block"
            role="img"
            aria-label="个人度假历史足迹可缩放地图"
          >
            <g
              transform={`translate(${172 + panOffset.x}, ${105 + panOffset.y}) scale(${zoomScale}) translate(-172, -105)`}
            >
              {/* 版图轮廓 */}
              <path
                d={chinaOutlinePath}
                fill="#172c28"
                stroke="#365c55"
                strokeWidth={1.1 / zoomScale}
              />

              {/* 历史订单路线连线 */}
              {trajectorySegments.map((seg) => (
                <path
                  key={seg.id}
                  d={`M ${seg.x1} ${seg.y1} Q ${seg.cx} ${seg.cy} ${seg.x2} ${seg.y2}`}
                  fill="none"
                  stroke={seg.color}
                  strokeOpacity={0.62}
                  strokeWidth={1.5 / zoomScale}
                  strokeDasharray="4 3"
                />
              ))}

              {/* 目的地足迹坐标点 */}
              {visitedSpots.map((spot) => {
                const isSelected = selectedDestination === spot.destination;
                return (
                  <g
                    key={spot.destination}
                    transform={`translate(${spot.x}, ${spot.y})`}
                    className="cursor-pointer"
                    onClick={() => {
                      if (dragStateRef.current.moved) return;
                      setSelectedDestination((prev) =>
                        prev === spot.destination ? null : spot.destination
                      );
                    }}
                  >
                    <circle
                      r={(isSelected ? 13 : 10) / Math.sqrt(zoomScale)}
                      fill={spot.swatch}
                      fillOpacity={0.28}
                    />
                    <circle
                      r={(isSelected ? 6 : 4.8) / Math.sqrt(zoomScale)}
                      fill={spot.swatch}
                      stroke="#ffffff"
                      strokeWidth={1.4 / Math.sqrt(zoomScale)}
                    />
                    <text
                      y={13 / Math.sqrt(zoomScale)}
                      textAnchor="middle"
                      className="fill-white text-[8.5px] font-bold pointer-events-none"
                    >
                      {spot.destination}
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>
        </div>

        {/* 快捷目的地切换条 */}
        {visitedSpots.length > 0 && (
          <div className="px-3 py-2 bg-black/45 border-t border-white/10 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <span className="text-[10px] text-white/65 shrink-0">点击足迹：</span>
            {visitedSpots.map((spot) => {
              const active = selectedDestination === spot.destination;
              return (
                <button
                  key={spot.destination}
                  type="button"
                  onClick={() =>
                    setSelectedDestination((prev) =>
                      prev === spot.destination ? null : spot.destination
                    )
                  }
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-white text-slate-900'
                      : 'bg-white/10 text-white hover:bg-white/20'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: spot.swatch }}
                  />
                  <span>{spot.destination}</span>
                  <span className="opacity-70 tabular-nums">({spot.orders.length})</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 点击地图坐标后展示历史订单及照片抽屉 */}
      <AnimatePresence>
        {activeSpot && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18 }}
            className="rounded-2xl bg-[var(--bg)] border border-[var(--line)] p-3.5 space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--tx)]">
                  <MapPin
                    className="w-3.5 h-3.5 shrink-0"
                    style={{ color: activeSpot.swatch }}
                  />
                  <span>{activeSpot.destination}</span>
                  <span className="text-[var(--tx3)] font-semibold">·</span>
                  <span className="text-[11px] font-semibold text-[var(--tx2)]">
                    {activeSpot.regionLabel}
                  </span>
                </div>
                <div className="text-[10.5px] text-[var(--tx3)] mt-0.5 tabular-nums">
                  历史入住 {activeSpot.orders.length} 次 · 累计消费 ¥
                  {activeSpot.totalSpent.toLocaleString()}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDestination(null)}
                aria-label="关闭足迹详情"
                className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--tx2)] hover:bg-[var(--card)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              {activeSpot.orders.map((order) => {
                const verifiedCount = order.steps.filter((s) => s.verified).length;
                const photos = order.photos ?? [];
                return (
                  <div
                    key={order.id}
                    className="rounded-xl bg-[var(--card)] border border-[var(--line)] p-3 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-[var(--tx)] truncate">
                          {order.packageTitle}
                        </div>
                        <div className="flex items-center gap-2 text-[10.5px] text-[var(--tx2)] mt-0.5 tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3 shrink-0" />
                            <span>{order.checkInDate}</span>
                          </span>
                          <span>·</span>
                          <span>
                            已核销 {verifiedCount}/{order.steps.length} 项
                          </span>
                        </div>
                      </div>
                      <span className="text-xs font-extrabold text-[var(--pri-d)] tabular-nums shrink-0">
                        ¥{order.totalPrice.toLocaleString()}
                      </span>
                    </div>

                    {/* 订单旅拍照片或主题艺术封面 */}
                    {photos.length > 0 ? (
                      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-0.5">
                        {photos.map((photo) => (
                          <div
                            key={photo.id}
                            className="relative w-24 h-16 rounded-lg overflow-hidden shrink-0 border border-[var(--line)]"
                          >
                            <img
                              src={photo.dataUrl}
                              alt={photo.caption || `${order.destination}旅拍`}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                            {photo.caption && (
                              <div className="absolute inset-x-0 bottom-0 bg-black/55 px-1.5 py-0.5 text-[9px] text-white truncate">
                                {photo.caption}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="flex items-center gap-2.5 pt-0.5">
                        <div
                          className="w-20 h-12 rounded-lg overflow-hidden shrink-0"
                          data-theme={order.theme}
                        >
                          <ThemeArtwork
                            theme={order.theme}
                            compact
                            className="w-full h-full"
                          />
                        </div>
                        <div className="text-[10.5px] text-[var(--tx2)] leading-snug">
                          {order.review?.comment ||
                            `已留存 ${order.destination} 行程履约档案，可前往行程页上传旅拍照片。`}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onGoToItinerary}
              className="w-full min-h-[44px] py-2 px-3 rounded-xl bg-[var(--pri-xl)] text-[var(--pri-d)] text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Navigation className="w-3.5 h-3.5 shrink-0" />
              <span>前往行程管理查看完整订单凭证</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Gemini 行程路线轨迹视频生成器弹窗 */}
      <AnimatePresence>
        {videoModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label="行程路线轨迹视频生成"
          >
            <motion.div
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 24, opacity: 0 }}
              className="w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] rounded-t-3xl sm:rounded-3xl bg-[var(--card)] border border-[var(--line)] p-4 sm:p-6 space-y-3.5 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[var(--tx)]">
                  <Sparkles className="w-4 h-4 text-[var(--acc)] shrink-0" />
                  <span>行程路线轨迹短视频</span>
                </div>
                <button
                  type="button"
                  onClick={() => setVideoModalOpen(false)}
                  aria-label="关闭轨迹视频弹窗"
                  className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--tx2)] hover:bg-[var(--bg)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {videoLoading ? (
                <div className="py-10 flex flex-col items-center justify-center gap-2.5 text-center">
                  <Loader2 className="w-6 h-6 animate-spin text-[var(--pri)]" />
                  <div className="text-xs font-bold text-[var(--tx)]">
                    Gemini 正在绘制多目的地主题色轨迹动画脚本...
                  </div>
                  <p className="text-[11px] text-[var(--tx3)]">
                    串联历史订单坐标与产品专属主题氛围
                  </p>
                </div>
              ) : videoError ? (
                <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3.5 space-y-3">
                  <div className="flex items-start gap-2 text-xs text-amber-950 dark:text-amber-100">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{videoError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void requestRouteVideoScript()}
                    className="w-full min-h-[44px] rounded-xl text-xs font-extrabold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                    style={{ backgroundColor: 'var(--pri-d)' }}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>重试生成轨迹短视频</span>
                  </button>
                </div>
              ) : videoScript ? (
                <>
                  {/* Canvas 动画视频画布 */}
                  <div className="relative rounded-2xl overflow-hidden bg-[#0b1414] border border-[var(--line)]">
                    <canvas
                      ref={canvasRef}
                      width={640}
                      height={360}
                      className="w-full h-auto block"
                    />
                    <div className="px-3 py-2 bg-black/70 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setIsPlaying((p) => !p)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-white cursor-pointer min-h-[36px] px-2"
                      >
                        {isPlaying ? (
                          <Pause className="w-3.5 h-3.5" />
                        ) : (
                          <Play className="w-3.5 h-3.5" />
                        )}
                        <span>{isPlaying ? '暂停预览' : '继续播放'}</span>
                      </button>

                      <div className="flex-1 h-1.5 rounded-full bg-white/20 overflow-hidden">
                        <div
                          className="h-full bg-amber-300 transition-all duration-100"
                          style={{ width: `${Math.round(playProgress * 100)}%` }}
                        />
                      </div>

                      <span className="text-[10px] font-bold text-white/80 tabular-nums">
                        {Math.round(playProgress * 100)}%
                      </span>
                    </div>
                  </div>

                  {/* Gemini 旁白与分章节点 */}
                  <div className="rounded-2xl bg-[var(--bg)] p-3 space-y-2">
                    <div className="text-xs font-extrabold text-[var(--tx)]">
                      {videoScript.videoTitle}
                    </div>
                    <p className="text-[11px] text-[var(--tx2)] leading-relaxed">
                      {videoScript.narrationScript}
                    </p>
                    <div className="flex items-center gap-1.5 flex-wrap pt-1 text-[10.5px] text-[var(--tx3)]">
                      {videoScript.chapters.map((ch, idx) => (
                        <span key={`${ch.destination}-${idx}`} className="inline-flex items-center gap-1">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{
                              backgroundColor:
                                THEME_LIBRARY[ch.theme]?.swatch ?? '#10786c',
                            }}
                          />
                          <span className="font-bold text-[var(--tx)]">
                            {ch.destination}
                          </span>
                          {idx < videoScript.chapters.length - 1 && (
                            <span className="mx-0.5 text-[var(--tx3)]">→</span>
                          )}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* 社交分享短视频链接 & 导出 */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 rounded-xl bg-[var(--bg)] border border-[var(--line)] px-3 py-2">
                      <Link2 className="w-3.5 h-3.5 text-[var(--pri)] shrink-0" />
                      <span className="text-[11px] text-[var(--tx2)] truncate flex-1 select-all">
                        {shareUrl}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyShareUrl}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--pri-xl)] text-[var(--pri-d)] text-[10.5px] font-extrabold shrink-0 cursor-pointer"
                      >
                        {copiedShareUrl ? (
                          <>
                            <Check className="w-3 h-3" />
                            <span>已复制</span>
                          </>
                        ) : (
                          <span>复制链接</span>
                        )}
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={exportingVideo}
                      onClick={() => void handleExportRouteVideo()}
                      className="w-full min-h-[44px] py-2.5 px-4 rounded-xl text-xs font-extrabold text-white flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                      style={{
                        background:
                          'linear-gradient(135deg, var(--pri-d), var(--acc))',
                      }}
                    >
                      {exportingVideo ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Download className="w-4 h-4" />
                      )}
                      <span>
                        {exportingVideo
                          ? '正在录制导出轨迹短视频...'
                          : '保存轨迹短视频 (.webm)'}
                      </span>
                    </button>
                  </div>
                </>
              ) : null}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};
