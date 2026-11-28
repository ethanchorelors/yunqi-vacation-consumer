import { PACKAGES } from '../data/resortData';
import { BookingOrder, ItineraryStep, PackageItem } from '../types/resort';
import { ItineraryLocale } from './itineraryI18n';
import {
  addDaysYmdWeather,
  buildFallbackDayWeather,
  computeTripDayCount,
  DailyWeather,
  DESTINATION_WEATHER_PROFILES,
  evaluateSevereWeatherAlert,
  fetchDestinationForecast,
  getStepWeatherSnapshot,
  mapWmoCode,
  SevereWeatherAlert,
} from './weatherForecast';

export interface PreTripCountdownInfo {
  phase: 'upcoming' | 'imminent' | 'ongoing' | 'ended';
  isPreDeparture: boolean;
  daysLeft: number;
  hoursLeft: number;
  labelZh: string;
  labelEn: string;
  subLabelZh: string;
  subLabelEn: string;
  progressPct: number;
  urgentPreTrip: boolean;
}

export function computePreTripCountdown(
  order: BookingOrder,
  nowMs: number = Date.now()
): PreTripCountdownInfo {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(order.checkInDate);
  const startDt = m
    ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 14, 0, 0)
    : new Date(nowMs);
  const dayCount = computeTripDayCount(order);
  const endDt = new Date(
    startDt.getTime() + Math.max(1, dayCount) * 24 * 3600 * 1000
  );

  const diffMs = startDt.getTime() - nowMs;
  const totalHours = Math.ceil(diffMs / (3600 * 1000));
  const daysLeft = Math.max(0, Math.ceil(diffMs / (24 * 3600 * 1000)));
  const verifiedCount = order.steps.filter((s) => s.verified).length;
  const progressPct =
    order.steps.length > 0
      ? Math.round((verifiedCount / order.steps.length) * 100)
      : 0;

  if (nowMs >= endDt.getTime() || progressPct === 100) {
    return {
      phase: 'ended',
      isPreDeparture: false,
      daysLeft: 0,
      hoursLeft: 0,
      labelZh: progressPct === 100 ? '全部行程已核销' : '本次假期已收官',
      labelEn: progressPct === 100 ? 'All Steps Verified' : 'Trip Completed',
      subLabelZh: `已完成 ${verifiedCount}/${order.steps.length} 项服务`,
      subLabelEn: `${verifiedCount}/${order.steps.length} steps verified`,
      progressPct,
      urgentPreTrip: false,
    };
  }

  if (nowMs >= startDt.getTime()) {
    return {
      phase: 'ongoing',
      isPreDeparture: false,
      daysLeft: 0,
      hoursLeft: 0,
      labelZh: '假期进行中',
      labelEn: 'Trip In Progress',
      subLabelZh: `已核销 ${verifiedCount}/${order.steps.length} 项 · 凭一码通畅行`,
      subLabelEn: `${verifiedCount}/${order.steps.length} verified · Show Unified QR`,
      progressPct,
      urgentPreTrip: false,
    };
  }

  if (totalHours <= 48) {
    const hrs = Math.max(1, totalHours);
    return {
      phase: 'imminent',
      isPreDeparture: true,
      daysLeft: Math.max(1, Math.ceil(hrs / 24)),
      hoursLeft: hrs,
      labelZh: hrs <= 24 ? `距出发仅剩 ${hrs} 小时` : '明后日即将启程',
      labelEn: hrs <= 24 ? `Departing in ${hrs}h` : 'Departing Within 48h',
      subLabelZh: '行前准备黄金窗口 · 检查证件与天气穿搭',
      subLabelEn: 'Final 48h prep · Check ID, weather & outfits',
      progressPct,
      urgentPreTrip: true,
    };
  }

  return {
    phase: 'upcoming',
    isPreDeparture: true,
    daysLeft,
    hoursLeft: totalHours,
    labelZh: `距出发还有 ${daysLeft} 天`,
    labelEn: `${daysLeft} Days Until Departure`,
    subLabelZh: `${order.checkInDate} 入住 · 共 ${dayCount} 天行程`,
    subLabelEn: `Check-in ${order.checkInDate} · ${dayCount}-day trip`,
    progressPct,
    urgentPreTrip: daysLeft <= 5,
  };
}

