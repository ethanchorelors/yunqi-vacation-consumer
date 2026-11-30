import { useEffect, useState } from 'react';
import { BookingOrder, PackageItem } from '../types/resort';

export type ReviewCompanionType =
  | '情侣同行'
  | '亲子家庭'
  | '好友结伴'
  | '企业团队'
  | '独自放空';

export interface ReviewPhotoItem {
  url: string;
  caption: string;
}

export type ReviewSentiment = 'positive' | 'neutral' | 'negative';

export interface SentimentDistributionItem {
  sentiment: ReviewSentiment;
  label: string;
  count: number;
  percentage: number;
  color: string;
}

export interface PackageReviewItem {
  id: string;
  packageId: string;
  authorName: string;
  authorInitials: string;
  companionType: ReviewCompanionType;
  stayDateLabel: string;
  guestSpec: string;
  rating: number;
  dimensions: {
    service: number;
    environment: number;
    transport?: number;
    facilities: number;
    value?: number;
  };
  verifiedStay: boolean;
  helpfulCount: number;
  aspectTags: string[];
  comment: string;
  photos?: ReviewPhotoItem[];
  merchantReply?: string;
  isUserSubmitted?: boolean;
  timelineTimestamp?: number;
  sentiment?: ReviewSentiment;
  linkedOrderId?: string;
}

export interface RatingDistributionRow {
  starLabel: string;
  minRating: number;
  maxRating: number;
  count: number;
  percentage: number;
}

export interface ReviewDimensionSummary {
  key: 'service' | 'environment' | 'transport' | 'facilities';
  label: string;
  score: number;
  note: string;
}

export interface PackageReviewAnalytics {
  averageRating: number;
  totalReviews: number;
  photoReviewCount: number;
  recommendRate: number;
  fulfillmentRate: number;
  repurchaseRate: number;
  distribution: RatingDistributionRow[];
  dimensions: ReviewDimensionSummary[];
  sentimentDistribution: SentimentDistributionItem[];
  aspectCounts: Array<{ label: string; count: number }>;
  reviews: PackageReviewItem[];
}

const POSITIVE_SENTIMENT_WORDS = [
  '惊喜',
  '惊艳',
  '超预期',
  '满意',
  '推荐',
  '贴心',
  '舒适',
  '绝美',
  '震撼',
  '很赞',
  '满分',
  '专业',
  '省心',
  '丰盛',
  '地道',
  '惬意',
  '静谧',
  '值得',
  '难忘',
  '完美',
  '暖心',
  '细致',
  '松弛',
  '划算',
  '赞不绝口',
  '不虚此行',
];

const NEGATIVE_SENTIMENT_WORDS = [
  '失望',
  '糟糕',
  '不满',
  '踩雷',
  '太久',
  '上菜慢',
  '偏慢',
  '嘈杂',
  '吵闹',
  '隔音差',
  '漏水',
  '陈旧',
  '不值',
  '偏贵',
  '略贵',
  '折腾',
  '欠佳',
  '遗憾',
  '一般般',
  '有待提升',
  '冷清',
  '拥挤',
  '排队久',
  '不便',
  '差评',
];

const NEUTRAL_SENTIMENT_WORDS = [
  '还行',
  '尚可',
  '中规中矩',
  '总体不错',
  '整体不错',
  '小瑕疵',
  '略微',
  '稍显',
  '如果能',
  '希望',
  '唯独',
  '美中不足',
  '唯一小建议',
  '唯一提醒',
  '略多',
  '一般',
];

const NEGATION_PREFIXES = ['不', '没', '无', '非', '别', '莫'];

function countLexiconHits(text: string, words: string[]): number {
  let hits = 0;
  for (const word of words) {
    let from = 0;
    while (true) {
      const idx = text.indexOf(word, from);
      if (idx === -1) break;
      const prevTwo = text.slice(Math.max(0, idx - 2), idx);
      const negated = NEGATION_PREFIXES.some((neg) => prevTwo.includes(neg));
      if (!negated) hits += 1;
      from = idx + word.length;
    }
  }
  return hits;
}

export function classifyReviewSentiment(
  comment: string,
  rating = 5
): ReviewSentiment {
  const clean = comment.trim();
  const posHits = countLexiconHits(clean, POSITIVE_SENTIMENT_WORDS);
  const negHits = countLexiconHits(clean, NEGATIVE_SENTIMENT_WORDS);
  const neutralHits = countLexiconHits(clean, NEUTRAL_SENTIMENT_WORDS);

  if (rating <= 2.9) return 'negative';
  if (negHits >= 2 && negHits >= posHits) return 'negative';
  if (negHits >= 1 && posHits === 0 && rating < 4.2) return 'negative';

  if (rating < 4.4) return 'neutral';
  if (neutralHits > 0 && (negHits >= 1 || posHits <= 2)) return 'neutral';
  if (negHits >= 1 && posHits <= negHits + 1) return 'neutral';

  return 'positive';
}

export const DIRECT_REVIEWS_STORAGE_KEY = 'yunqi_direct_pkg_reviews_v1';
export const REVIEWS_UPDATED_EVENT = 'yunqi:reviews-updated';

let latestBookingsSnapshot: BookingOrder[] = [];
let latestCloudPackageReviewsSnapshot: PackageReviewItem[] = [];

export function notifyReviewsUpdated(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(REVIEWS_UPDATED_EVENT));
}

export function syncBookingsReviewsSnapshot(bookings: BookingOrder[]): void {
  latestBookingsSnapshot = bookings;
  notifyReviewsUpdated();
}

export function syncCloudPackageReviewsSnapshot(reviews: PackageReviewItem[]): void {
  latestCloudPackageReviewsSnapshot = reviews;
  notifyReviewsUpdated();
}

export function getBookingsReviewsSnapshot(): BookingOrder[] {
  return latestBookingsSnapshot;
}

