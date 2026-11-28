import { ThemeKey } from '../types/resort';

export type ItineraryLocale = 'zh' | 'en';

const LOCALE_STORAGE_KEY = 'yunqi_itinerary_locale';

export function getInitialItineraryLocale(): ItineraryLocale {
  if (typeof window === 'undefined') return 'zh';
  try {
    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    return saved === 'en' ? 'en' : 'zh';
  } catch {
    return 'zh';
  }
}

export function saveItineraryLocale(locale: ItineraryLocale): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Ignore storage quota errors
  }
}

const DESTINATION_EN: Record<string, string> = {
  东极岛: 'Dongji Island',
  莫干山: 'Moganshan',
  上海: 'Shanghai',
  宏村: 'Hongcun',
  长白山: 'Changbai Mountain',
  呼伦贝尔: 'Hulunbuir',
  腾格里: 'Tengger Desert',
  林芝: 'Nyingchi',
  喀纳斯: 'Kanas',
};

const THEME_NAME_EN: Record<ThemeKey, string> = {
  ocean: 'Ocean',
  forest: 'Forest',
  heritage: 'Heritage',
  grassland: 'Grassland',
  snow: 'Snow & Onsen',
  city: 'City',
  desert: 'Desert Oasis',
  blossom: 'Blossom Valley',
  autumn: 'Golden Autumn',
};

const PACKAGE_TITLE_EN: Record<string, string> = {
  东极岛听海两日: 'Dongji Island Coastal Escape (2D1N)',
  莫干山云海亲子两日: 'Moganshan Cloud-Sea Family Retreat (2D1N)',
  上海屋顶周末两日: 'Shanghai Rooftop Weekend (2D1N)',
  徽州古村慢活三日: 'Huizhou Ancient Village Slow Living (3D2N)',
  长白山亲子滑雪三日: 'Changbai Mountain Family Ski & Onsen (3D2N)',
  呼伦贝尔草原亲子四日: 'Hulunbuir Grassland Family Expedition (4D3N)',
  徽州非遗手作亲子两日: 'Huizhou Heritage Craft Family Stay (2D1N)',
  安吉营地包场团建: 'Anji Bamboo Camp Exclusive Team Retreat',
  东极岛包船团队出海: 'Dongji Island Private Charter Voyage',
  上海城市定向赛团建: 'Shanghai Urban Orienteering Team Challenge',
  腾格里沙海星空三日: 'Tengger Desert Starlight Expedition (3D2N)',
  林芝桃花雪山四日: 'Nyingchi Peach Blossom & Snow Peaks (4D3N)',
  喀纳斯金秋木屋四日: 'Kanas Golden Autumn Cabin Escape (4D3N)',
};