export interface PreTripWeatherSummary {
  destination: string;
  regionLabel: string;
  days: DailyWeather[];
  source: 'live' | 'climate';
  tempMin: number;
  tempMax: number;
  hasRain: boolean;
  hasSnow: boolean;
  hasCold: boolean;
  hasHot: boolean;
  isSunny: boolean;
  severeAlert: SevereWeatherAlert | null;
}

export async function loadPreTripWeatherSummary(params: {
  destination: string;
  checkInDate: string;
  dayCount: number;
  isOnline: boolean;
  signal?: AbortSignal;
  orderForAlert?: BookingOrder;
}): Promise<PreTripWeatherSummary> {
  const { destination, checkInDate, dayCount, isOnline, signal, orderForAlert } =
    params;
  const profile =
    DESTINATION_WEATHER_PROFILES[destination] ??
    DESTINATION_WEATHER_PROFILES['上海'];

  const livePayload = isOnline
    ? await fetchDestinationForecast(destination, signal)
    : null;

  const days: DailyWeather[] = [];
  for (let i = 0; i < dayCount; i++) {
    const info = addDaysYmdWeather(checkInDate, i);
    const hitIdx = livePayload ? livePayload.time.indexOf(info.ymd) : -1;

    if (livePayload && hitIdx !== -1) {
      const code = livePayload.weather_code[hitIdx] ?? 1;
      const tMax = livePayload.temperature_2m_max[hitIdx];
      const tMin = livePayload.temperature_2m_min[hitIdx];
      if (typeof tMax === 'number' && typeof tMin === 'number') {
        const mapped = mapWmoCode(code);
        days.push({
          dateYmd: info.ymd,
          dateLabel: info.shortLabel,
          dayLabel: `第${i + 1}天`,
          kind: mapped.kind,
          condition: mapped.condition,
          tempMin: Math.round(tMin),
          tempMax: Math.round(tMax),
          source: 'live',
        });
        continue;
      }
    }

    days.push(
      buildFallbackDayWeather(
        profile,
        info.ymd,
        info.shortLabel,
        i,
        info.monthIdx,
        info.dayNum
      )
    );
  }

  const tempMin =
    days.length > 0 ? Math.min(...days.map((d) => d.tempMin)) : 12;
  const tempMax =
    days.length > 0 ? Math.max(...days.map((d) => d.tempMax)) : 22;

  return {
    destination,
    regionLabel: profile.regionLabel,
    days,
    source: days.some((d) => d.source === 'live') ? 'live' : 'climate',
    tempMin,
    tempMax,
    hasRain: days.some((d) => d.kind === 'rain' || d.kind === 'storm'),
    hasSnow: days.some((d) => d.kind === 'snow'),
    hasCold: tempMin <= 5,
    hasHot: tempMax >= 27,
    isSunny: days.some((d) => d.kind === 'sunny'),
    severeAlert: orderForAlert
      ? evaluateSevereWeatherAlert(orderForAlert, livePayload)
      : null,
  };
}

export interface UnifiedPackingItem {
  id: string;
  item: string;
  category: string;
  reason: string;
  priority: 'essential' | 'recommended';
}

export interface UnifiedOutfitTip {
  dayLabel: string;
  dateLabel?: string;
  condition?: string;
  tempRange: string;
  outfitHeadline: string;
  outfitDetail: string;
}

export interface UnifiedPreTripAdvice {
  headline: string;
  packingList: UnifiedPackingItem[];
  outfitTips: UnifiedOutfitTip[];
  reminders: string[];
  aiGenerated?: boolean;
}

