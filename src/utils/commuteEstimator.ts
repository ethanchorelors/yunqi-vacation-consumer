import { BookingOrder, ItineraryStep } from '../types/resort';

export type CommuteMode = 'walk' | 'shuttle' | 'drive' | 'ferry';

export interface CommuteEstimate {
  originLocation: string;
  destinationLocation: string;
  distanceKm: number;
  distanceLabel: string;
  durationMinutes: number;
  bufferMinutes: number;
  mode: CommuteMode;
  modeLabelZh: string;
  modeLabelEn: string;
  tipZh: string;
  tipEn: string;
  source: 'api' | 'offline-sim';
  estimatedAt: string;
}

interface SimulatedRouteSpec {
  distanceKm: number;
  durationMinutes: number;
  bufferMinutes: number;
  mode: CommuteMode;
  modeLabelZh: string;
  modeLabelEn: string;
  tipZh: string;
  tipEn: string;
}

const KNOWN_ROUTE_PAIRS: Array<{
  matchOrigin: string;
  matchDest: string;
  spec: SimulatedRouteSpec;
}> = [
  {
    matchOrigin: '朱家尖蜈蚣峙码头',
    matchDest: '庙子湖财伯公广场',
    spec: {
      distanceKm: 28.5,
      durationMinutes: 52,
      bufferMinutes: 15,
      mode: 'ferry',
      modeLabelZh: '客船航行 + 岛上步行',
      modeLabelEn: 'Ferry + Island Walk',
      tipZh: '含码头安检与登船候船时间，建议提前 15 分钟到达泊位',
      tipEn: 'Includes pier boarding check; arrive 15m early at the gate',
    },
  },
  {
    matchOrigin: '庙子湖财伯公广场',
    matchDest: '庙子湖避风港',
    spec: {
      distanceKm: 0.65,
      durationMinutes: 9,
      bufferMinutes: 5,
      mode: 'walk',
      modeLabelZh: '海滨步道步行',
      modeLabelEn: 'Coastal Walk',
      tipZh: '沿环海石阶下行即可抵达 2 号泊位，海风较大注意防滑',
      tipEn: 'Walk down the coastal stone steps to Berth 2',
    },
  },
  {
    matchOrigin: '庙子湖避风港',
    matchDest: '南湾砾石滩',
    spec: {
      distanceKm: 1.4,
      durationMinutes: 12,
      bufferMinutes: 5,
      mode: 'shuttle',
      modeLabelZh: '海岛观光接驳车',
      modeLabelEn: 'Island Shuttle',
      tipZh: '避风港出口可乘管家预约的电瓶接驳车直达砾石滩露台',
      tipEn: 'Board the resort electric shuttle at the harbor exit',
    },
  },
  {
    matchOrigin: '德清站',
    matchDest: '莫干山镇劳岭村',
    spec: {
      distanceKm: 22.8,
      durationMinutes: 34,
      bufferMinutes: 10,
      mode: 'drive',
      modeLabelZh: '专车山路接驳',
      modeLabelEn: 'Private Mountain Car',
      tipZh: '后段为盘山竹林公路，山间弯道较多建议预留 10 分钟余量',
      tipEn: 'Winding bamboo mountain road ahead; 10m buffer advised',
    },
  },
  {
    matchOrigin: '莫干山镇劳岭村',
    matchDest: '宿集北侧竹林溪谷',
    spec: {
      distanceKm: 0.45,
      durationMinutes: 6,
      bufferMinutes: 5,
      mode: 'walk',
      modeLabelZh: '山径轻步前往',
      modeLabelEn: 'Trail Walk',
      tipZh: '从宿集大堂北门沿竹林木栈道步行约 6 分钟即达集合入口',
      tipEn: 'Follow the north bamboo boardwalk from the lodge lobby',
    },
  },
  {
    matchOrigin: '中山东一路外滩',
    matchDest: '外滩壹号 9F',
    spec: {
      distanceKm: 0.15,
      durationMinutes: 4,
      bufferMinutes: 5,
      mode: 'walk',
      modeLabelZh: '同楼直梯直达',
      modeLabelEn: 'Elevator Access',
      tipZh: '酒店主楼电梯直达 9 层露台，建议提前 5 分钟入座观景位',
      tipEn: 'Take the main elevator directly to 9F terrace',
    },
  },
  {
    matchOrigin: '外滩壹号 9F',
    matchDest: '安福路',
    spec: {
      distanceKm: 6.8,
      durationMinutes: 24,
      bufferMinutes: 10,
      mode: 'drive',
      modeLabelZh: '城区专车 / 打车',
      modeLabelEn: 'City Taxi / Ride',
      tipZh: '途经延安东路或淮海路商圈，周末早高峰建议预留 10 分钟',
      tipEn: 'Urban route via Huaihai Rd; allow 10m traffic buffer',
    },
  },
];

