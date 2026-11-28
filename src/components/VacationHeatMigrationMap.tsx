import React, { useMemo, useState } from 'react';
import { geoMercator, geoPath, scaleSqrt } from 'd3';
import { Flame, MapPin } from 'lucide-react';
import { DESTINATIONS, PACKAGES, THEME_LIBRARY } from '../data/resortData';
import { getPackageMetrics } from '../utils/productMetrics';
import { DESTINATION_WEATHER_PROFILES } from '../utils/weatherForecast';

// 简化的中国版图轮廓（GeoJSON Polygon，覆盖主要疆域与海岸线轮廓）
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

interface VacationHeatMigrationMapProps {
  savedPackageIds: string[];
  clickBoosts: Record<string, number>;
  activeDestination?: string | null;
  powerSavingMode?: boolean;
  onSelectDestination: (destinationName: string) => void;
}

export const VacationHeatMigrationMap: React.FC<
  VacationHeatMigrationMapProps
> = ({
  savedPackageIds,
  clickBoosts,
  activeDestination,
  powerSavingMode = false,
  onSelectDestination,
}) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const projection = useMemo(
    () =>
      geoMercator()
        .center([105.2, 35.8])
        .scale(350)
        .translate([172, 108]),
    []
  );

  const chinaOutlinePath = useMemo(() => {
    const pathGen = geoPath(projection);
    return pathGen(CHINA_SIMPLIFIED_GEOJSON) || '';
  }, [projection]);

  const hotspots = useMemo(() => {
    const list = DESTINATIONS.map((dest) => {
      const geo = DESTINATION_WEATHER_PROFILES[dest.name];
      const destPkgs = PACKAGES.filter((p) => p.destination === dest.name);
      const totalClicks = destPkgs.reduce(
        (sum, p) =>
          sum + getPackageMetrics(p.id, savedPackageIds, clickBoosts).weeklyClicks,
        0
      );
      const totalSaved = destPkgs.reduce(
        (sum, p) =>
          sum + getPackageMetrics(p.id, savedPackageIds, clickBoosts).favoriteCount,
        0
      );
      const heatScore = Math.round(totalClicks * 0.65 + totalSaved * 2.2);
      const coords = geo ? projection([geo.lon, geo.lat]) : null;
      return {
        dest,
        themeMeta: THEME_LIBRARY[dest.theme],
        x: coords?.[0] ?? 172,
        y: coords?.[1] ?? 108,
        heatScore,
        packageCount: destPkgs.length,
      };
    });

    const maxHeat = Math.max(...list.map((i) => i.heatScore), 1);
    const radiusScale = scaleSqrt().domain([0, maxHeat]).range([4, 9.5]);
    return list.map((item) => ({
      ...item,
      r: radiusScale(item.heatScore),
      normalizedHeat: Math.max(58, Math.min(99, Math.round((item.heatScore / maxHeat) * 98))),
    }));
  }, [projection, savedPackageIds, clickBoosts]);

  const topSpot = useMemo(
    () =>
      hotspots
        .slice()
        .sort((a, b) => b.normalizedHeat - a.normalizedHeat)[0],
    [hotspots]
  );

  const activeSpot =
    hotspots.find((h) => h.dest.id === hoveredId) ??
    hotspots.find((h) => h.dest.name === activeDestination) ??
    topSpot;

  return (
    <section
      aria-label="度假热度迁徙图"
      className="rounded-2xl bg-[var(--card)] border border-[var(--line)] p-3 space-y-2"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--tx)]">
          <Flame className="w-3.5 h-3.5 text-[var(--acc)] shrink-0" />
          <span>度假热度迁徙图</span>
        </div>
        <span className="text-[10px] font-semibold text-[var(--tx3)]">
          点击光点速筛目的地
        </span>
      </div>

      <div className="relative rounded-xl overflow-hidden bg-[#0e1b19] border border-white/10">
        <svg
          viewBox="0 0 344 206"
          className="w-full h-auto block"
          role="img"
          aria-label="中国热门度假目的地实时热度地图"
        >
          <defs>
            <radialGradient id="heat-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* 简化中国轮廓 */}
          <path
            d={chinaOutlinePath}
            fill="#172c28"
            stroke="#365c55"
            strokeWidth={1.1}
          />

          {/* 迁移连线（聚焦到当前最热或选中目的地） */}
          {activeSpot &&
            hotspots
              .filter((h) => h.dest.id !== activeSpot.dest.id)
              .slice(0, 4)
              .map((h) => (
                <path
                  key={`arc-${h.dest.id}`}
                  d={`M ${h.x} ${h.y} Q ${(h.x + activeSpot.x) / 2} ${
                    Math.min(h.y, activeSpot.y) - 18
                  } ${activeSpot.x} ${activeSpot.y}`}
                  fill="none"
                  stroke="#fbbf24"
                  strokeOpacity={0.28}
                  strokeWidth={1}
                  strokeDasharray="3 3"
                />
              ))}

          {/* 目的地热力光点 */}
          {hotspots.map((spot) => {
            const isSelected =
              activeDestination === spot.dest.name ||
              hoveredId === spot.dest.id;
            return (
              <g
                key={spot.dest.id}
                transform={`translate(${spot.x}, ${spot.y})`}
                className="cursor-pointer"
                onClick={() => {
                  setHoveredId(spot.dest.id);
                  onSelectDestination(spot.dest.name);
                }}
              >
                <circle
                  r={spot.r * 2.1}
                  fill="url(#heat-glow)"
                  opacity={isSelected ? 0.95 : 0.6}
                  className={!powerSavingMode ? 'animate-pulse' : undefined}
                />
                <circle
                  r={spot.r * 0.72}
                  fill={spot.themeMeta.swatch}
                  stroke={isSelected ? '#ffffff' : '#fef3c7'}
                  strokeWidth={isSelected ? 1.8 : 1}
                />
                <text
                  y={spot.r + 9}
                  textAnchor="middle"
                  className="fill-white/90 text-[8.5px] font-bold pointer-events-none"
                >
                  {spot.dest.name}
                </text>
              </g>
            );
          })}
        </svg>

        {activeSpot && (
          <button
            type="button"
            onClick={() => onSelectDestination(activeSpot.dest.name)}
            className="w-full px-3 py-2 bg-black/45 border-t border-white/10 flex items-center justify-between gap-2 text-left text-[11px] text-white cursor-pointer"
          >
            <div className="inline-flex items-center gap-1.5 min-w-0">
              <MapPin className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="font-extrabold truncate">
                {activeSpot.dest.name} · 热度 {activeSpot.normalizedHeat}
              </span>
              <span className="text-white/70 truncate">
                {activeSpot.dest.tagline}
              </span>
            </div>
            <span className="text-[10.5px] font-bold text-amber-300 shrink-0">
              筛选 →
            </span>
          </button>
        )}
      </div>
    </section>
  );
};