const STEP_TITLE_EN: Record<string, string> = {
  '码头专车接驳 & VIP登船通道': 'Pier Private Shuttle & VIP Boarding Pass',
  '码头专车接驳 + 往返船票': 'Pier Shuttle & Round-trip Ferry Tickets',
  悬崖观海石屋办理入住: 'Cliffside Sea-View Stone Villa Check-in',
  '悬崖观海石屋 1 晚': 'Cliffside Sea-View Stone Villa (1 Night)',
  近海休闲海钓登船核销: 'Offshore Sea Fishing Boarding Verification',
  '近海休闲海钓体验 2.5 小时': 'Offshore Sea Fishing Experience (2.5h)',
  落日沙滩海鲜烧烤晚宴: 'Sunset Beach Seafood BBQ Dinner',
  德清高铁站专车接驳: 'Deqing High-Speed Rail Private Transfer',
  云海山景亲子套房办理入住: 'Cloud-View Mountain Family Suite Check-in',
  '云海山景亲子套房 1 晚': 'Cloud-View Mountain Family Suite (1 Night)',
  '山野有机 3 正餐 + 下午茶': 'Organic Mountain Meals (3x) & Afternoon Tea',
  溪谷轻徒步与植物拓染: 'Valley Light Hike & Botanical Eco-Printing',
  外滩设计酒店露台房入住: 'The Bund Design Hotel Terrace Check-in',
  '外滩设计酒店露台房 1 晚': 'The Bund Design Hotel Terrace Suite (1 Night)',
  天际线米其林双人餐酒晚宴: 'Skyline Michelin Wine-Pairing Dinner for Two',
  '梧桐区隐秘建筑 City Walk': 'French Concession Hidden Architecture City Walk',
  '古宅木楼厢房 2 晚连住': 'Historic Timber Courtyard Residence (2 Nights)',
  '徽州地道家宴 4 次': 'Authentic Huizhou Heritage Banquets (4 Meals)',
  非遗徽墨描金手作课: 'Intangible Heritage Huizhou Ink-Gilding Workshop',
  黄山北站往返专车接送: 'Huangshan North Station Round-trip Chauffeur',
  在地文化专属管家服务: 'Dedicated Local Cultural Concierge Service',
  '雪场滑进滑出家庭房 2 晚': 'Ski-in/Ski-out Family Suite (2 Nights)',
  '全天雪票 + 1对2教学 3 小时': 'Full-Day Ski Pass & 1-on-2 Coaching (3h)',
  '户外火山雪地温泉双人+儿童票': 'Outdoor Volcanic Snow Onsen Family Pass',
  长白山机场往返四驱专车: 'Changbai Airport Round-trip 4WD Transfer',
  '私家牧场观星蒙古包 3 晚': 'Private Pasture Stargazing Yurt (3 Nights)',
  '马背骑行课 + 射箭 + 挤牛奶': 'Horseback Riding, Archery & Dairy Experience',
  '烤全羊仪式晚宴 + 手把肉': 'Roast Lamb Ceremonial Feast & Grassland Hotpot',
  '海拉尔起止硬派越野车 4 日': 'Hailar 4WD Off-Road Expedition (4 Days)',
  '古村庭院亲子套房 1 晚': 'Ancient Village Courtyard Family Suite (1 Night)',
  '古法宣纸捞纸 + 徽墨描金': 'Traditional Xuan Paper Making & Ink Gilding',
  '徽州团圆家宴 2 餐': 'Huizhou Family Reunion Banquets (2 Meals)',
  '轻奢野奢帐篷/木屋 1 晚': 'Glamping Tent / Forest Cabin Stay (1 Night)',
  '团队飞盘/桨板拓展 + 会议厅': 'Team Frisbee / Paddleboard & Meeting Pavilion',
  长桌篝火BBQ团队晚宴: 'Long-Table Bonfire BBQ Team Dinner',
  包船海上巡游与海岛接驳: 'Private Charter Cruise & Island Transfers',
  '团队海钓PK赛 + 浮潜体验': 'Team Sea Fishing Derby & Snorkeling',
  甲板海鲜火锅晚宴: 'Deck Seafood Hotpot Dinner',
  城市秘境定向打卡挑战赛: 'Urban Hidden-Gems Orienteering Challenge',
  屋顶酒吧颁奖餐酒晚宴: 'Rooftop Bar Awards & Pairing Dinner',
  '市中心精品酒店住宿（可选）': 'Downtown Boutique Hotel Stay (Optional)',
  '沙海全景星空穹顶帐篷 2 晚': 'Panoramic Starlight Dome Tent (2 Nights)',
  '越野穿越五湖 + 日落滑沙': 'Five-Lake Desert 4WD Crossing & Sunset Sandboarding',
  大漠篝火烤羊排与观星茶叙: 'Desert Bonfire Lamb Feast & Stargazing Tea',
  '雪峰桃花村落美宿 3 晚': 'Snow-Peak Peach Blossom Lodge (3 Nights)',
  '野桃林轻徒步 + 藏装旅拍': 'Wild Peach Grove Hike & Tibetan Portrait Session',
  林芝松茸藏香鸡石锅宴: 'Nyingchi Matsutake & Stone-Pot Chicken Banquet',
  '禾木景区原木壁炉小院 3 晚': 'Hemu Village Timber Hearth Cabin (3 Nights)',
  '神仙湾晨雾 + 喀纳斯三湾秘境徒步': 'Shenxian Bay Morning Mist & Three-Bay Hike',
  '阿勒泰土火锅 + 野生菌烤肉宴': 'Altay Brass Hotpot & Wild Mushroom Grill',
};

const MERCHANT_EN: Record<string, string> = {
  东极海运服务中心: 'Dongji Ferry Service Center',
  东海屿石民宿: 'Donghai Yushi Cliffside Villa',
  老陈渔船俱乐部: "Captain Chen's Fishing Club",
  屿岸海风餐厅: 'Shoreline Sea-Breeze Bistro',
  莫干山接驳车队: 'Moganshan Private Fleet',
  莫干山云境宿集: 'Moganshan Cloud Retreat',
  山野自然营地: 'Wildwood Nature Camp',
  外滩壹号公馆: 'The Bund No.1 Mansion',
  'The Roof Bistro': 'The Roof Bistro',
  城筑漫游事务所: 'Urban Heritage Walk Studio',
};

