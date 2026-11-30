import { PACKAGES } from '../data/resortData';
import { BookingOrder } from '../types/resort';
import { isStaticDemo } from './staticDemo';

export type WeatherKind =
  | 'sunny'
  | 'partly_cloudy'
  | 'cloudy'
  | 'fog'
  | 'rain'
  | 'snow'
  | 'storm';

export interface DailyWeather {
  dateYmd: string;
  dateLabel: string;
  dayLabel: string;
  kind: WeatherKind;
  condition: string;
  tempMin: number;
  tempMax: number;
  source: 'live' | 'climate';
}

export interface DestinationGeoProfile {
  lat: number;
  lon: number;
  regionLabel: string;
  monthlyAvgMin: number[];
  monthlyAvgMax: number[];
  dominantKinds: WeatherKind[];
}

export interface OpenMeteoDailyPayload {
  time: string[];
  weather_code: number[];
  temperature_2m_max: number[];
  temperature_2m_min: number[];
  wind_speed_10m_max?: number[];
  wind_gusts_10m_max?: number[];
  precipitation_sum?: number[];
}

export interface SevereWeatherAlert {
  id: string;
  destination: string;
  level: 'warning' | 'severe';
  kind: 'gale' | 'storm' | 'heavy_rain' | 'blizzard' | 'extreme_cold' | 'extreme_heat';
  titleZh: string;
  titleEn: string;
  summaryZh: string;
  summaryEn: string;
  metricsLabel: string;
  affectedDates: string[];
  source: 'live' | 'climate';
}

export const DESTINATION_WEATHER_PROFILES: Record<string, DestinationGeoProfile> = {
  东极岛: {
    lat: 30.19,
    lon: 122.68,
    regionLabel: '舟山外海 · 海岛季风',
    monthlyAvgMin: [4, 5, 8, 12, 17, 21, 25, 26, 22, 17, 12, 7],
    monthlyAvgMax: [10, 11, 14, 19, 23, 27, 31, 31, 28, 23, 18, 13],
    dominantKinds: ['partly_cloudy', 'sunny', 'cloudy', 'partly_cloudy'],
  },
  莫干山: {
    lat: 30.61,
    lon: 119.86,
    regionLabel: '浙北竹海 · 山谷微气候',
    monthlyAvgMin: [1, 3, 7, 12, 16, 20, 24, 23, 19, 13, 8, 3],
    monthlyAvgMax: [8, 11, 15, 21, 25, 28, 33, 32, 27, 22, 16, 10],
    dominantKinds: ['fog', 'partly_cloudy', 'sunny', 'rain'],
  },
  上海: {
    lat: 31.23,
    lon: 121.47,
    regionLabel: '东海之滨 · 都市江畔',
    monthlyAvgMin: [2, 3, 7, 12, 17, 21, 25, 25, 21, 15, 10, 4],
    monthlyAvgMax: [9, 11, 15, 20, 25, 28, 33, 32, 28, 23, 17, 11],
    dominantKinds: ['sunny', 'partly_cloudy', 'cloudy', 'partly_cloudy'],
  },
  宏村: {
    lat: 30.0,
    lon: 117.98,
    regionLabel: '皖南山地 · 古村湿润',
    monthlyAvgMin: [1, 3, 7, 12, 17, 21, 24, 23, 19, 13, 7, 2],
    monthlyAvgMax: [9, 12, 16, 22, 26, 29, 33, 33, 28, 23, 17, 11],
    dominantKinds: ['partly_cloudy', 'fog', 'rain', 'sunny'],
  },
  呼伦贝尔: {
    lat: 49.21,
    lon: 119.76,
    regionLabel: '北疆草原 · 大陆温差',
    monthlyAvgMin: [-29, -25, -15, -3, 5, 12, 16, 13, 5, -5, -17, -26],
    monthlyAvgMax: [-18, -12, -2, 10, 19, 25, 27, 25, 18, 7, -6, -15],
    dominantKinds: ['sunny', 'partly_cloudy', 'sunny', 'cloudy'],
  },
  长白山: {
    lat: 42.01,
    lon: 128.05,
    regionLabel: '东北林海 · 高寒雪原',
    monthlyAvgMin: [-22, -18, -10, -1, 6, 12, 16, 15, 8, -1, -11, -19],
    monthlyAvgMax: [-10, -5, 2, 11, 19, 24, 26, 25, 19, 10, 0, -8],
    dominantKinds: ['snow', 'sunny', 'partly_cloudy', 'snow'],
  },
  腾格里: {
    lat: 37.51,
    lon: 105.03,
    regionLabel: '大漠绿洲 · 干燥晴朗',
    monthlyAvgMin: [-12, -8, -1, 6, 12, 17, 20, 18, 12, 4, -4, -10],
    monthlyAvgMax: [1, 6, 13, 21, 26, 30, 32, 30, 25, 18, 9, 2],
    dominantKinds: ['sunny', 'sunny', 'partly_cloudy', 'sunny'],
  },
  林芝: {
    lat: 29.65,
    lon: 94.36,
    regionLabel: '藏东南谷 · 高原柔风',
    monthlyAvgMin: [-4, -2, 2, 5, 9, 12, 13, 13, 11, 6, 0, -4],
    monthlyAvgMax: [9, 11, 14, 17, 20, 22, 23, 23, 21, 17, 13, 10],
    dominantKinds: ['partly_cloudy', 'sunny', 'cloudy', 'partly_cloudy'],
  },
  喀纳斯: {
    lat: 48.71,
    lon: 87.01,
    regionLabel: '阿勒泰山 · 森林山地',
    monthlyAvgMin: [-24, -21, -13, -2, 5, 10, 12, 10, 4, -3, -13, -21],
    monthlyAvgMax: [-11, -7, 0, 10, 17, 22, 24, 23, 17, 8, -2, -9],
    dominantKinds: ['snow', 'fog', 'sunny', 'partly_cloudy'],
  },
};

