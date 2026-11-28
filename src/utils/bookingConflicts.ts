export interface BookingConflictItem {
  type: 'holiday' | 'weather';
  title: string;
  detail: string;
}

export interface BookingConflictReport {
  hasConflict: boolean;
  severity: 'none' | 'warning' | 'high';
  conflicts: BookingConflictItem[];
  recommendedSafeDate: string;
}

interface HolidayWindow {
  name: string;
  start: string;
  end: string;
  tip: string;
}

const HOLIDAY_WINDOWS: HolidayWindow[] = [
  { name: '元旦假期', start: '01-01', end: '01-03', tip: '元旦短假热门度假地客流集中，接驳与房态紧张' },
  { name: '春节黄金周', start: '01-28', end: '02-04', tip: '春节团圆高峰期，机票与精品房源溢价较高' },
  { name: '春节错峰期', start: '02-15', end: '02-23', tip: '春节假期峰值期，景区与交通接驳压力大' },
  { name: '清明假期', start: '04-04', end: '04-06', tip: '清明踏青客流叠加高速车流，建议预留通勤余量' },
  { name: '五一黄金周', start: '05-01', end: '05-05', tip: '五一全平台预订峰值，热门海岛与古村人流密集' },
  { name: '端午假期', start: '05-31', end: '06-02', tip: '端午短途避暑客流集中' },
  { name: '端午顺延峰', start: '06-19', end: '06-21', tip: '端午小长假期间周边接驳高峰' },
  { name: '国庆黄金周', start: '10-01', end: '10-07', tip: '国庆长假全国客流峰值，部分景区实行限流预约' },
  { name: '中秋国庆连休', start: '09-25', end: '10-07', tip: '秋假连休客流高峰，住宿与包车价格大幅上浮' },
];

interface SeasonalWeatherRule {
  keywords: string[];
  months: number[];
  title: string;
  detail: string;
  safeOffsetDays: number;
}

const SEASONAL_WEATHER_RULES: SeasonalWeatherRule[] = [
  {
    keywords: ['东极岛', '舟山', '海岛', '三亚', '涠洲岛'],
    months: [7, 8, 9],
    title: '夏秋台风季风浪停航风险',
    detail: '7–9月为东南沿海台风高发窗，轮渡/快艇可能因阵风临时停航，建议避开大风时段或预留机动日。',
    safeOffsetDays: 14,
  },
  {
    keywords: ['长白山', '喀纳斯', '阿勒泰', '雪乡', '漠河'],
    months: [12, 1, 2],
    title: '冬季极寒降雪与山路管制预警',
    detail: '12–2月高纬雪区易遇暴雪及盘山路临时封闭，户外体感温度极低，需确保四驱接驳与防寒装备齐全。',
    safeOffsetDays: 21,
  },
  {
    keywords: ['腾格里', '敦煌', '阿拉善', '沙漠'],
    months: [4, 5, 7, 8],
    title: '春季沙尘或盛夏极热风险',
    detail: '4–5月偶发强风扬沙，7–8月午后地表极热，建议避开正午户外徒步或改选初秋清爽档期。',
    safeOffsetDays: 18,
  },
  {
    keywords: ['林芝', '丽江', '香格里拉', '川西', '稻城'],
    months: [6, 7, 8],
    title: '高原雨季强降雨与塌方风险',
    detail: '6–8月西南横断山脉进入集中降雨季，峡谷路段可能遇落石或滑坡绕行，能见度亦受云雾影响。',
    safeOffsetDays: 16,
  },
  {
    keywords: ['莫干山', '黄山', '安吉', '杭州'],
    months: [6, 7],
    title: '江南梅雨季连阴雨潮湿预警',
    detail: '6月中旬至7月初为江浙梅雨窗，山野步道湿滑且云海多雾，露营及观星体验受影响较大。',
    safeOffsetDays: 14,
  },
];

function parseDateSafe(ymd: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseDaysFromDuration(duration: string): number {
  const m = /(\d+)\s*天/.exec(duration);
  return m ? Math.max(1, Math.min(10, Number(m[1]))) : 3;
}

export function checkBookingConflicts(
  destination: string,
  checkInDate: string,
  duration = '3天2晚'
): BookingConflictReport {
  const start = parseDateSafe(checkInDate);
  if (!start) {
    return {
      hasConflict: false,
      severity: 'none',
      conflicts: [],
      recommendedSafeDate: checkInDate,
    };
  }

  const tripDays = parseDaysFromDuration(duration);
  const conflicts: BookingConflictItem[] = [];
  const seenHoliday = new Set<string>();
  const seenWeather = new Set<string>();

  for (let offset = 0; offset < tripDays; offset++) {
    const cur = new Date(start);
    cur.setDate(start.getDate() + offset);
    const mmdd = `${String(cur.getMonth() + 1).padStart(2, '0')}-${String(cur.getDate()).padStart(2, '0')}`;
    const month = cur.getMonth() + 1;

    for (const h of HOLIDAY_WINDOWS) {
      if (mmdd >= h.start && mmdd <= h.end && !seenHoliday.has(h.name)) {
        seenHoliday.add(h.name);
        conflicts.push({
          type: 'holiday',
          title: `命中「${h.name}」出行高峰`,
          detail: h.tip,
        });
      }
    }

    for (const rule of SEASONAL_WEATHER_RULES) {
      if (
        rule.months.includes(month) &&
        rule.keywords.some((kw) => destination.includes(kw)) &&
        !seenWeather.has(rule.title)
      ) {
        seenWeather.add(rule.title);
        conflicts.push({
          type: 'weather',
          title: rule.title,
          detail: rule.detail,
        });
      }
    }
  }

  const safeDate = new Date(start);
  if (conflicts.some((c) => c.type === 'holiday')) {
    safeDate.setDate(safeDate.getDate() + 8);
  } else if (conflicts.some((c) => c.type === 'weather')) {
    safeDate.setDate(safeDate.getDate() + 15);
  }
  // Prefer Tuesday/Wednesday off-peak departure if moved
  if (conflicts.length > 0) {
    const dow = safeDate.getDay();
    if (dow === 5) safeDate.setDate(safeDate.getDate() + 4);
    else if (dow === 6) safeDate.setDate(safeDate.getDate() + 3);
    else if (dow === 0) safeDate.setDate(safeDate.getDate() + 2);
  }

  return {
    hasConflict: conflicts.length > 0,
    severity: conflicts.length >= 2 ? 'high' : conflicts.length === 1 ? 'warning' : 'none',
    conflicts,
    recommendedSafeDate: formatYmd(safeDate),
  };
}