function hashRouteKey(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function simulateLocalCommute(params: {
  originLocation: string;
  destinationLocation: string;
  destination: string;
}): Omit<CommuteEstimate, 'source' | 'estimatedAt'> {
  const { originLocation, destinationLocation, destination } = params;

  const matched = KNOWN_ROUTE_PAIRS.find(
    (pair) =>
      originLocation.includes(pair.matchOrigin) &&
      destinationLocation.includes(pair.matchDest)
  );

  if (matched) {
    const d = matched.spec.distanceKm;
    return {
      originLocation,
      destinationLocation,
      ...matched.spec,
      distanceLabel: d < 1 ? `${Math.round(d * 1000)} m` : `${d.toFixed(1)} km`,
    };
  }

  // Same venue / adjacent area heuristics
  if (
    originLocation === destinationLocation ||
    destinationLocation.includes('全程') ||
    originLocation.includes('全程')
  ) {
    return {
      originLocation,
      destinationLocation,
      distanceKm: 0.3,
      distanceLabel: '300 m',
      durationMinutes: 5,
      bufferMinutes: 5,
      mode: 'walk',
      modeLabelZh: '度假区内步行',
      modeLabelEn: 'On-site Walk',
      tipZh: '同一度假核心区内换场，步行即可轻松抵达',
      tipEn: 'Within the same resort area; short walk to venue',
    };
  }

  const seed = hashRouteKey(`${destination}|${originLocation}|${destinationLocation}`);
  const isTransferHub =
    /站|机场|码头|高铁/.test(originLocation) || /站|机场|码头|高铁/.test(destinationLocation);
  const isWalkable =
    !isTransferHub &&
    (/露台|庭院|广场|步道|餐厅|宿集|木屋|古宅|竹林/.test(destinationLocation) && seed % 3 === 0);

  if (isTransferHub) {
    const distanceKm = Number((12.4 + (seed % 240) / 10).toFixed(1));
    const durationMinutes = Math.round(distanceKm * 1.45) + 8;
    return {
      originLocation,
      destinationLocation,
      distanceKm,
      distanceLabel: `${distanceKm.toFixed(1)} km`,
      durationMinutes,
      bufferMinutes: 12,
      mode: 'shuttle',
      modeLabelZh: '景区专属接驳车',
      modeLabelEn: 'Dedicated Shuttle',
      tipZh: `往返${destination}交通枢纽路段，建议提前 12 分钟候车`,
      tipEn: 'Hub transfer route; allow 12m buffer before departure',
    };
  }

  if (isWalkable) {
    const distanceKm = Number((0.35 + (seed % 8) * 0.1).toFixed(2));
    const durationMinutes = Math.max(5, Math.round(distanceKm * 13));
    return {
      originLocation,
      destinationLocation,
      distanceKm,
      distanceLabel: `${Math.round(distanceKm * 1000)} m`,
      durationMinutes,
      bufferMinutes: 5,
      mode: 'walk',
      modeLabelZh: '景区慢行步道',
      modeLabelEn: 'Scenic Walk',
      tipZh: '沿途景致宜人，步行衔接下一体验节点最从容',
      tipEn: 'Pleasant scenic footpath connecting both venues',
    };
  }

  const distanceKm = Number((1.8 + (seed % 95) / 10).toFixed(1));
  const durationMinutes = Math.max(8, Math.round(distanceKm * 2.6) + 5);
  return {
    originLocation,
    destinationLocation,
    distanceKm,
    distanceLabel: `${distanceKm.toFixed(1)} km`,
    durationMinutes,
    bufferMinutes: 10,
    mode: 'drive',
    modeLabelZh: '度假专车 / 摆渡车',
    modeLabelEn: 'Resort Car / Shuttle',
    tipZh: `${destination}区域短途机动衔接，建议预留 10 分钟上下车缓冲`,
    tipEn: 'Short resort transfer; 10m boarding buffer recommended',
  };
}

export function computeSuggestedDepartureTime(
  scheduledTime: string,
  durationMinutes: number,
  bufferMinutes: number
): string | null {
  const m = /(\d{1,2}):(\d{2})/.exec(scheduledTime);
  if (!m) return null;
  const hour = Number(m[1]);
  const minute = Number(m[2]);
  if (Number.isNaN(hour) || Number.isNaN(minute)) return null;

  const totalArrivalMins = hour * 60 + minute;
  const departTotal = ((totalArrivalMins - durationMinutes - bufferMinutes) % 1440 + 1440) % 1440;
  const outH = String(Math.floor(departTotal / 60)).padStart(2, '0');
  const outM = String(departTotal % 60).padStart(2, '0');
  return `${outH}:${outM}`;
}

export async function fetchSimulatedCommuteEstimate(params: {
  order: BookingOrder;
  prevStep: ItineraryStep;
  currentStep: ItineraryStep;
  isOnline: boolean;
}): Promise<CommuteEstimate> {
  const { order, prevStep, currentStep, isOnline } = params;

  if (isOnline) {
    try {
      const res = await fetch('/api/itinerary/commute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destination: order.destination,
          theme: order.theme,
          originLocation: prevStep.location,
          destinationLocation: currentStep.location,
          originTitle: prevStep.title,
          destinationTitle: currentStep.title,
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as Omit<CommuteEstimate, 'source'>;
        return {
          ...data,
          source: 'api',
        };
      }
    } catch {
      // Fall back to deterministic local simulation if network/server unavailable
    }
  }

  const localSim = simulateLocalCommute({
    originLocation: prevStep.location,
    destinationLocation: currentStep.location,
    destination: order.destination,
  });

  return {
    ...localSim,
    source: 'offline-sim',
    estimatedAt: new Date().toISOString(),
  };
}
