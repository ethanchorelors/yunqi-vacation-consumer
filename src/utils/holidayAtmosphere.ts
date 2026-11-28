export type HolidayKey =
  | 'spring_festival'
  | 'mid_autumn'
  | 'national_day'
  | 'dragon_boat'
  | 'qingming'
  | 'labor_day'
  | 'new_year';

export type HolidayParticleKind =
  | 'lantern'
  | 'moon'
  | 'spark'
  | 'leaf'
  | 'willow'
  | 'snow';

export interface HolidaySpec {
  key: HolidayKey;
  name: string;
  shortLabel: string;
  editionLabel: string;
  greeting: string;
  particleKind: HolidayParticleKind;
  primaryColor: string;
  secondaryColor: string;
}

export const HOLIDAY_PRESETS: HolidaySpec[] = [
  {
    key: 'spring_festival',
    name: '春节',
    shortLabel: '春节红灯笼',
    editionLabel: '春节限定 · 暖灯守岁礼遇',
    greeting: '新春灯火映山海，团圆度假享全包年味仪式感',
    particleKind: 'lantern',
    primaryColor: '#dc2626',
    secondaryColor: '#f59e0b',
  },
  {
    key: 'mid_autumn',
    name: '中秋',
    shortLabel: '中秋月影',
    editionLabel: '中秋限定 · 桂影赏月专场',
    greeting: '一轮清辉落宿集，竹海听潮共赏中秋月影',
    particleKind: 'moon',
    primaryColor: '#eab308',
    secondaryColor: '#fef08a',
  },
  {
    key: 'national_day',
    name: '国庆',
    shortLabel: '国庆星辉',
    editionLabel: '国庆礼遇 · 金秋山河漫游',
    greeting: '金秋长假踏山海，已同步切换国庆欢庆光影氛围',
    particleKind: 'spark',
    primaryColor: '#ef4444',
    secondaryColor: '#fbbf24',
  },
  {
    key: 'dragon_boat',
    name: '端午',
    shortLabel: '端午艾韵',
    editionLabel: '端午限定 · 青艾竹香礼',
    greeting: '端午安康，山野溪谷青叶拂风伴您松弛出行',
    particleKind: 'leaf',
    primaryColor: '#16a34a',
    secondaryColor: '#86efac',
  },
  {
    key: 'qingming',
    name: '清明',
    shortLabel: '清明烟雨',
    editionLabel: '清明踏青 · 柳风春山行',
    greeting: '春和景明宜踏青，细柳微风相伴慢行江南与林海',
    particleKind: 'willow',
    primaryColor: '#22c55e',
    secondaryColor: '#bae6fd',
  },
  {
    key: 'labor_day',
    name: '五一',
    shortLabel: '五一焕新',
    editionLabel: '五一假日 · 初夏出逃计划',
    greeting: '劳动节小长假开启，轻装赴约山野海风',
    particleKind: 'spark',
    primaryColor: '#f97316',
    secondaryColor: '#fde047',
  },
  {
    key: 'new_year',
    name: '元旦',
    shortLabel: '元旦星雪',
    editionLabel: '元旦迎新 · 冬日暖汤礼',
    greeting: '新年第一程已备好，星雪温泉伴您开启新岁',
    particleKind: 'snow',
    primaryColor: '#38bdf8',
    secondaryColor: '#f8fafc',
  },
];

interface StatutoryRange {
  startYmd: string;
  endYmd: string;
  key: HolidayKey;
}

