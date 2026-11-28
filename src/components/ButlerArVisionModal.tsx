import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Compass,
  Crosshair,
  Eye,
  Layers,
  MapPin,
  Maximize2,
  Minimize2,
  Navigation,
  QrCode,
  Radio,
  RotateCcw,
  Sparkles,
  Sun,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { BookingOrder, ButlerProfile, ButlerServiceRequest, ItineraryStep, PackageItem } from '../types/resort';
import {
  playArHudActivateSound,
  playArShutterSound,
  triggerHapticFeedback,
} from '../utils/haptics';
import { APPLE_SPRING_SNAPPY } from '../utils/motionPrimitives';

export type ArLayerFilter = 'all' | 'verification' | 'shuttle' | 'weather';
export type ArVisionMode = 'rgb' | 'night' | 'thermal';

interface ArSpatialPoi {
  id: string;
  category: 'verification' | 'lodge' | 'shuttle' | 'weather';
  title: string;
  subtitle: string;
  bearing: number; // 0 - 360 degrees
  distanceMeters: number;
  elevationAngle: number; // degrees -10 to +10
  statusTag: string;
  statusClass: string;
  dataPoints: Array<{ label: string; value: string }>;
  step?: ItineraryStep;
}

interface ButlerArVisionModalProps {
  isOpen: boolean;
  onClose: () => void;
  butler: ButlerProfile;
  order: BookingOrder | null;
  pkg?: PackageItem | null;
  butlerRequests?: ButlerServiceRequest[];
  powerSavingMode?: boolean;
  onToggleStepVerified?: (orderId: string, stepId: string) => void;
  onOpenQrModal?: (order: BookingOrder) => void;
  onNotify?: (msg: string, tone?: 'default' | 'warning') => void;
}