export function loadDirectPackageReviews(): PackageReviewItem[] {
  if (typeof window === 'undefined') return latestCloudPackageReviewsSnapshot;
  try {
    const raw = window.localStorage.getItem(DIRECT_REVIEWS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    const localList: PackageReviewItem[] = Array.isArray(parsed) ? parsed : [];
    if (latestCloudPackageReviewsSnapshot.length === 0) return localList;
    const seen = new Set(localList.map((item) => item.id));
    const cloudOnly = latestCloudPackageReviewsSnapshot.filter(
      (item) => !seen.has(item.id)
    );
    return [...localList, ...cloudOnly];
  } catch {
    return latestCloudPackageReviewsSnapshot;
  }
}

export function saveDirectPackageReview(review: PackageReviewItem): void {
  if (typeof window === 'undefined') return;
  try {
    const existing = loadDirectPackageReviews().filter(
      (item) => item.id !== review.id
    );
    window.localStorage.setItem(
      DIRECT_REVIEWS_STORAGE_KEY,
      JSON.stringify([review, ...existing].slice(0, 40))
    );
    notifyReviewsUpdated();
  } catch {
    // ignore storage quota errors
  }
}

const REVIEWS_BY_PACKAGE: Record<string, PackageReviewItem[]> = {
  'pkg-dongji-listen': [
    {
      id: 'rev-dj-1',
      packageId: 'pkg-dongji-listen',
      authorName: '周屿白',
      authorInitials: '周',
      companionType: '情侣同行',
      stayDateLabel: '2026年10月入住',
      guestSpec: '2大 · 悬崖海景石屋',
      rating: 5.0,
      dimensions: { service: 5.0, environment: 5.0, facilities: 4.8, value: 4.9 },
      verifiedStay: true,
      helpfulCount: 42,
      aspectTags: ['景色好', '管家服务贴心', '接驳省心'],
      comment:
        '朱家尖码头提前帮拿好船票走通道登船，省去早起排长队的焦虑。悬崖石屋露台正对东海日出，下午老陈渔船带去近海海钓收获了虎头鱼和小石斑，晚上屿岸餐厅直接现蒸烧烤，性价比比自己分段订高不少。',
      photos: [
        { url: '/media/demo-dongji-stone-house.webp', caption: '悬崖石屋正对东海晨光' },
        { url: '/media/demo-dongji-seafood-dinner.webp', caption: '落日沙滩海鲜现烤晚宴' },
      ],
      merchantReply:
        '感谢认可！十月东极海况清透，欢迎明年蓝眼泪季再回来露台看日出。',
    },
    {
      id: 'rev-dj-2',
      packageId: 'pkg-dongji-listen',
      authorName: '陈知微',
      authorInitials: '陈',
      companionType: '好友结伴',
      stayDateLabel: '2026年9月入住',
      guestSpec: '2大 · 双人闺蜜行',
      rating: 4.9,
      dimensions: { service: 4.9, environment: 5.0, facilities: 4.7, value: 4.9 },
      verifiedStay: true,
      helpfulCount: 28,
      aspectTags: ['景色好', '管家服务贴心'],
      comment:
        '出发前一天管家主动提醒带防风外套和晕船贴，风浪稍微变大还协调调整到上午最稳的船班。石屋保留了原生花岗岩墙面但隔音与热水量很足，傍晚在灯塔崖壁吹海风非常出片。',
      photos: [
        { url: '/media/dongji-coast.webp', caption: '环岛崖壁与海风灯塔' },
        { url: '/media/demo-dongji-fishing-boat.webp', caption: '老船长带队近海海钓' },
      ],
    },
    {
      id: 'rev-dj-3',
      packageId: 'pkg-dongji-listen',
      authorName: '林致远',
      authorInitials: '林',
      companionType: '情侣同行',
      stayDateLabel: '2026年8月入住',
      guestSpec: '2大 · 周年纪念',
      rating: 4.7,
      dimensions: { service: 4.8, environment: 4.9, facilities: 4.5, value: 4.8 },
      verifiedStay: true,
      helpfulCount: 19,
      aspectTags: ['餐食惊艳', '接驳省心'],
      comment:
        '岛上石阶较多，好在码头接驳车帮忙拉了行李箱上坡。海鲜晚宴的梭子蟹和淡菜非常新鲜，唯一小建议是露台遮阳伞可以再加大一点，总体是不错的海岛周末。',
    },
    {
      id: 'rev-dj-4',
      packageId: 'pkg-dongji-listen',
      authorName: '顾明川',
      authorInitials: '顾',
      companionType: '好友结伴',
      stayDateLabel: '2026年7月入住',
      guestSpec: '2大 · 标准海景石屋',
      rating: 4.1,
      dimensions: { service: 4.4, environment: 4.6, transport: 3.9, facilities: 4.0 },
      verifiedStay: true,
      helpfulCount: 11,
      aspectTags: ['景色好'],
      comment:
        '东海蓝海视野尚可，唯独旺季周末码头发船排队久，上岛后石屋水压略微一般，整体体验中规中矩，希望管家能更早发错峰登船提醒。',
    },
    {
      id: 'rev-dj-5',
      packageId: 'pkg-dongji-listen',
      authorName: '钱叙白',
      authorInitials: '钱',
      companionType: '独自放空',
      stayDateLabel: '2026年6月入住',
      guestSpec: '2大 · 避峰海岛行',
      rating: 2.8,
      dimensions: { service: 3.3, environment: 4.0, transport: 2.5, facilities: 2.9 },
      verifiedStay: true,
      helpfulCount: 6,
      aspectTags: ['景色好'],
      comment:
        '遇到大风天气返程船班临时延误比较折腾，当晚石屋走廊晚上有些嘈杂且空调制冷偏慢，体验有待提升，建议天气不稳定时加强交通备选预案。',
      merchantReply:
        '非常抱歉风浪调整影响了返程节奏！我们已升级石屋隔音密封条并在气象预警日自动提供免费改期与码头发船优先专席。',
    },
  ],
  'pkg-huizhou-slow': [
    {
      id: 'rev-hz-1',
      packageId: 'pkg-huizhou-slow',
      authorName: '沈砚清',
      authorInitials: '沈',
      companionType: '亲子家庭',
      stayDateLabel: '2026年11月入住',
      guestSpec: '2大1小 · 百年木楼',
      rating: 5.0,
      dimensions: { service: 5.0, environment: 5.0, facilities: 4.9, value: 4.9 },
      verifiedStay: true,
      helpfulCount: 37,
      aspectTags: ['景色好', '管家服务贴心', '餐食惊艳'],
      comment:
        '避开早上八点半到十点的大巴人潮，管家一早六点半带我们去月沼边拍到了几乎无人的倒影。老胡开文师傅教孩子描金徽墨特别耐心，木楼老宅装了地暖完全不阴冷，四顿徽州家宴的刀板香和笋汤长辈赞不绝口。',
      photos: [
        { url: '/media/hongcun-river.webp', caption: '清晨无人的水墨月沼倒影' },
        { url: '/media/hongcun-sunset.webp', caption: '黄昏粉墙黛瓦落日余晖' },
      ],
      merchantReply:
        '很高兴您和家人喜欢晨雾中的月沼！我们已为木楼加配了冬季加湿与围炉红茶。',
    },
    {
      id: 'rev-hz-2',
      packageId: 'pkg-huizhou-slow',
      authorName: '顾念安',
      authorInitials: '顾',
      companionType: '情侣同行',
      stayDateLabel: '2026年10月入住',
      guestSpec: '2大 · 慢节奏度假',
      rating: 4.8,
      dimensions: { service: 4.9, environment: 4.9, facilities: 4.7, value: 4.8 },
      verifiedStay: true,
      helpfulCount: 24,
      aspectTags: ['管家服务贴心', '非遗体验深'],
      comment:
        '黄山北站下高铁直接上专车，行李全程有人帮提到厢房。两天里没有赶景点的紧迫感，下午在天井听雨煮黄山毛峰非常松弛。木结构房子隔音天然比现代酒店弱一点，但整条巷子十点后非常安静。',
    },
    {
      id: 'rev-hz-3',
      packageId: 'pkg-huizhou-slow',
      authorName: '陆闻笙',
      authorInitials: '陆',
      companionType: '独自放空',
      stayDateLabel: '2026年9月入住',
      guestSpec: '2大 · 一人独享包院',
      rating: 4.8,
      dimensions: { service: 4.8, environment: 4.9, facilities: 4.7, value: 4.8 },
      verifiedStay: true,
      helpfulCount: 15,
      aspectTags: ['景色好', '餐食惊艳'],
      comment:
        '自己做了点微调把一顿正餐换成了双人围炉夜茶，南湖灶房的臭鳜鱼不腥很下饭。一价全含里把门票、专车和手作课都打通了，现场核销码一刷就行，彻底放空三天。',
    },
    {
      id: 'rev-hz-4',
      packageId: 'pkg-huizhou-slow',
      authorName: '谢知行',
      authorInitials: '谢',
      companionType: '好友结伴',
      stayDateLabel: '2026年8月入住',
      guestSpec: '2大 · 老宅东厢房',
      rating: 4.0,
      dimensions: { service: 4.3, environment: 4.5, transport: 4.1, facilities: 3.8 },
      verifiedStay: true,
      helpfulCount: 9,
      aspectTags: ['景色好'],
      comment:
        '老宅建筑味道不错，美中不足是夏季午后天井稍显闷热，木楼隔音一般，总体体验中规中矩，建议提前选二楼通风房型。',
    },
    {
      id: 'rev-hz-5',
      packageId: 'pkg-huizhou-slow',
      authorName: '冯之昂',
      authorInitials: '冯',
      companionType: '情侣同行',
      stayDateLabel: '2026年7月入住',
      guestSpec: '2大 · 暑期周末',
      rating: 2.7,
      dimensions: { service: 3.0, environment: 3.8, transport: 2.8, facilities: 2.6 },
      verifiedStay: true,
      helpfulCount: 4,
      aspectTags: ['非遗体验深'],
      comment:
        '周末古村主街游客偏多显得拥挤，晚餐正餐上菜慢等待时间太久，房间老木门开关有点响，这次体验略显失望。',
      merchantReply:
        '收到反馈非常重视！我们已在高峰餐段增加专属包厢分流与预约出餐通道，避免大家久等。',
    },
  ],
  'pkg-moganshan-cloud': [
    {
      id: 'rev-mg-1',
      packageId: 'pkg-moganshan-cloud',
      authorName: '苏婉晴',
      authorInitials: '苏',
      companionType: '亲子家庭',
      stayDateLabel: '2026年10月入住',
      guestSpec: '2大1小 · 亲子套房',
      rating: 5.0,
      dimensions: { service: 5.0, environment: 5.0, facilities: 4.9, value: 4.9 },
      verifiedStay: true,
      helpfulCount: 51,
      aspectTags: ['景色好', '亲子友好', '管家服务贴心'],
      comment:
        '带6岁娃来莫干山，房间的帐篷和绘本角瞬间抓住了孩子的注意力。上午自然导师带去溪谷找竹节虫、做植物拓染帆布袋，大人正好在露台喝手冲看竹海晨雾。三顿正餐的土鸡煲和低盐儿童餐都很合胃口。',
      photos: [
        { url: '/media/moganshan-grove.webp', caption: '宿集露台推窗即是万顷竹海' },
        { url: '/media/mountain-cloud.webp', caption: '清晨山谷流动的云海' },
      ],
    },
    {
      id: 'rev-mg-2',
      packageId: 'pkg-moganshan-cloud',
      authorName: '程亦辰',
      authorInitials: '程',
      companionType: '情侣同行',
      stayDateLabel: '2026年9月入住',
      guestSpec: '2大 · 错峰两日',
      rating: 4.9,
      dimensions: { service: 4.9, environment: 4.9, facilities: 4.8, value: 4.9 },
      verifiedStay: true,
      helpfulCount: 31,
      aspectTags: ['景色好', '接驳省心', '性价比高'],
      comment:
        '德清高铁站出来直接上山，解决了莫干山盘山路周末不好约车的痛点。房间落地窗对着一整片毛竹林，恒温山泉泡池提前按预约时间放好了水，两千以内全包吃住行玩非常划算。',
    },
    {
      id: 'rev-mg-3',
      packageId: 'pkg-moganshan-cloud',
      authorName: '唐小满',
      authorInitials: '唐',
      companionType: '亲子家庭',
      stayDateLabel: '2026年8月入住',
      guestSpec: '2大1小 · 暑期避暑',
      rating: 4.8,
      dimensions: { service: 4.8, environment: 4.9, facilities: 4.7, value: 4.8 },
      verifiedStay: true,
      helpfulCount: 22,
      aspectTags: ['亲子友好', '餐食惊艳'],
      comment:
        '夏天山里比杭州低六七度，下午溯溪装备营地都给备齐了，包括儿童防滑溪鞋和驱蚊喷雾。唯一提醒是周末盘山路段偶尔会车慢一些，总体还行，建议早班高铁抵达。',
    },
    {
      id: 'rev-mg-4',
      packageId: 'pkg-moganshan-cloud',
      authorName: '俞明远',
      authorInitials: '俞',
      companionType: '好友结伴',
      stayDateLabel: '2026年7月入住',
      guestSpec: '2大 · 竹海山景房',
      rating: 2.9,
      dimensions: { service: 3.2, environment: 4.1, transport: 2.7, facilities: 2.9 },
      verifiedStay: true,
      helpfulCount: 7,
      aspectTags: ['景色好'],
      comment:
        '周六进山盘山路堵车折腾了快一小时，山里雨后潮气略重且露台夜间灯光略显冷清，餐食分量偏少，体验有待提升。',
      merchantReply:
        '感谢坦诚反馈！我们现已上线周末进山避堵接驳时段建议，并在房内标配了除湿机与夜宵加餐券。',
    },
  ],
  'pkg-changbai-snow': [
    {
      id: 'rev-cb-1',
      packageId: 'pkg-changbai-snow',
      authorName: '韩景明',
      authorInitials: '韩',
      companionType: '亲子家庭',
      stayDateLabel: '2026年11月入住',
      guestSpec: '2大1小 · 滑进滑出',
      rating: 4.9,
      dimensions: { service: 4.9, environment: 5.0, facilities: 4.8, value: 4.8 },
      verifiedStay: true,
      helpfulCount: 39,
      aspectTags: ['景色好', '亲子友好', '管家服务贴心'],
      comment:
        '带小朋友第一次学单双板，选滑进滑出太明智了，不用大清早扛着雪板挤接驳车！1对2持证教练很会哄孩子，三小时就能平稳刹车。滑完直接泡进零下十几度户外的火山雪地温泉，头发落雪身上滚烫，体验终身难忘。',
      photos: [
        { url: '/media/changbai-resort.webp', caption: '雪松环抱的滑雪度假区' },
        { url: '/media/editorial-changbaishan.webp', caption: '滑后雪原日暮蓝调时刻' },
      ],
    },
    {
      id: 'rev-cb-2',
      packageId: 'pkg-changbai-snow',
      authorName: '叶清欢',
      authorInitials: '叶',
      companionType: '亲子家庭',
      stayDateLabel: '2026年2月入住',
      guestSpec: '2大1小 · 家庭滑雪房',
      rating: 4.8,
      dimensions: { service: 4.8, environment: 4.9, facilities: 4.8, value: 4.7 },
      verifiedStay: true,
      helpfulCount: 27,
      aspectTags: ['接驳省心', '亲子友好'],
      comment:
        '长白山机场接机配的是雪地胎四驱越野车和儿童安全座椅，冰雪路面开得很稳。酒店房间带全屋加湿器非常贴心，雪票和雪服租赁在酒店大堂一站换票免押金，很省时间。',
    },
    {
      id: 'rev-cb-3',
      packageId: 'pkg-changbai-snow',
      authorName: '陆青云',
      authorInitials: '陆',
      companionType: '好友结伴',
      stayDateLabel: '2026年1月入住',
      guestSpec: '2大 · 寒假雪季',
      rating: 4.0,
      dimensions: { service: 4.3, environment: 4.7, transport: 4.0, facilities: 3.9 },
      verifiedStay: true,
      helpfulCount: 10,
      aspectTags: ['景色好'],
      comment:
        '雪道和温泉尚可，唯独春节前雪具大厅换票排队久了一点，晚餐自助款式中规中矩，希望加开夜间错峰雪场通道。',
    },
    {
      id: 'rev-cb-4',
      packageId: 'pkg-changbai-snow',
      authorName: '周北辰',
      authorInitials: '周',
      companionType: '情侣同行',
      stayDateLabel: '2026年1月入住',
      guestSpec: '2大 · 初级滑雪行',
      rating: 2.8,
      dimensions: { service: 3.1, environment: 4.2, transport: 2.9, facilities: 2.6 },
      verifiedStay: true,
      helpfulCount: 5,
      aspectTags: ['景色好'],
      comment:
        '碰上暴雪天接驳班车延误太久，房间地暖温度偏高又无法单独调低导致干燥，配套雪服尺码断码略显遗憾。',
    },
  ],
  'pkg-hulun-grass': [
    {
      id: 'rev-hl-1',
      packageId: 'pkg-hulun-grass',
      authorName: '吴晓牧',
      authorInitials: '吴',
      companionType: '亲子家庭',
      stayDateLabel: '2026年8月入住',
      guestSpec: '2大1小 · 牧场蒙古包',
      rating: 4.9,
      dimensions: { service: 4.9, environment: 5.0, facilities: 4.7, value: 4.8 },
      verifiedStay: true,
      helpfulCount: 33,
      aspectTags: ['景色好', '亲子友好', '管家服务贴心'],
      comment:
        '硬派越野车带我们穿进莫尔格勒河制高点，完全避开了公路沿线的大巴观景台。牧歌营地的蒙古包都有独立卫浴和充足热水，孩子骑矮脚马、学射箭、早起帮牧民挤牛奶玩得不亦乐乎，向导还顺手帮我们航拍了大片。',
      photos: [
        { url: '/media/demo-grassland-camp.webp', caption: '私家牧场观星蒙古包营地' },
        { url: '/media/editorial-hulunbuir.webp', caption: '莫尔格勒河无垠绿野' },
      ],
    },
    {
      id: 'rev-hl-2',
      packageId: 'pkg-hulun-grass',
      authorName: '方正阳',
      authorInitials: '方',
      companionType: '好友结伴',
      stayDateLabel: '2026年7月入住',
      guestSpec: '2大 · 草原深度线',
      rating: 4.7,
      dimensions: { service: 4.8, environment: 4.9, facilities: 4.5, value: 4.8 },
      verifiedStay: true,
      helpfulCount: 18,
      aspectTags: ['餐食惊艳', '景色好'],
      comment:
        '烤全羊仪式晚宴很有气氛，咸奶茶和蓝莓酱列巴每天早上管够。夜里草原几乎没有光污染，推开蒙古包就能看见银河。草原蚊虫在日落时段略多，营地备有防蚊纱帽很贴心。',
    },
  ],
  'pkg-shanghai-roof': [
    {
      id: 'rev-sh-1',
      packageId: 'pkg-shanghai-roof',
      authorName: '江若琳',
      authorInitials: '江',
      companionType: '情侣同行',
      stayDateLabel: '2026年10月入住',
      guestSpec: '2大 · 外滩露台房',
      rating: 4.9,
      dimensions: { service: 4.9, environment: 4.9, facilities: 4.9, value: 4.7 },
      verifiedStay: true,
      helpfulCount: 25,
      aspectTags: ['景色好', '管家服务贴心', '餐食惊艳'],
      comment:
        '平时外滩露台餐位很难临时订到，套餐直接锁定靠江景观位，五道式菜单配侍酒师推荐恰到好处。周日上午建筑师领队带走的梧桐区老洋房路线讲了很多少见的故事，还延迟退房到下午三点，本地 Staycation 满分。',
      photos: [
        { url: '/media/demo-shanghai-rooftop.webp', caption: '外滩露台夜色餐酒席位' },
        { url: '/media/editorial-shanghai-rooftop.webp', caption: '陆家嘴天际线华灯初上' },
      ],
    },
    {
      id: 'rev-sh-2',
      packageId: 'pkg-shanghai-roof',
      authorName: '徐明哲',
      authorInitials: '徐',
      companionType: '情侣同行',
      stayDateLabel: '2026年9月入住',
      guestSpec: '2大 · 生日微度假',
      rating: 4.7,
      dimensions: { service: 4.8, environment: 4.8, facilities: 4.8, value: 4.6 },
      verifiedStay: true,
      helpfulCount: 14,
      aspectTags: ['景色好', '餐食惊艳'],
      comment:
        '酒店欢迎气泡酒和夜床甜点很有仪式感，陆家嘴夜景视野无遮挡。一价包完住宿、米其林餐酒和次日Walk，比单订加起来省了将近七百块。',
    },
  ],
  'pkg-huizhou-family': [
    {
      id: 'rev-hzf-1',
      packageId: 'pkg-huizhou-family',
      authorName: '许静初',
      authorInitials: '许',
      companionType: '亲子家庭',
      stayDateLabel: '2026年10月入住',
      guestSpec: '2大1小 · 庭院亲子房',
      rating: 4.9,
      dimensions: { service: 4.9, environment: 4.9, facilities: 4.8, value: 4.9 },
      verifiedStay: true,
      helpfulCount: 21,
      aspectTags: ['亲子友好', '管家服务贴心', '景色好'],
      comment:
        '原本担心孩子对古村不感兴趣，结果古法宣纸捞纸和徽墨描金他专注地做了快两小时，最后拿到了传习所的小证书特别有成就感。西递院子不临主街很安静，家宴贴心单独做了少辣软烂菜。',
      photos: [
        { url: '/media/hongcun-river.webp', caption: '古村写生小溪与石桥' },
      ],
    },
    {
      id: 'rev-hzf-2',
      packageId: 'pkg-huizhou-family',
      authorName: '罗维安',
      authorInitials: '罗',
      companionType: '亲子家庭',
      stayDateLabel: '2026年9月入住',
      guestSpec: '2大1小 · 周末两日',
      rating: 4.8,
      dimensions: { service: 4.8, environment: 4.9, facilities: 4.7, value: 4.9 },
      verifiedStay: true,
      helpfulCount: 16,
      aspectTags: ['亲子友好', '性价比高'],
      comment:
        '两日节奏张弛有度，上午写生画板免费借用，下午手作，孩子完全不闹腾，非常适合周六一早出发周日晚返程。',
    },
  ],
  'pkg-anji-team': [
    {
      id: 'rev-aj-1',
      packageId: 'pkg-anji-team',
      authorName: '宋知行 · 产品研发部',
      authorInitials: '宋',
      companionType: '企业团队',
      stayDateLabel: '2026年10月团建',
      guestSpec: '企业38人 · 整营包场',
      rating: 4.9,
      dimensions: { service: 5.0, environment: 4.9, facilities: 4.8, value: 4.9 },
      verifiedStay: true,
      helpfulCount: 29,
      aspectTags: ['管家服务贴心', '景色好', '性价比高'],
      comment:
        '今年部门秋游直接包下整片竹林营地，白天草坪飞盘和桨板破冰大家玩得很开，晚上露天影院配长桌BBQ不用被各种PPT演讲打断。最省心的是HR批量下发每人一个核销码，月底直接导出明细发票对账。',
      photos: [
        { url: '/media/moganshan-grove.webp', caption: '整片竹林环抱的私密营地草坪' },
      ],
    },
    {
      id: 'rev-aj-2',
      packageId: 'pkg-anji-team',
      authorName: '林婉婷 · HRBP',
      authorInitials: '林',
      companionType: '企业团队',
      stayDateLabel: '2026年9月团建',
      guestSpec: '企业52人 · 两天一夜',
      rating: 4.9,
      dimensions: { service: 4.9, environment: 4.9, facilities: 4.8, value: 5.0 },
      verifiedStay: true,
      helpfulCount: 23,
      aspectTags: ['管家服务贴心', '性价比高'],
      comment:
        '营地按员工性别与需求智能分房，会议投影音响提前联调完毕。餐食酒水都在预算内一口价包干，没有临时加价扯皮，老板和同事满意度都很高。',
    },
  ],
  'pkg-dongji-boat': [
    {
      id: 'rev-djb-1',
      packageId: 'pkg-dongji-boat',
      authorName: '秦牧野 · 设计工作室',
      authorInitials: '秦',
      companionType: '企业团队',
      stayDateLabel: '2026年9月团建',
      guestSpec: '团队24人 · 整船包船',
      rating: 4.9,
      dimensions: { service: 4.9, environment: 5.0, facilities: 4.7, value: 4.9 },
      verifiedStay: true,
      helpfulCount: 26,
      aspectTags: ['景色好', '管家服务贴心', '餐食惊艳'],
      comment:
        '24人整船出海体验比常规陆地团建记忆点深太多！上午甲板晒太阳吹风开轻量脑暴会，下午海钓PK赛全员嗨翻，晚上海鲜火锅直供上桌非常鲜。对公付款直接开具增值税专票，财务一次通过。',
      photos: [
        { url: '/media/editorial-dongji-coast.webp', caption: '包船海湾巡游与日落甲板' },
        { url: '/media/sea-sunset.webp', caption: '返航时东海金色落日' },
      ],
    },
  ],
  'pkg-shanghai-team': [
    {
      id: 'rev-sht-1',
      packageId: 'pkg-shanghai-team',
      authorName: '张语桐 · 运营团队',
      authorInitials: '张',
      companionType: '企业团队',
      stayDateLabel: '2026年10月团建',
      guestSpec: '团队30人 · 城市定向赛',
      rating: 4.8,
      dimensions: { service: 4.9, environment: 4.8, facilities: 4.8, value: 4.8 },
      verifiedStay: true,
      helpfulCount: 19,
      aspectTags: ['管家服务贴心', '景色好', '餐食惊艳'],
      comment:
        '不用大清早坐两小时大巴出城太友好了，周五下午一点半外滩集合，线索任务串联起八个百年建筑，新老同事自然破冰。六点半准时转场陆家嘴露台酒廊颁奖晚宴，外地出差同事可选住宿按实际核销结账。',
      photos: [
        { url: '/media/editorial-shanghai-rooftop.webp', caption: '陆家嘴露台颁奖晚宴视角' },
      ],
    },
  ],
  'pkg-tengger-desert': [
    {
      id: 'rev-tg-1',
      packageId: 'pkg-tengger-desert',
      authorName: '黎星河',
      authorInitials: '黎',
      companionType: '情侣同行',
      stayDateLabel: '2026年10月入住',
      guestSpec: '2大 · 星空穹顶帐篷',
      rating: 5.0,
      dimensions: { service: 5.0, environment: 5.0, facilities: 4.8, value: 4.9 },
      verifiedStay: true,
      helpfulCount: 34,
      aspectTags: ['景色好', '管家服务贴心', '性价比高'],
      comment:
        '凌晨两点不用穿羽绒服出门，躺在穹顶帐篷床上一抬头就是整条银河横跨天窗！白天越野穿越五湖和日落滑沙向导把控节奏极稳，还帮忙用无人机拍了沙脊剪影视频。晚宴后天文导师用望远镜带看了土星环和猎户星云，非常震撼。',
      photos: [
        { url: '/media/demo-tengger-stargazing.webp', caption: '穹顶帐篷天窗外清晰可见的银河' },
        { url: '/media/editorial-tengger.webp', caption: '傍晚金色沙脊线光影' },
      ],
    },
    {
      id: 'rev-tg-2',
      packageId: 'pkg-tengger-desert',
      authorName: '高思远',
      authorInitials: '高',
      companionType: '好友结伴',
      stayDateLabel: '2026年9月入住',
      guestSpec: '2大 · 三日穿越',
      rating: 4.8,
      dimensions: { service: 4.9, environment: 5.0, facilities: 4.6, value: 4.8 },
      verifiedStay: true,
      helpfulCount: 20,
      aspectTags: ['景色好', '接驳省心'],
      comment:
        '沙漠营地配有地暖与独立洗浴，比预想中舒适很多。向导提前发的防沙鞋套和手机防尘袋非常实用，烤羊排配红酒晚宴在沙丘篝火旁氛围拉满。',
    },
  ],
  'pkg-nyingchi-blossom': [
    {
      id: 'rev-lz-1',
      packageId: 'pkg-nyingchi-blossom',
      authorName: '谢清晏',
      authorInitials: '谢',
      companionType: '情侣同行',
      stayDateLabel: '2026年4月入住',
      guestSpec: '2大 · 桃花季限定',
      rating: 5.0,
      dimensions: { service: 5.0, environment: 5.0, facilities: 4.9, value: 4.9 },
      verifiedStay: true,
      helpfulCount: 46,
      aspectTags: ['景色好', '管家服务贴心', '餐食惊艳'],
      comment:
        '房间弥散式供氧加上含氧专车，第一次进藏全程没高反！在波密山居露台幸运蹲到了南迦巴瓦完整日照金山。摄影师带我们绕开热门收费打卡点，走后山百年野生古桃林拍的12张精修直接拿去当屏保了，松茸石锅鸡汤底鲜到掉眉。',
      photos: [
        { url: '/media/mountain-cloud.webp', caption: '雪峰云海与桃花山谷晨曦' },
      ],
    },
    {
      id: 'rev-lz-2',
      packageId: 'pkg-nyingchi-blossom',
      authorName: '白若溪',
      authorInitials: '白',
      companionType: '亲子家庭',
      stayDateLabel: '2026年3月入住',
      guestSpec: '2大1小 · 春季花期',
      rating: 4.9,
      dimensions: { service: 4.9, environment: 5.0, facilities: 4.8, value: 4.8 },
      verifiedStay: true,
      helpfulCount: 24,
      aspectTags: ['管家服务贴心', '亲子友好'],
      comment:
        '带父母和孩子一起去，地暖与弥散供氧让老人睡得很好。领队根据花期实时调整每天出发时间，避开大巴团独享成片桃花谷，体验感远超自由行拼车。',
    },
  ],
  'pkg-kanas-autumn': [
    {
      id: 'rev-kn-1',
      packageId: 'pkg-kanas-autumn',
      authorName: '傅斯年',
      authorInitials: '傅',
      companionType: '好友结伴',
      stayDateLabel: '2026年9月入住',
      guestSpec: '2大 · 禾木原木小院',
      rating: 5.0,
      dimensions: { service: 5.0, environment: 5.0, facilities: 4.8, value: 4.9 },
      verifiedStay: true,
      helpfulCount: 41,
      aspectTags: ['景色好', '接驳省心', '管家服务贴心'],
      comment:
        '九月底禾木和喀纳斯三湾简直像打翻的调色盘！多亏有景区核心区木屋和VIP早班摆渡，早上不用五点摸黑挤区间车就站上了神仙湾最佳机位，热姜茶随时递到手里。晚上回来木屋电热垫和壁炉超暖，吃阿勒泰牛骨土火锅特别满足。',
      photos: [
        { url: '/media/mountain-village.webp', caption: '禾木晨雾缭绕的原木小院村落' },
      ],
    },
    {
      id: 'rev-kn-2',
      packageId: 'pkg-kanas-autumn',
      authorName: '姜南枝',
      authorInitials: '姜',
      companionType: '情侣同行',
      stayDateLabel: '2026年10月入住',
      guestSpec: '2大 · 金秋四日',
      rating: 4.8,
      dimensions: { service: 4.9, environment: 5.0, facilities: 4.6, value: 4.8 },
      verifiedStay: true,
      helpfulCount: 22,
      aspectTags: ['景色好', '性价比高'],
      comment:
        '向导带走了白桦林深处几乎没游客的木栈道，一路边走边拍完全不用抢机位。原木小院推窗就是炊烟，景区内住宿价格透明全包进去很划算。',
    },
    {
      id: 'rev-kn-3',
      packageId: 'pkg-kanas-autumn',
      authorName: '宋云起',
      authorInitials: '宋',
      companionType: '好友结伴',
      stayDateLabel: '2026年9月入住',
      guestSpec: '2大 · 秋季旺季',
      rating: 4.1,
      dimensions: { service: 4.4, environment: 4.9, transport: 3.8, facilities: 3.9 },
      verifiedStay: true,
      helpfulCount: 13,
      aspectTags: ['景色好'],
      comment:
        '秋景绝美，唯独景区区间车转乘路线略长且木屋夜晚风声明显，整体还行，建议自带耳塞并轻装带登机箱。',
    },
  ],
};

function clampScore(v: number, min = 4.2, max = 5.0): number {
  return Number(Math.max(min, Math.min(max, v)).toFixed(1));
}

export function getPackageReviewAnalytics(
  pkg: PackageItem,
  bookings: BookingOrder[] = [],
  directReviews: PackageReviewItem[] = []
): PackageReviewAnalytics {
  const baseReviews = REVIEWS_BY_PACKAGE[pkg.id] ?? [];

  const reviewedOrderIds = new Set<string>();
  const userOrderReviews: PackageReviewItem[] = bookings
    .filter((b) => b.packageId === pkg.id && Boolean(b.review))
    .map((b) => {
      reviewedOrderIds.add(b.id);
      const r = b.review!;
      const orderPhotos: ReviewPhotoItem[] = (b.photos ?? [])
        .slice(0, 3)
        .map((p) => ({
          url: p.dataUrl,
          caption: p.caption || `${p.day} · 行程实拍`,
        }));
      const validCompanion: ReviewCompanionType =
        r.companionType === '情侣同行' ||
        r.companionType === '亲子家庭' ||
        r.companionType === '好友结伴' ||
        r.companionType === '企业团队' ||
        r.companionType === '独自放空'
          ? r.companionType
          : /家庭|亲子/.test(b.guests)
            ? '亲子家庭'
            : /团队|包场/.test(b.guests)
              ? '企业团队'
              : '情侣同行';
      return {
        id: `user-rev-${b.id}`,
        packageId: pkg.id,
        authorName: '我的实住评价',
        authorInitials: '我',
        companionType: validCompanion,
        stayDateLabel: `${b.checkInDate} 入住`,
        guestSpec: b.guests,
        rating: r.rating,
        dimensions: {
          service: r.dimensions?.service ?? r.rating,
          environment: r.dimensions?.environment ?? r.rating,
          transport: r.dimensions?.transport ?? r.rating,
          facilities:
            r.dimensions?.facilities ??
            Math.max(3, Number((r.rating - 0.1).toFixed(1))),
          value: r.rating,
        },
        verifiedStay: true,
        helpfulCount: 1,
        aspectTags: r.tags && r.tags.length > 0 ? r.tags : ['管家服务贴心'],
        comment: r.comment,
        photos: orderPhotos.length > 0 ? orderPhotos : undefined,
        isUserSubmitted: true,
        timelineTimestamp: r.createdAt
          ? Date.parse(r.createdAt) || Date.now()
          : undefined,
        linkedOrderId: b.id,
      };
    });

  const matchingDirectReviews = directReviews.filter(
    (item) =>
      item.packageId === pkg.id &&
      (!item.linkedOrderId || !reviewedOrderIds.has(item.linkedOrderId))
  );

  const parseReviewTimelineTs = (rev: PackageReviewItem): number => {
    if (typeof rev.timelineTimestamp === 'number' && Number.isFinite(rev.timelineTimestamp)) {
      return rev.timelineTimestamp;
    }
    const ymdMatch = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(rev.stayDateLabel);
    if (ymdMatch) {
      return Date.UTC(
        Number(ymdMatch[1]),
        Number(ymdMatch[2]) - 1,
        Number(ymdMatch[3])
      );
    }
    const ymMatch = /(\d{4})年(\d{1,2})月/.exec(rev.stayDateLabel);
    if (ymMatch) {
      return Date.UTC(Number(ymMatch[1]), Number(ymMatch[2]) - 1, 15);
    }
    return 0;
  };

  const pkgHasShuttle = pkg.services.some(
    (s) =>
      s.category === '行' ||
      /接驳|船|接送|专车|索道|通行|机场/.test(s.title + s.detail)
  );

  const combinedReviews = [
    ...userOrderReviews,
    ...matchingDirectReviews,
    ...baseReviews,
  ]
    .map((rev) => {
      const derivedTransport =
        typeof rev.dimensions.transport === 'number'
          ? rev.dimensions.transport
          : clampScore(
              rev.dimensions.service -
                0.15 +
                (rev.aspectTags.includes('接驳省心') ? 0.2 : 0) +
                (pkgHasShuttle ? 0.08 : -0.05),
              2.5,
              5.0
            );
      const sentiment =
        rev.sentiment ?? classifyReviewSentiment(rev.comment, rev.rating);
      return {
        ...rev,
        dimensions: {
          ...rev.dimensions,
          transport: derivedTransport,
        },
        sentiment,
        timelineTimestamp: parseReviewTimelineTs(rev),
      };
    })
    .sort((a, b) => {
      const tsDiff = (b.timelineTimestamp ?? 0) - (a.timelineTimestamp ?? 0);
      if (tsDiff !== 0) return tsDiff;
      if (Boolean(a.isUserSubmitted) !== Boolean(b.isUserSubmitted)) {
        return a.isUserSubmitted ? -1 : 1;
      }
      return b.rating - a.rating;
    });

  const userCountDelta = userOrderReviews.length + matchingDirectReviews.length;
  const totalReviews = pkg.reviewCount + userCountDelta;

  const averageRating =
    userCountDelta > 0
      ? clampScore(
          (pkg.rating * pkg.reviewCount +
            [...userOrderReviews, ...matchingDirectReviews].reduce(
              (acc, item) => acc + item.rating,
              0
            )) /
            totalReviews,
          1,
          5
        )
      : pkg.rating;

  const fiveRatio = Math.min(0.92, Math.max(0.76, (averageRating - 4.0) * 0.94));
  const fourRatio = Math.max(0.05, 1 - fiveRatio - 0.02);
  const fiveCount = Math.round(totalReviews * fiveRatio);
  const fourCount = Math.min(
    totalReviews - fiveCount,
    Math.round(totalReviews * fourRatio)
  );
  const threeOrLessCount = Math.max(0, totalReviews - fiveCount - fourCount);

  const distribution: RatingDistributionRow[] = [
    {
      starLabel: '5 星力荐',
      minRating: 4.8,
      maxRating: 5.0,
      count: fiveCount,
      percentage: Math.round((fiveCount / Math.max(1, totalReviews)) * 100),
    },
    {
      starLabel: '4 星满意',
      minRating: 4.0,
      maxRating: 4.79,
      count: fourCount,
      percentage: Math.round((fourCount / Math.max(1, totalReviews)) * 100),
    },
    {
      starLabel: '3 星及以下',
      minRating: 0,
      maxRating: 3.99,
      count: threeOrLessCount,
      percentage: Math.max(
        0,
        100 -
          Math.round((fiveCount / Math.max(1, totalReviews)) * 100) -
          Math.round((fourCount / Math.max(1, totalReviews)) * 100)
      ),
    },
  ];

  const avgField = (
    key: 'service' | 'environment' | 'transport' | 'facilities',
    fallback: number
  ) => {
    if (combinedReviews.length === 0) return fallback;
    const sum = combinedReviews.reduce(
      (acc, r) => acc + (r.dimensions[key] ?? fallback),
      0
    );
    return clampScore(sum / combinedReviews.length);
  };

  const dimensions: ReviewDimensionSummary[] = [
    {
      key: 'service',
      label: '服务',
      score: avgField('service', clampScore(averageRating + 0.05)),
      note: '管家响应与现场履约保障',
    },
    {
      key: 'environment',
      label: '环境',
      score: avgField('environment', clampScore(averageRating + 0.08)),
      note: '景观视野与在地氛围契合度',
    },
    {
      key: 'transport',
      label: '交通',
      score: avgField('transport', clampScore(averageRating - 0.08)),
      note: '接驳动线、码头/车站衔接度',
    },
    {
      key: 'facilities',
      label: '设施',
      score: avgField('facilities', clampScore(averageRating - 0.1)),
      note: '房型床品、卫浴及亲子/备品',
    },
  ];

  const tagMap = new Map<string, number>();
  combinedReviews.forEach((rev, idx) => {
    rev.aspectTags.forEach((tag) => {
      const weight = Math.max(
        1,
        Math.round(totalReviews * (0.28 - idx * 0.04))
      );
      tagMap.set(tag, Math.max(tagMap.get(tag) ?? 0, weight));
    });
  });

  const aspectCounts = Array.from(tagMap.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const photoReviewCount = combinedReviews.filter(
    (r) => Boolean(r.photos && r.photos.length > 0)
  ).length;

  const totalAnalyzed = Math.max(1, combinedReviews.length);
  const posCount = combinedReviews.filter((r) => r.sentiment === 'positive').length;
  const neuCount = combinedReviews.filter((r) => r.sentiment === 'neutral').length;
  const negCount = combinedReviews.filter((r) => r.sentiment === 'negative').length;

  const posPct = Math.round((posCount / totalAnalyzed) * 100);
  const neuPct = Math.round((neuCount / totalAnalyzed) * 100);
  const negPct = Math.max(0, 100 - posPct - neuPct);

  const sentimentDistribution: SentimentDistributionItem[] = [
    {
      sentiment: 'positive',
      label: '正面评价',
      count: posCount,
      percentage: combinedReviews.length === 0 ? 0 : posPct,
      color: '#10b981',
    },
    {
      sentiment: 'neutral',
      label: '中性评价',
      count: neuCount,
      percentage: combinedReviews.length === 0 ? 0 : neuPct,
      color: '#f59e0b',
    },
    {
      sentiment: 'negative',
      label: '负面评价',
      count: negCount,
      percentage: combinedReviews.length === 0 ? 0 : negPct,
      color: '#f43f5e',
    },
  ];

  return {
    averageRating,
    totalReviews,
    photoReviewCount,
    recommendRate: pkg.recommendRate,
    fulfillmentRate: pkg.rating >= 4.9 ? 99.4 : 98.6,
    repurchaseRate: Math.min(46, Math.round(pkg.recommendRate * 0.42)),
    distribution,
    dimensions,
    sentimentDistribution,
    aspectCounts,
    reviews: combinedReviews,
  };
}

export function getPackageLiveSummary(
  pkg: PackageItem,
  bookings: BookingOrder[] = getBookingsReviewsSnapshot(),
  directReviews: PackageReviewItem[] = loadDirectPackageReviews()
): { averageRating: number; totalReviews: number } {
  const reviewedOrderIds = new Set<string>();
  const orderRatings = bookings
    .filter((b) => b.packageId === pkg.id && Boolean(b.review))
    .map((b) => {
      reviewedOrderIds.add(b.id);
      return b.review!.rating;
    });
  const directRatings = directReviews
    .filter(
      (item) =>
        item.packageId === pkg.id &&
        (!item.linkedOrderId || !reviewedOrderIds.has(item.linkedOrderId))
    )
    .map((item) => item.rating);

  const deltaCount = orderRatings.length + directRatings.length;
  const totalReviews = pkg.reviewCount + deltaCount;
  if (deltaCount === 0) {
    return {
      averageRating: pkg.rating,
      totalReviews: pkg.reviewCount,
    };
  }
  const deltaSum = [...orderRatings, ...directRatings].reduce(
    (acc, r) => acc + r,
    0
  );
  const averageRating = clampScore(
    (pkg.rating * pkg.reviewCount + deltaSum) / Math.max(1, totalReviews),
    1,
    5
  );
  return { averageRating, totalReviews };
}

export function useLivePackageRating(pkg: PackageItem): {
  averageRating: number;
  totalReviews: number;
} {
  const [summary, setSummary] = useState(() => getPackageLiveSummary(pkg));

  useEffect(() => {
    const refresh = () => {
      setSummary(getPackageLiveSummary(pkg));
    };
    refresh();
    window.addEventListener(REVIEWS_UPDATED_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(REVIEWS_UPDATED_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [pkg]);

  return summary;
}