const STATUTORY_RANGES: StatutoryRange[] = [
  // 2025
  { startYmd: '2025-01-01', endYmd: '2025-01-01', key: 'new_year' },
  { startYmd: '2025-01-28', endYmd: '2025-02-04', key: 'spring_festival' },
  { startYmd: '2025-04-04', endYmd: '2025-04-06', key: 'qingming' },
  { startYmd: '2025-05-01', endYmd: '2025-05-05', key: 'labor_day' },
  { startYmd: '2025-05-31', endYmd: '2025-06-02', key: 'dragon_boat' },
  { startYmd: '2025-10-01', endYmd: '2025-10-05', key: 'national_day' },
  { startYmd: '2025-10-06', endYmd: '2025-10-06', key: 'mid_autumn' },
  { startYmd: '2025-10-07', endYmd: '2025-10-08', key: 'national_day' },
  // 2026
  { startYmd: '2026-01-01', endYmd: '2026-01-03', key: 'new_year' },
  { startYmd: '2026-02-16', endYmd: '2026-02-23', key: 'spring_festival' },
  { startYmd: '2026-04-04', endYmd: '2026-04-06', key: 'qingming' },
  { startYmd: '2026-05-01', endYmd: '2026-05-05', key: 'labor_day' },
  { startYmd: '2026-06-19', endYmd: '2026-06-21', key: 'dragon_boat' },
  { startYmd: '2026-09-25', endYmd: '2026-09-27', key: 'mid_autumn' },
  { startYmd: '2026-10-01', endYmd: '2026-10-07', key: 'national_day' },
  // 2027
  { startYmd: '2027-01-01', endYmd: '2027-01-03', key: 'new_year' },
  { startYmd: '2027-02-05', endYmd: '2027-02-12', key: 'spring_festival' },
  { startYmd: '2027-04-04', endYmd: '2027-04-06', key: 'qingming' },
  { startYmd: '2027-05-01', endYmd: '2027-05-05', key: 'labor_day' },
  { startYmd: '2027-06-09', endYmd: '2027-06-11', key: 'dragon_boat' },
  { startYmd: '2027-09-15', endYmd: '2027-09-17', key: 'mid_autumn' },
  { startYmd: '2027-10-01', endYmd: '2027-10-07', key: 'national_day' },
];

export function formatLocalYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseLocalYmdStart(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

function parseLocalYmdEnd(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1, 23, 59, 59, 999);
}

function buildFallbackSolarRanges(year: number): StatutoryRange[] {
  return [
    { startYmd: `${year}-01-01`, endYmd: `${year}-01-03`, key: 'new_year' },
    { startYmd: `${year}-04-04`, endYmd: `${year}-04-06`, key: 'qingming' },
    { startYmd: `${year}-05-01`, endYmd: `${year}-05-05`, key: 'labor_day' },
    { startYmd: `${year}-10-01`, endYmd: `${year}-10-07`, key: 'national_day' },
  ];
}

function getCandidateRanges(now: Date): StatutoryRange[] {
  const year = now.getFullYear();
  const knownYears = new Set(STATUTORY_RANGES.map((r) => Number(r.startYmd.slice(0, 4))));
  const extra: StatutoryRange[] = [];
  if (!knownYears.has(year)) extra.push(...buildFallbackSolarRanges(year));
  if (!knownYears.has(year + 1)) extra.push(...buildFallbackSolarRanges(year + 1));
  return [...STATUTORY_RANGES, ...extra].sort((a, b) =>
    a.startYmd.localeCompare(b.startYmd)
  );
}

export function detectStatutoryHoliday(now: Date = new Date()): HolidaySpec | null {
  const ymd = formatLocalYmd(now);
  const exact = STATUTORY_RANGES.find(
    (r) => ymd >= r.startYmd && ymd <= r.endYmd
  );
  if (exact) {
    return HOLIDAY_PRESETS.find((p) => p.key === exact.key) ?? null;
  }

  // 公历固定法定节假日兜底（跨年份）
  const mmdd = ymd.slice(5);
  if (mmdd >= '01-01' && mmdd <= '01-03') {
    return HOLIDAY_PRESETS.find((p) => p.key === 'new_year') ?? null;
  }
  if (mmdd >= '04-04' && mmdd <= '04-06') {
    return HOLIDAY_PRESETS.find((p) => p.key === 'qingming') ?? null;
  }
  if (mmdd >= '05-01' && mmdd <= '05-05') {
    return HOLIDAY_PRESETS.find((p) => p.key === 'labor_day') ?? null;
  }
  if (mmdd >= '10-01' && mmdd <= '10-07') {
    return HOLIDAY_PRESETS.find((p) => p.key === 'national_day') ?? null;
  }
  return null;
}

