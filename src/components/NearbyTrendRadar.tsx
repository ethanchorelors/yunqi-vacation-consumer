import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { scaleLinear, scaleSqrt } from 'd3';
import {
  ChevronRight,
  Crosshair,
  LocateFixed,
  Navigation,
} from 'lucide-react';
import { THEME_LIBRARY } from '../data/resortData';
import {
  buildNearbyHotspots,
  LocationAnchor,
  NearbyRadarHotspot,
  PRESET_LOCATION_ANCHORS,
} from '../utils/geoRadar';

interface NearbyTrendRadarProps {
  savedPackageIds: string[];
  clickBoosts: Record<string, number>;
  onOpenDestinationTopic: (destinationName: string) => void;
}

type GeoState =
  | { status: 'locating' }
  | { status: 'gps_active'; lat: number; lon: number }
  | { status: 'gps_out_of_range'; lat: number; lon: number }
  | { status: 'fallback'; reason: string };

const CX = 170;
const CY = 132;
const MAX_R = 92;
const RADIUS_KM = 500;

const RING_MARKS = [
  { km: 150, r: 34 },
  { km: 350, r: 64 },
  { km: 500, r: MAX_R },
];

export const NearbyTrendRadar: React.FC<NearbyTrendRadarProps> = ({
  savedPackageIds,
  clickBoosts,
  onOpenDestinationTopic,
}) => {
  const [selectedAnchor, setSelectedAnchor] = useState<LocationAnchor>(
    PRESET_LOCATION_ANCHORS[0]
  );
  const [geoState, setGeoState] = useState<GeoState>({ status: 'locating' });
  const [focusedDestId, setFocusedDestId] = useState<string | null>(null);

  const radiusScale = useMemo(
    () => scaleLinear().domain([0, RADIUS_KM]).range([20, MAX_R]).clamp(true),
    []
  );
  const haloScale = useMemo(
    () => scaleSqrt().domain([50, 100]).range([15, 27]).clamp(true),
    []
  );

  const requestGeoLocation = useCallback(
    (manualTrigger = false) => {
      if (
        typeof navigator === 'undefined' ||
        !('geolocation' in navigator)
      ) {
        setGeoState({
          status: 'fallback',
          reason: '当前浏览器不支持定位，已展示示范热点半径',
        });
        return;
      }

      if (manualTrigger) {
        setGeoState({ status: 'locating' });
      }

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude } = pos.coords;
          const nearby = buildNearbyHotspots(
            latitude,
            longitude,
            savedPackageIds,
            clickBoosts,
            RADIUS_KM
          );

          if (nearby.length > 0) {
            setGeoState({
              status: 'gps_active',
              lat: latitude,
              lon: longitude,
            });
            setSelectedAnchor({
              id: 'gps',
              name: '当前位置',
              label: `实时定位 (${latitude.toFixed(2)}°N, ${longitude.toFixed(2)}°E)`,
              lat: latitude,
              lon: longitude,
              source: 'gps',
            });
          } else {
            setGeoState({
              status: 'gps_out_of_range',
              lat: latitude,
              lon: longitude,
            });
            setSelectedAnchor((prev) =>
              prev.source === 'gps' ? PRESET_LOCATION_ANCHORS[0] : prev
            );
          }
        },
        () => {
          setGeoState({
            status: 'fallback',
            reason: '未获定位授权，已按默认区域展示 500km 热门分布',
          });
        },
        {
          enableHighAccuracy: false,
          timeout: 4500,
          maximumAge: 300000,
        }
      );
    },
    [savedPackageIds, clickBoosts]
  );

  useEffect(() => {
    requestGeoLocation(false);
    // Run initial geolocation probe once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hotspots = useMemo(
    () =>
      buildNearbyHotspots(
        selectedAnchor.lat,
        selectedAnchor.lon,
        savedPackageIds,
        clickBoosts,
        RADIUS_KM
      ),
    [selectedAnchor, savedPackageIds, clickBoosts]
  );

  const radarPoints = useMemo(() => {
    return hotspots.map((spot) => {
      const r =
        spot.distanceKm <= 12
          ? 20
          : radiusScale(spot.distanceKm);
      const angleRad = ((spot.bearingDeg - 90) * Math.PI) / 180;
      const x = CX + r * Math.cos(angleRad);
      const y = CY + r * Math.sin(angleRad);
      const haloR = haloScale(spot.heatScore);
      const swatch = THEME_LIBRARY[spot.theme].swatch;

      // 智能调整文字标签象限，防止靠近圆周或边缘时被截断
      const onRight = x >= CX - 4;
      const onBottom = y >= CY;
      const labelDx = onRight ? 11 : -11;
      const labelDy = onBottom ? 14 : -10;
      const textAnchor: 'start' | 'end' = onRight ? 'start' : 'end';

      return {
        spot,
        x,
        y,
        haloR,
        swatch,
        labelDx,
        labelDy,
        textAnchor,
      };
    });
  }, [hotspots, radiusScale, haloScale]);

  const activeSpot: NearbyRadarHotspot | undefined = useMemo(() => {
    if (focusedDestId) {
      return hotspots.find((h) => h.destination.id === focusedDestId) ?? hotspots[0];
    }
    return hotspots[0];
  }, [focusedDestId, hotspots]);

  const sweepPolygonPoints = useMemo(() => {
    if (!activeSpot) return null;
    const baseAngle = activeSpot.bearingDeg - 90;
    const a1 = ((baseAngle - 20) * Math.PI) / 180;
    const a2 = ((baseAngle + 20) * Math.PI) / 180;
    const x1 = CX + MAX_R * Math.cos(a1);
    const y1 = CY + MAX_R * Math.sin(a1);
    const x2 = CX + MAX_R * Math.cos(a2);
    const y2 = CY + MAX_R * Math.sin(a2);
    return `${CX},${CY} ${x1.toFixed(1)},${y1.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`;
  }, [activeSpot]);

  return (
    <div
      aria-label="附近 500 公里度假热点雷达图"
      className="rounded-3xl bg-white border border-[var(--line)] p-4 space-y-3"
    >
      {/* 头部标题与实时定位触发 */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[14px] font-extrabold text-[var(--tx)]">
            <Crosshair className="w-4 h-4 text-[var(--pri-d)] shrink-0" />
            <span>附近 500km 热门分布雷达</span>
          </div>
          <p className="text-[11px] text-[var(--tx3)] mt-0.5 leading-snug">
            {geoState.status === 'locating' && '正在获取您的地理位置...'}
            {geoState.status === 'gps_active' &&
              `已定位当前坐标 · 500km 内发现 ${hotspots.length} 处热门目的地`}
            {geoState.status === 'gps_out_of_range' &&
              `实测定位 500km 内暂无基地 · 已切换至「${selectedAnchor.name}」半径`}
            {geoState.status === 'fallback' &&
              `${geoState.reason}（中心：${selectedAnchor.name}）`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => requestGeoLocation(true)}
          aria-label="重新获取当前位置"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[var(--bg)] border border-[var(--line)] text-[10.5px] font-bold text-[var(--pri-d)] shrink-0 cursor-pointer hover:border-[var(--pri)]/50 transition-colors"
        >
          <LocateFixed className="w-3 h-3" />
          <span>{geoState.status === 'locating' ? '定位中' : '定位'}</span>
        </button>
      </div>

      {/* 城市坐标锚点快速切换（支持体验不同地理半径） */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="w-full min-w-0 flex items-center gap-1.5 overflow-x-auto no-scrollbar"
      >
        <span className="text-[10px] font-bold text-[var(--tx3)] whitespace-nowrap shrink-0">
          观测中心
        </span>
        {geoState.status === 'gps_active' && (
          <button
            type="button"
            aria-pressed={selectedAnchor.id === 'gps'}
            onClick={() =>
              setSelectedAnchor({
                id: 'gps',
                name: '当前位置',
                label: '实测定位',
                lat: geoState.lat,
                lon: geoState.lon,
                source: 'gps',
              })
            }
            className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
              selectedAnchor.id === 'gps'
                ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)]'
                : 'bg-[var(--bg)] text-[var(--tx2)] border-[var(--line)] hover:border-[var(--pri)]/40'
            }`}
          >
            实测定位
          </button>
        )}
        {PRESET_LOCATION_ANCHORS.map((anchor) => {
          const isCurrent = selectedAnchor.id === anchor.id;
          return (
            <button
              key={anchor.id}
              type="button"
              aria-pressed={isCurrent}
              onClick={() => setSelectedAnchor(anchor)}
              className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                isCurrent
                  ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)]'
                  : 'bg-[var(--bg)] text-[var(--tx2)] border-[var(--line)] hover:border-[var(--pri)]/40'
              }`}
            >
              {anchor.label}
            </button>
          );
        })}
      </div>

      {/* SVG 极坐标雷达画布 */}
      <div className="relative rounded-2xl bg-[var(--bg)]/60 border border-[var(--line2)] p-2">
        <svg
          viewBox="0 0 340 264"
          className="w-full h-auto block select-none"
          role="img"
          aria-label={`以${selectedAnchor.name}为中心方圆500公里热门度假产品分布雷达`}
        >
          <defs>
            <radialGradient id="radarFieldBg" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--pri)" stopOpacity="0.10" />
              <stop offset="65%" stopColor="var(--pri)" stopOpacity="0.04" />
              <stop offset="100%" stopColor="var(--pri)" stopOpacity="0.01" />
            </radialGradient>
            <linearGradient id="radarSweepGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="var(--pri-d)" stopOpacity="0.18" />
              <stop offset="100%" stopColor="var(--acc)" stopOpacity="0.05" />
            </linearGradient>
          </defs>

          {/* 雷达底盘光晕 */}
          <circle cx={CX} cy={CY} r={MAX_R} fill="url(#radarFieldBg)" />

          {/* 对角方位辅助线 */}
          <line
            x1={CX - MAX_R * 0.707}
            y1={CY - MAX_R * 0.707}
            x2={CX + MAX_R * 0.707}
            y2={CY + MAX_R * 0.707}
            stroke="rgba(15, 23, 42, 0.06)"
            strokeDasharray="2 3"
            strokeWidth={1}
          />
          <line
            x1={CX + MAX_R * 0.707}
            y1={CY - MAX_R * 0.707}
            x2={CX - MAX_R * 0.707}
            y2={CY + MAX_R * 0.707}
            stroke="rgba(15, 23, 42, 0.06)"
            strokeDasharray="2 3"
            strokeWidth={1}
          />

          {/* 正交指南针轴线 */}
          <line
            x1={CX}
            y1={CY - MAX_R - 6}
            x2={CX}
            y2={CY + MAX_R + 6}
            stroke="rgba(15, 23, 42, 0.1)"
            strokeWidth={1}
          />
          <line
            x1={CX - MAX_R - 6}
            y1={CY}
            x2={CX + MAX_R + 6}
            y2={CY}
            stroke="rgba(15, 23, 42, 0.1)"
            strokeWidth={1}
          />

          {/* 同心距离圈：150km / 350km / 500km */}
          {RING_MARKS.map((ring) => (
            <g key={ring.km}>
              <circle
                cx={CX}
                cy={CY}
                r={ring.r}
                fill="none"
                stroke={
                  ring.km === 500
                    ? 'rgba(15, 23, 42, 0.18)'
                    : 'rgba(15, 23, 42, 0.10)'
                }
                strokeDasharray={ring.km === 500 ? undefined : '3 3'}
                strokeWidth={ring.km === 500 ? 1.2 : 1}
              />
              <text
                x={CX + 4}
                y={CY - ring.r + 10}
                fontSize="8.5"
                fontWeight="700"
                fill="#64748b"
              >
                {ring.km}km
              </text>
            </g>
          ))}

          {/* 东南西北方位刻度 */}
          <text x={CX} y={CY - MAX_R - 11} textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#475569">
            北
          </text>
          <text x={CX} y={CY + MAX_R + 17} textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#475569">
            南
          </text>
          <text x={CX - MAX_R - 12} y={CY + 3} textAnchor="end" fontSize="9.5" fontWeight="800" fill="#475569">
            西
          </text>
          <text x={CX + MAX_R + 12} y={CY + 3} textAnchor="start" fontSize="9.5" fontWeight="800" fill="#475569">
            东
          </text>

          {/* 当前聚焦热点的扇区指引 */}
          {sweepPolygonPoints && (
            <polygon
              points={sweepPolygonPoints}
              fill="url(#radarSweepGrad)"
              pointerEvents="none"
            />
          )}

          {/* 中心观测点 */}
          <circle
            cx={CX}
            cy={CY}
            r={5.5}
            fill="var(--pri-d)"
            stroke="#ffffff"
            strokeWidth={2}
          />
          <text
            x={CX}
            y={CY + 16}
            textAnchor="middle"
            fontSize="8.5"
            fontWeight="700"
            fill="var(--pri-d)"
          >
            {selectedAnchor.name}
          </text>

          {/* 500km 内热点区域交互节点 */}
          {radarPoints.map(({ spot, x, y, haloR, swatch, labelDx, labelDy, textAnchor }) => {
            const isActive = activeSpot?.destination.id === spot.destination.id;
            return (
              <g
                key={spot.destination.id}
                role="button"
                tabIndex={0}
                aria-label={`进入${spot.destination.name}目的地专题，距${selectedAnchor.name}${spot.distanceKm}公里，热度指数${spot.heatScore}`}
                className="cursor-pointer focus:outline-none"
                onMouseEnter={() => setFocusedDestId(spot.destination.id)}
                onFocus={() => setFocusedDestId(spot.destination.id)}
                onClick={() => onOpenDestinationTopic(spot.destination.name)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenDestinationTopic(spot.destination.name);
                  }
                }}
              >
                {/* 热度辐射区域 */}
                <circle
                  cx={x}
                  cy={y}
                  r={haloR}
                  fill={swatch}
                  fillOpacity={isActive ? 0.28 : 0.18}
                  stroke={swatch}
                  strokeOpacity={isActive ? 0.75 : 0.35}
                  strokeWidth={isActive ? 1.5 : 1}
                />
                {/* 中心热点坐标 */}
                <circle
                  cx={x}
                  cy={y}
                  r={isActive ? 7.5 : 6}
                  fill={swatch}
                  stroke="#ffffff"
                  strokeWidth={2}
                />
                {/* 热点标签 + 距离 */}
                <text
                  x={x + labelDx}
                  y={y + labelDy}
                  textAnchor={textAnchor}
                  fontSize="10"
                  fontWeight="800"
                  fill="#0f172a"
                >
                  {spot.destination.name}
                </text>
                <text
                  x={x + labelDx}
                  y={y + labelDy + 11}
                  textAnchor={textAnchor}
                  fontSize="8.5"
                  fontWeight="700"
                  fill="#64748b"
                >
                  {spot.distanceKm}km · 热度{spot.heatScore}
                </text>
                {/* 移动端友好 >= 48px 透明点击热区 */}
                <circle cx={x} cy={y} r={24} fill="transparent" />
              </g>
            );
          })}
        </svg>

        <div className="mt-1 flex items-center justify-between text-[10px] text-[var(--tx3)] px-1">
          <span>圆圈越大代表本周产品点击与收藏热度越高</span>
          <span className="font-bold text-[var(--pri-d)]">点击热点直达专题</span>
        </div>
      </div>

      {/* 附近热点快速列表（与雷达区域双向联动，点击直接进入目的地专题） */}
      {hotspots.length === 0 ? (
        <div className="py-4 text-center text-xs text-[var(--tx2)]">
          当前坐标 500 公里内暂无上线产品，请点击上方切换观测城市。
        </div>
      ) : (
        <div className="divide-y divide-[var(--line2)]">
          {hotspots.map((spot) => {
            const swatch = THEME_LIBRARY[spot.theme].swatch;
            return (
              <button
                key={spot.destination.id}
                type="button"
                onMouseEnter={() => setFocusedDestId(spot.destination.id)}
                onClick={() => onOpenDestinationTopic(spot.destination.name)}
                className="w-full min-h-[48px] py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[var(--bg)]/70 rounded-xl px-1.5 transition-colors"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--tx)]">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: swatch }}
                    />
                    <span>{spot.destination.name}</span>
                    <span className="text-[10.5px] font-semibold text-[var(--tx3)]">
                      · {spot.destination.region}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-[10.5px] font-bold text-[var(--pri-d)] tabular-nums ml-auto shrink-0">
                      <Navigation className="w-2.5 h-2.5" />
                      <span>
                        {spot.cardinalDir} {spot.distanceKm}km
                      </span>
                    </span>
                  </div>
                  <div className="text-[10.5px] text-[var(--tx2)] truncate pl-4 tabular-nums">
                    最热：{spot.topPackage.title} · +{spot.favoriteGrowthPct}% 周增 ·{' '}
                    {spot.favoriteCount} 收藏
                  </div>
                </div>

                <span className="inline-flex items-center gap-0.5 text-[11px] font-extrabold text-[var(--pri-d)] shrink-0 pl-1">
                  <span>专题</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