export const weatherForecastCache = new Map<string, OpenMeteoDailyPayload>();
const inFlightForecasts = new Map<string, Promise<OpenMeteoDailyPayload | null>>();

export async function fetchDestinationForecast(
  destination: string,
  signal?: AbortSignal
): Promise<OpenMeteoDailyPayload | null> {
  if (isStaticDemo) return null;

  const cached = weatherForecastCache.get(destination);
  if (cached) return cached;

  const existing = inFlightForecasts.get(destination);
  if (existing) return existing;

  const geo =
    DESTINATION_WEATHER_PROFILES[destination] ??
    DESTINATION_WEATHER_PROFILES['上海'];
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${geo.lat}&longitude=${geo.lon}&daily=weather_code,temperature_2m_max,temperature_2m_min,wind_speed_10m_max,wind_gusts_10m_max,precipitation_sum&timezone=Asia%2FShanghai&past_days=7&forecast_days=16`;

  const reqPromise = fetch(url, { signal })
    .then((res) => (res.ok ? res.json() : null))
    .then((json) => {
      if (!json?.daily?.time) return null;
      const payload: OpenMeteoDailyPayload = {
        time: json.daily.time,
        weather_code: json.daily.weather_code ?? [],
        temperature_2m_max: json.daily.temperature_2m_max ?? [],
        temperature_2m_min: json.daily.temperature_2m_min ?? [],
        wind_speed_10m_max: json.daily.wind_speed_10m_max ?? [],
        wind_gusts_10m_max: json.daily.wind_gusts_10m_max ?? [],
        precipitation_sum: json.daily.precipitation_sum ?? [],
      };
      weatherForecastCache.set(destination, payload);
      return payload;
    })
    .catch(() => null)
    .finally(() => {
      inFlightForecasts.delete(destination);
    });

  inFlightForecasts.set(destination, reqPromise);
  return reqPromise;
}

function parseYmdParts(ymd: string): { y: number; m: number; d: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return null;
  return { y: Number(m[1]), m: Number(m[2]) - 1, d: Number(m[3]) };
}

export function addDaysYmdWeather(
  ymd: string,
  delta: number
): { ymd: string; shortLabel: string; monthIdx: number; dayNum: number } {
  const parts = parseYmdParts(ymd);
  if (!parts) {
    return { ymd, shortLabel: ymd.slice(5), monthIdx: 10, dayNum: 15 };
  }
  const dt = new Date(parts.y, parts.m, parts.d + delta);
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return {
    ymd: `${dt.getFullYear()}-${mm}-${dd}`,
    shortLabel: `${mm}/${dd}`,
    monthIdx: dt.getMonth(),
    dayNum: dt.getDate(),
  };
}

export function mapWmoCode(code: number): { kind: WeatherKind; condition: string } {
  if (code === 0) return { kind: 'sunny', condition: '晴朗' };
  if (code === 1 || code === 2) return { kind: 'partly_cloudy', condition: '多云' };
  if (code === 3) return { kind: 'cloudy', condition: '阴天' };
  if (code === 45 || code === 48) return { kind: 'fog', condition: '晨雾' };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return { kind: 'rain', condition: code >= 63 ? '中雨' : '小雨' };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return { kind: 'snow', condition: '小雪' };
  }
  if (code >= 95) return { kind: 'storm', condition: '雷阵雨' };
  return { kind: 'partly_cloudy', condition: '多云' };
}

function kindToCondition(kind: WeatherKind): string {
  switch (kind) {
    case 'sunny':
      return '晴朗';
    case 'partly_cloudy':
      return '多云';
    case 'cloudy':
      return '阴天';
    case 'fog':
      return '轻雾';
    case 'rain':
      return '小雨';
    case 'snow':
      return '小雪';
    case 'storm':
      return '雷阵雨';
  }
}

export function computeTripDayCount(order: BookingOrder): number {
  const pkg = PACKAGES.find((p) => p.id === order.packageId);
  const pkgMatch = pkg?.duration.match(/(\d+)\s*天/);
  const pkgDays = pkgMatch ? Number(pkgMatch[1]) : 2;
  const maxStepDay = order.steps.reduce((max, st) => {
    const m = /(\d+)/.exec(st.day);
    return m ? Math.max(max, Number(m[1])) : max;
  }, 1);
  return Math.min(5, Math.max(2, pkgDays, maxStepDay));
}

export function buildFallbackDayWeather(
  profile: DestinationGeoProfile,
  dateYmd: string,
  shortLabel: string,
  dayIndex: number,
  monthIdx: number,
  dayNum: number
): DailyWeather {
  const baseMin = profile.monthlyAvgMin[monthIdx] ?? 10;
  const baseMax = profile.monthlyAvgMax[monthIdx] ?? 18;
  const wave = ((dayNum * 7 + dayIndex * 3) % 5) - 2;
  const tempMin = Math.round(baseMin + wave * 0.7);
  const tempMax = Math.max(tempMin + 4, Math.round(baseMax + wave * 0.8));

  let kind =
    profile.dominantKinds[(dayNum + dayIndex) % profile.dominantKinds.length] ??
    'partly_cloudy';
  if (kind === 'snow' && tempMin > 1) {
    kind = 'partly_cloudy';
  }

  return {
    dateYmd,
    dateLabel: shortLabel,
    dayLabel: `第${dayIndex + 1}天`,
    kind,
    condition: kindToCondition(kind),
    tempMin,
    tempMax,
    source: 'climate',
  };
}

export function getStepWeatherSnapshot(
  order: BookingOrder,
  stepDayLabel: string
): {
  condition: string;
  tempMin: number;
  tempMax: number;
  regionLabel: string;
  dateYmd: string;
} {
  const profile =
    DESTINATION_WEATHER_PROFILES[order.destination] ??
    DESTINATION_WEATHER_PROFILES['上海'];
  const dayMatch = /(\d+)/.exec(stepDayLabel);
  const dayIdx = dayMatch ? Math.max(0, Number(dayMatch[1]) - 1) : 0;
  const dateInfo = addDaysYmdWeather(order.checkInDate, dayIdx);

  const cached = weatherForecastCache.get(order.destination);
  if (cached) {
    const hitIdx = cached.time.indexOf(dateInfo.ymd);
    if (hitIdx !== -1) {
      const minRaw = cached.temperature_2m_min[hitIdx];
      const maxRaw = cached.temperature_2m_max[hitIdx];
      const codeRaw = cached.weather_code[hitIdx] ?? 1;
      if (typeof minRaw === 'number' && typeof maxRaw === 'number') {
        const mapped = mapWmoCode(codeRaw);
        return {
          condition: mapped.condition,
          tempMin: Math.round(minRaw),
          tempMax: Math.round(maxRaw),
          regionLabel: profile.regionLabel,
          dateYmd: dateInfo.ymd,
        };
      }
    }
  }

  const fallback = buildFallbackDayWeather(
    profile,
    dateInfo.ymd,
    dateInfo.shortLabel,
    dayIdx,
    dateInfo.monthIdx,
    dateInfo.dayNum
  );
  return {
    condition: fallback.condition,
    tempMin: fallback.tempMin,
    tempMax: fallback.tempMax,
    regionLabel: profile.regionLabel,
    dateYmd: fallback.dateYmd,
  };
}

export function evaluateSevereWeatherAlert(
  order: BookingOrder,
  livePayload?: OpenMeteoDailyPayload | null
): SevereWeatherAlert | null {
  const geo =
    DESTINATION_WEATHER_PROFILES[order.destination] ??
    DESTINATION_WEATHER_PROFILES['上海'];
  const dayCount = computeTripDayCount(order);

  const stormDates: string[] = [];
  const galeDates: string[] = [];
  const rainDates: string[] = [];
  const coldDates: string[] = [];
  const heatDates: string[] = [];

  let peakGust = 0;
  let peakWind = 0;
  let peakPrecip = 0;
  let minTempSeen = 99;
  let maxTempSeen = -99;
  let usedLive = false;

  for (let i = 0; i < dayCount; i++) {
    const info = addDaysYmdWeather(order.checkInDate, i);
    const hitIdx = livePayload ? livePayload.time.indexOf(info.ymd) : -1;

    if (livePayload && hitIdx !== -1) {
      usedLive = true;
      const code = livePayload.weather_code[hitIdx] ?? 1;
      const tMin = livePayload.temperature_2m_min[hitIdx] ?? 15;
      const tMax = livePayload.temperature_2m_max[hitIdx] ?? 22;
      const wind = livePayload.wind_speed_10m_max?.[hitIdx] ?? 0;
      const gust = livePayload.wind_gusts_10m_max?.[hitIdx] ?? 0;
      const precip = livePayload.precipitation_sum?.[hitIdx] ?? 0;

      peakWind = Math.max(peakWind, wind);
      peakGust = Math.max(peakGust, gust);
      peakPrecip = Math.max(peakPrecip, precip);
      minTempSeen = Math.min(minTempSeen, tMin);
      maxTempSeen = Math.max(maxTempSeen, tMax);

      if (code >= 95) stormDates.push(info.shortLabel);
      if (gust >= 45 || wind >= 35) galeDates.push(info.shortLabel);
      if (code === 65 || code === 82 || precip >= 25) rainDates.push(info.shortLabel);
      if (code === 75 || code === 86 || tMin <= -15) coldDates.push(info.shortLabel);
      if (tMax >= 36) heatDates.push(info.shortLabel);
    } else {
      const fb = buildFallbackDayWeather(
        geo,
        info.ymd,
        info.shortLabel,
        i,
        info.monthIdx,
        info.dayNum
      );
      minTempSeen = Math.min(minTempSeen, fb.tempMin);
      maxTempSeen = Math.max(maxTempSeen, fb.tempMax);
      if (fb.tempMin <= -15) coldDates.push(info.shortLabel);
      if (fb.tempMax >= 36) heatDates.push(info.shortLabel);
    }
  }

  const source: 'live' | 'climate' = usedLive ? 'live' : 'climate';

  if (stormDates.length > 0) {
    return {
      id: `${order.id}-storm`,
      destination: order.destination,
      level: 'severe',
      kind: 'storm',
      titleZh: `${order.destination}强对流雷暴预警`,
      titleEn: `Severe Thunderstorm Alert · ${order.destination}`,
      summaryZh: `${stormDates.join('、')}存在强对流雷电风险，涉水与户外项目需及时避险`,
      summaryEn: `Thunderstorms expected on ${stormDates.join(', ')}; outdoor & marine steps affected.`,
      metricsLabel:
        peakGust >= 40
          ? `阵风 ${Math.round(peakGust)} km/h`
          : '强雷暴活动',
      affectedDates: stormDates,
      source,
    };
  }

  if (rainDates.length > 0) {
    return {
      id: `${order.id}-rain`,
      destination: order.destination,
      level: 'severe',
      kind: 'heavy_rain',
      titleZh: `${order.destination}强降雨气象预警`,
      titleEn: `Heavy Rain Warning · ${order.destination}`,
      summaryZh: `${rainDates.join('、')}预计有大到暴雨（峰值 ${Math.round(peakPrecip)}mm），建议提前备选室内行程`,
      summaryEn: `Heavy rainfall (${Math.round(peakPrecip)}mm peak) on ${rainDates.join(', ')}; indoor backups advised.`,
      metricsLabel: `降水 ${Math.round(peakPrecip)} mm`,
      affectedDates: rainDates,
      source,
    };
  }

  if (galeDates.length > 0) {
    const isIslandOrMountain =
      order.destination === '东极岛' ||
      order.destination === '莫干山' ||
      order.destination === '长白山' ||
      order.destination === '喀纳斯';
    return {
      id: `${order.id}-gale`,
      destination: order.destination,
      level: peakGust >= 55 ? 'severe' : 'warning',
      kind: 'gale',
      titleZh: isIslandOrMountain
        ? `${order.destination}大风阵风预警（关注航渡/户外）`
        : `${order.destination}大风强阵风预警`,
      titleEn: `Strong Wind & Gust Advisory · ${order.destination}`,
      summaryZh: `${galeDates.join('、')}最高阵风达 ${Math.round(peakGust || peakWind)} km/h，涉船班、垂钓及露台活动易受风浪影响`,
      summaryEn: `Wind gusts up to ${Math.round(peakGust || peakWind)} km/h on ${galeDates.join(', ')}; ferry & outdoor activities impacted.`,
      metricsLabel: `阵风 ${Math.round(peakGust || peakWind)} km/h`,
      affectedDates: galeDates,
      source,
    };
  }

  if (coldDates.length > 0) {
    return {
      id: `${order.id}-cold`,
      destination: order.destination,
      level: minTempSeen <= -20 ? 'severe' : 'warning',
      kind: 'extreme_cold',
      titleZh: `${order.destination}强寒潮低温预警`,
      titleEn: `Severe Cold & Freeze Alert · ${order.destination}`,
      summaryZh: `${coldDates.join('、')}最低气温降至 ${Math.round(minTempSeen)}°C，户外行程需缩短暴露时间并做好防寒`,
      summaryEn: `Temperatures drop to ${Math.round(minTempSeen)}°C on ${coldDates.join(', ')}; shorten outdoor exposure.`,
      metricsLabel: `低温 ${Math.round(minTempSeen)}°C`,
      affectedDates: coldDates,
      source,
    };
  }

  if (heatDates.length > 0) {
    return {
      id: `${order.id}-heat`,
      destination: order.destination,
      level: maxTempSeen >= 38 ? 'severe' : 'warning',
      kind: 'extreme_heat',
      titleZh: `${order.destination}高温热浪预警`,
      titleEn: `Extreme Heat Advisory · ${order.destination}`,
      summaryZh: `${heatDates.join('、')}日间最高温达 ${Math.round(maxTempSeen)}°C，午后户外活动建议错峰调整`,
      summaryEn: `Highs reach ${Math.round(maxTempSeen)}°C on ${heatDates.join(', ')}; shift midday outdoor steps.`,
      metricsLabel: `高温 ${Math.round(maxTempSeen)}°C`,
      affectedDates: heatDates,
      source,
    };
  }

  return null;
}