export function detectUpcomingStatutoryHoliday(
  now: Date = new Date(),
  lookaheadDays = 45
): HolidaySpec | null {
  const ymd = formatLocalYmd(now);
  const todayStart = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    0,
    0,
    0,
    0
  );
  const candidates = getCandidateRanges(now);
  const upcoming = candidates.find((r) => {
    if (r.startYmd <= ymd) return false;
    const startDate = parseLocalYmdStart(r.startYmd);
    const diffDays = Math.ceil(
      (startDate.getTime() - todayStart.getTime()) / 86400000
    );
    return diffDays > 0 && diffDays <= lookaheadDays;
  });
  if (!upcoming) return null;
  return HOLIDAY_PRESETS.find((p) => p.key === upcoming.key) ?? null;
}

export interface StatutoryHolidayCountdownInfo {
  spec: HolidaySpec;
  startYmd: string;
  endYmd: string;
  totalDays: number;
  status: 'upcoming' | 'ongoing';
  daysRemaining: number;
  hours: number;
  minutes: number;
  seconds: number;
  currentDayIndex?: number;
}

export function computeStatutoryHolidayCountdown(
  now: Date = new Date(),
  holidayHint?: HolidaySpec | boolean | null
): StatutoryHolidayCountdownInfo | null {
  if (!holidayHint) return null;

  const ymd = formatLocalYmd(now);
  const candidates = getCandidateRanges(now);
  const hintKey =
    typeof holidayHint === 'object' && holidayHint !== null
      ? holidayHint.key
      : null;

  let matchedRange: StatutoryRange | undefined;
  if (hintKey) {
    matchedRange =
      candidates.find(
        (r) => r.key === hintKey && ymd >= r.startYmd && ymd <= r.endYmd
      ) ?? candidates.find((r) => r.key === hintKey && r.startYmd > ymd);
  }
  if (!matchedRange) {
    matchedRange =
      candidates.find((r) => ymd >= r.startYmd && ymd <= r.endYmd) ??
      candidates.find((r) => r.startYmd > ymd);
  }
  if (!matchedRange) return null;

  const spec =
    (typeof holidayHint === 'object' && holidayHint !== null
      ? holidayHint
      : HOLIDAY_PRESETS.find((p) => p.key === matchedRange!.key)) ??
    HOLIDAY_PRESETS[0];

  const startAt = parseLocalYmdStart(matchedRange.startYmd);
  const endAt = parseLocalYmdEnd(matchedRange.endYmd);
  const totalDays = Math.max(
    1,
    Math.round(
      (parseLocalYmdStart(matchedRange.endYmd).getTime() - startAt.getTime()) /
        86400000
    ) + 1
  );

  const isOngoing =
    now.getTime() >= startAt.getTime() && now.getTime() <= endAt.getTime();
  const targetMs = isOngoing ? endAt.getTime() : startAt.getTime();
  const diffMs = Math.max(0, targetMs - now.getTime());
  const totalSec = Math.floor(diffMs / 1000);
  const daysRemaining = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  const currentDayIndex = isOngoing
    ? Math.min(
        totalDays,
        Math.max(
          1,
          Math.floor((now.getTime() - startAt.getTime()) / 86400000) + 1
        )
      )
    : undefined;

  return {
    spec,
    startYmd: matchedRange.startYmd,
    endYmd: matchedRange.endYmd,
    totalDays,
    status: isOngoing ? 'ongoing' : 'upcoming',
    daysRemaining,
    hours,
    minutes,
    seconds,
    currentDayIndex,
  };
}

export interface CalendarSpecialDay {
  key: string;
  name: string;
  nameEn: string;
  category: 'holiday' | 'festival' | 'anniversary';
  greeting: string;
  greetingEn: string;
  primaryColor: string;
  secondaryColor: string;
}

const HOLIDAY_NAME_EN: Record<HolidayKey, string> = {
  spring_festival: 'Spring Festival',
  mid_autumn: 'Mid-Autumn Festival',
  national_day: 'National Day',
  dragon_boat: 'Dragon Boat Festival',
  qingming: 'Qingming Festival',
  labor_day: 'Labor Day',
  new_year: "New Year's Day",
};