export function buildUnifiedPreTripAdvice(params: {
  destination: string;
  title: string;
  theme: BookingOrder['theme'];
  sceneText: string;
  weather: PreTripWeatherSummary;
  locale?: ItineraryLocale;
}): UnifiedPreTripAdvice {
  const { destination, title, theme, sceneText, weather, locale = 'zh' } =
    params;
  const isEn = locale === 'en';
  const isIsland = theme === 'ocean' || destination === '东极岛';
  const isSnow =
    theme === 'snow' || destination === '长白山' || weather.hasSnow;
  const isDesert = theme === 'desert' || destination === '腾格里';
  const isForestOrMountain =
    theme === 'forest' ||
    theme === 'autumn' ||
    destination === '莫干山' ||
    destination === '林芝' ||
    destination === '喀纳斯';
  const isFamily = /亲子|家庭|儿童|family|kid/i.test(sceneText);

  const items: UnifiedPackingItem[] = [
    {
      id: 'id-card',
      item: isEn ? 'ID Card & E-Voucher QR' : '身份证件与行程核销码',
      category: isEn ? 'Docs' : '证件与凭证',
      reason: isEn
        ? 'Required for lodge check-in and all venue QR scans'
        : '办理入住与核销各节点权益必备（云栖支持离线通码）',
      priority: 'essential',
    },
  ];

  if (weather.hasCold || isSnow) {
    items.push({
      id: 'warm-shell',
      item: isSnow
        ? isEn
          ? 'Waterproof Down Jacket + Thermal Base'
          : '防风防水羽绒服 + 保暖抓绒内搭'
        : isEn
        ? 'Windproof Warm Coat + Knit Layer'
        : '防风保暖外套 + 针织内搭',
      category: isEn ? 'Apparel' : '服饰穿搭',
      reason: isEn
        ? `Morning/night lows near ${weather.tempMin}°C`
        : `当地早晚最低约 ${weather.tempMin}°C，三明治穿法更易调节温差`,
      priority: 'essential',
    });
    items.push({
      id: 'non-slip-boots',
      item: isSnow
        ? isEn
          ? 'Non-slip Snow Boots & Gloves'
          : '防滑防水雪地靴 + 触屏保暖手套'
        : isEn
        ? 'Comfortable Walking Shoes'
        : '防滑舒适徒步/休闲鞋',
      category: isEn ? 'Footwear' : '服饰穿搭',
      reason: isEn
        ? 'Keeps feet dry and steady outdoors'
        : '雪地或山谷石阶防滑保暖',
      priority: 'essential',
    });
  } else if (weather.hasHot) {
    items.push({
      id: 'breathable-wear',
      item: isEn
        ? 'Breathable Linen Wear + Light Cardigan'
        : '透气棉麻换洗衣物 + 轻薄防晒开衫',
      category: isEn ? 'Apparel' : '服饰穿搭',
      reason: isEn
        ? `Daytime highs up to ${weather.tempMax}°C, cool indoors`
        : `日间最高 ${weather.tempMax}°C，室内空调与傍晚微凉可叠穿`,
      priority: 'essential',
    });
  } else {
    items.push({
      id: 'layered-jacket',
      item: isEn
        ? 'Light Windbreaker + Layered Tee'
        : '防风轻外套 + 舒适内搭长短袖',
      category: isEn ? 'Apparel' : '服饰穿搭',
      reason: isEn
        ? `Mild ${weather.tempMin}°C–${weather.tempMax}°C with day-night shift`
        : `${weather.tempMin}°C~${weather.tempMax}°C 温差明显，随时穿脱`,
      priority: 'essential',
    });
  }

  if (weather.hasRain) {
    items.push({
      id: 'rain-gear',
      item: isEn
        ? 'Compact Umbrella / Light Rain Shell'
        : '轻便折叠伞 / 防水冲锋外搭',
      category: isEn ? 'Weather Gear' : '气候防护',
      reason: isEn
        ? 'Rain forecast during your stay window'
        : '行程时段预计有降水，备用不误出片与户外漫步',
      priority: 'essential',
    });
  }

  if (isIsland) {
    items.push({
      id: 'island-kit',
      item: isEn
        ? 'Motion-sickness Patch + Reef-safe Sunscreen'
        : '晕船贴 + 高倍防水防晒霜',
      category: isEn ? 'Marine' : '海岛专备',
      reason: isEn
        ? 'Ferry crossing comfort & strong sea UV'
        : '登岛轮渡稳行及海面强紫外线防护',
      priority: 'essential',
    });
  }

  if (isDesert) {
    items.push({
      id: 'desert-kit',
      item: isEn
        ? 'UV Sunglasses, Face Scarf & Lip Balm'
        : '防风沙魔术巾 + UV墨镜 + 保湿唇膏',
      category: isEn ? 'Desert' : '大漠专备',
      reason: isEn
        ? 'Dry air & fine sand protection'
        : '大漠干燥日照强，防晒防沙护眼必备',
      priority: 'essential',
    });
  }

  if (isForestOrMountain) {
    items.push({
      id: 'outdoor-spray',
      item: isEn
        ? 'Mosquito Repellent & Power Bank'
        : '植物驱蚊液 + 便携充电宝',
      category: isEn ? 'Outdoor' : '山野轻装',
      reason: isEn
        ? 'Forest trails & outdoor photo stops'
        : '竹海林间徒步防蚊虫及户外拍摄续航',
      priority: 'recommended',
    });
  }

  if (isFamily) {
    items.push({
      id: 'family-kit',
      item: isEn
        ? 'Kids Spare Outfits & Wet Wipes'
        : '儿童备用换洗衣物 + 湿巾与常备创可贴',
      category: isEn ? 'Family' : '亲子专备',
      reason: isEn
        ? 'Handy for outdoor crafts and farm feeding'
        : '亲子手作、自然探索弄脏可随时更换',
      priority: 'recommended',
    });
  }

  const outfitTips: UnifiedOutfitTip[] = weather.days.slice(0, 3).map((d) => {
    const isColdDay = d.tempMin <= 6;
    const isWarmDay = d.tempMax >= 26;
    const isRainDay = d.kind === 'rain' || d.kind === 'storm';

    let headline = isEn
      ? 'Light Windbreaker + Comfort Sneakers'
      : '轻薄防风外套 + 舒适徒步鞋';
    let detail = isEn
      ? `${d.condition} ${d.tempMin}°C–${d.tempMax}°C · Easy to layer from morning to dusk.`
      : `${d.condition} ${d.tempMin}°C~${d.tempMax}°C，昼夜温差建议内搭纯棉+防风外搭。`;

    if (d.kind === 'snow' || isColdDay) {
      headline = isEn
        ? 'Thermal Base + Fleece + Puffer'
        : '保暖内搭 + 抓绒中层 + 防风厚外套';
      detail = isEn
        ? `Cold ${d.tempMin}°C–${d.tempMax}°C · Add beanie & non-slip footwear.`
        : `低温 ${d.tempMin}°C~${d.tempMax}°C，建议叠加围巾手套与防滑鞋靴。`;
    } else if (isRainDay) {
      headline = isEn
        ? 'Water-repellent Shell + Dark Trousers'
        : '防泼水冲锋衣 + 速干长裤/防滑鞋';
      detail = isEn
        ? `Rainy ${d.tempMin}°C–${d.tempMax}°C · Keep hands free with a light shell.`
        : `降水天气（${d.tempMin}°C~${d.tempMax}°C），避免纯棉厚裤与浅色帆布鞋。`;
    } else if (isWarmDay) {
      headline = isEn
        ? 'Breathable Linen + Sun Hat'
        : '透气亚麻/棉质短袖 + 防晒冰袖/遮阳帽';
      detail = isEn
        ? `Warm ${d.tempMin}°C–${d.tempMax}°C · Pack a light shawl for indoor AC.`
        : `日间偏暖（${d.tempMin}°C~${d.tempMax}°C），备一件薄开衫应对室内冷气。`;
    }

    return {
      dayLabel: d.dayLabel,
      dateLabel: d.dateLabel,
      condition: d.condition,
      tempRange: `${d.tempMin}°C~${d.tempMax}°C`,
      outfitHeadline: headline,
      outfitDetail: detail,
    };
  });

  const reminders: string[] = [
    isEn
      ? `All-inclusive concierge covers core gear for "${title}"; pack personal essentials only.`
      : `「${title}」已含核心场地与专享装备，轻装出行即可。`,
  ];
  if (weather.severeAlert) {
    reminders.unshift(
      isEn
        ? `${weather.severeAlert.titleEn}: ${weather.severeAlert.summaryEn}`
        : `${weather.severeAlert.titleZh}：${weather.severeAlert.summaryZh}`
    );
  } else if (isIsland || weather.hasRain) {
    reminders.push(
      isEn
        ? 'Watch ferry/outdoor notices 24h before arrival; itinerary supports flexible adjustments.'
        : '出行前 24 小时留意航渡与户外提示，如遇变天可在行程页一键改期或退款试算。'
    );
  }

  return {
    headline: isEn
      ? `${destination} · ${weather.tempMin}°C–${weather.tempMax}°C Pre-Trip Guide`
      : `${destination} · ${weather.tempMin}°C~${weather.tempMax}°C 行前与穿搭一体化指南`,
    packingList: items,
    outfitTips,
    reminders,
    aiGenerated: false,
  };
}