const LOCATION_EN: Record<string, string> = {
  '朱家尖蜈蚣峙码头 3 号窗': 'Zhujiajian Wugongzhi Pier, Window 3',
  '庙子湖财伯公广场东侧 18 号': 'No. 18 East Caibogong Sq., Miaozihu Island',
  '庙子湖避风港 2 号泊位': 'Miaozihu Harbor, Berth 2',
  '南湾砾石滩露台席 04 桌': 'South Bay Pebble Beach Terrace, Table 04',
  德清站出站口东侧专属车位: 'Deqing HSR Station East Exit VIP Bay',
  '莫干山镇劳岭村岭坑里 12 号': 'No. 12 Lingkengli, Laoling Village, Moganshan',
  宿集北侧竹林溪谷入口: 'North Bamboo Valley Trailhead',
  中山东一路外滩历史建筑群: 'Zhongshan East 1st Rd, Historic Bund',
  '外滩壹号 9F 星空露台': 'The Bund No.1, 9F Starlight Terrace',
  '安福路 · 武康路集合点': 'Anfu Rd & Wukang Rd Meeting Point',
};

const WEATHER_COND_EN: Record<string, string> = {
  晴朗: 'Sunny',
  晴间多云: 'Partly Cloudy',
  多云: 'Cloudy',
  薄雾: 'Misty',
  阵雨: 'Showers',
  小雨: 'Light Rain',
  小雪: 'Light Snow',
  雷阵雨: 'Storm',
};

export function translateDestination(dest: string, locale: ItineraryLocale): string {
  if (locale === 'zh') return dest;
  return DESTINATION_EN[dest] ?? dest;
}

export function translateThemeName(theme: ThemeKey, zhName: string, locale: ItineraryLocale): string {
  if (locale === 'zh') return zhName;
  return THEME_NAME_EN[theme] ?? zhName;
}

export function translatePackageTitle(title: string, locale: ItineraryLocale): string {
  if (locale === 'zh') return title;
  return PACKAGE_TITLE_EN[title] ?? title;
}

export function translateStepTitle(title: string, locale: ItineraryLocale): string {
  if (locale === 'zh') return title;
  if (STEP_TITLE_EN[title]) return STEP_TITLE_EN[title];

  // Smart fallback for custom or rescheduled titles
  if (title.includes('入住')) return `${title.replace(/办理入住|入住/g, '').trim()} Check-in`;
  if (title.includes('接驳') || title.includes('接送')) return 'Private Shuttle & Transfer';
  if (title.includes('晚宴') || title.includes('餐厅')) return 'Signature Resort Dinner';
  if (title.includes('徒步')) return 'Guided Scenic Trail Hike';
  if (title.includes('温泉')) return 'Volcanic Outdoor Hot Spring';
  return title;
}

export function translateMerchant(merchant: string, locale: ItineraryLocale): string {
  if (locale === 'zh') return merchant;
  return MERCHANT_EN[merchant] ?? merchant;
}

export function translateLocation(location: string, locale: ItineraryLocale): string {
  if (locale === 'zh') return location;
  if (LOCATION_EN[location]) return LOCATION_EN[location];
  if (location.includes('全程')) return 'All-Route Door-to-Door Service';
  return location;
}

export function translateDayLabel(dayLabel: string, locale: ItineraryLocale): string {
  if (locale === 'zh') return dayLabel;
  const m = /(\d+)/.exec(dayLabel);
  if (m) return `Day ${m[1]}`;
  if (dayLabel === '全程') return 'Full Trip';
  return dayLabel;
}

export function translateGuests(guests: string, locale: ItineraryLocale): string {
  if (locale === 'zh') return guests;
  if (guests === '2人同行' || guests === '2人成行') return '2 Guests';
  if (guests.includes('2大1小')) return '2 Adults, 1 Child';
  const m = /(\d+)\s*人/.exec(guests);
  if (m) return `${m[1]} Guests`;
  return guests;
}

export function translateWeatherCondition(cond: string, locale: ItineraryLocale): string {
  if (locale === 'zh') return cond;
  return WEATHER_COND_EN[cond] ?? cond;
}

export function formatMonthHeading(year: number, monthIndex: number, locale: ItineraryLocale): string {
  if (locale === 'zh') return `${year}年 ${monthIndex + 1}月`;
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  return `${months[monthIndex] ?? ''} ${year}`;
}

export const WEEKDAYS_BY_LOCALE: Record<ItineraryLocale, string[]> = {
  zh: ['日', '一', '二', '三', '四', '五', '六'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
};

export const REVIEW_TAGS_BY_LOCALE: Record<ItineraryLocale, string[]> = {
  zh: ['一码核销顺畅', '管家贴心', '餐饮惊艳', '风景绝佳', '亲子友好', '节奏舒适'],
  en: ['Smooth QR Pass', 'Attentive Concierge', 'Great Dining', 'Scenic Views', 'Family-Friendly', 'Relaxed Pace'],
};

export const RATING_LABELS_BY_LOCALE: Record<ItineraryLocale, Record<number, string>> = {
  zh: {
    1: '有待提升',
    2: '体验一般',
    3: '整体不错',
    4: '很满意',
    5: '超预期推荐',
  },
  en: {
    1: 'Needs Work',
    2: 'Fair',
    3: 'Good',
    4: 'Great',
    5: 'Exceptional',
  },
};