export const ButlerArVisionModal: React.FC<ButlerArVisionModalProps> = ({
  isOpen,
  onClose,
  butler,
  order,
  pkg,
  butlerRequests = [],
  powerSavingMode = false,
  onToggleStepVerified,
  onOpenQrModal,
  onNotify,
}) => {
  const [currentBearing, setCurrentBearing] = useState<number>(120);
  const [activeFilter, setActiveFilter] = useState<ArLayerFilter>('all');
  const [visionMode, setVisionMode] = useState<ArVisionMode>('rgb');
  const [selectedPoiId, setSelectedPoiId] = useState<string | null>(null);
  const [isShutterFlashing, setIsShutterFlashing] = useState(false);
  const [capturedSnapshot, setCapturedSnapshot] = useState<{
    time: string;
    bearing: number;
    destination: string;
    temperature: string;
    poiTitle: string;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const startBearingRef = useRef(120);

  // 播放启动音频
  useEffect(() => {
    if (isOpen) {
      playArHudActivateSound({ muted: powerSavingMode });
      triggerHapticFeedback('verify', !powerSavingMode);
    }
  }, [isOpen, powerSavingMode]);

  // 解析待核销或下一个体验步骤
  const nextPendingStep = useMemo(() => {
    if (!order?.steps || order.steps.length === 0) return null;
    return (
      order.steps.find((s) => !s.verified) ??
      order.steps[0] ??
      null
    );
  }, [order]);

  const destinationName =
    order?.destination ?? pkg?.destination ?? '云栖莫干山';

  // 构造空间 3D POI 锚点
  const spatialPois: ArSpatialPoi[] = useMemo(() => {
    const list: ArSpatialPoi[] = [];

    // 1. 待核销行程体验点
    if (nextPendingStep) {
      list.push({
        id: `poi-step-${nextPendingStep.id}`,
        category: 'verification',
        title: nextPendingStep.title,
        subtitle: `${nextPendingStep.merchant} · ${nextPendingStep.location}`,
        bearing: 135,
        distanceMeters: 380,
        elevationAngle: 2.4,
        statusTag: nextPendingStep.verified ? '已核销体验' : '待核销体验',
        statusClass: nextPendingStep.verified
          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
          : 'bg-amber-500/20 text-amber-300 border-amber-400/40',
        dataPoints: [
          { label: '预订时段', value: `${nextPendingStep.day} ${nextPendingStep.time}` },
          { label: '步程测算', value: '约 5 分钟 (平缓石阶)' },
          { label: '核销凭证', value: nextPendingStep.code || order?.qrPassCode || 'YQ-8829' },
        ],
        step: nextPendingStep,
      });
    }

    // 2. 宿集主楼行政大堂 / 管家礼宾站
    list.push({
      id: 'poi-lodge-base',
      category: 'lodge',
      title: butler.station || `${destinationName}主楼管家站`,
      subtitle: `主理管家 · ${butler.name} 礼宾值守中`,
      bearing: 220,
      distanceMeters: 120,
      elevationAngle: -1.2,
      statusTag: '24h 管家礼宾',
      statusClass: 'bg-teal-500/20 text-teal-300 border-teal-400/40',
      dataPoints: [
        { label: '示例状态', value: '迎宾香茗备妥 · 行李直送就绪（模拟）' },
        { label: '极速响应', value: `${butler.responseMinutes || 2} 分钟内响应` },
        { label: '专属管家', value: butler.name },
      ],
    });

    // 3. 智能接驳专车动态雷达
    const shuttleRequest = butlerRequests.find((r) => r.category === 'shuttle');
    list.push({
      id: 'poi-shuttle-tracker',
      category: 'shuttle',
      title: '云栖定制智能专车（示例车辆）',
      subtitle: shuttleRequest
        ? `本地演示请求：${shuttleRequest.title}`
        : 'VIP 接送机 / 码头接驳服务流程示例',
      bearing: 45,
      distanceMeters: 850,
      elevationAngle: -3.5,
      statusTag: '模拟运行状态',
      statusClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/40',
      dataPoints: [
        { label: '示例抵达', value: '示例：约 4 分钟到达主入口' },
        { label: '示例车况', value: '车载座舱 22°C · 纯电绿牌' },
        { label: '示例服务', value: '礼宾司机已就位（模拟）' },
      ],
    });

    // 4. 局地微气象侦测站
    list.push({
      id: 'poi-weather-station',
      category: 'weather',
      title: `${destinationName}微气象点位（演示）#02`,
      subtitle: '示例环境读数 · 未连接实时气象接口',
      bearing: 315,
      distanceMeters: 560,
      elevationAngle: 4.8,
      statusTag: '示例数据',
      statusClass: 'bg-sky-500/20 text-sky-300 border-sky-400/40',
      dataPoints: [
        { label: '示例温湿', value: '21.4°C · 相对湿度 64%' },
        { label: '示例风向', value: '东南风 3 级 (3.6 m/s)' },
        { label: '示例体感', value: '舒适 · 紫外线 UV 3 (模拟)' },
      ],
    });

    return list;
  }, [nextPendingStep, butler, destinationName, butlerRequests, order]);

  // 根据当前图层过滤
  const filteredPois = useMemo(() => {
    if (activeFilter === 'all') return spatialPois;
    return spatialPois.filter((p) => p.category === activeFilter);
  }, [spatialPois, activeFilter]);

  // 360° 水平拖动/滑动视口处理
  const handlePointerDown = (e: React.PointerEvent) => {
    isDraggingRef.current = true;
    dragStartXRef.current = e.clientX;
    startBearingRef.current = currentBearing;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDraggingRef.current) return;
    const deltaX = e.clientX - dragStartXRef.current;
    // 每移动 3 像素对应 1 度航向角
    const deltaBearing = -(deltaX / 3.2);
    let nextBearing = (startBearingRef.current + deltaBearing) % 360;
    if (nextBearing < 0) nextBearing += 360;
    setCurrentBearing(Math.round(nextBearing));
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    isDraggingRef.current = false;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  // 归零校准航向
  const handleRecalibrate = () => {
    triggerHapticFeedback('tap', !powerSavingMode);
    setCurrentBearing(0);
    onNotify?.('演示方位已重置为正北；未调用设备陀螺仪。');
  };

  // 快速旋转瞄准某 POI
  const handleJumpToPoi = (poi: ArSpatialPoi) => {
    triggerHapticFeedback('tap', !powerSavingMode);
    setCurrentBearing(poi.bearing);
    setSelectedPoiId(poi.id);
  };

  // 拍照快门截屏
  const handleTakeShutter = () => {
    playArShutterSound({ muted: powerSavingMode });
    triggerHapticFeedback('verify', !powerSavingMode);
    setIsShutterFlashing(true);
    window.setTimeout(() => setIsShutterFlashing(false), 380);

    const targetPoi =
      spatialPois.find((p) => Math.abs(((p.bearing - currentBearing + 540) % 360) - 180) <= 25) ??
      spatialPois[0];

    const snapshot = {
      time: new Date().toLocaleTimeString('zh-CN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
      bearing: currentBearing,
      destination: destinationName,
      temperature: '21.4°C · 东南风 3级',
      poiTitle: targetPoi ? targetPoi.title : `${destinationName}实景全景`,
    };

    setCapturedSnapshot(snapshot);
    onNotify?.('已生成本地 AR 场景示意卡；不读取设备相机、GPS 或实时气象。');
  };

  // 罗盘刻度数字生成
  const compassTicks = useMemo(() => {
    const ticks: Array<{ deg: number; label?: string; isCardinal?: boolean }> = [];
    for (let deg = 0; deg < 360; deg += 15) {
      let label: string | undefined;
      let isCardinal = false;
      if (deg === 0) {
        label = 'N 正北';
        isCardinal = true;
      } else if (deg === 45) {
        label = 'NE 东北';
      } else if (deg === 90) {
        label = 'E 正东';
        isCardinal = true;
      } else if (deg === 135) {
        label = 'SE 东南';
      } else if (deg === 180) {
        label = 'S 正南';
        isCardinal = true;
      } else if (deg === 225) {
        label = 'SW 西南';
      } else if (deg === 270) {
        label = 'W 正西';
        isCardinal = true;
      } else if (deg === 315) {
        label = 'NW 西北';
      }
      ticks.push({ deg, label, isCardinal });
    }
    return ticks;
  }, []);

  // 航向文本描述
  const getBearingDirectionText = (deg: number) => {
    if (deg >= 337.5 || deg < 22.5) return 'N (正北)';
    if (deg >= 22.5 && deg < 67.5) return 'NE (东北)';
    if (deg >= 67.5 && deg < 112.5) return 'E (正东)';
    if (deg >= 112.5 && deg < 157.5) return 'SE (东南)';
    if (deg >= 157.5 && deg < 202.5) return 'S (正南)';
    if (deg >= 202.5 && deg < 247.5) return 'SW (西南)';
    if (deg >= 247.5 && deg < 292.5) return 'W (正西)';
    return 'NW (西北)';
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        role="dialog"
        aria-label="智能管家 AR 空间实景透视视界"
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.94 }}
        transition={APPLE_SPRING_SNAPPY}
        className="fixed inset-0 z-[120] bg-slate-950 text-white select-none overflow-hidden flex flex-col font-sans"
      >
        {/* 快门全屏闪光特效 */}
        {isShutterFlashing && (
          <div className="absolute inset-0 bg-white z-50 pointer-events-none animate-ping" />
        )}

        {/* 增强视觉滤镜层 */}
        <div
          className={`absolute inset-0 pointer-events-none transition-all duration-500 z-10 ${
            visionMode === 'night'
              ? 'mix-blend-color-dodge bg-emerald-950/40 shadow-[inset_0_0_120px_rgba(16,185,129,0.35)]'
              : visionMode === 'thermal'
              ? 'mix-blend-color-burn bg-violet-950/40 shadow-[inset_0_0_140px_rgba(244,63,94,0.35)]'
              : ''
          }`}
        />

        {/* 360° 交互式 AR 全景实景画卷底图 */}
        <div
          ref={containerRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="relative flex-1 w-full h-full cursor-grab active:cursor-grabbing overflow-hidden touch-none"
          style={{ touchAction: 'none' }}
        >
          {/* 拟真度假区实景全景透视背景 */}
          <div
            className="absolute inset-0 w-[400%] h-full pointer-events-none transition-transform duration-75 will-change-transform"
            style={{
              transform: `translateX(-${(currentBearing / 360) * 50}%)`,
              background:
                visionMode === 'night'
                  ? 'radial-gradient(circle at 50% 40%, #064e3b 0%, #022c22 45%, #02120d 100%)'
                  : visionMode === 'thermal'
                  ? 'radial-gradient(circle at 50% 40%, #701a75 0%, #312e81 45%, #09090b 100%)'
                  : 'radial-gradient(circle at 50% 35%, #164e63 0%, #0f172a 50%, #020617 100%)',
            }}
          >
            {/* 拟真山峦海岸天际线轮廓与景深层 */}
            <svg
              className="absolute bottom-0 w-full h-72 opacity-35"
              viewBox="0 0 1600 300"
              preserveAspectRatio="none"
            >
              <path
                d="M0,220 Q200,90 400,180 T800,140 T1200,190 T1600,130 L1600,300 L0,300 Z"
                fill="currentColor"
                className={
                  visionMode === 'night'
                    ? 'text-emerald-800'
                    : visionMode === 'thermal'
                    ? 'text-fuchsia-800'
                    : 'text-teal-900'
                }
              />
              <path
                d="M0,250 Q280,160 560,230 T1120,200 T1600,240 L1600,300 L0,300 Z"
                fill="currentColor"
                className={
                  visionMode === 'night'
                    ? 'text-emerald-950'
                    : visionMode === 'thermal'
                    ? 'text-purple-950'
                    : 'text-slate-900'
                }
              />
            </svg>

            {/* LiDAR 空间立体网格点阵 */}
            {!powerSavingMode && (
              <div
                className="absolute inset-0 opacity-25"
                style={{
                  backgroundImage:
                    'radial-gradient(rgba(34, 211, 238, 0.6) 1px, transparent 1px)',
                  backgroundSize: '36px 36px',
                }}
              />
            )}
          </div>

          {/* AR HUD 视界四角取景器瞄准框 */}
          <div className="absolute inset-4 sm:inset-8 pointer-events-none z-20 flex flex-col justify-between">
            <div className="flex justify-between items-start">
              <div className="w-8 h-8 border-t-2 border-l-2 border-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.7)]" />
              <div className="w-8 h-8 border-t-2 border-r-2 border-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.7)]" />
            </div>
            <div className="flex justify-between items-end">
              <div className="w-8 h-8 border-b-2 border-l-2 border-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.7)]" />
              <div className="w-8 h-8 border-b-2 border-r-2 border-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.7)]" />
            </div>
          </div>

          {/* 中心 AR 准星与姿态指示线 */}
          <div className="absolute inset-0 pointer-events-none z-20 flex items-center justify-center">
            <div className="relative flex items-center justify-center">
              {/* 外圈扫描微波 */}
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 18, repeat: Infinity, ease: 'linear' }}
                className="w-40 h-40 rounded-full border border-cyan-400/25 border-dashed"
              />
              <div className="absolute w-24 h-24 rounded-full border border-cyan-400/40" />
              <Crosshair className="w-8 h-8 text-cyan-300 drop-shadow-[0_0_8px_rgba(34,211,238,0.8)]" />
              <div className="absolute -bottom-7 px-2 py-0.5 rounded bg-black/60 border border-cyan-400/40 text-[9.5px] font-mono font-bold text-cyan-300 tracking-wider">
                [ AR TARGET SCAN ]
              </div>
            </div>
          </div>

          {/* 360° 空间 POI 锚点 (在全景视野中依航向角动态定位) */}
          <div className="absolute inset-0 pointer-events-none z-30">
            {filteredPois.map((poi) => {
              // 计算当前 POI 相对屏幕中心的水平偏角 (-180° 到 +180°)
              let offsetDeg = ((poi.bearing - currentBearing + 540) % 360) - 180;
              // 视野范围约 ±58°
              const inView = Math.abs(offsetDeg) <= 60;
              if (!inView) return null;

              // 屏幕横向位置 (50% 为准星中心)
              const screenPercent = 50 + (offsetDeg / 60) * 44;
              // 仰角纵向位置 (50% 为水平视平线)
              const screenVerticalPercent = 50 - poi.elevationAngle * 4;

              const isTargetLocked = Math.abs(offsetDeg) <= 12;
              const isSelected = selectedPoiId === poi.id;

              return (
                <div
                  key={poi.id}
                  style={{
                    left: `${screenPercent}%`,
                    top: `${screenVerticalPercent}%`,
                    transform: 'translate(-50%, -50%)',
                  }}
                  className="absolute pointer-events-auto transition-transform duration-100 flex flex-col items-center"
                >
                  {/* 垂直引线与测距光束 */}
                  <div className="w-[1.5px] h-12 bg-gradient-to-t from-cyan-400 to-transparent shadow-[0_0_6px_rgba(34,211,238,0.8)]" />

                  {/* 空间定锚交互卡片 */}
                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      handleJumpToPoi(poi);
                    }}
                    className={`cursor-pointer rounded-2xl p-3 border transition-all duration-200 backdrop-blur-md max-w-[270px] shadow-2xl text-left ${
                      isTargetLocked || isSelected
                        ? 'bg-slate-900/95 border-cyan-300 shadow-[0_0_24px_rgba(34,211,238,0.45)] scale-105'
                        : 'bg-slate-900/80 border-cyan-500/35 hover:border-cyan-400'
                    }`}
                  >
                    {/* 头部状态与测距 */}
                    <div className="flex items-center justify-between gap-1.5 mb-1.5">
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[9px] font-extrabold border ${poi.statusClass}`}
                      >
                        {poi.statusTag}
                      </span>
                      <span className="text-[10px] font-mono font-bold text-cyan-300 tabular-nums flex items-center gap-1">
                        <Navigation className="w-3 h-3 text-cyan-400" />
                        {poi.distanceMeters}m · {poi.bearing}°
                      </span>
                    </div>

                    {/* 标题与副标题 */}
                    <h3 className="text-[13px] font-extrabold text-white leading-snug truncate">
                      {poi.title}
                    </h3>
                    <p className="text-[10.5px] text-slate-300 line-clamp-1 mt-0.5">
                      {poi.subtitle}
                    </p>

                    {/* 核心指标列表 */}
                    <div className="mt-2 pt-2 border-t border-white/10 space-y-1">
                      {poi.dataPoints.map((dp, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between text-[9.5px]"
                        >
                          <span className="text-slate-400">{dp.label}</span>
                          <span className="font-semibold text-slate-200 tabular-nums">
                            {dp.value}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* 待核销行程的实景快捷核销操作 */}
                    {poi.step && order && (
                      <div className="mt-2.5 pt-2 border-t border-white/10 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenQrModal?.(order);
                          }}
                          className="flex-1 min-h-[30px] px-2 py-1 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-400/40 text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                        >
                          <QrCode className="w-3 h-3 shrink-0" />
                          <span>出示凭证</span>
                        </button>
                        {onToggleStepVerified && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              triggerHapticFeedback('verify', !powerSavingMode);
                              onToggleStepVerified(order.id, poi.step!.id);
                              onNotify?.(
                                poi.step!.verified
                                  ? '已撤销该节点核销状态'
                                  : `已完成「${poi.step!.title}」实景核销验证！`
                              );
                            }}
                            className={`min-h-[30px] px-2.5 py-1 rounded-xl text-[10px] font-extrabold flex items-center justify-center gap-1 cursor-pointer border transition-colors ${
                              poi.step.verified
                                ? 'bg-slate-700/60 text-slate-300 border-white/20'
                                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black border-emerald-300'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>{poi.step.verified ? '已核销' : '本地演示核销'}</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* 底部横向拖动滑动手势提示 */}
          <div className="absolute bottom-20 inset-x-0 pointer-events-none z-20 flex justify-center">
            <span className="px-3 py-1 rounded-full bg-black/60 backdrop-blur-md border border-cyan-400/30 text-[10.5px] font-medium text-cyan-200 flex items-center gap-1.5 shadow-lg">
              <Compass className="w-3.5 h-3.5 text-cyan-400 animate-spin" />
              <span>左右拖动屏幕即可 360° 环顾空间实景与锚点</span>
            </span>
          </div>
        </div>

        {/* 顶部 AR 遥测仪表栏 (透明浮层) */}
        <header className="absolute top-0 inset-x-0 z-40 bg-gradient-to-b from-slate-950/90 via-slate-950/60 to-transparent p-3 sm:p-4 space-y-2 pointer-events-auto">
          <div className="flex items-center justify-between gap-3">
            {/* 左侧管家状态与场景信息 */}
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-cyan-500/20 border border-cyan-400/50 flex items-center justify-center text-cyan-300 shrink-0 shadow-[0_0_12px_rgba(34,211,238,0.5)]">
                <Eye className="w-4 h-4 animate-pulse" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[13px] font-extrabold text-white truncate">
                    {butler.name} · AR 空间视界
                  </span>
                  <span className="px-1.5 py-0.2 rounded bg-cyan-400/20 border border-cyan-300/40 text-[9px] font-mono font-bold text-cyan-300">
                    HUD 2.4
                  </span>
                </div>
                <p className="text-[10px] text-slate-300 font-mono truncate mt-0.5">
                  场景：{destinationName} · 空间交互示意
                </p>
              </div>
            </div>

            {/* 右侧退出按钮 */}
            <button
              type="button"
              onClick={() => {
                triggerHapticFeedback('tap', !powerSavingMode);
                onClose();
              }}
              aria-label="退出 AR 视界"
              className="w-8 h-8 rounded-full bg-slate-900/80 border border-white/20 hover:border-white/40 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="mx-1 rounded-lg border border-cyan-300/25 bg-slate-950/55 px-2.5 py-1.5 text-[9px] leading-relaxed text-cyan-100/90">
            本地交互演示 · 不使用真实相机、定位、天气或车队数据；方位与遥测均为示例值。
          </p>

          {/* 360° 电子罗盘横向刻度标尺 */}
          <div className="relative w-full overflow-hidden py-1">
            <div className="flex items-center justify-center">
              {/* 中心罗盘读数 */}
              <div className="px-3 py-1 rounded-xl bg-black/70 border border-cyan-400/40 backdrop-blur-md flex items-center gap-2 text-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.3)]">
                <Compass className="w-3.5 h-3.5 text-cyan-400" />
                <span className="text-[12px] font-mono font-black tabular-nums tracking-wider">
                  {currentBearing.toString().padStart(3, '0')}°
                </span>
                <span className="text-[10.5px] font-bold text-slate-200">
                  {getBearingDirectionText(currentBearing)}
                </span>
              </div>
            </div>

            {/* 动态滚动的刻度标尺 */}
            <div className="relative h-6 mt-1.5 overflow-hidden flex items-center justify-center">
              <div className="absolute top-0 bottom-0 w-0.5 bg-cyan-300 z-10 shadow-[0_0_6px_rgba(34,211,238,1)]" />
              <div
                className="flex items-center gap-5 whitespace-nowrap will-change-transform transition-transform duration-75"
                style={{
                  transform: `translateX(${(180 - currentBearing) * 5.2}px)`,
                }}
              >
                {compassTicks.map((t) => (
                  <div
                    key={t.deg}
                    className="flex flex-col items-center justify-center shrink-0 w-8"
                  >
                    <span
                      className={`h-2.5 w-0.5 ${
                        t.isCardinal
                          ? 'bg-cyan-300 h-3.5 w-1 shadow-[0_0_4px_rgba(34,211,238,0.8)]'
                          : 'bg-slate-500'
                      }`}
                    />
                    <span
                      className={`text-[8px] font-mono font-bold mt-0.5 ${
                        t.isCardinal ? 'text-cyan-300 font-extrabold' : 'text-slate-400'
                      }`}
                    >
                      {t.label || t.deg}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </header>

        {/* 底部功能控制底栏 */}
        <footer className="absolute bottom-0 inset-x-0 z-40 bg-gradient-to-t from-slate-950/95 via-slate-950/70 to-transparent p-3 sm:p-4 space-y-3 pointer-events-auto">
          {/* 空间图层过滤选择器 */}
          <div className="flex items-center justify-center gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'all', label: `全部实景 (${spatialPois.length})` },
                {
                  id: 'verification',
                  label: `待核销体验 (${
                    spatialPois.filter((p) => p.category === 'verification').length
                  })`,
                },
                {
                  id: 'shuttle',
                  label: `接驳动线 (${
                    spatialPois.filter((p) => p.category === 'shuttle').length
                  })`,
                },
                {
                  id: 'weather',
                  label: `气象风场 (${
                    spatialPois.filter((p) => p.category === 'weather').length
                  })`,
                },
              ] as const
            ).map((filter) => {
              const active = activeFilter === filter.id;
              return (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => {
                    triggerHapticFeedback('tap', !powerSavingMode);
                    setActiveFilter(filter.id);
                  }}
                  className={`min-h-[30px] px-2.5 py-1 rounded-xl text-[10.5px] font-extrabold whitespace-nowrap cursor-pointer border transition-colors ${
                    active
                      ? 'bg-cyan-400 text-slate-950 border-cyan-300 font-black shadow-[0_0_12px_rgba(34,211,238,0.5)]'
                      : 'bg-slate-900/80 text-slate-300 border-white/15 hover:border-white/30'
                  }`}
                >
                  {filter.label}
                </button>
              );
            })}
          </div>

          {/* 核心控制栏：滤镜模式 / 归零校准 / AR 快门拍照 */}
          <div className="flex items-center justify-between gap-3 max-w-md mx-auto">
            {/* 视觉模式切换 (全彩 / 微光夜视 / 热力矩阵) */}
            <div className="flex items-center gap-1 p-0.5 rounded-xl bg-slate-900/80 border border-white/15">
              <button
                type="button"
                onClick={() => {
                  triggerHapticFeedback('tap', !powerSavingMode);
                  setVisionMode('rgb');
                }}
                className={`min-h-[32px] px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition-colors ${
                  visionMode === 'rgb'
                    ? 'bg-cyan-500/30 text-cyan-200 border border-cyan-400/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                自然实景
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHapticFeedback('tap', !powerSavingMode);
                  setVisionMode('night');
                }}
                className={`min-h-[32px] px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition-colors ${
                  visionMode === 'night'
                    ? 'bg-emerald-500/30 text-emerald-200 border border-emerald-400/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                微光夜视
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHapticFeedback('tap', !powerSavingMode);
                  setVisionMode('thermal');
                }}
                className={`min-h-[32px] px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition-colors ${
                  visionMode === 'thermal'
                    ? 'bg-fuchsia-500/30 text-fuchsia-200 border border-fuchsia-400/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                空间点云
              </button>
            </div>

            {/* 姿态归零校准 */}
            <button
              type="button"
              onClick={handleRecalibrate}
              title="演示方位重置为正北"
              className="min-h-[36px] px-2.5 py-1 rounded-xl bg-slate-900/80 border border-white/15 text-slate-300 hover:text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
              <span>正北归零</span>
            </button>

            {/* AR 快门定格按钮 */}
            <button
              type="button"
              onClick={handleTakeShutter}
              aria-label="生成 AR 场景示意卡"
              className="w-12 h-12 rounded-full bg-gradient-to-tr from-cyan-400 to-teal-300 text-slate-950 flex items-center justify-center font-bold shadow-[0_0_20px_rgba(34,211,238,0.7)] hover:scale-105 active:scale-95 cursor-pointer transition-transform shrink-0"
            >
              <Camera className="w-5 h-5 stroke-[2.5]" />
            </button>
          </div>
        </footer>

        {/* 拍摄定格的记忆卡片弹窗 */}
        <AnimatePresence>
          {capturedSnapshot && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="fixed inset-x-4 top-20 max-w-sm mx-auto z-50 rounded-2xl bg-slate-900/95 border border-cyan-400/50 p-4 shadow-2xl backdrop-blur-xl text-white space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-cyan-300">
                    <Camera className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-[13px] font-extrabold text-white">
                      AR 场景示意卡已生成
                    </h4>
                    <p className="text-[10px] text-slate-300 font-mono">
                      {capturedSnapshot.time} · {capturedSnapshot.destination}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCapturedSnapshot(null)}
                  className="w-6 h-6 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="rounded-xl bg-slate-950/80 border border-white/10 p-2.5 space-y-1.5 text-[10.5px]">
                <div className="flex items-center justify-between text-slate-300">
                  <span>对准目标：</span>
                  <span className="font-extrabold text-cyan-300 truncate max-w-[180px]">
                    {capturedSnapshot.poiTitle}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-300 font-mono">
                  <span>方位刻度：</span>
                  <span className="font-bold">{capturedSnapshot.bearing}°</span>
                </div>
                <div className="flex items-center justify-between text-slate-300">
                  <span>天气示例：</span>
                  <span className="font-bold text-slate-200">
                    {capturedSnapshot.temperature}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    triggerHapticFeedback('save', !powerSavingMode);
                    setCapturedSnapshot(null);
                    onNotify?.('本地 AR 场景示意卡已关闭；未保存照片、定位或实时气象数据。');
                  }}
                  className="flex-1 min-h-[34px] rounded-xl bg-cyan-400 text-slate-950 font-black text-[11px] flex items-center justify-center gap-1 cursor-pointer hover:bg-cyan-300 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>关闭示意卡</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </AnimatePresence>
  );
};