export interface StepOutfitGuidance {
  headline: string;
  layers: string[];
  footwear: string;
  accessories: string[];
  environmentTip?: string;
  weatherBadge: string;
  source: 'local' | 'ai';
}

export function buildStepOutfitGuidance(
  order: BookingOrder,
  step: ItineraryStep,
  locale: ItineraryLocale = 'zh'
): StepOutfitGuidance {
  const isEn = locale === 'en';
  const snap = getStepWeatherSnapshot(order, step.day);
  const text = `${step.title} ${step.location} ${order.destination}`.toLowerCase();
  const isWater = /船|渡|岛|帆|海|渔|艇|溪|漂|温泉|泡池|spa|beach|ferry|boat/i.test(
    text
  );
  const isTrail = /徒步|森林|竹海|山|古村|石阶|草原|骑行|hike|trail|forest/i.test(
    text
  );
  const isDining = /晚宴|餐厅|茶|酒|夜|美食|dinner|tea|bar/i.test(text);
  const isSnow = /雪|滑雪|冰|ski|snow/i.test(text) || snap.tempMin <= 2;

  const layers: string[] = [];
  if (isSnow) {
    layers.push(
      isEn ? 'Thermal base + Fleece mid-layer' : '速干保暖内衣 + 抓绒中层',
      isEn ? 'Windproof down or ski outer shell' : '防风防水羽绒/滑雪外搭'
    );
  } else if (snap.tempMax >= 27) {
    layers.push(
      isEn ? 'Breathable linen/cotton top' : '透气棉麻/速干轻薄上衣',
      isEn ? 'Light sun-shield cardigan for AC rooms' : '随身薄防晒开衫（防冷气与日晒）'
    );
  } else {
    layers.push(
      isEn ? 'Soft knit or long-sleeve tee' : '舒适纯棉长袖或薄针织内搭',
      isEn ? 'Packable windbreaker for morning/evening' : '防风轻外套（早晚温差随时加减）'
    );
  }

  const footwear = isWater
    ? isEn
      ? 'Non-slip water-friendly sandals or sneakers'
      : '防滑涉水凉鞋或透气运动鞋'
    : isTrail
    ? isEn
      ? 'Grippy cushioned walking shoes'
      : '防滑减震徒步鞋（石阶/山路更省力）'
    : isDining
    ? isEn
      ? 'Smart-casual loafers or clean sneakers'
      : '休闲乐福鞋或整洁小白鞋（适合作坊/晚宴）'
    : isEn
    ? 'Comfortable walking sneakers'
    : '舒适轻便休闲鞋';

  const accessories: string[] = [];
  if (/雨|雷/.test(snap.condition)) {
    accessories.push(isEn ? 'Compact umbrella' : '随身折叠晴雨伞');
  }
  if (isWater || snap.condition === '晴朗') {
    accessories.push(
      isEn ? 'UV sunglasses & sunscreen' : 'UV 墨镜与防晒霜'
    );
  }
  if (isTrail) {
    accessories.push(isEn ? 'Light daypack & water bottle' : '轻便双肩包与饮水壶');
  }
  if (accessories.length === 0) {
    accessories.push(
      isEn ? 'Power bank & e-voucher phone ready' : '便携充电宝（扫码核销保电）'
    );
  }

  return {
    headline: isEn
      ? `${snap.condition} ${snap.tempMin}°C–${snap.tempMax}°C · ${layers[0]}`
      : `${snap.condition} ${snap.tempMin}°C~${snap.tempMax}°C · 建议「${layers[0]}」`,
    layers,
    footwear,
    accessories,
    weatherBadge: `${snap.dateYmd.slice(5)} ${snap.condition} ${snap.tempMin}°~${snap.tempMax}°C`,
    source: 'local',
  };
}

const PRETRIP_CHECKED_PREFIX = 'yunqi_pretrip_checked_v1_';

export function hasSavedPreTripCheckedIds(scopeKey: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return (
      window.localStorage.getItem(`${PRETRIP_CHECKED_PREFIX}${scopeKey}`) !== null
    );
  } catch {
    return false;
  }
}

export function loadPreTripCheckedIds(scopeKey: string): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(
      `${PRETRIP_CHECKED_PREFIX}${scopeKey}`
    );
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string')
      : [];
  } catch {
    return [];
  }
}

export function savePreTripCheckedIds(scopeKey: string, ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${PRETRIP_CHECKED_PREFIX}${scopeKey}`,
      JSON.stringify(ids)
    );
  } catch {
    // ignore storage errors
  }
}

export function resolvePackageMetaForOrder(
  order: BookingOrder
): PackageItem | undefined {
  return PACKAGES.find((p) => p.id === order.packageId);
}
