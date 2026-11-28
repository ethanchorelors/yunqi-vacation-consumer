import { DESTINATIONS, PACKAGES } from '../data/resortData';
import { DestinationItem, PackageItem, ThemeKey } from '../types/resort';
import { getPackageMetrics } from './productMetrics';
import { DESTINATION_WEATHER_PROFILES } from './weatherForecast';

export interface LocationAnchor {
  id: string;
  name: string;
  label: string;
  lat: number;
  lon: number;
  source: 'gps' | 'preset';
}

export const PRESET_LOCATION_ANCHORS: LocationAnchor[] = [
  {
    id: 'hangzhou',
    name: '杭州',
    label: '杭州 · 长三角',
    lat: 30.2741,
    lon: 120.1551,
    source: 'preset',
  },
  {
    id: 'shanghai',
    name: '上海',
    label: '上海 · 都市圈',
    lat: 31.2304,
    lon: 121.4737,
    source: 'preset',
  },
  {
    id: 'huangshan',
    name: '黄山',
    label: '黄山 · 皖南',
    lat: 29.7147,
    lon: 118.3375,
    source: 'preset',
  },
  {
    id: 'changchun',
    name: '长春',
    label: '长春 · 冰雪圈',
    lat: 43.8171,
    lon: 125.3235,
    source: 'preset',
  },
  {
    id: 'yinchuan',
    name: '银川',
    label: '银川 · 沙海圈',
    lat: 38.4872,
    lon: 106.2309,
    source: 'preset',
  },
];

export interface NearbyRadarHotspot {
  destination: DestinationItem;
  theme: ThemeKey;
  lat: number;
  lon: number;
  distanceKm: number;
  bearingDeg: number;
  cardinalDir: string;
  topPackage: PackageItem;
  packageCount: number;
  weeklyClicks: number;
  favoriteCount: number;
  favoriteGrowthPct: number;
  heatScore: number; // 0-100 normalized popularity inside radar
}

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const EARTH_RADIUS_KM = 6371;

export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const dLat = (lat2 - lat1) * DEG_TO_RAD;
  const dLon = (lon2 - lon1) * DEG_TO_RAD;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * DEG_TO_RAD) *
      Math.cos(lat2 * DEG_TO_RAD) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_KM * c);
}

export function computeBearingDeg(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const phi1 = lat1 * DEG_TO_RAD;
  const phi2 = lat2 * DEG_TO_RAD;
  const lambda = (lon2 - lon1) * DEG_TO_RAD;
  const y = Math.sin(lambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(lambda);
  const theta = Math.atan2(y, x) * RAD_TO_DEG;
  return (theta + 360) % 360;
}

const CARDINAL_LABELS = ['正北', '东北', '正东', '东南', '正南', '西南', '正西', '西北'];

export function bearingToCardinal(deg: number): string {
  const idx = Math.round((((deg % 360) + 360) % 360) / 45) % 8;
  return CARDINAL_LABELS[idx] ?? '正北';
}

export function buildNearbyHotspots(
  originLat: number,
  originLon: number,
  savedPackageIds: string[],
  clickBoosts: Record<string, number>,
  radiusKm = 500
): NearbyRadarHotspot[] {
  const rawList: Array<Omit<NearbyRadarHotspot, 'heatScore'> & { rawTrend: number }> = [];

  for (const dest of DESTINATIONS) {
    const geo = DESTINATION_WEATHER_PROFILES[dest.name];
    if (!geo) continue;

    const distanceKm = haversineDistanceKm(originLat, originLon, geo.lat, geo.lon);
    if (distanceKm > radiusKm) continue;

    const destPackages = PACKAGES.filter((p) => p.destination === dest.name);
    if (destPackages.length === 0) continue;

    const ranked = destPackages
      .map((pkg) => ({
        pkg,
        metrics: getPackageMetrics(pkg.id, savedPackageIds, clickBoosts),
      }))
      .sort((a, b) => b.metrics.trendScore - a.metrics.trendScore);

    const best = ranked[0];
    const totalClicks = ranked.reduce((sum, item) => sum + item.metrics.weeklyClicks, 0);
    const totalFavs = ranked.reduce((sum, item) => sum + item.metrics.favoriteCount, 0);
    const maxTrend = best.metrics.trendScore;
    const bearingDeg = computeBearingDeg(originLat, originLon, geo.lat, geo.lon);

    rawList.push({
      destination: dest,
      theme: dest.theme,
      lat: geo.lat,
      lon: geo.lon,
      distanceKm,
      bearingDeg,
      cardinalDir: bearingToCardinal(bearingDeg),
      topPackage: best.pkg,
      packageCount: destPackages.length,
      weeklyClicks: totalClicks,
      favoriteCount: totalFavs,
      favoriteGrowthPct: best.metrics.favoriteGrowthPct,
      rawTrend: maxTrend,
    });
  }

  if (rawList.length === 0) return [];

  const maxTrend = Math.max(...rawList.map((item) => item.rawTrend), 1);
  return rawList
    .map(({ rawTrend, ...rest }) => ({
      ...rest,
      heatScore: Math.max(58, Math.min(99, Math.round((rawTrend / maxTrend) * 96))),
    }))
    .sort((a, b) => b.heatScore - a.heatScore || a.distanceKm - b.distanceKm);
}