interface SpecialOccasionEntry {
  key: string;
  mmdd?: string;
  exactYmd?: string[];
  name: string;
  nameEn: string;
  category: 'festival' | 'anniversary';
  greeting: string;
  greetingEn: string;
  primaryColor: string;
  secondaryColor: string;
}

const SPECIAL_OCCASION_ENTRIES: SpecialOccasionEntry[] = [
  {
    key: 'valentines',
    mmdd: '02-14',
    name: '情人节',
    nameEn: "Valentine's Day",
    category: 'anniversary',
    greeting: '浪漫礼遇日 · 适合预订私密海景或星空双人假期',
    greetingEn: 'Romantic celebration day — ideal for a curated couples stay',
    primaryColor: '#e11d48',
    secondaryColor: '#fda4af',
  },
  {
    key: 'womens_day',
    mmdd: '03-08',
    name: '女神节',
    nameEn: "Women's Day",
    category: 'festival',
    greeting: '悦己度假日 · 适合安排疗愈温泉与花艺下午茶',
    greetingEn: 'Self-care escape day — ideal for spa & afternoon tea retreats',
    primaryColor: '#ec4899',
    secondaryColor: '#fbcfe8',
  },
  {
    key: '520_day',
    mmdd: '05-20',
    name: '520纪念日',
    nameEn: '520 Love Day',
    category: 'anniversary',
    greeting: '心动告白纪念日 · 为双人微度假点亮专属仪式感',
    greetingEn: 'Special celebration of love — add ritual to a weekend getaway',
    primaryColor: '#f43f5e',
    secondaryColor: '#fecdd3',
  },
  {
    key: 'childrens_day',
    mmdd: '06-01',
    name: '儿童节',
    nameEn: "Children's Day",
    category: 'festival',
    greeting: '欢乐亲子日 · 森林营地与海岛探索正当时',
    greetingEn: 'Family fun day — ideal for nature camps & family resorts',
    primaryColor: '#0ea5e9',
    secondaryColor: '#bae6fd',
  },
  {
    key: 'qixi',
    exactYmd: ['2025-08-29', '2026-08-19', '2027-08-08'],
    name: '七夕节',
    nameEn: 'Qixi Festival',
    category: 'anniversary',
    greeting: '东方七夕浪漫夜 · 星海露台与微醺晚宴最相宜',
    greetingEn: 'Traditional Qixi romance — perfect for stargazing dining',
    primaryColor: '#e11d48',
    secondaryColor: '#fda4af',
  },
  {
    key: 'teachers_day',
    mmdd: '09-10',
    name: '教师节',
    nameEn: "Teachers' Day",
    category: 'festival',
    greeting: '感念师恩暖心日 · 宜静享文化宿集与慢生活之旅',
    greetingEn: 'Day of gratitude — serene heritage retreats await',
    primaryColor: '#0d9488',
    secondaryColor: '#99f6e4',
  },
  {
    key: 'double_ninth',
    exactYmd: ['2025-10-29', '2026-10-18', '2027-10-08'],
    name: '重阳节',
    nameEn: 'Double Ninth',
    category: 'festival',
    greeting: '金秋登高敬老日 · 山野秋色正浓适合阖家漫游',
    greetingEn: 'Autumn mountain hike & family reunion day',
    primaryColor: '#d97706',
    secondaryColor: '#fde68a',
  },
  {
    key: 'singles_day_gift',
    mmdd: '11-11',
    name: '11.11礼遇日',
    nameEn: '11.11 Celebration',
    category: 'anniversary',
    greeting: '年度焕新礼遇日 · 犒赏自己的说走就走假期',
    greetingEn: 'Annual treat-yourself travel celebration',
    primaryColor: '#f97316',
    secondaryColor: '#fed7aa',
  },
  {
    key: 'thanksgiving',
    exactYmd: ['2025-11-27', '2026-11-26', '2027-11-25'],
    name: '感恩节',
    nameEn: 'Thanksgiving',
    category: 'festival',
    greeting: '暖冬感恩相聚日 · 与挚爱亲友共赴一场微醺晚宴',
    greetingEn: 'Warm gathering day — share a cozy seasonal dinner',
    primaryColor: '#d97706',
    secondaryColor: '#fde68a',
  },
  {
    key: 'winter_solstice',
    exactYmd: ['2025-12-21', '2026-12-22', '2027-12-22'],
    name: '冬至',
    nameEn: 'Winter Solstice',
    category: 'festival',
    greeting: '岁寒暖汤至 · 私汤温泉与围炉夜话仪式感拉满',
    greetingEn: 'Winter Solstice — hot springs & cozy fireside stays',
    primaryColor: '#0284c7',
    secondaryColor: '#bae6fd',
  },
  {
    key: 'christmas_eve',
    mmdd: '12-24',
    name: '平安夜',
    nameEn: 'Christmas Eve',
    category: 'festival',
    greeting: '星光平安夜 · 冬日雪景木屋与烛光晚餐已就绪',
    greetingEn: 'Festive Christmas Eve — snow cabins & candlelight dining',
    primaryColor: '#dc2626',
    secondaryColor: '#fde047',
  },
  {
    key: 'christmas',
    mmdd: '12-25',
    name: '圣诞节',
    nameEn: 'Christmas Day',
    category: 'festival',
    greeting: '冬日圣诞欢聚 · 礼遇氛围陪伴每段暖心旅程',
    greetingEn: 'Merry Christmas — festive holiday atmosphere all day',
    primaryColor: '#16a34a',
    secondaryColor: '#fca5a5',
  },
  {
    key: 'new_years_eve',
    mmdd: '12-31',
    name: '跨年夜',
    nameEn: "New Year's Eve",
    category: 'anniversary',
    greeting: '辞旧迎新跨年夜 · 在山海烟火中开启新一年序章',
    greetingEn: "New Year's Eve countdown — welcome the new year in style",
    primaryColor: '#7c3aed',
    secondaryColor: '#fde047',
  },
];

export function detectCalendarSpecialDay(ymd: string): CalendarSpecialDay | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;

  const exactStatutory = STATUTORY_RANGES.find(
    (r) => ymd >= r.startYmd && ymd <= r.endYmd
  );
  let statutorySpec: HolidaySpec | null = exactStatutory
    ? HOLIDAY_PRESETS.find((p) => p.key === exactStatutory.key) ?? null
    : null;

  const mmdd = ymd.slice(5);
  if (!statutorySpec) {
    if (mmdd >= '01-01' && mmdd <= '01-03') {
      statutorySpec = HOLIDAY_PRESETS.find((p) => p.key === 'new_year') ?? null;
    } else if (mmdd >= '04-04' && mmdd <= '04-06') {
      statutorySpec = HOLIDAY_PRESETS.find((p) => p.key === 'qingming') ?? null;
    } else if (mmdd >= '05-01' && mmdd <= '05-05') {
      statutorySpec = HOLIDAY_PRESETS.find((p) => p.key === 'labor_day') ?? null;
    } else if (mmdd >= '10-01' && mmdd <= '10-07') {
      statutorySpec = HOLIDAY_PRESETS.find((p) => p.key === 'national_day') ?? null;
    }
  }

  if (statutorySpec) {
    return {
      key: statutorySpec.key,
      name: statutorySpec.name,
      nameEn: HOLIDAY_NAME_EN[statutorySpec.key],
      category: 'holiday',
      greeting: statutorySpec.greeting,
      greetingEn: `${HOLIDAY_NAME_EN[statutorySpec.key]} holiday window — celebratory travel ritual active`,
      primaryColor: statutorySpec.primaryColor,
      secondaryColor: statutorySpec.secondaryColor,
    };
  }

  const occasion = SPECIAL_OCCASION_ENTRIES.find(
    (item) =>
      (item.exactYmd && item.exactYmd.includes(ymd)) ||
      (item.mmdd && item.mmdd === mmdd)
  );
  if (occasion) {
    return {
      key: occasion.key,
      name: occasion.name,
      nameEn: occasion.nameEn,
      category: occasion.category,
      greeting: occasion.greeting,
      greetingEn: occasion.greetingEn,
      primaryColor: occasion.primaryColor,
      secondaryColor: occasion.secondaryColor,
    };
  }

  return null;
}

