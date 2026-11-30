import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BellRing,
  Bot,
  Calendar,
  Camera,
  Car,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  CloudLightning,
  CloudRain,
  Compass,
  ExternalLink,
  Eye,
  Glasses,
  Globe,
  Lightbulb,
  Luggage,
  MapPin,
  MessageSquare,
  Mic,
  QrCode,
  Receipt,
  RotateCw,
  Search,
  Send,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Sun,
  UserCheck,
  Utensils,
  Wand2,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { animate, AnimatePresence, motion, useMotionValue } from 'motion/react';
import {
  ExpandableCollapse,
  MotionSheet,
  SegmentedSlidePill,
} from './MotionPrimitives';
import {
  BUTLER_QUICK_SERVICES,
  BUTLER_STATUS_META,
  resolveButlerForContext,
} from '../data/butlerData';
import { PACKAGES } from '../data/resortData';
import {
  BookingOrder,
  ButlerReplyEmotion,
  ButlerRequestStatus,
  ButlerServiceCategory,
  ButlerServiceRequest,
  CouponItem,
  PackageItem,
  TravelerProfile,
} from '../types/resort';
import { BrowsingHistoryEntry } from '../utils/browsingHistory';
import {
  ButlerAiActionCard,
  ButlerAiCapability,
  ButlerAiChatMessage,
  ButlerAiRecommendationItem,
  ButlerVoiceControlCommand,
  ButlerVoiceToneAnalysis,
} from '../types/butlerAi';
import {
  fetchButlerAiAssistant,
  submitButlerVoiceCommand,
} from '../utils/butlerAiEngine';
import {
  ButlerVoiceControlDock,
  CapturedVoicePayload,
  UserVoiceToneBadge,
  VoiceCommandExecutionChip,
} from './ButlerVoiceControlDock';
import {
  playArHudActivateSound,
  playArShutterSound,
  triggerHapticFeedback,
} from '../utils/haptics';
import {
  APPLE_EASE,
  APPLE_SPRING_BOUNCY,
  APPLE_SPRING_GENTLE,
  APPLE_SPRING_SNAPPY,
} from '../utils/motionPrimitives';
import { triggerSquashImpulse } from '../utils/bouncyPhysics';
import {
  evaluateSevereWeatherAlert,
  fetchDestinationForecast,
  SevereWeatherAlert,
  weatherForecastCache,
} from '../utils/weatherForecast';
import type { VacationPersonaResult } from './VacationPersonalityModule';
import { ButlerArVisionModal } from './ButlerArVisionModal';
import {
  BUTLER_REACTION_CONFIGS,
  ButlerReactionConfig,
  ButlerReactionKind,
  getButlerReactionConfig,
  PersonaEmotionProfile,
  pickWeightedButlerReaction,
  resolvePersonaEmotionProfile,
} from '../data/butlerReactionConfig';
import {
  BUTLER_SEMANTIC_FEEDBACK,
  ButlerReactionFaceSvg,
  ButlerReactionOverlayParticles,
} from './ButlerReactionSvgLibrary';
import { isStaticDemo } from '../utils/staticDemo';

const BUTLER_MODAL_REACTIONS: ButlerReactionConfig[] = BUTLER_REACTION_CONFIGS;

interface ButlerServiceModalProps {
  bookings: BookingOrder[];
  travelers: TravelerProfile[];
  butlerRequests: ButlerServiceRequest[];
  initialOrderId?: string | null;
  initialStepId?: string | null;
  initialPkg?: PackageItem | null;
  initialCategory?: ButlerServiceCategory;
  initialTab?: 'ai' | 'dispatch' | 'tickets';
  initialTicketId?: string | null;
  initialAiPrompt?: string;
  powerSavingMode?: boolean;
  packages?: PackageItem[];
  coupons?: CouponItem[];
  pointsBalance?: number;
  vacationPersona?: VacationPersonaResult | null;
  browsingHistory?: BrowsingHistoryEntry[];
  onDispatchRequest: (payload: {
    order?: BookingOrder | null;
    pkg?: PackageItem | null;
    stepId?: string;
    category: ButlerServiceCategory;
    title: string;
    note: string;
    scheduledTime?: string;
  }) => ButlerServiceRequest;
  onReplyRequest: (requestId: string, text: string) => void;
  onUpdateRequestStatus: (requestId: string, status: ButlerRequestStatus) => void;
  onGoToItinerary?: (orderId: string) => void;
  onToggleStepVerified?: (orderId: string, stepId: string) => void;
  onOpenQrModal?: (order: BookingOrder) => void;
  onSelectPackage?: (pkg: PackageItem) => void;
  onOpenInvoiceModal?: (orderId?: string) => void;
  onNotify: (msg: string, tone?: 'default' | 'warning') => void;
  onClose: () => void;
}

const CATEGORY_ICON_MAP: Record<
  ButlerServiceCategory,
  React.ComponentType<{ className?: string }>
> = {
  shuttle: Car,
  luggage: Luggage,
  dining: Utensils,
  photo: Camera,
  special: Sparkles,
  consult: Bot,
};

const CAPABILITY_PILL_CONFIG: Array<{
  key: ButlerAiCapability;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  colorClass: string;
  badgeClass: string;
  defaultPrompt: string;
  quickPrompts: string[];
}> = [
  {
    key: 'recommend',
    label: '推荐',
    icon: Compass,
    colorClass: 'text-emerald-700 dark:text-emerald-300',
    badgeClass: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-400/40',
    defaultPrompt: '推荐适合我的当季避世套餐',
    quickPrompts: ['当季避世套餐', '在地特色美食', '小众拍照机位', '亲子友好体验'],
  },
  {
    key: 'query',
    label: '查询',
    icon: Search,
    colorClass: 'text-sky-700 dark:text-sky-300',
    badgeClass: 'bg-sky-500/15 text-sky-800 dark:text-sky-300 border-sky-400/40',
    defaultPrompt: '查询我的订单与核销码',
    quickPrompts: ['查全包通行码', '查待核销项目', '查积分与优惠券', '查订单开票资格'],
  },
  {
    key: 'action',
    label: '处理',
    icon: Zap,
    colorClass: 'text-amber-700 dark:text-amber-300',
    badgeClass: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-400/40',
    defaultPrompt: '协助我核销当前行程节点',
    quickPrompts: ['一键核销体验', '出示核销码', '预约专车接驳', '申请电子发票'],
  },
  {
    key: 'advice',
    label: '建议',
    icon: Lightbulb,
    colorClass: 'text-violet-700 dark:text-violet-300',
    badgeClass: 'bg-violet-500/15 text-violet-800 dark:text-violet-300 border-violet-400/40',
    defaultPrompt: '当地天气如何，有什么穿衣出行建议？',
    quickPrompts: ['今日天气穿衣', '错峰避堵建议', '下雨备用方案', '行李装备清单'],
  },
];

const REACTION_LIGHT_BADGES: Record<
  ButlerReactionKind,
  { badgeClass: string; dotClass: string }
> = {
  pouty: {
    badgeClass: getButlerReactionConfig('pouty').badgeClass,
    dotClass: getButlerReactionConfig('pouty').dotClass,
  },
  singing: {
    badgeClass: getButlerReactionConfig('singing').badgeClass,
    dotClass: getButlerReactionConfig('singing').dotClass,
  },
  dizzy: {
    badgeClass: getButlerReactionConfig('dizzy').badgeClass,
    dotClass: getButlerReactionConfig('dizzy').dotClass,
  },
  tickle: {
    badgeClass: getButlerReactionConfig('tickle').badgeClass,
    dotClass: getButlerReactionConfig('tickle').dotClass,
  },
  supercharge: {
    badgeClass: getButlerReactionConfig('supercharge').badgeClass,
    dotClass: getButlerReactionConfig('supercharge').dotClass,
  },
  surprise: {
    badgeClass: getButlerReactionConfig('surprise').badgeClass,
    dotClass: getButlerReactionConfig('surprise').dotClass,
  },
  playful: {
    badgeClass: getButlerReactionConfig('playful').badgeClass,
    dotClass: getButlerReactionConfig('playful').dotClass,
  },
};

function resolveButlerContextBadge(params: {
  text?: string;
  userPromptText?: string;
  explicitTag?: string;
  capability?: ButlerAiCapability;
  actionCardType?: ButlerAiActionCard['type'];
  orderStatus?: BookingOrder['status'];
  serviceCategory?: ButlerServiceCategory;
  isPreBookingConsult?: boolean;
  isWelcome?: boolean;
}): { label: string; badgeClass: string; dotClass: string } {
  const {
    text = '',
    userPromptText = '',
    explicitTag,
    capability,
    actionCardType,
    orderStatus,
    serviceCategory,
    isPreBookingConsult,
    isWelcome,
  } = params;

  if (isWelcome) {
    if (orderStatus === 'pending_payment') {
      return { label: '预订中', ...REACTION_LIGHT_BADGES.tickle };
    }
    if (orderStatus === 'active') {
      return { label: '履约护航', ...REACTION_LIGHT_BADGES.supercharge };
    }
    if (orderStatus === 'completed') {
      return { label: '行程归档', ...REACTION_LIGHT_BADGES.dizzy };
    }
    if (isPreBookingConsult) {
      return { label: '行前咨询', ...REACTION_LIGHT_BADGES.dizzy };
    }
    return { label: '智能接待', ...REACTION_LIGHT_BADGES.singing };
  }

  const corpus = `${explicitTag ?? ''} ${userPromptText} ${text}`;

  const resolveToneByCorpus = (str: string): ButlerReactionKind => {
    if (/变更|改期|调度|退改|取消|重排|备用|预警|突发/.test(str)) return 'pouty';
    if (/悄悄|私藏|彩蛋|嘿嘿|暗号|俏皮|调皮/.test(str)) return 'playful';
    if (/惊喜|独家|隐藏福利|免费升级|礼遇|匹配度\s*9\d%/.test(str)) return 'surprise';
    if (/气象|天气|降雨|下雨|交通|路况|研判|气温|风浪|雾/.test(str)) return 'singing';
    if (/预订|锁单|待支付|下单|餐饮|旅拍|礼遇/.test(str)) return 'tickle';
    if (/咨询|规划|推荐|秘境|灵感|查询|锦囊/.test(str)) return 'dizzy';
    return 'supercharge';
  };

  if (explicitTag && explicitTag.trim()) {
    const tone = resolveToneByCorpus(corpus);
    return {
      label: explicitTag.trim(),
      ...REACTION_LIGHT_BADGES[tone],
    };
  }

  if (/气象|天气|降雨|下雨|暴雨|大风|台风|气温|温差|穿衣|雨天|潮汐|能见度|防风|防滑|路况/.test(corpus)) {
    return { label: '气象咨询', ...REACTION_LIGHT_BADGES.singing };
  }
  if (/行程变更|变更|改期|调度|延后|提前|取消|退改|重排|调整行程|备用方案|室内替代/.test(corpus)) {
    return { label: '行程变更', ...REACTION_LIGHT_BADGES.pouty };
  }
  if (/悄悄|私藏|彩蛋|嘿嘿|暗号|俏皮|调皮/.test(corpus)) {
    return { label: '彩蛋攻略', ...REACTION_LIGHT_BADGES.playful };
  }
  if (/惊喜|独家礼遇|隐藏福利|免费升级|升房|匹配度\s*9\d%/.test(corpus)) {
    return { label: '惊喜礼遇', ...REACTION_LIGHT_BADGES.surprise };
  }
  if (orderStatus === 'pending_payment' || /预订|锁单|待支付|下单|订房|价格快照|未生效/.test(corpus)) {
    return { label: '预订中', ...REACTION_LIGHT_BADGES.tickle };
  }
  if (
    actionCardType === 'verify_step' ||
    actionCardType === 'open_qr' ||
    /核销|通行码|二维码|扫码|凭证/.test(corpus)
  ) {
    return { label: '核销通行', ...REACTION_LIGHT_BADGES.supercharge };
  }
  if (
    actionCardType === 'dispatch_service' ||
    serviceCategory === 'shuttle' ||
    /接驳|专车|摆渡|班车|接站|送站/.test(corpus)
  ) {
    return { label: '专车调度', ...REACTION_LIGHT_BADGES.supercharge };
  }
  if (actionCardType === 'open_invoice' || /发票|开票|报销/.test(corpus)) {
    return { label: '票据服务', ...REACTION_LIGHT_BADGES.supercharge };
  }
  if (isPreBookingConsult || serviceCategory === 'consult') {
    return { label: '行前咨询', ...REACTION_LIGHT_BADGES.dizzy };
  }
  if (capability === 'recommend') {
    return { label: '度假甄选', ...REACTION_LIGHT_BADGES.dizzy };
  }
  if (capability === 'query') {
    return { label: '行程查询', ...REACTION_LIGHT_BADGES.dizzy };
  }
  if (serviceCategory === 'dining') {
    return { label: '餐饮定制', ...REACTION_LIGHT_BADGES.tickle };
  }
  if (serviceCategory === 'photo') {
    return { label: '旅拍预约', ...REACTION_LIGHT_BADGES.tickle };
  }
  if (serviceCategory === 'luggage') {
    return { label: '行李服务', ...REACTION_LIGHT_BADGES.supercharge };
  }
  if (orderStatus === 'active') {
    return { label: '履约护航', ...REACTION_LIGHT_BADGES.supercharge };
  }
  return { label: '专属咨询', ...REACTION_LIGHT_BADGES.dizzy };
}

function formatTimeShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '刚刚';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${d.getMonth() + 1}/${d.getDate()} ${hh}:${mm}`;
}

const THINKING_STATUS_STEPS = [
  '正在读取行程资产与足迹权重...',
  '正在结合实时气候与偏好构思回复...',
  '正在整理专属方案与执行卡片...',
];

type WeatherRiskTier = 'critical' | 'high' | 'moderate';

const ADVISORY_KEYWORD_RULES: Array<{
  pattern: RegExp;
  tag: string;
  domain: 'weather' | 'traffic';
  tier: WeatherRiskTier;
  isHighRiskWeather?: boolean;
}> = [
  {
    pattern: /台风|特大暴雨|暴雨|红色预警|橙色预警|强对流|雷暴|雷电|山洪|泥石流|地质灾害|冰雹|暴雪|狂风|极端天气|恶劣天气/,
    tag: '极端气象预警',
    domain: 'weather',
    tier: 'critical',
    isHighRiskWeather: true,
  },
  {
    pattern: /停航|封路|封山|高速封闭|航线停运/,
    tag: '停航封路预警',
    domain: 'traffic',
    tier: 'critical',
    isHighRiskWeather: true,
  },
  {
    pattern: /大雨|强降雨|强降水|连续降雨|雷阵雨/,
    tag: '强降雨预警',
    domain: 'weather',
    tier: 'high',
    isHighRiskWeather: true,
  },
  {
    pattern: /大雾|浓雾|团雾|竹雾|晨雾|能见度(?:极低|不足|受限|低于)|视线受限/,
    tag: '大雾低能见度',
    domain: 'weather',
    tier: 'high',
    isHighRiskWeather: true,
  },
  {
    pattern: /大风|强风|阵风|风力较大|海风劲|山风/,
    tag: '大风警戒',
    domain: 'weather',
    tier: 'high',
    isHighRiskWeather: true,
  },
  {
    pattern: /冻雨|大雪|积雪|结冰|黄色预警|寒潮|强降温|高温预警/,
    tag: '恶劣天气提示',
    domain: 'weather',
    tier: 'high',
    isHighRiskWeather: true,
  },
  {
    pattern: /实时气象|气象简报|气象研判|微气候|当地气象/,
    tag: '气象研判',
    domain: 'weather',
    tier: 'moderate',
  },
  {
    pattern: /交通路况|交通预警|交通贴士|路况研判/,
    tag: '交通预警',
    domain: 'traffic',
    tier: 'high',
  },
  {
    pattern: /错峰|避峰|避堵|避险|客流高峰|进山高峰|晚高峰|早晚高峰|拥堵/,
    tag: '避峰避险',
    domain: 'traffic',
    tier: 'high',
  },
  {
    pattern: /湿滑|冰雪路段|防滑|四驱/,
    tag: '防滑预警',
    domain: 'traffic',
    tier: 'high',
  },
  {
    pattern: /盘山公路|盘山段|山中路段|摆渡车|接驳车|客船|码头|航线/,
    tag: '接驳动线',
    domain: 'traffic',
    tier: 'moderate',
  },
  {
    pattern: /温差|降温|叠穿|防风|保暖|微凉|极寒/,
    tag: '温差着装',
    domain: 'weather',
    tier: 'moderate',
  },
  {
    pattern: /下雨|雨天|降雨|雨具|室内替代|备选室内/,
    tag: '雨天预案',
    domain: 'weather',
    tier: 'moderate',
  },
  {
    pattern: /潮汐|风浪/,
    tag: '风浪潮汐',
    domain: 'weather',
    tier: 'moderate',
  },
  {
    pattern: /应对建议|缓冲时间|调整路线/,
    tag: '应对预案',
    domain: 'traffic',
    tier: 'moderate',
  },
];

const HIGH_RISK_WEATHER_TOKEN_REGEX =
  /(台风|特大暴雨|暴雨|大雨|强降雨|强降水|雷暴|雷电|强对流|大雾|浓雾|团雾|大风|强风|狂风|冰雹|暴雪|大雪|冻雨|结冰|积雪|山洪|泥石流|地质灾害|极端天气|恶劣天气|红色预警|橙色预警|黄色预警|停航|封路|封山|能见度(?:极低|不足|受限|低于)|视线受限)/;

const INLINE_HIGHLIGHT_REGEX =
  /(\d{1,2}:\d{2}\s*[–\-~—]\s*\d{1,2}:\d{2}|-?\d{1,2}\s*[°℃]C?\s*[~～\-—]\s*-?\d{1,2}\s*[°℃]C?|提前\s*\d+(?:\s*[–\-~]\s*\d+)?\s*分钟|错开\s*\d{1,2}:\d{2}[^\s，。；）]*|特大暴雨|台风|暴雨|雷暴|雷电|强对流|山洪|泥石流|地质灾害|冰雹|暴雪|狂风|极端天气|恶劣天气|红色预警|橙色预警|黄色预警|停航|封路|封山|大雨|强降雨|强降水|大雾|浓雾|团雾|大风|强风|冻雨|大雪|积雪|结冰|能见度(?:极低|不足|受限|低于)|避险[\u4e00-\u9fa5]{0,2}|错峰[\u4e00-\u9fa5]{0,4}|避峰[\u4e00-\u9fa5]{0,4}|避堵[\u4e00-\u9fa5]{0,4}|客流高峰|进山高峰|早晚高峰|晚高峰|实时气象与交通研判|气象简报|交通路况|应对建议|盘山公路|盘山段|湿滑路段?|视线受限|浓雾时段|竹雾|晨雾|雨天备选|室内替代方案|绿色通道直通摆渡车|四驱防滑专车|昼夜温差|显著温差)/g;

interface ParagraphAdvisoryAnalysis {
  domain: 'weather' | 'traffic' | 'both' | null;
  keywords: Array<{ label: string; tier: WeatherRiskTier }>;
  isHighRiskWeather: boolean;
  riskLevel: WeatherRiskTier | null;
  priorityLabel: string | null;
}

const EMPTY_ADVISORY_ANALYSIS: ParagraphAdvisoryAnalysis = {
  domain: null,
  keywords: [],
  isHighRiskWeather: false,
  riskLevel: null,
  priorityLabel: null,
};

const TIER_PRIORITY_RANK: Record<WeatherRiskTier, number> = {
  critical: 3,
  high: 2,
  moderate: 1,
};

function getThermalChipClass(tier: WeatherRiskTier): string {
  if (tier === 'critical') {
    return 'bg-red-500/14 dark:bg-red-500/24 text-red-900 dark:text-red-100 border-red-500/40 dark:border-red-400/40';
  }
  if (tier === 'high') {
    return 'bg-orange-500/14 dark:bg-orange-400/22 text-orange-900 dark:text-orange-100 border-orange-500/35 dark:border-orange-400/35';
  }
  return 'bg-amber-400/18 dark:bg-amber-400/20 text-amber-950 dark:text-amber-100 border-amber-400/40 dark:border-amber-400/35';
}

function classifyInlineThermalTier(token: string): WeatherRiskTier {
  if (
    /台风|特大暴雨|暴雨|雷暴|雷电|强对流|山洪|泥石流|地质灾害|冰雹|暴雪|狂风|极端天气|恶劣天气|红色预警|橙色预警|停航|封路|封山/.test(
      token
    )
  ) {
    return 'critical';
  }
  if (
    /大雨|强降雨|强降水|大雾|浓雾|团雾|大风|强风|冻雨|大雪|积雪|结冰|黄色预警|能见度|视线受限|湿滑|避险|避峰|错峰|避堵|高峰|实时气象与交通研判/.test(
      token
    )
  ) {
    return 'high';
  }
  return 'moderate';
}

function analyzeAdvisoryParagraph(paragraph: string): ParagraphAdvisoryAnalysis {
  const trimmed = paragraph.trim();
  if (!trimmed || trimmed.includes('结合在地天气、客流及同伴偏好提供出行锦囊')) {
    return EMPTY_ADVISORY_ANALYSIS;
  }

  let hasWeather = false;
  let hasTraffic = false;
  let isHighRiskWeather = HIGH_RISK_WEATHER_TOKEN_REGEX.test(trimmed);
  let highestTier: WeatherRiskTier | null = isHighRiskWeather ? 'high' : null;
  const keywords: Array<{ label: string; tier: WeatherRiskTier }> = [];

  for (const rule of ADVISORY_KEYWORD_RULES) {
    if (rule.pattern.test(trimmed)) {
      if (rule.domain === 'weather') hasWeather = true;
      if (rule.domain === 'traffic') hasTraffic = true;
      if (rule.isHighRiskWeather) isHighRiskWeather = true;
      if (!highestTier || TIER_PRIORITY_RANK[rule.tier] > TIER_PRIORITY_RANK[highestTier]) {
        highestTier = rule.tier;
      }
      if (!keywords.some((k) => k.label === rule.tag)) {
        keywords.push({ label: rule.tag, tier: rule.tier });
      }
    }
  }

  // 提取具体时间窗或温差数值作为精确徽标（最多保留 3 个标签）
  const timeWindowMatch = trimmed.match(/\d{1,2}:\d{2}\s*[–\-~—]\s*\d{1,2}:\d{2}/);
  if (timeWindowMatch) {
    const label = timeWindowMatch[0].replace(/\s+/g, '');
    if (!keywords.some((k) => k.label === label)) {
      keywords.push({ label, tier: 'moderate' });
    }
  }

  const tempMatch = trimmed.match(/-?\d{1,2}\s*[°℃]C?\s*[~～\-—]\s*-?\d{1,2}\s*[°℃]C?/);
  if (tempMatch) {
    const label = tempMatch[0].replace(/\s+/g, '');
    if (!keywords.some((k) => k.label === label)) {
      keywords.push({ label, tier: 'moderate' });
    }
  }

  if (!hasWeather && !hasTraffic && !isHighRiskWeather) {
    return EMPTY_ADVISORY_ANALYSIS;
  }

  const domain = hasWeather && hasTraffic ? 'both' : hasWeather || isHighRiskWeather ? 'weather' : 'traffic';
  if (keywords.length === 0) {
    keywords.push({
      label: isHighRiskWeather ? '高风险气象预警' : domain === 'weather' ? '气象研判' : '交通预警',
      tier: highestTier ?? 'moderate',
    });
  }

  // 按热力图梯度（红 -> 橘 -> 黄）排序徽标，突出高优先级风险
  const sortedKeywords = [...keywords]
    .sort((a, b) => TIER_PRIORITY_RANK[b.tier] - TIER_PRIORITY_RANK[a.tier])
    .slice(0, 3);

  const priorityLabel = isHighRiskWeather
    ? highestTier === 'critical'
      ? '高危气象预警'
      : '气象避险优先'
    : null;

  return {
    domain,
    keywords: sortedKeywords,
    isHighRiskWeather,
    riskLevel: highestTier ?? 'moderate',
    priorityLabel,
  };
}

function renderThermalHighlightedLine(line: string): React.ReactNode {
  const parts = line.split(INLINE_HIGHLIGHT_REGEX);
  if (parts.length <= 1) return line;
  return parts.map((part, idx) => {
    if (!part) return null;
    if (idx % 2 === 1) {
      const tier = classifyInlineThermalTier(part);
      const markCls =
        tier === 'critical'
          ? 'bg-red-500/18 dark:bg-red-500/28 text-red-950 dark:text-red-100 ring-1 ring-red-500/35 font-extrabold px-1 py-[0.5px] rounded-[4px]'
          : tier === 'high'
          ? 'bg-orange-500/18 dark:bg-orange-500/26 text-orange-950 dark:text-orange-100 ring-1 ring-orange-500/30 font-bold px-1 py-[0.5px] rounded-[4px]'
          : 'bg-amber-400/22 dark:bg-amber-400/24 text-amber-950 dark:text-amber-100 ring-1 ring-amber-400/35 font-semibold px-1 py-[0.5px] rounded-[4px]';
      return (
        <mark key={idx} className={markCls}>
          {part}
        </mark>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export interface ButlerInlineEntityTarget {
  label: string;
  kind: 'destination' | 'package' | 'booking' | 'voucher';
  pkg?: PackageItem;
  order?: BookingOrder;
  code?: string;
}

export interface ButlerEntityMatcher {
  regex: RegExp | null;
  resolve: (token: string) => ButlerInlineEntityTarget | null;
}

const DESTINATION_ALIAS_TO_DEST: Record<string, { dest: string; pkgId?: string }> = {
  安吉: { dest: '莫干山', pkgId: 'pkg-anji-team' },
  徽州: { dest: '宏村', pkgId: 'pkg-huizhou-family' },
  禾木: { dest: '喀纳斯', pkgId: 'pkg-kanas-autumn' },
  舟山: { dest: '东极岛', pkgId: 'pkg-dongji-listen' },
  德清: { dest: '莫干山', pkgId: 'pkg-moganshan-cloud' },
  中卫: { dest: '腾格里', pkgId: 'pkg-tengger-desert' },
};

const GENERIC_CODE_PATTERN_STR =
  '(?:YQ-(?:PASS|LOCK)(?:-[A-Z0-9]+)+|YQ-\\d{8}-\\d{3,6}|YQ-TB-\\d{8}-\\d{3,6}|VRF-\\d{3,6}|(?:BK|RES)-[A-Z0-9-]{4,})';

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildButlerEntityMatcher(params: {
  packages: PackageItem[];
  bookings: BookingOrder[];
  selectedOrder: BookingOrder | null;
}): ButlerEntityMatcher {
  const { packages, bookings, selectedOrder } = params;
  const exactMap = new Map<string, ButlerInlineEntityTarget>();

  // 1. 优先注册预订号、通行码与核销码
  for (const ord of bookings) {
    if (ord.id) {
      exactMap.set(ord.id.toUpperCase(), {
        label: ord.id,
        kind: 'booking',
        order: ord,
        code: ord.id,
      });
    }
    if (ord.qrPassCode) {
      exactMap.set(ord.qrPassCode.toUpperCase(), {
        label: ord.qrPassCode,
        kind: 'voucher',
        order: ord,
        code: ord.qrPassCode,
      });
    }
    for (const st of ord.steps) {
      if (st.code) {
        exactMap.set(st.code.toUpperCase(), {
          label: st.code,
          kind: 'voucher',
          order: ord,
          code: st.code,
        });
      }
    }
  }

  // 2. 注册套餐标题（长名称优先匹配，避免被短目的地截断）
  for (const pkg of packages) {
    if (pkg.title) {
      exactMap.set(pkg.title, {
        label: pkg.title,
        kind: 'package',
        pkg,
      });
    }
  }

  // 3. 注册目的地名称（优先关联当前激活订单对应套餐或首推套餐）
  const destinationsSet = new Set<string>();
  for (const pkg of packages) {
    if (pkg.destination) destinationsSet.add(pkg.destination);
  }
  for (const ord of bookings) {
    if (ord.destination) destinationsSet.add(ord.destination);
  }

  for (const dest of destinationsSet) {
    if (exactMap.has(dest)) continue;
    const matchedOrder =
      (selectedOrder?.destination === dest ? selectedOrder : undefined) ??
      bookings.find((b) => b.destination === dest && b.status === 'active') ??
      bookings.find((b) => b.destination === dest);
    const matchedPkg =
      (matchedOrder
        ? packages.find((p) => p.id === matchedOrder.packageId)
        : undefined) ?? packages.find((p) => p.destination === dest);

    if (matchedPkg || matchedOrder) {
      exactMap.set(dest, {
        label: dest,
        kind: 'destination',
        pkg: matchedPkg,
        order: matchedOrder,
      });
    }
  }

  // 4. 注册高频关联子区域别名（如 安吉/徽州/禾木/舟山）
  for (const [alias, meta] of Object.entries(DESTINATION_ALIAS_TO_DEST)) {
    if (exactMap.has(alias)) continue;
    const matchedPkg =
      (meta.pkgId ? packages.find((p) => p.id === meta.pkgId) : undefined) ??
      packages.find((p) => p.destination === meta.dest);
    const matchedOrder = bookings.find((b) => b.destination === meta.dest);
    if (matchedPkg || matchedOrder) {
      exactMap.set(alias, {
        label: alias,
        kind: 'destination',
        pkg: matchedPkg,
        order: matchedOrder,
      });
    }
  }

  const literalTokens = Array.from(
    new Set([
      ...bookings.map((b) => b.id).filter(Boolean),
      ...bookings.map((b) => b.qrPassCode).filter((c): c is string => Boolean(c)),
      ...bookings.flatMap((b) =>
        b.steps.map((s) => s.code).filter((c): c is string => Boolean(c))
      ),
      ...packages.map((p) => p.title).filter(Boolean),
      ...Array.from(destinationsSet),
      ...Object.keys(DESTINATION_ALIAS_TO_DEST),
    ])
  )
    .filter((tok) => tok.length >= 2)
    .sort((a, b) => b.length - a.length)
    .map((tok) => escapeRegExp(tok));

  const patternParts = [
    GENERIC_CODE_PATTERN_STR,
    ...literalTokens,
  ];

  const regex =
    patternParts.length > 0
      ? new RegExp(`(${patternParts.join('|')})`, 'gi')
      : null;

  const resolve = (token: string): ButlerInlineEntityTarget | null => {
    const trimmed = token.trim();
    if (!trimmed) return null;

    const direct =
      exactMap.get(trimmed) ?? exactMap.get(trimmed.toUpperCase());
    if (direct) return direct;

    // 兜底匹配通用预订号 / 通行凭证码格式
    if (new RegExp(`^${GENERIC_CODE_PATTERN_STR}$`, 'i').test(trimmed)) {
      const upper = trimmed.toUpperCase();
      const isVoucher =
        upper.startsWith('YQ-PASS') ||
        upper.startsWith('YQ-LOCK') ||
        upper.startsWith('VRF-');
      const fallbackOrder =
        bookings.find(
          (b) =>
            b.id.toUpperCase() === upper ||
            b.qrPassCode?.toUpperCase() === upper ||
            b.steps.some((s) => s.code?.toUpperCase() === upper)
        ) ??
        selectedOrder ??
        bookings.find((b) => b.status === 'active') ??
        bookings[0];

      return {
        label: trimmed,
        kind: isVoucher ? 'voucher' : 'booking',
        order: fallbackOrder,
        code: trimmed,
      };
    }

    return null;
  };

  return { regex, resolve };
}

type ButlerMarkdownBlock =
  | { type: 'heading'; text: string }
  | { type: 'blockquote'; lines: string[] }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: Array<{ index: string; text: string }> }
  | { type: 'url_card'; item: ButlerExternalUrlItem }
  | { type: 'paragraph'; text: string };

function parseButlerMarkdownBlocks(rawText: string): ButlerMarkdownBlock[] {
  const lines = rawText.split('\n');
  const blocks: ButlerMarkdownBlock[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // 1. 引用块 (> ...)
    if (/^>\s?/.test(trimmed)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        const content = lines[i].replace(/^\s*>\s?/, '').trim();
        if (content) quoteLines.push(content);
        i += 1;
      }
      if (quoteLines.length > 0) {
        blocks.push({ type: 'blockquote', lines: quoteLines });
      }
      continue;
    }

    // 2. 无序列表 (- / * / • / · 开头，避免把 **加粗** 或负号误判为列表)
    if (/^(?:-\s+|\*(?!\*)\s+|[•·]\s*)/.test(trimmed)) {
      const items: string[] = [];
      while (
        i < lines.length &&
        /^\s*(?:-\s+|\*(?!\*)\s+|[•·]\s*)/.test(lines[i])
      ) {
        const content = lines[i]
          .replace(/^\s*(?:-\s+|\*(?!\*)\s+|[•·]\s*)/, '')
          .trim();
        if (content) items.push(content);
        i += 1;
      }
      if (items.length > 0) {
        blocks.push({ type: 'ul', items });
      }
      continue;
    }

    // 3. 有序列表 (1. / 1、 开头，兼容中文顿号及无空格紧跟文本)
    if (/^\d+(?:、|\.(?!\d))\s*/.test(trimmed)) {
      const items: Array<{ index: string; text: string }> = [];
      while (i < lines.length) {
        const m = lines[i].match(/^\s*(\d+)(?:、|\.(?!\d))\s*(.+)$/);
        if (!m) break;
        items.push({ index: m[1], text: m[2].trim() });
        i += 1;
      }
      if (items.length > 0) {
        blocks.push({ type: 'ol', items });
      }
      continue;
    }

    // 4. 轻量小标题 (# / ## / ###)
    const headingMatch = trimmed.match(/^#{1,3}\s+(.+)$/);
    if (headingMatch) {
      blocks.push({ type: 'heading', text: headingMatch[1].trim() });
      i += 1;
      continue;
    }

    // 5. 独立外部链接行（[标题](url) 或裸 URL）直接提升为微型卡片块
    const standaloneUrlItem = matchStandaloneExternalUrlLine(trimmed);
    if (standaloneUrlItem) {
      blocks.push({ type: 'url_card', item: standaloneUrlItem });
      i += 1;
      continue;
    }

    // 6. 普通段落
    blocks.push({ type: 'paragraph', text: line });
    i += 1;
  }

  return blocks;
}

export type ButlerExternalDomainCategory =
  | 'weather'
  | 'map'
  | 'rail'
  | 'gov'
  | 'guide'
  | 'web';

export interface ButlerExternalUrlItem {
  rawUrl: string;
  href: string;
  label?: string;
  title: string;
  summary: string;
  domain: string;
  hostLabel: string;
  displayPath: string;
  faviconUrl: string;
  category: ButlerExternalDomainCategory;
}

/**
 * Markdown 外部链接专用正则处理器：
 * 1) 匹配 [标题](https://... | www....)
 * 2) 匹配正文中直接出现的裸外部 URL（自动剔除中文字符与中文全角标点）
 */
const MARKDOWN_EXTERNAL_URL_PROCESSOR_REGEX =
  /(\[[^\]\n]+?\]\((?:https?:\/\/|www\.)[^)\s\n]+?\)|(?:https?:\/\/|www\.)[^\s<>"'`\u4e00-\u9fa5（）【】《》「」『』，。；：！？]+)/gi;

const PARTIAL_STREAMING_URL_REGEX =
  /(?:\[[^\]\n]*\]\((?:https?:\/\/|www\.)[^)\n]*|https?:\/\/[^\s]*|https?:?|www\.[^\s]*)$/i;

function resolveExternalDomainMeta(hostname: string): {
  hostLabel: string;
  brandTitle: string;
  category: ButlerExternalDomainCategory;
} {
  const host = hostname.toLowerCase();
  if (/nmc\.cn|cma\.cn/.test(host)) {
    return {
      hostLabel: '中央气象台',
      brandTitle: '实时气象预警与台风路径',
      category: 'weather',
    };
  }
  if (/weather\.com|accuweather\.com|qweather\.com/.test(host)) {
    return {
      hostLabel: '实时气象预报',
      brandTitle: '目的地逐小时天气实况',
      category: 'weather',
    };
  }
  if (/amap\.com|gaode\.com/.test(host)) {
    return {
      hostLabel: '高德地图',
      brandTitle: '实时路线规划与点位导航',
      category: 'map',
    };
  }
  if (/map\.baidu\.com|maps\.apple\.com|maps\.google\.com/.test(host)) {
    return {
      hostLabel: '实时地图导航',
      brandTitle: '目的地交通与位置指引',
      category: 'map',
    };
  }
  if (/12306\.cn/.test(host)) {
    return {
      hostLabel: '铁路 12306',
      brandTitle: '官方高铁车次与余票查询',
      category: 'rail',
    };
  }
  if (/\.gov\.cn$/.test(host)) {
    return {
      hostLabel: '官方政务发布',
      brandTitle: '官方出行公告与安全提示',
      category: 'gov',
    };
  }
  if (/xiaohongshu\.com|dianping\.com|mafengwo\.cn/.test(host)) {
    return {
      hostLabel: '旅行攻略参考',
      brandTitle: '目的地实测攻略与玩法推荐',
      category: 'guide',
    };
  }
  return {
    hostLabel: '外部参考资源',
    brandTitle: hostname,
    category: 'web',
  };
}

function deriveReadablePathHint(pathname: string): string {
  if (!pathname || pathname === '/') return '';
  const cleaned = pathname
    .replace(/\.(html?|php|aspx?|jsp)$/i, '')
    .split('/')
    .map((seg) => seg.trim())
    .filter(
      (seg) =>
        seg.length > 1 &&
        !/^(index|default|detail|page|article|p|v\d+)$/i.test(seg)
    )
    .slice(-2)
    .map((seg) =>
      decodeURIComponentSafe(seg)
        .replace(/[-_]+/g, ' ')
        .trim()
    )
    .filter(Boolean);

  if (cleaned.length === 0) return '';
  const joined = cleaned.join(' / ');
  return joined.length > 26 ? `${joined.slice(0, 24)}…` : joined;
}

function decodeURIComponentSafe(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function splitExternalUrlAndTrailingPunct(rawCandidate: string): {
  urlInfo: ButlerExternalUrlItem | null;
  trailingPunct: string;
} {
  let cleaned = rawCandidate.trim();
  let trailingPunct = '';

  const trailingMatch = cleaned.match(/([),.;:!?，。；：！？、》」』】〉\]}>'"]+)$/);
  if (trailingMatch) {
    let suffix = trailingMatch[1];
    // 保留成对闭合括号，仅剥离外层多余标点
    while (suffix.startsWith(')')) {
      const candidateBody = cleaned.slice(0, cleaned.length - suffix.length + 1);
      const openCount = (candidateBody.match(/\(/g) ?? []).length;
      const closeCount = (candidateBody.match(/\)/g) ?? []).length;
      if (openCount >= closeCount) {
        suffix = suffix.slice(1);
      } else {
        break;
      }
    }
    if (suffix) {
      trailingPunct = suffix;
      cleaned = cleaned.slice(0, cleaned.length - suffix.length);
    }
  }

  const urlInfo = parseSafeExternalUrl(cleaned);
  return { urlInfo, trailingPunct };
}

function parseSafeExternalUrl(
  rawUrl: string,
  customLabel?: string
): ButlerExternalUrlItem | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  // 排除任何预订号 / 通行凭证码
  if (new RegExp(`^${GENERIC_CODE_PATTERN_STR}$`, 'i').test(trimmed)) {
    return null;
  }

  if (!/^(?:https?:\/\/|www\.)/i.test(trimmed)) {
    return null;
  }

  const normalized = /^www\./i.test(trimmed) ? `https://${trimmed}` : trimmed;

  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    const hostname = parsed.hostname.replace(/^www\./i, '');
    if (!hostname || !hostname.includes('.')) {
      return null;
    }

    const cleanPath = parsed.pathname === '/' ? '' : parsed.pathname;
    const rawDisplay = `${hostname}${cleanPath}`;
    const displayPath =
      rawDisplay.length > 44 ? `${rawDisplay.slice(0, 41)}...` : rawDisplay;
    const domainMeta = resolveExternalDomainMeta(hostname);
    const cleanedLabel = customLabel?.trim();
    const hasMeaningfulLabel =
      Boolean(cleanedLabel) &&
      !/^(?:https?:\/\/|www\.)/i.test(cleanedLabel ?? '');
    const pathHint = deriveReadablePathHint(parsed.pathname);

    const title = hasMeaningfulLabel
      ? cleanedLabel!
      : pathHint && domainMeta.category === 'web'
      ? `${hostname} · ${pathHint}`
      : pathHint && domainMeta.category !== 'web'
      ? `${domainMeta.hostLabel} · ${pathHint}`
      : domainMeta.brandTitle;

    const summary = hasMeaningfulLabel
      ? `${domainMeta.hostLabel} · ${displayPath}`
      : `${domainMeta.hostLabel} · ${displayPath}`;

    return {
      rawUrl: trimmed,
      href: parsed.href,
      label: hasMeaningfulLabel ? cleanedLabel : undefined,
      title,
      summary,
      domain: hostname,
      hostLabel: domainMeta.hostLabel,
      displayPath,
      faviconUrl: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(
        hostname
      )}&sz=64`,
      category: domainMeta.category,
    };
  } catch {
    return null;
  }
}

function matchStandaloneExternalUrlLine(
  trimmedLine: string
): ButlerExternalUrlItem | null {
  const mdOnly = trimmedLine.match(
    /^\[([^\]\n]+?)\]\(((?:https?:\/\/|www\.)[^)\s\n]+?)\)[。．.!]?$/i
  );
  if (mdOnly) {
    return parseSafeExternalUrl(mdOnly[2], mdOnly[1]);
  }
  const bareOnly = trimmedLine.match(
    /^((?:https?:\/\/|www\.)[^\s<>"'`\u4e00-\u9fa5（）【】《》「」『』，。；：！？]+)[。．.!]?$/i
  );
  if (bareOnly) {
    return splitExternalUrlAndTrailingPunct(bareOnly[1]).urlInfo;
  }
  return null;
}

export interface MarkdownUrlSplitToken {
  type: 'text' | 'url';
  value: string;
  urlInfo?: ButlerExternalUrlItem;
  trailingPunct?: string;
}

function processButlerMarkdownUrlTokens(text: string): MarkdownUrlSplitToken[] {
  const regex = new RegExp(MARKDOWN_EXTERNAL_URL_PROCESSOR_REGEX.source, 'gi');
  const tokens: MarkdownUrlSplitToken[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    const rawToken = match[1];
    const startIdx = match.index;
    if (startIdx > lastIndex) {
      tokens.push({
        type: 'text',
        value: text.slice(lastIndex, startIdx),
      });
    }

    if (rawToken.startsWith('[') && rawToken.includes('](')) {
      const mdMatch = rawToken.match(/^\[([^\]\n]+?)\]\(([^)\n]+?)\)$/);
      const parsed = mdMatch
        ? parseSafeExternalUrl(mdMatch[2], mdMatch[1])
        : null;
      if (parsed) {
        tokens.push({
          type: 'url',
          value: rawToken,
          urlInfo: parsed,
          trailingPunct: '',
        });
      } else {
        tokens.push({ type: 'text', value: rawToken });
      }
    } else {
      const { urlInfo, trailingPunct } =
        splitExternalUrlAndTrailingPunct(rawToken);
      if (urlInfo) {
        tokens.push({
          type: 'url',
          value: rawToken,
          urlInfo,
          trailingPunct,
        });
      } else {
        tokens.push({ type: 'text', value: rawToken });
      }
    }

    lastIndex = startIdx + rawToken.length;
  }

  if (lastIndex < text.length) {
    tokens.push({
      type: 'text',
      value: text.slice(lastIndex),
    });
  }

  return tokens;
}

function renderEntityAndThermalSegment(
  text: string,
  keyPrefix: string,
  options: {
    highlightAdvisories: boolean;
    entityMatcher?: ButlerEntityMatcher;
    onEntityClick?: (target: ButlerInlineEntityTarget) => void;
    isInsideCode?: boolean;
  }
): React.ReactNode {
  const { highlightAdvisories, entityMatcher, onEntityClick, isInsideCode } =
    options;

  if (!entityMatcher?.regex || !onEntityClick) {
    if (isInsideCode) {
      return (
        <code
          key={keyPrefix}
          className="px-1 py-[0.5px] mx-0.5 rounded bg-[var(--bg)] border border-[var(--line2)] font-mono text-[0.9em] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)]"
        >
          {text}
        </code>
      );
    }
    return highlightAdvisories ? renderThermalHighlightedLine(text) : text;
  }

  const parts = text.split(entityMatcher.regex);
  if (parts.length <= 1) {
    if (isInsideCode) {
      return (
        <code
          key={keyPrefix}
          className="px-1 py-[0.5px] mx-0.5 rounded bg-[var(--bg)] border border-[var(--line2)] font-mono text-[0.9em] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)]"
        >
          {text}
        </code>
      );
    }
    return highlightAdvisories ? renderThermalHighlightedLine(text) : text;
  }

  return parts.map((part, idx) => {
    if (!part) return null;
    const entity = idx % 2 === 1 ? entityMatcher.resolve(part) : null;
    if (entity) {
      const isCodeEntity =
        entity.kind === 'booking' || entity.kind === 'voucher';
      return (
        <button
          key={`${keyPrefix}-ent-${idx}`}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onEntityClick(entity);
          }}
          title={
            isCodeEntity
              ? `点击查看凭证 / 订单（${part}）`
              : `点击探索「${part}」详情页`
          }
          className={
            isCodeEntity
              ? 'inline-flex items-center gap-0.5 font-mono font-bold text-[0.92em] text-sky-700 dark:text-sky-300 bg-sky-500/10 hover:bg-sky-500/18 active:scale-[0.98] border border-sky-400/35 rounded px-1 py-[0.5px] mx-0.5 underline decoration-sky-400/55 underline-offset-2 transition-all cursor-pointer align-baseline'
              : 'inline font-bold text-[var(--pri-d)] dark:text-[var(--pri)] underline decoration-[var(--pri)]/55 decoration-dotted hover:decoration-solid underline-offset-[3px] hover:bg-[var(--pri)]/12 rounded px-0.5 -mx-0.5 transition-colors cursor-pointer align-baseline'
          }
        >
          {isCodeEntity ? (
            <>
              <QrCode className="w-2.5 h-2.5 shrink-0 opacity-85" />
              <span>{part}</span>
            </>
          ) : (
            <>
              <MapPin className="inline w-2.5 h-2.5 mr-0.5 -mt-0.5 opacity-80" />
              <span>{part}</span>
              <ArrowUpRight className="inline w-2.5 h-2.5 ml-[1px] -mt-0.5 opacity-75" />
            </>
          )}
        </button>
      );
    }

    if (isInsideCode) {
      return (
        <code
          key={`${keyPrefix}-code-${idx}`}
          className="px-1 py-[0.5px] mx-0.5 rounded bg-[var(--bg)] border border-[var(--line2)] font-mono text-[0.9em] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)]"
        >
          {part}
        </code>
      );
    }

    return (
      <React.Fragment key={`${keyPrefix}-txt-${idx}`}>
        {highlightAdvisories ? renderThermalHighlightedLine(part) : part}
      </React.Fragment>
    );
  });
}

function renderInlineLeafWithEntitiesAndThermal(
  text: string,
  keyPrefix: string,
  options: {
    highlightAdvisories: boolean;
    entityMatcher?: ButlerEntityMatcher;
    onEntityClick?: (target: ButlerInlineEntityTarget) => void;
    isInsideCode?: boolean;
    isTyping?: boolean;
  }
): React.ReactNode {
  if (options.isInsideCode) {
    return renderEntityAndThermalSegment(text, keyPrefix, options);
  }

  // 若正在打字输出末尾尚未完结的 URL 片段，避免直接暴露原始 URL 文本
  let workingText = text;
  let hasStreamingPartialUrl = false;
  if (options.isTyping && PARTIAL_STREAMING_URL_REGEX.test(workingText)) {
    const matchedPartial = workingText.match(PARTIAL_STREAMING_URL_REGEX);
    if (matchedPartial) {
      const candidate = matchedPartial[0];
      const maybeValid = parseSafeExternalUrl(candidate);
      if (!maybeValid) {
        workingText = workingText.slice(0, workingText.length - candidate.length);
        hasStreamingPartialUrl = true;
      }
    }
  }

  const tokens = processButlerMarkdownUrlTokens(workingText);
  if (
    !hasStreamingPartialUrl &&
    tokens.length <= 1 &&
    tokens[0]?.type !== 'url'
  ) {
    return renderEntityAndThermalSegment(workingText, keyPrefix, options);
  }

  return (
    <>
      {tokens.map((tok, idx) => {
        if (tok.type === 'url' && tok.urlInfo) {
          return (
            <React.Fragment key={`${keyPrefix}-url-${idx}`}>
              <ButlerExternalUrlMicroCard item={tok.urlInfo} />
              {tok.trailingPunct ? (
                <span>{tok.trailingPunct}</span>
              ) : null}
            </React.Fragment>
          );
        }
        if (!tok.value) return null;
        return (
          <React.Fragment key={`${keyPrefix}-seg-${idx}`}>
            {renderEntityAndThermalSegment(
              tok.value,
              `${keyPrefix}-s${idx}`,
              options
            )}
          </React.Fragment>
        );
      })}
      {hasStreamingPartialUrl && (
        <ButlerExternalUrlMicroCardSkeleton key={`${keyPrefix}-url-pending`} />
      )}
    </>
  );
}

function renderButlerMarkdownInline(
  text: string,
  keyPrefix: string,
  options: {
    highlightAdvisories: boolean;
    entityMatcher?: ButlerEntityMatcher;
    onEntityClick?: (target: ButlerInlineEntityTarget) => void;
    isTyping?: boolean;
  }
): React.ReactNode {
  // 处理打字机流式输出末尾尚未闭合的 **加粗**、`代码` 或外部链接，避免闪烁原始语法字符或裸 URL
  let normalized = text;
  let hasTrailingPartialUrl = false;
  if (options.isTyping) {
    const boldMarkers = normalized.match(/\*\*/g)?.length ?? 0;
    if (boldMarkers % 2 === 1) {
      normalized = `${normalized}**`;
    }
    const backticks = normalized.match(/`/g)?.length ?? 0;
    if (backticks % 2 === 1) {
      normalized = `${normalized}\``;
    }
    const partialMdOrBare = normalized.match(PARTIAL_STREAMING_URL_REGEX);
    if (partialMdOrBare) {
      const candidate = partialMdOrBare[0];
      const isCompleteValidBare =
        !candidate.startsWith('[') && Boolean(parseSafeExternalUrl(candidate));
      if (!isCompleteValidBare) {
        normalized = normalized.slice(0, normalized.length - candidate.length);
        hasTrailingPartialUrl = true;
      }
    }
  }

  const inlineTokenRegex =
    /(\*\*[^*\n]+?\*\*|__[^_\n]+?__|`[^`\n]+?`|\[[^\]\n]+?\]\([^)\n]+?\)|\*[^*\s][^*\n]*?\*)/g;
  const parts = normalized.split(inlineTokenRegex);

  return (
    <>
      {parts.map((part, idx) => {
        if (!part) return null;

        if (
          (part.startsWith('**') && part.endsWith('**') && part.length > 4) ||
          (part.startsWith('__') && part.endsWith('__') && part.length > 4)
        ) {
          const inner = part.slice(2, -2);
          return (
            <strong
              key={`${keyPrefix}-b-${idx}`}
              className="font-extrabold text-[var(--tx)]"
            >
              {renderInlineLeafWithEntitiesAndThermal(
                inner,
                `${keyPrefix}-bi-${idx}`,
                options
              )}
            </strong>
          );
        }

        if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
          const inner = part.slice(1, -1);
          return (
            <React.Fragment key={`${keyPrefix}-c-${idx}`}>
              {renderInlineLeafWithEntitiesAndThermal(
                inner,
                `${keyPrefix}-ci-${idx}`,
                { ...options, isInsideCode: true }
              )}
            </React.Fragment>
          );
        }

        if (part.startsWith('[') && part.includes('](') && part.endsWith(')')) {
          const linkMatch = part.match(/^\[([^\]\n]+?)\]\(([^)\n]+?)\)$/);
          if (linkMatch) {
            const label = linkMatch[1];
            const href = linkMatch[2].trim();
            const hrefTarget = options.entityMatcher?.resolve(href);
            if (hrefTarget && options.onEntityClick) {
              const isCodeEntity =
                hrefTarget.kind === 'booking' || hrefTarget.kind === 'voucher';
              return (
                <button
                  key={`${keyPrefix}-l-${idx}`}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    options.onEntityClick?.(hrefTarget);
                  }}
                  className={
                    isCodeEntity
                      ? 'inline-flex items-center gap-0.5 font-mono font-bold text-[0.92em] text-sky-700 dark:text-sky-300 bg-sky-500/10 hover:bg-sky-500/18 active:scale-[0.98] border border-sky-400/35 rounded px-1 py-[0.5px] mx-0.5 underline decoration-sky-400/55 underline-offset-2 transition-all cursor-pointer align-baseline'
                      : 'inline font-bold text-[var(--pri-d)] dark:text-[var(--pri)] underline decoration-[var(--pri)]/55 decoration-dotted hover:decoration-solid underline-offset-[3px] hover:bg-[var(--pri)]/12 rounded px-0.5 -mx-0.5 transition-colors cursor-pointer align-baseline'
                  }
                >
                  {isCodeEntity ? (
                    <>
                      <QrCode className="w-2.5 h-2.5 shrink-0 opacity-85" />
                      <span>{label}</span>
                    </>
                  ) : (
                    <>
                      <MapPin className="inline w-2.5 h-2.5 mr-0.5 -mt-0.5 opacity-80" />
                      <span>{label}</span>
                      <ArrowUpRight className="inline w-2.5 h-2.5 ml-[1px] -mt-0.5 opacity-75" />
                    </>
                  )}
                </button>
              );
            }
            const externalUrl = parseSafeExternalUrl(href, label);
            if (externalUrl) {
              return (
                <ButlerExternalUrlMicroCard
                  key={`${keyPrefix}-ext-${idx}`}
                  item={externalUrl}
                />
              );
            }
        return (
          <React.Fragment key={`${keyPrefix}-l-${idx}`}>
            {renderInlineLeafWithEntitiesAndThermal(
              label,
              `${keyPrefix}-li-${idx}`,
              options
            )}
          </React.Fragment>
        );
      }
    }

    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      const inner = part.slice(1, -1);
      return (
        <em key={`${keyPrefix}-em-${idx}`} className="italic text-[var(--tx2)]">
          {renderInlineLeafWithEntitiesAndThermal(
            inner,
            `${keyPrefix}-emi-${idx}`,
            options
          )}
        </em>
      );
    }

    return (
      <React.Fragment key={`${keyPrefix}-p-${idx}`}>
        {renderInlineLeafWithEntitiesAndThermal(
          part,
          `${keyPrefix}-pi-${idx}`,
          options
        )}
      </React.Fragment>
    );
  })}
  {hasTrailingPartialUrl && (
    <ButlerExternalUrlMicroCardSkeleton key={`${keyPrefix}-tail-url-pending`} />
  )}
  </>
  );
}

const ButlerPresenceBreathingDot: React.FC<{
  active?: boolean;
  powerSavingMode?: boolean;
}> = ({ active = false, powerSavingMode = false }) => {
  if (powerSavingMode) {
    return (
      <span
        aria-hidden="true"
        className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500/80 shrink-0"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="relative inline-flex items-center justify-center w-2.5 h-2.5 shrink-0"
    >
      <motion.span
        animate={{
          scale: active ? [0.85, 1.75, 0.85] : [0.9, 1.45, 0.9],
          opacity: active ? [0.55, 0.12, 0.55] : [0.35, 0.08, 0.35],
        }}
        transition={{
          duration: active ? 1.45 : 2.8,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute inset-0 rounded-full bg-emerald-500/45 dark:bg-emerald-400/45"
      />
      <motion.span
        animate={{
          scale: active ? [0.9, 1.12, 0.9] : [0.94, 1.05, 0.94],
          opacity: active ? [0.75, 1, 0.75] : [0.68, 0.95, 0.68],
        }}
        transition={{
          duration: active ? 1.45 : 2.8,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="relative w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400"
      />
    </span>
  );
};

const EMOTION_THEME_META: Record<
  ButlerReplyEmotion,
  {
    defaultLabel: string;
    containerClass: string;
    chipClass: string;
    haloClass: string;
    bubbleBorderGlowClass: string;
    bubbleInnerGlowClass: string;
    accentColor: string;
    breathDuration: number;
    defaultReactionId: ButlerReactionKind;
  }
> = {
  happy: {
    defaultLabel: '开心伴游',
    containerClass:
      'bg-gradient-to-br from-amber-50 via-yellow-50 to-orange-100/90 dark:from-amber-500/22 dark:via-yellow-500/16 dark:to-orange-500/22 border-amber-300/85 dark:border-amber-400/40 text-amber-800 dark:text-amber-200',
    chipClass:
      'bg-amber-500/12 text-amber-800 dark:text-amber-200 border-amber-300/50 dark:border-amber-400/35',
    haloClass: 'bg-amber-400/30 dark:bg-amber-400/25',
    bubbleBorderGlowClass:
      'border-amber-400/50 dark:border-amber-400/40 shadow-[0_0_0_1px_rgba(245,158,11,0.22),0_4px_14px_-4px_rgba(245,158,11,0.2)] dark:shadow-[0_0_0_1px_rgba(251,191,36,0.24),0_4px_16px_-4px_rgba(251,191,36,0.18)]',
    bubbleInnerGlowClass: 'from-amber-400/20',
    accentColor: '#f59e0b',
    breathDuration: 2.6,
    defaultReactionId: 'tickle',
  },
  warm: {
    defaultLabel: '温情迎候',
    containerClass:
      'bg-gradient-to-br from-rose-50 via-amber-50 to-orange-100/80 dark:from-rose-500/20 dark:via-amber-500/15 dark:to-orange-500/20 border-rose-200/85 dark:border-rose-400/35 text-rose-700 dark:text-rose-200',
    chipClass:
      'bg-rose-500/10 text-rose-700 dark:text-rose-200 border-rose-300/40 dark:border-rose-400/30',
    haloClass: 'bg-rose-400/25 dark:bg-rose-400/20',
    bubbleBorderGlowClass:
      'border-rose-300/55 dark:border-rose-400/35 shadow-[0_0_0_1px_rgba(244,63,94,0.18),0_4px_14px_-4px_rgba(244,63,94,0.16)] dark:shadow-[0_0_0_1px_rgba(251,113,133,0.2),0_4px_16px_-4px_rgba(251,113,133,0.16)]',
    bubbleInnerGlowClass: 'from-rose-400/18',
    accentColor: '#f43f5e',
    breathDuration: 3.1,
    defaultReactionId: 'singing',
  },
  enthusiastic: {
    defaultLabel: '热忱甄选',
    containerClass:
      'bg-gradient-to-br from-emerald-50 via-teal-50 to-amber-100/75 dark:from-emerald-500/20 dark:via-teal-500/15 dark:to-amber-500/20 border-emerald-300/85 dark:border-emerald-400/35 text-emerald-700 dark:text-emerald-200',
    chipClass:
      'bg-emerald-500/10 text-emerald-700 dark:text-emerald-200 border-emerald-300/40 dark:border-emerald-400/30',
    haloClass: 'bg-emerald-400/28 dark:bg-emerald-400/22',
    bubbleBorderGlowClass:
      'border-emerald-400/50 dark:border-emerald-400/38 shadow-[0_0_0_1px_rgba(16,185,129,0.22),0_4px_14px_-4px_rgba(16,185,129,0.2)] dark:shadow-[0_0_0_1px_rgba(52,211,153,0.24),0_4px_16px_-4px_rgba(52,211,153,0.18)]',
    bubbleInnerGlowClass: 'from-emerald-400/20',
    accentColor: '#10b981',
    breathDuration: 2.5,
    defaultReactionId: 'surprise',
  },
  thoughtful: {
    defaultLabel: '细致思考',
    containerClass:
      'bg-gradient-to-br from-violet-50 via-indigo-50 to-slate-100/85 dark:from-violet-500/20 dark:via-indigo-500/16 dark:to-slate-500/20 border-violet-300/85 dark:border-violet-400/35 text-violet-700 dark:text-violet-200',
    chipClass:
      'bg-violet-500/10 text-violet-700 dark:text-violet-200 border-violet-300/45 dark:border-violet-400/30',
    haloClass: 'bg-violet-400/25 dark:bg-violet-400/22',
    bubbleBorderGlowClass:
      'border-indigo-400/45 dark:border-indigo-400/35 shadow-[0_0_0_1px_rgba(99,102,241,0.2),0_4px_14px_-4px_rgba(99,102,241,0.18)] dark:shadow-[0_0_0_1px_rgba(129,140,248,0.22),0_4px_16px_-4px_rgba(129,140,248,0.18)]',
    bubbleInnerGlowClass: 'from-indigo-400/20',
    accentColor: '#8b5cf6',
    breathDuration: 3.4,
    defaultReactionId: 'dizzy',
  },
  attentive: {
    defaultLabel: '贴心关切',
    containerClass:
      'bg-gradient-to-br from-orange-50 via-amber-50 to-rose-50/90 dark:from-orange-500/22 dark:via-amber-500/16 dark:to-rose-500/15 border-orange-300/85 dark:border-orange-400/40 text-orange-700 dark:text-orange-200',
    chipClass:
      'bg-orange-500/12 text-orange-800 dark:text-orange-200 border-orange-300/45 dark:border-orange-400/35',
    haloClass: 'bg-orange-400/30 dark:bg-orange-400/24',
    bubbleBorderGlowClass:
      'border-orange-400/50 dark:border-orange-400/40 shadow-[0_0_0_1px_rgba(249,115,22,0.24),0_4px_14px_-4px_rgba(249,115,22,0.22)] dark:shadow-[0_0_0_1px_rgba(251,146,60,0.26),0_4px_16px_-4px_rgba(251,146,60,0.2)]',
    bubbleInnerGlowClass: 'from-orange-400/22',
    accentColor: '#f97316',
    breathDuration: 2.4,
    defaultReactionId: 'pouty',
  },
  reassuring: {
    defaultLabel: '专业护航',
    containerClass:
      'bg-gradient-to-br from-sky-50 via-cyan-50 to-teal-100/80 dark:from-sky-500/22 dark:via-cyan-500/16 dark:to-teal-500/20 border-sky-300/85 dark:border-sky-400/40 text-sky-700 dark:text-sky-200',
    chipClass:
      'bg-sky-500/10 text-sky-700 dark:text-sky-200 border-sky-300/45 dark:border-sky-400/30',
    haloClass: 'bg-sky-400/25 dark:bg-sky-400/22',
    bubbleBorderGlowClass:
      'border-sky-400/50 dark:border-sky-400/40 shadow-[0_0_0_1px_rgba(14,165,233,0.22),0_4px_14px_-4px_rgba(14,165,233,0.22)] dark:shadow-[0_0_0_1px_rgba(56,189,248,0.24),0_4px_16px_-4px_rgba(56,189,248,0.2)]',
    bubbleInnerGlowClass: 'from-sky-400/22',
    accentColor: '#0ea5e9',
    breathDuration: 3.0,
    defaultReactionId: 'supercharge',
  },
  festive: {
    defaultLabel: '节庆欢喜',
    containerClass:
      'bg-gradient-to-br from-rose-100/90 via-red-50 to-amber-100/90 dark:from-rose-500/25 dark:via-red-500/18 dark:to-amber-500/24 border-rose-300/90 dark:border-rose-400/45 text-rose-700 dark:text-rose-200',
    chipClass:
      'bg-gradient-to-r from-rose-500/12 to-amber-500/12 text-rose-700 dark:text-rose-200 border-rose-300/50 dark:border-rose-400/35',
    haloClass: 'bg-rose-400/32 dark:bg-rose-400/26',
    bubbleBorderGlowClass:
      'border-rose-400/55 dark:border-rose-400/42 shadow-[0_0_0_1px_rgba(225,29,72,0.24),0_4px_16px_-4px_rgba(245,158,11,0.22)] dark:shadow-[0_0_0_1px_rgba(251,113,133,0.26),0_4px_16px_-4px_rgba(251,191,36,0.2)]',
    bubbleInnerGlowClass: 'from-rose-400/22',
    accentColor: '#e11d48',
    breathDuration: 2.3,
    defaultReactionId: 'surprise',
  },
  surprised: {
    defaultLabel: '惊喜发现',
    containerClass:
      'bg-gradient-to-br from-amber-100/90 via-yellow-50 to-pink-100/85 dark:from-amber-500/25 dark:via-yellow-500/18 dark:to-pink-500/22 border-amber-300/90 dark:border-amber-400/45 text-amber-800 dark:text-amber-200',
    chipClass:
      'bg-gradient-to-r from-amber-500/15 to-pink-500/12 text-amber-800 dark:text-amber-200 border-amber-400/50 dark:border-amber-400/35',
    haloClass: 'bg-amber-400/35 dark:bg-amber-400/28',
    bubbleBorderGlowClass:
      'border-amber-400/60 dark:border-amber-400/45 shadow-[0_0_0_1px_rgba(245,158,11,0.28),0_4px_18px_-4px_rgba(236,72,153,0.22)] dark:shadow-[0_0_0_1px_rgba(251,191,36,0.28),0_4px_18px_-4px_rgba(244,114,182,0.2)]',
    bubbleInnerGlowClass: 'from-amber-400/24',
    accentColor: '#f59e0b',
    breathDuration: 2.15,
    defaultReactionId: 'surprise',
  },
  playful: {
    defaultLabel: '俏皮彩蛋',
    containerClass:
      'bg-gradient-to-br from-fuchsia-100/85 via-pink-50 to-indigo-100/85 dark:from-fuchsia-500/22 dark:via-pink-500/16 dark:to-indigo-500/22 border-fuchsia-300/85 dark:border-fuchsia-400/40 text-fuchsia-700 dark:text-fuchsia-200',
    chipClass:
      'bg-gradient-to-r from-fuchsia-500/12 to-indigo-500/12 text-fuchsia-700 dark:text-fuchsia-200 border-fuchsia-300/50 dark:border-fuchsia-400/35',
    haloClass: 'bg-fuchsia-400/32 dark:bg-fuchsia-400/25',
    bubbleBorderGlowClass:
      'border-fuchsia-400/55 dark:border-fuchsia-400/42 shadow-[0_0_0_1px_rgba(217,70,239,0.24),0_4px_16px_-4px_rgba(99,102,241,0.2)] dark:shadow-[0_0_0_1px_rgba(232,121,249,0.26),0_4px_16px_-4px_rgba(129,140,248,0.2)]',
    bubbleInnerGlowClass: 'from-fuchsia-400/22',
    accentColor: '#d946ef',
    breathDuration: 2.25,
    defaultReactionId: 'playful',
  },
};

const VALID_EMOTION_SET = new Set<ButlerReplyEmotion>([
  'happy',
  'warm',
  'enthusiastic',
  'thoughtful',
  'attentive',
  'reassuring',
  'festive',
  'surprised',
  'playful',
]);

export interface ButlerHighOrderEmotionResult {
  emotion: ButlerReplyEmotion;
  label: string;
  reactionId: ButlerReactionKind;
  reactionConfig: ButlerReactionConfig;
  intensity: number;
  isKeyDecisionMoment: boolean;
  decisionCueLabel?: string;
  detectedCues: string[];
}

interface HighOrderLexiconRule {
  emotion: ButlerReplyEmotion;
  pattern: RegExp;
  weight: number;
  cue: string;
}

const HIGH_ORDER_EMOTION_RULES: HighOrderLexiconRule[] = [
  // 1. 惊喜发现 (surprised)
  {
    emotion: 'surprised',
    pattern: /惊喜|哇|居然|竟然|意外之喜|隐藏福利|独家礼遇|免费升级|升房|限量|VIP|双倍积分|惊艳|太赞|绝美|破天荒/,
    weight: 3.2,
    cue: '惊喜礼遇',
  },
  {
    emotion: 'surprised',
    pattern: /匹配度\s*(?:9[0-9]|100)%|优选匹配|首推|限量\s*88\s*折|88\s*折|限时礼遇|优先靠海|优先入座/,
    weight: 2.7,
    cue: '高匹配礼遇',
  },
  // 2. 调皮彩蛋 (playful)
  {
    emotion: 'playful',
    pattern: /悄悄|偷偷|小秘密|猜猜|嘿嘿|哈哈|调皮|俏皮|卖个关子|别告诉|小彩蛋|怕痒|河豚|傲娇|暗号|私藏|只告诉您/,
    weight: 3.4,
    cue: '俏皮彩蛋',
  },
  {
    emotion: 'playful',
    pattern: /(~{1,}|> <|\(≧∇≦\)|😜|😉|🤫|皮一下|哄您)/,
    weight: 2.2,
    cue: '灵动语气',
  },
  // 3. 节庆欢喜 (festive)
  {
    emotion: 'festive',
    pattern: /节庆|春节|新春|中秋|圣诞|跨年|元旦|端午|七夕|周年庆|生日|蜜月|烟花|团圆|欢庆|节日限定/,
    weight: 3.3,
    cue: '节庆氛围',
  },
  // 4. 专业护航 / 关键决策就绪 (reassuring)
  {
    emotion: 'reassuring',
    pattern: /已就绪|已核销|核销成功|一键核销|全包通行码|通行证码|已锁单|已受理|已确认|电子发票|立即开票|稳妥|护航|全包结算|交给我/,
    weight: 2.8,
    cue: '稳妥履约',
  },
  // 5. 贴心关切 / 气象与行程变动 (attentive)
  {
    emotion: 'attentive',
    pattern: /暴雨|雷暴|大风|停航|封路|预警|紧急|拥堵|滞留|改期|退改|取消|重排|备用方案|室内替代|防滑/,
    weight: 3.1,
    cue: '预警与避险',
  },
  {
    emotion: 'attentive',
    pattern: /餐饮|餐厅|美食|私宴|早餐|晚餐|下午茶|餐食|忌口|菜品|温差|叠穿|雨具|老人|儿童|电瓶接驳/,
    weight: 2.4,
    cue: '膳食气象关怀',
  },
  // 6. 细致思考 / 深度推演 (thoughtful)
  {
    emotion: 'thoughtful',
    pattern: /对比|核算|明细|余额|会员积分|优惠券|满减|最优解|动线|时间窗|排期|日程表|排查|核验进度/,
    weight: 2.5,
    cue: '精细推演',
  },
  // 7. 热忱甄选 (enthusiastic)
  {
    emotion: 'enthusiastic',
    pattern: /为您量身定制|推荐|甄选|宝藏|旅拍|高光|秘境|小众|黄金光线|错峰机位/,
    weight: 2.1,
    cue: '定制甄选',
  },
  // 8. 开心伴游 (happy)
  {
    emotion: 'happy',
    pattern: /开心|愉快|太棒|恭喜|期待|顺遂|满分|欣喜|欢快/,
    weight: 2.0,
    cue: '欢愉伴游',
  },
];

function pickPersonaWeightedReaction(
  candidates: ButlerReactionKind[],
  weights: Record<ButlerReactionKind, number>
): ButlerReactionKind {
  let best = candidates[0];
  let bestWeight = -1;
  for (const kind of candidates) {
    const w = weights[kind] ?? 1;
    if (w > bestWeight) {
      bestWeight = w;
      best = kind;
    }
  }
  return best;
}

function mapEmotionToReactionKind(params: {
  emotion: ButlerReplyEmotion;
  combinedText: string;
  actionCard?: ButlerAiActionCard;
  recommendations?: ButlerAiRecommendationItem[];
  ticketStatus?: ButlerRequestStatus;
  personaProfile?: PersonaEmotionProfile;
}): ButlerReactionKind {
  const {
    emotion,
    combinedText,
    actionCard,
    recommendations,
    ticketStatus,
    personaProfile,
  } = params;
  const weights = personaProfile?.reactionWeights;

  switch (emotion) {
    case 'surprised':
      return 'surprise';
    case 'playful':
      return 'playful';
    case 'reassuring':
      return 'supercharge';
    case 'thoughtful':
      if (weights && personaProfile?.archetype === 'relaxation') {
        return pickPersonaWeightedReaction(['singing', 'dizzy'], weights);
      }
      return 'dizzy';
    case 'happy':
      if (weights) {
        return pickPersonaWeightedReaction(
          ['tickle', 'surprise', 'singing', 'playful'],
          weights
        );
      }
      return 'tickle';
    case 'festive':
      if (/惊喜|礼遇|升级|烟花|福利/.test(combinedText)) return 'surprise';
      if (weights) {
        return pickPersonaWeightedReaction(
          ['tickle', 'surprise', 'playful'],
          weights
        );
      }
      return 'tickle';
    case 'enthusiastic': {
      const hasHighMatch = (recommendations ?? []).some((r) =>
        /9\d%|100%/.test(r.badge ?? '')
      );
      if (hasHighMatch || /惊喜|独家|隐藏|升级|88折/.test(combinedText)) {
        return 'surprise';
      }
      if (actionCard?.type === 'view_package') return 'surprise';
      if (weights) {
        return pickPersonaWeightedReaction(
          ['surprise', 'tickle', 'singing', 'playful'],
          weights
        );
      }
      return 'tickle';
    }
    case 'attentive': {
      if (
        /暴雨|雷暴|大风|停航|封路|预警|紧急|变更|改期|退改|重排|防滑|室内替代/.test(
          combinedText
        )
      ) {
        return 'pouty';
      }
      return 'singing';
    }
    case 'warm':
    default:
      if (ticketStatus === 'ready' || ticketStatus === 'completed') {
        return 'supercharge';
      }
      if (weights) {
        return pickPersonaWeightedReaction(
          ['singing', 'tickle', 'supercharge'],
          weights
        );
      }
      return 'singing';
  }
}

function analyzeButlerHighOrderEmotion(params: {
  emotion?: ButlerReplyEmotion;
  emotionLabel?: string;
  capability?: ButlerAiCapability;
  serviceCategory?: ButlerServiceCategory;
  userPromptText?: string;
  text?: string;
  tag?: string;
  actionCard?: ButlerAiActionCard;
  recommendations?: ButlerAiRecommendationItem[];
  ticketStatus?: ButlerRequestStatus;
  vacationPersona?: VacationPersonaResult | null;
}): ButlerHighOrderEmotionResult {
  const rawLabel = (params.emotionLabel ?? '').trim();
  const combinedText = `${params.tag ?? ''} ${params.userPromptText ?? ''} ${params.text ?? ''}`;
  const isValidExplicitEmotion =
    params.emotion !== undefined && VALID_EMOTION_SET.has(params.emotion);
  const personaProfile = resolvePersonaEmotionProfile(params.vacationPersona);

  const scores: Record<ButlerReplyEmotion, number> = {
    happy: 0,
    warm: 0.4,
    enthusiastic: 0,
    thoughtful: 0,
    attentive: 0,
    reassuring: 0,
    festive: 0,
    surprised: 0,
    playful: 0,
  };

  // 0. 度假人格画像情感先验加权（探索型偏热情/惊喜/俏皮，休憩型偏温情/关切/轻哼等）
  if (params.vacationPersona) {
    (
      Object.entries(personaProfile.emotionBoosts) as Array<
        [ButlerReplyEmotion, number]
      >
    ).forEach(([emo, boost]) => {
      if (typeof boost === 'number') {
        scores[emo] += boost;
      }
    });
  }

  if (isValidExplicitEmotion && params.emotion) {
    scores[params.emotion] += 2.6;
  }

  // 1. 能力与工单分类先验加权
  if (params.capability === 'action') scores.reassuring += 1.5;
  if (params.capability === 'query') scores.thoughtful += 1.4;
  if (params.capability === 'recommend') scores.enthusiastic += 1.4;
  if (params.capability === 'advice') scores.attentive += 1.3;

  if (params.serviceCategory === 'dining') scores.attentive += 2.1;
  if (params.serviceCategory === 'consult') scores.reassuring += 1.8;
  if (params.serviceCategory === 'shuttle') scores.reassuring += 1.6;
  if (params.serviceCategory === 'photo') scores.enthusiastic += 1.4;

  if (params.ticketStatus === 'ready' || params.ticketStatus === 'completed') {
    scores.reassuring += 2.2;
  }

  if (params.actionCard) {
    if (
      params.actionCard.type === 'verify_step' ||
      params.actionCard.type === 'open_qr' ||
      params.actionCard.type === 'dispatch_service' ||
      params.actionCard.type === 'open_invoice'
    ) {
      scores.reassuring += 1.8;
    } else if (params.actionCard.type === 'view_package') {
      scores.surprised += 1.5;
      scores.enthusiastic += 1.2;
    } else if (params.actionCard.type === 'view_order') {
      scores.attentive += 1.2;
    }
  }

  if ((params.recommendations ?? []).some((r) => /9[1-9]%|100%/.test(r.badge ?? ''))) {
    scores.surprised += 2.1;
  }

  // 2. 高阶情绪多维度词法与语气提取
  const detectedCues: string[] = [];
  for (const rule of HIGH_ORDER_EMOTION_RULES) {
    if (rule.pattern.test(`${rawLabel} ${combinedText}`)) {
      scores[rule.emotion] += rule.weight;
      if (!detectedCues.includes(rule.cue)) {
        detectedCues.push(rule.cue);
      }
    }
  }

  // 显式情绪短标签微调
  if (/惊喜|惊艳|彩蛋福利/.test(rawLabel)) scores.surprised += 2.6;
  if (/俏皮|调皮|暗号/.test(rawLabel)) scores.playful += 2.6;
  if (/节庆|欢喜/.test(rawLabel)) scores.festive += 2.4;
  if (/专业|稳妥|护航|受理/.test(rawLabel)) scores.reassuring += 2.1;
  if (/关切|叮嘱|预警|防风|膳食/.test(rawLabel)) scores.attentive += 2.1;
  if (/思考|研判|核验/.test(rawLabel)) scores.thoughtful += 2.0;
  if (/开心|愉悦|喜悦/.test(rawLabel)) scores.happy += 2.0;

  // 感叹号与波浪号语气张力加权
  const exclamations = (params.text ?? '').match(/[！!]/g)?.length ?? 0;
  const tildes = (params.text ?? '').match(/[~～]/g)?.length ?? 0;
  if (exclamations >= 2) {
    scores.surprised += 0.9;
    scores.enthusiastic += 0.6;
  }
  if (tildes >= 1) {
    scores.playful += 1.1;
    scores.happy += 0.4;
  }

  // 选出最高分的高阶情绪
  let bestEmotion: ButlerReplyEmotion = isValidExplicitEmotion && params.emotion
    ? params.emotion
    : 'warm';
  let bestScore = -1;
  (Object.keys(scores) as ButlerReplyEmotion[]).forEach((emo) => {
    if (scores[emo] > bestScore) {
      bestScore = scores[emo];
      bestEmotion = emo;
    }
  });

  const meta = EMOTION_THEME_META[bestEmotion];
  const reactionId = mapEmotionToReactionKind({
    emotion: bestEmotion,
    combinedText,
    actionCard: params.actionCard,
    recommendations: params.recommendations,
    ticketStatus: params.ticketStatus,
    personaProfile: params.vacationPersona ? personaProfile : undefined,
  });
  const reactionConfig = getButlerReactionConfig(reactionId);

  // 3. 关键决策时刻判定（操作卡触发 / 高匹配惊喜 / 俏皮彩蛋 / 预警改期 / 工单就绪完成）
  const hasUrgentDecisionText =
    /一键核销|立即开票|已就绪|核销成功|独家礼遇|免费升级|预警|改期|室内替代|备用方案|私藏彩蛋|匹配度\s*9[1-9]%/.test(
      combinedText
    );
  const isKeyDecisionMoment =
    Boolean(params.actionCard) ||
    bestEmotion === 'surprised' ||
    bestEmotion === 'playful' ||
    bestEmotion === 'festive' ||
    params.ticketStatus === 'ready' ||
    params.ticketStatus === 'completed' ||
    hasUrgentDecisionText ||
    bestScore >= 4.2;

  let decisionCueLabel: string | undefined;
  if (isKeyDecisionMoment) {
    if (bestEmotion === 'surprised' || reactionId === 'surprise') {
      decisionCueLabel = '✨ 惊喜决策时刻';
    } else if (bestEmotion === 'playful' || reactionId === 'playful') {
      decisionCueLabel = '😜 灵动彩蛋时刻';
    } else if (reactionId === 'pouty') {
      decisionCueLabel = '⚡ 应变避险决策';
    } else if (params.actionCard?.type === 'verify_step' || params.actionCard?.type === 'open_qr') {
      decisionCueLabel = '⚡ 通行核销就绪';
    } else if (params.actionCard?.type === 'dispatch_service') {
      decisionCueLabel = '⚡ 一键派单就绪';
    } else if (params.ticketStatus === 'ready' || params.ticketStatus === 'completed') {
      decisionCueLabel = params.ticketStatus === 'completed' ? '🎉 履约达成' : '⚡ 调度已就绪';
    } else if (bestEmotion === 'festive') {
      decisionCueLabel = '🎊 节庆欢聚时刻';
    } else if (params.actionCard) {
      decisionCueLabel = '⚡ 关键决策卡片';
    } else {
      decisionCueLabel = `✨ ${meta.defaultLabel}`;
    }
  }

  return {
    emotion: bestEmotion,
    label: rawLabel || meta.defaultLabel,
    reactionId,
    reactionConfig,
    intensity: Math.min(1, Number((bestScore / 6).toFixed(2))),
    isKeyDecisionMoment,
    decisionCueLabel,
    detectedCues,
  };
}

function resolveButlerEmotion(params: {
  emotion?: ButlerReplyEmotion;
  emotionLabel?: string;
  capability?: ButlerAiCapability;
  serviceCategory?: ButlerServiceCategory;
  userPromptText?: string;
  text?: string;
  tag?: string;
  actionCard?: ButlerAiActionCard;
  recommendations?: ButlerAiRecommendationItem[];
  ticketStatus?: ButlerRequestStatus;
  vacationPersona?: VacationPersonaResult | null;
}): ButlerHighOrderEmotionResult {
  return analyzeButlerHighOrderEmotion(params);
}

const ButlerEmotionAvatar: React.FC<{
  emotion: ButlerReplyEmotion;
  emotionLabel: string;
  reactionId?: ButlerReactionKind;
  preferredHappyReaction?: ButlerReactionKind;
  isKeyDecisionMoment?: boolean;
  decisionCueLabel?: string;
  size?: 'sm' | 'md';
  active?: boolean;
  powerSavingMode?: boolean;
  onTriggerReaction?: (reactionId: ButlerReactionKind, cueLabel?: string) => void;
}> = ({
  emotion,
  emotionLabel,
  reactionId,
  preferredHappyReaction = 'tickle',
  isKeyDecisionMoment = false,
  decisionCueLabel,
  size = 'md',
  active = false,
  powerSavingMode = false,
  onTriggerReaction,
}) => {
  const meta = EMOTION_THEME_META[emotion];
  const resolvedReactionId = reactionId ?? meta.defaultReactionId;
  const [tapBurstNonce, setTapBurstNonce] = useState(0);
  const [isAvatarHolding, setIsAvatarHolding] = useState(false);
  const [morphedHappyReaction, setMorphedHappyReaction] =
    useState<ButlerReactionKind | null>(null);
  const [haloSettlePulse, setHaloSettlePulse] = useState<{
    key: number;
    color: string;
    scalePeak: number;
  } | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const revertTimerRef = useRef<number | null>(null);
  const haloPulseClearTimerRef = useRef<number | null>(null);
  const pendingMorphHaloRef = useRef(false);
  const suppressNextClickRef = useRef(false);

  useEffect(() => {
    return () => {
      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
      }
      if (revertTimerRef.current !== null) {
        window.clearTimeout(revertTimerRef.current);
      }
      if (haloPulseClearTimerRef.current !== null) {
        window.clearTimeout(haloPulseClearTimerRef.current);
      }
    };
  }, []);

  const displayedReactionId: ButlerReactionKind = isAvatarHolding
    ? 'pouty'
    : morphedHappyReaction ?? resolvedReactionId;
  const reactionConfig = getButlerReactionConfig(displayedReactionId);
  const isSm = size === 'sm';
  const breathSec =
    active || isKeyDecisionMoment
      ? Math.max(1.45, meta.breathDuration * 0.65)
      : meta.breathDuration;

  const clearHoldTimer = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setIsAvatarHolding(false);
  };

  return (
    <motion.button
      type="button"
      onPointerDown={(e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        suppressNextClickRef.current = false;
        clearHoldTimer();
        setIsAvatarHolding(true);
        holdTimerRef.current = window.setTimeout(() => {
          holdTimerRef.current = null;
          suppressNextClickRef.current = true;
          setIsAvatarHolding(false);
          const happyTarget: ButlerReactionKind =
            resolvedReactionId === preferredHappyReaction
              ? resolvedReactionId === 'tickle'
                ? 'singing'
                : 'tickle'
              : preferredHappyReaction;
          const semanticSpec = BUTLER_SEMANTIC_FEEDBACK[happyTarget];
          pendingMorphHaloRef.current = true;
          setMorphedHappyReaction(happyTarget);
          setTapBurstNonce((n) => n + 1);
          onTriggerReaction?.(happyTarget, semanticSpec.cueBadge);
          if (revertTimerRef.current !== null) {
            window.clearTimeout(revertTimerRef.current);
          }
          revertTimerRef.current = window.setTimeout(() => {
            setMorphedHappyReaction(null);
            revertTimerRef.current = null;
          }, 3400);
        }, 380);
      }}
      onPointerUp={() => {
        clearHoldTimer();
      }}
      onPointerCancel={() => {
        clearHoldTimer();
      }}
      onPointerLeave={() => {
        clearHoldTimer();
      }}
      onClick={() => {
        if (suppressNextClickRef.current) {
          suppressNextClickRef.current = false;
          return;
        }
        setTapBurstNonce((n) => n + 1);
        onTriggerReaction?.(resolvedReactionId, decisionCueLabel);
      }}
      initial={powerSavingMode ? false : { opacity: 0, scale: 0.72, rotate: -6 }}
      animate={
        powerSavingMode
          ? { opacity: 1, scale: 1, rotate: 0 }
          : isAvatarHolding
          ? { opacity: 1, scale: 0.91, y: 0.5, rotate: -2 }
          : {
              opacity: 1,
              scale:
                active || isKeyDecisionMoment || morphedHappyReaction
                  ? [1, 1.075, 1]
                  : [1, 1.032, 1],
              y:
                active || isKeyDecisionMoment || morphedHappyReaction
                  ? [0, -2, 0]
                  : [0, -0.9, 0],
              rotate: 0,
            }
      }
      whileTap={powerSavingMode ? undefined : { scale: 0.9 }}
      transition={
        powerSavingMode
          ? APPLE_SPRING_SNAPPY
          : isAvatarHolding
          ? APPLE_SPRING_SNAPPY
          : {
              opacity: { duration: 0.28 },
              rotate: APPLE_SPRING_SNAPPY,
              scale: {
                duration: breathSec,
                repeat: Infinity,
                ease: 'easeInOut',
              },
              y: {
                duration: breathSec,
                repeat: Infinity,
                ease: 'easeInOut',
              },
            }
      }
      title={`高阶情绪感知：${emotionLabel}（动效：${reactionConfig.badge}，轻触重播 · 长按表情变形）`}
      aria-label={`管家情绪：${emotionLabel}，轻触重播或长按平滑变形`}
      className={`touch-none relative overflow-visible shrink-0 flex items-center justify-center border shadow-2xs select-none cursor-pointer transition-colors duration-350 ${
        isSm ? 'w-6 h-6 rounded-[9px]' : 'w-8 h-8 rounded-[11px]'
      } ${meta.containerClass}`}
    >
      {/* 柔和外圈呼吸光晕（关键决策时刻高亮加强） */}
      {!powerSavingMode && (
        <motion.span
          aria-hidden="true"
          animate={{
            scale:
              active || isKeyDecisionMoment || isAvatarHolding
                ? [0.95, 1.28, 0.95]
                : [0.96, 1.15, 0.96],
            opacity:
              active || isKeyDecisionMoment || isAvatarHolding
                ? [0.38, 0.82, 0.38]
                : [0.22, 0.52, 0.22],
          }}
          transition={{
            duration: breathSec,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          className={`pointer-events-none absolute -inset-[2.5px] rounded-[12px] blur-[2px] ${meta.haloClass}`}
        />
      )}

      {/* 关键决策时刻 / 活跃态 / 轻触与长按变形时的外溢粒子（覆盖全部 7 种表情） */}
      {!isSm &&
        (isKeyDecisionMoment ||
          active ||
          tapBurstNonce > 0 ||
          morphedHappyReaction !== null) && (
          <ButlerReactionOverlayParticles
            key={`avatar-badge-particles-${displayedReactionId}-${tapBurstNonce}`}
            reactionId={displayedReactionId}
            compact
            powerSavingMode={powerSavingMode}
          />
        )}

      {/* 语义反馈层：长按变形路径落定后额外触发一次背景光晕缩放反馈 */}
      {!powerSavingMode && haloSettlePulse && (
        <motion.span
          key={`semantic-halo-settle-${haloSettlePulse.key}`}
          aria-hidden="true"
          initial={{ scale: 0.94, opacity: 0.62 }}
          animate={{
            scale: [0.94, haloSettlePulse.scalePeak, 1.04],
            opacity: [0.62, 0.24, 0],
          }}
          transition={{ duration: 0.62, ease: APPLE_EASE }}
          className="pointer-events-none absolute -inset-[4px] rounded-[13px] z-0"
          style={{
            background: `radial-gradient(circle, ${haloSettlePulse.color} 0%, transparent 72%)`,
            boxShadow: `0 0 12px ${haloSettlePulse.color}`,
          }}
        />
      )}

      {/* ButlerReactionConfig 统一 SVG 动效表情渲染（支持语义反馈层两段式 CSS d: path(...) 变形） */}
      <ButlerReactionFaceSvg
        reactionId={displayedReactionId}
        accentColor={reactionConfig.accentColor}
        breathDuration={breathSec}
        powerSavingMode={powerSavingMode}
        morphSpeed={
          powerSavingMode ? 'none' : isAvatarHolding ? 'hold' : 'normal'
        }
        semanticMorphEnabled
        onMorphComplete={(_completedKind, semantic) => {
          if (powerSavingMode || isAvatarHolding) return;
          if (!pendingMorphHaloRef.current) return;
          pendingMorphHaloRef.current = false;
          const pulseKey = Date.now();
          setHaloSettlePulse({
            key: pulseKey,
            color: semantic.haloColor,
            scalePeak: semantic.haloScalePeak,
          });
          if (haloPulseClearTimerRef.current !== null) {
            window.clearTimeout(haloPulseClearTimerRef.current);
          }
          haloPulseClearTimerRef.current = window.setTimeout(() => {
            setHaloSettlePulse((prev) => (prev?.key === pulseKey ? null : prev));
            haloPulseClearTimerRef.current = null;
          }, 680);
        }}
        className={`relative z-10 ${isSm ? 'w-4 h-4' : 'w-5 h-5'}`}
        variant="bubble"
      />

      {/* 右上角高辨识度状态微标 */}
      {(isKeyDecisionMoment || emotion === 'reassuring' || emotion === 'festive' || emotion === 'attentive' || emotion === 'surprised' || emotion === 'playful') && (
        <motion.span
          aria-hidden="true"
          animate={
            powerSavingMode || !isKeyDecisionMoment
              ? undefined
              : { scale: [0.9, 1.24, 0.9] }
          }
          transition={{ duration: 1.75, repeat: Infinity, ease: 'easeInOut' }}
          className={`absolute z-20 rounded-full border border-white dark:border-slate-900 flex items-center justify-center ${
            isSm
              ? '-top-[1px] -right-[1px] w-2 h-2'
              : '-top-0.5 -right-0.5 w-2.5 h-2.5'
          } ${reactionConfig.dotClass}`}
        >
          {!isSm && isKeyDecisionMoment && (
            <span className="w-1 h-1 rounded-full bg-white" />
          )}
        </motion.span>
      )}
    </motion.button>
  );
};

const TICKET_STATUS_PROGRESS: Record<
  ButlerRequestStatus,
  {
    percent: number;
    barClass: string;
    pillClass: string;
    stepLabel: string;
  }
> = {
  accepted: {
    percent: 25,
    barClass: 'bg-[var(--pri)]',
    pillClass:
      'bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)] border-[var(--pri)]/25',
    stepLabel: '已接单',
  },
  in_progress: {
    percent: 55,
    barClass: 'bg-amber-500',
    pillClass:
      'bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-400/35',
    stepLabel: '调度中',
  },
  ready: {
    percent: 84,
    barClass: 'bg-emerald-500',
    pillClass:
      'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-400/40',
    stepLabel: '已就绪',
  },
  completed: {
    percent: 100,
    barClass: 'bg-gradient-to-r from-emerald-500 to-teal-500',
    pillClass:
      'bg-teal-500/12 text-teal-800 dark:text-teal-300 border-teal-400/35',
    stepLabel: '已完成',
  },
  cancelled: {
    percent: 100,
    barClass: 'bg-slate-300 dark:bg-slate-700',
    pillClass:
      'bg-slate-500/10 text-[var(--tx3)] border-[var(--line)]',
    stepLabel: '已撤回',
  },
};

type BurstParticleShape = 'star' | 'ribbon' | 'diamond' | 'dot' | 'spark';

interface DynamicBurstParticleSpec {
  id: string;
  startX: number;
  startY: number;
  midX: number;
  endX: number;
  apexY: number;
  endY: number;
  rotStart: number;
  rotMid: number;
  rotEnd: number;
  scalePeak: number;
  scaleEnd: number;
  peakOpacity: number;
  color: string;
  shape: BurstParticleShape;
  delay: number;
  duration: number;
  sizePx: number;
}

const BURST_PALETTE_READY = [
  '#10b981',
  '#34d399',
  '#14b8a6',
  '#2dd4bf',
  '#fbbf24',
  '#f59e0b',
] as const;

const BURST_PALETTE_COMPLETED = [
  '#10b981',
  '#34d399',
  '#14b8a6',
  '#f59e0b',
  '#fbbf24',
  '#f43f5e',
  '#fb7185',
  '#38bdf8',
] as const;

function createBurstSeededRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function computeResponsiveBurstMetrics(widthPx: number): {
  countReady: number;
  countCompleted: number;
  spreadScale: number;
  sizeScale: number;
} {
  const safeW = Math.max(320, Math.min(1440, widthPx || 390));
  const densityRatio = Math.max(0.85, Math.min(1.8, (safeW - 320) / 420 + 0.85));
  const spreadScale = Math.max(0.86, Math.min(1.52, 0.88 + (safeW - 360) / 620));
  const sizeScale = Math.max(0.88, Math.min(1.18, 0.92 + (safeW - 360) / 1400));

  return {
    countReady: Math.round(8 * densityRatio),
    countCompleted: Math.round(12 * densityRatio),
    spreadScale,
    sizeScale,
  };
}

function generateSpatialBurstParticles(params: {
  variant: 'ready' | 'completed';
  burstKey: number;
  count: number;
  spreadScale: number;
  sizeScale: number;
}): DynamicBurstParticleSpec[] {
  const { variant, burstKey, count, spreadScale, sizeScale } = params;
  const isCompleted = variant === 'completed';
  const palette = isCompleted ? BURST_PALETTE_COMPLETED : BURST_PALETTE_READY;
  const shapes: BurstParticleShape[] = isCompleted
    ? ['star', 'ribbon', 'diamond', 'spark', 'dot']
    : ['star', 'diamond', 'dot', 'spark'];

  const seed = (burstKey ^ (isCompleted ? 0x9e3779b9 : 0x85ebca6b)) >>> 0;
  const rng = createBurstSeededRng(seed);
  const randRange = (min: number, max: number) => min + (max - min) * rng();

  const specs: DynamicBurstParticleSpec[] = [];
  const baseRadius = (isCompleted ? 26 : 21) * spreadScale;

  for (let i = 0; i < count; i += 1) {
    // 分层扇区角度 [-164°, -16°] 结合局部随机抖动，避免固定位置与拥挤重叠
    const sectorRatio = count > 1 ? i / (count - 1) : 0.5;
    const baseAngleDeg = -164 + sectorRatio * 148;
    const angleDeg = baseAngleDeg + randRange(-13, 13);
    const angleRad = (angleDeg * Math.PI) / 180;

    const isAmbientLayer = i % 3 === 2;
    const radialJitter = isAmbientLayer
      ? randRange(0.56, 0.92)
      : randRange(0.82, 1.34);
    const radius = baseRadius * radialJitter;

    const startX = randRange(-7, 7) * spreadScale;
    const startY = randRange(-2, 4);
    const targetX = startX + Math.cos(angleRad) * radius;
    const apexY = startY + Math.sin(angleRad) * radius * randRange(0.85, 1.15);
    const gravityDrop = randRange(3, 9) * (isCompleted ? 1.15 : 0.9);

    const rotStart = randRange(-45, 45);
    const rotDelta = randRange(-140, 140);

    specs.push({
      id: `${variant}-${burstKey}-${i}`,
      startX,
      startY,
      midX: startX + (targetX - startX) * randRange(0.62, 0.78),
      endX: targetX + randRange(-3, 3) * spreadScale,
      apexY,
      endY: apexY + gravityDrop,
      rotStart,
      rotMid: rotStart + rotDelta * 0.55,
      rotEnd: rotStart + rotDelta,
      scalePeak: isAmbientLayer ? randRange(0.68, 0.9) : randRange(0.95, 1.26),
      scaleEnd: isAmbientLayer ? 0.25 : 0.38,
      peakOpacity: isAmbientLayer ? randRange(0.65, 0.85) : 1,
      color: palette[Math.floor(rng() * palette.length)],
      shape: shapes[Math.floor(rng() * shapes.length)],
      delay: randRange(0, isCompleted ? 0.14 : 0.1),
      duration: randRange(isCompleted ? 0.95 : 0.82, isCompleted ? 1.32 : 1.12),
      sizePx: Math.round((isAmbientLayer ? 5.5 : 8.5) * sizeScale * 10) / 10,
    });
  }

  return specs;
}

const ButlerSuccessParticleBurst: React.FC<{
  variant: 'ready' | 'completed';
  burstKey: number;
  powerSavingMode?: boolean;
}> = ({ variant, burstKey, powerSavingMode = false }) => {
  const isCompleted = variant === 'completed';
  const anchorRef = useRef<HTMLDivElement | null>(null);
  const [responsiveWidth, setResponsiveWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 390
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const updateWidth = () => {
      const parentW = anchorRef.current?.parentElement?.clientWidth ?? 0;
      const winW = window.innerWidth;
      // 结合屏幕视口宽度与消息列容器宽度动态平衡密度
      const effectiveW = parentW > 0 ? Math.max(winW, parentW * 1.25) : winW;
      setResponsiveWidth(effectiveW);
    };

    updateWidth();
    window.addEventListener('resize', updateWidth, { passive: true });

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && anchorRef.current?.parentElement) {
      ro = new ResizeObserver(updateWidth);
      ro.observe(anchorRef.current.parentElement);
    }

    return () => {
      window.removeEventListener('resize', updateWidth);
      ro?.disconnect();
    };
  }, []);

  const metrics = useMemo(
    () => computeResponsiveBurstMetrics(responsiveWidth),
    [responsiveWidth]
  );

  const specs = useMemo(
    () =>
      generateSpatialBurstParticles({
        variant,
        burstKey,
        count: isCompleted ? metrics.countCompleted : metrics.countReady,
        spreadScale: metrics.spreadScale,
        sizeScale: metrics.sizeScale,
      }),
    [
      variant,
      burstKey,
      isCompleted,
      metrics.countCompleted,
      metrics.countReady,
      metrics.spreadScale,
      metrics.sizeScale,
    ]
  );

  if (powerSavingMode) {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-2.5 left-4 z-20 inline-flex items-center gap-1 px-1.5 py-[1px] rounded-full bg-emerald-500/15 border border-emerald-400/40 text-[8.5px] font-extrabold text-emerald-700 dark:text-emerald-300"
      >
        <Sparkles className="w-2.5 h-2.5" />
        <span>{isCompleted ? '已完成' : '已就绪'}</span>
      </div>
    );
  }

  return (
    <div
      ref={anchorRef}
      key={burstKey}
      aria-hidden="true"
      className="pointer-events-none absolute -top-2 left-8 z-40 flex items-center justify-center overflow-visible"
    >
      {/* 中心柔和成功光环扩散（随视口尺度平滑适配） */}
      <motion.span
        initial={{ scale: 0.35, opacity: 0.85 }}
        animate={{
          scale: (isCompleted ? 2.2 : 1.85) * Math.min(1.3, metrics.spreadScale),
          opacity: 0,
        }}
        transition={{ duration: 0.72, ease: [0.16, 1, 0.3, 1] }}
        className={`absolute w-5 h-5 rounded-full border ${
          isCompleted
            ? 'border-amber-400/80 bg-emerald-400/20'
            : 'border-emerald-400/80 bg-emerald-400/15'
        }`}
      />

      {/* 微型上浮状态闪标 */}
      <motion.div
        initial={{ opacity: 0, y: 4, scale: 0.72 }}
        animate={{
          opacity: [0, 1, 1, 0],
          y: [4, -10, -14, -18],
          scale: [0.72, 1.04, 1, 0.92],
        }}
        transition={{ duration: 1.35, ease: [0.22, 1, 0.36, 1] }}
        className={`relative px-1.5 py-[1px] rounded-full border text-[8.5px] font-extrabold whitespace-nowrap shadow-2xs flex items-center gap-0.5 ${
          isCompleted
            ? 'bg-gradient-to-r from-emerald-50 to-amber-50 dark:from-emerald-950/90 dark:to-amber-950/90 border-amber-300/80 text-emerald-800 dark:text-amber-200'
            : 'bg-emerald-50 dark:bg-emerald-950/90 border-emerald-300/80 text-emerald-700 dark:text-emerald-300'
        }`}
      >
        <Sparkles className="w-2.5 h-2.5 text-amber-500 shrink-0" />
        <span>{isCompleted ? '服务圆满完成' : '已安排就绪'}</span>
      </motion.div>

      {/* 动态空间随机分布的礼花与成功粒子群（随屏幕缩放自动调整密度） */}
      {specs.map((p) => (
        <motion.span
          key={p.id}
          initial={{
            x: p.startX,
            y: p.startY,
            scale: 0.25,
            opacity: 0,
            rotate: p.rotStart,
          }}
          animate={{
            x: [p.startX, p.midX, p.endX],
            y: [p.startY, p.apexY, p.endY],
            scale: [0.25, p.scalePeak, p.scalePeak * 0.85, p.scaleEnd],
            opacity: [0, p.peakOpacity, p.peakOpacity * 0.9, 0],
            rotate: [p.rotStart, p.rotMid, p.rotEnd],
          }}
          transition={{
            duration: p.duration,
            delay: p.delay,
            times: [0, 0.45, 0.78, 1],
            ease: [0.16, 1, 0.3, 1],
          }}
          className="absolute flex items-center justify-center will-change-transform"
        >
          {p.shape === 'star' ? (
            <svg
              viewBox="0 0 12 12"
              style={{ width: p.sizePx + 1.5, height: p.sizePx + 1.5 }}
              fill={p.color}
            >
              <path d="M6 0.5L7.3 4.7L11.5 6L7.3 7.3L6 11.5L4.7 7.3L0.5 6L4.7 4.7Z" />
            </svg>
          ) : p.shape === 'spark' ? (
            <svg
              viewBox="0 0 12 12"
              style={{ width: p.sizePx + 1, height: p.sizePx + 1 }}
              fill={p.color}
            >
              <path d="M6 0L6.9 5.1L12 6L6.9 6.9L6 12L5.1 6.9L0 6L5.1 5.1Z" />
            </svg>
          ) : p.shape === 'ribbon' ? (
            <span
              className="block rounded-xs"
              style={{
                width: Math.max(5, p.sizePx * 0.85),
                height: Math.max(2.5, p.sizePx * 0.38),
                backgroundColor: p.color,
              }}
            />
          ) : p.shape === 'diamond' ? (
            <span
              className="block rotate-45 rounded-[1px]"
              style={{
                width: Math.max(4, p.sizePx * 0.68),
                height: Math.max(4, p.sizePx * 0.68),
                backgroundColor: p.color,
              }}
            />
          ) : (
            <span
              className="block rounded-full"
              style={{
                width: Math.max(3.5, p.sizePx * 0.62),
                height: Math.max(3.5, p.sizePx * 0.62),
                backgroundColor: p.color,
              }}
            />
          )}
        </motion.span>
      ))}
    </div>
  );
};

interface ButlerAdvisoryBlockProps {
  analysis: ParagraphAdvisoryAnalysis;
  powerSavingMode?: boolean;
  as?: 'div' | 'li' | 'blockquote';
  children: React.ReactNode;
}

const ButlerAdvisoryBlock: React.FC<ButlerAdvisoryBlockProps> = ({
  analysis,
  powerSavingMode = false,
  as = 'div',
  children,
}) => {
  const WrapperTag = as;
  const isBlockquote = as === 'blockquote';

  if (analysis.isHighRiskWeather) {
    const isCritical = analysis.riskLevel === 'critical';
    return (
      <WrapperTag
        className={`relative p-[1.5px] overflow-hidden shadow-[0_6px_18px_-8px_rgba(239,68,68,0.34)] transition-all duration-300 ${
          isBlockquote ? 'rounded-r-xl rounded-l-xs' : 'rounded-xl'
        }`}
      >
        {/* 红 -> 橘 -> 黄 热力图渐变边框底座 */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 ${
            isCritical
              ? 'bg-gradient-to-r from-red-600 via-orange-500 to-amber-400'
              : 'bg-gradient-to-r from-red-500 via-orange-500 to-amber-300'
          }`}
        />

        {/* 边框扫描光效光束 */}
        {!powerSavingMode && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-1/2 weather-alert-scan-beam"
          />
        )}

        {/* 内部内容卡片 */}
        <div
          className={`relative overflow-hidden bg-[var(--card)] px-2.5 py-2 space-y-1.5 ${
            isBlockquote ? 'rounded-r-[10.5px] rounded-l-[2px]' : 'rounded-[10.5px]'
          }`}
        >
          {/* 顶部热力图扫光细线 */}
          {!powerSavingMode && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] overflow-hidden opacity-85"
            >
              <span className="block w-1/2 h-full weather-alert-scan-line" />
            </span>
          )}

          {/* 极浅红->橘->黄热力背景晕染，保持高对比可读性 */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-red-500/[0.065] via-orange-500/[0.045] to-amber-400/[0.03] dark:from-red-500/[0.13] dark:via-orange-500/[0.09] dark:to-amber-400/[0.055]"
          />

          <div className="relative flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center flex-wrap gap-1">
              <span className="inline-flex items-center gap-1 px-1.5 py-[1px] rounded-md bg-gradient-to-r from-red-600 via-orange-500 to-amber-500 text-white text-[9.5px] font-extrabold leading-tight shadow-2xs">
                <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
                <span>{analysis.priorityLabel || '气象避险优先'}</span>
              </span>
              {analysis.keywords.map((kw) => (
                <span
                  key={kw.label}
                  className={`inline-flex items-center px-1.5 py-[1px] rounded-md border text-[9.5px] font-bold leading-tight ${getThermalChipClass(
                    kw.tier
                  )}`}
                >
                  {kw.label}
                </span>
              ))}
            </div>

            {/* 红 -> 橘 -> 黄 热力等级渐变标尺 */}
            <span
              aria-hidden="true"
              className="w-8 h-1 rounded-full bg-gradient-to-r from-red-500 via-orange-500 to-amber-400 shrink-0 opacity-90"
            />
          </div>

          <div className="relative">{children}</div>
        </div>
      </WrapperTag>
    );
  }

  return (
    <WrapperTag
      className={
        isBlockquote
          ? 'rounded-r-xl rounded-l-xs px-2.5 py-1.5 bg-orange-500/[0.065] dark:bg-orange-400/[0.1] border border-orange-300/35 dark:border-orange-400/25 border-l-2 border-l-orange-400/80 space-y-1 text-[var(--tx)] transition-colors'
          : 'rounded-xl px-2.5 py-1.5 bg-orange-500/[0.065] dark:bg-orange-400/[0.1] border border-orange-300/35 dark:border-orange-400/25 border-l-2 border-l-orange-400/75 dark:border-l-orange-400/70 space-y-1 transition-colors'
      }
    >
      {analysis.keywords.length > 0 && (
        <div className="flex items-center flex-wrap gap-1">
          {analysis.keywords.map((kw) => (
            <span
              key={kw.label}
              className={`inline-flex items-center px-1.5 py-[1px] rounded-md border text-[9.5px] font-bold leading-tight ${getThermalChipClass(
                kw.tier
              )}`}
            >
              {kw.label}
            </span>
          ))}
        </div>
      )}
      {children}
    </WrapperTag>
  );
};

const ButlerDomainGlyph: React.FC<{
  category: ButlerExternalDomainCategory;
  faviconUrl: string;
  domain: string;
}> = ({ category, faviconUrl, domain }) => {
  const [imgFailed, setImgFailed] = useState(false);

  const badgeToneClass =
    category === 'weather'
      ? 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-400/25'
      : category === 'map'
      ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-400/25'
      : category === 'rail'
      ? 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-400/25'
      : category === 'gov'
      ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-400/25'
      : 'bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)] border-[var(--pri)]/20';

  const FallbackIcon =
    category === 'weather'
      ? CloudRain
      : category === 'map'
      ? MapPin
      : category === 'guide'
      ? Compass
      : category === 'gov'
      ? ShieldCheck
      : Globe;

  return (
    <span
      className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 overflow-hidden ${badgeToneClass}`}
    >
      {!imgFailed ? (
        <img
          src={faviconUrl}
          alt={domain}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-4 h-4 rounded-xs object-contain"
        />
      ) : (
        <FallbackIcon className="w-4 h-4 shrink-0" />
      )}
    </span>
  );
};

const ButlerExternalUrlMicroCard: React.FC<{
  item: ButlerExternalUrlItem;
}> = ({ item }) => {
  return (
    <a
      href={item.href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      aria-label={`打开外部链接：${item.title}（${item.domain}）`}
      title={item.href}
      className="group flex items-center justify-between gap-2.5 w-full h-[56px] min-h-[56px] max-h-[56px] my-1.5 px-2.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] hover:border-[var(--pri)]/45 hover:bg-[var(--pri-xl)]/35 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pri)] transition-all cursor-pointer overflow-hidden text-left no-underline"
    >
      <span className="flex items-center gap-2.5 min-w-0 flex-1">
        <ButlerDomainGlyph
          category={item.category}
          faviconUrl={item.faviconUrl}
          domain={item.domain}
        />
        <span className="min-w-0 flex-1 block">
          <span className="flex items-center gap-1.5 min-w-0">
            <span className="text-[12px] font-bold text-[var(--tx)] truncate leading-tight">
              {item.title}
            </span>
            <span className="px-1.5 py-[0.5px] rounded bg-[var(--card)] border border-[var(--line2)] text-[9.5px] font-medium text-[var(--tx3)] shrink-0 leading-tight">
              {item.domain}
            </span>
          </span>
          <span className="block text-[10.5px] text-[var(--tx2)] truncate leading-tight mt-0.5">
            {item.summary}
          </span>
        </span>
      </span>

      <span className="w-7 h-7 rounded-lg bg-[var(--card)] border border-[var(--line)] text-[var(--pri-d)] dark:text-[var(--pri)] flex items-center justify-center shrink-0 group-hover:bg-[var(--pri-d)] group-hover:text-white group-hover:border-[var(--pri-d)] transition-colors">
        <ExternalLink className="w-3.5 h-3.5 transition-transform group-hover:translate-x-[1px] group-hover:-translate-y-[1px]" />
      </span>
    </a>
  );
};

const ButlerExternalUrlMicroCardSkeleton: React.FC = () => (
  <span
    aria-hidden="true"
    className="flex items-center justify-between gap-2.5 w-full h-[56px] min-h-[56px] max-h-[56px] my-1.5 px-2.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] overflow-hidden"
  >
    <span className="flex items-center gap-2.5 min-w-0 flex-1">
      <span className="w-9 h-9 rounded-lg bg-[var(--card)] border border-[var(--line2)] flex items-center justify-center shrink-0 text-[var(--tx3)]">
        <Globe className="w-4 h-4 animate-pulse" />
      </span>
      <span className="min-w-0 flex-1 block">
        <span className="block text-[11.5px] font-semibold text-[var(--tx2)] truncate leading-tight">
          正在识别外部链接…
        </span>
        <span className="block text-[10px] text-[var(--tx3)] truncate leading-tight mt-0.5">
          即将生成安全访问卡片
        </span>
      </span>
    </span>
  </span>
);

interface ButlerTypewriterTextProps {
  text: string;
  active: boolean;
  powerSavingMode?: boolean;
  highlightAdvisories?: boolean;
  enableRichFormatting?: boolean;
  entityMatcher?: ButlerEntityMatcher;
  onEntityClick?: (target: ButlerInlineEntityTarget) => void;
  className?: string;
  onProgress?: () => void;
  onComplete?: () => void;
}

const ButlerTypewriterText: React.FC<ButlerTypewriterTextProps> = ({
  text,
  active,
  powerSavingMode = false,
  highlightAdvisories = false,
  enableRichFormatting = false,
  entityMatcher,
  onEntityClick,
  className = '',
  onProgress,
  onComplete,
}) => {
  const [visibleLength, setVisibleLength] = useState<number>(() =>
    active && !powerSavingMode ? 0 : text.length
  );
  const onProgressRef = useRef(onProgress);
  const onCompleteRef = useRef(onComplete);
  onProgressRef.current = onProgress;
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!active || powerSavingMode) {
      setVisibleLength(text.length);
      if (active && powerSavingMode) {
        onCompleteRef.current?.();
      }
      return;
    }

    let cursor = 0;
    setVisibleLength(0);
    // 自适应步长，确保短文案干脆利落、长文案节奏自然不拖沓
    const stepSize = Math.max(1, Math.min(3, Math.ceil(text.length / 85)));
    let tickCount = 0;

    const timer = window.setInterval(() => {
      cursor = Math.min(text.length, cursor + stepSize);
      setVisibleLength(cursor);
      tickCount += 1;

      if (tickCount % 3 === 0 || cursor >= text.length) {
        onProgressRef.current?.();
      }

      if (cursor >= text.length) {
        window.clearInterval(timer);
        onCompleteRef.current?.();
      }
    }, 18);

    return () => {
      window.clearInterval(timer);
    };
  }, [text, active, powerSavingMode]);

  const isTyping = active && !powerSavingMode && visibleLength < text.length;
  const displayed = isTyping ? text.slice(0, visibleLength) : text;
  const paragraphs = useMemo(() => displayed.split('\n'), [displayed]);
  const markdownBlocks = useMemo(
    () => (enableRichFormatting ? parseButlerMarkdownBlocks(displayed) : []),
    [displayed, enableRichFormatting]
  );

  const cursorEl = isTyping ? (
    <motion.span
      aria-hidden="true"
      animate={{ opacity: [1, 0.15, 1] }}
      transition={{ duration: 0.72, repeat: Infinity, ease: 'easeInOut' }}
      className="inline-block w-[2px] h-[1.05em] align-[-0.18em] ml-0.5 rounded-full bg-[var(--pri-d)] dark:bg-[var(--pri)]"
    />
  ) : null;

  const inlineOptions = {
    highlightAdvisories,
    entityMatcher,
    onEntityClick,
    isTyping,
  };

  if (enableRichFormatting) {
    return (
      <div
        onClick={() => {
          if (isTyping) {
            setVisibleLength(text.length);
            onCompleteRef.current?.();
          }
        }}
        title={isTyping ? '轻触立即显示完整回复' : undefined}
        className={`${className} ${isTyping ? 'cursor-pointer' : ''} space-y-2`}
      >
        {markdownBlocks.length === 0 && cursorEl ? (
          <div>{cursorEl}</div>
        ) : (
          markdownBlocks.map((block, bIdx) => {
            const isLastBlock = bIdx === markdownBlocks.length - 1;

            if (block.type === 'url_card') {
              return (
                <div key={`url-blk-${bIdx}`}>
                  <ButlerExternalUrlMicroCard item={block.item} />
                  {isLastBlock && cursorEl}
                </div>
              );
            }

            if (block.type === 'heading') {
              return (
                <h4
                  key={`h-${bIdx}`}
                  className="text-[12.5px] font-extrabold text-[var(--tx)] leading-snug pt-0.5"
                >
                  {renderButlerMarkdownInline(
                    block.text,
                    `h-${bIdx}`,
                    inlineOptions
                  )}
                  {isLastBlock && cursorEl}
                </h4>
              );
            }

            if (block.type === 'blockquote') {
              const joined = block.lines.join(' ');
              const analysis = highlightAdvisories
                ? analyzeAdvisoryParagraph(joined)
                : EMPTY_ADVISORY_ANALYSIS;

              if (analysis.domain) {
                return (
                  <ButlerAdvisoryBlock
                    key={`bq-${bIdx}`}
                    as="blockquote"
                    analysis={analysis}
                    powerSavingMode={powerSavingMode}
                  >
                    {block.lines.map((qLine, qIdx) => (
                      <p key={`bq-${bIdx}-${qIdx}`} className="leading-relaxed">
                        {renderButlerMarkdownInline(
                          qLine,
                          `bq-${bIdx}-${qIdx}`,
                          inlineOptions
                        )}
                        {isLastBlock &&
                          qIdx === block.lines.length - 1 &&
                          cursorEl}
                      </p>
                    ))}
                  </ButlerAdvisoryBlock>
                );
              }

              return (
                <blockquote
                  key={`bq-${bIdx}`}
                  className="rounded-r-xl rounded-l-xs px-2.5 py-1.5 bg-[var(--pri-xl)]/45 dark:bg-[var(--pri)]/10 border border-[var(--pri)]/20 border-l-2 border-l-[var(--pri)]/75 text-[var(--tx2)] space-y-1"
                >
                  {block.lines.map((qLine, qIdx) => (
                    <p key={`bq-${bIdx}-${qIdx}`} className="leading-relaxed">
                      {renderButlerMarkdownInline(
                        qLine,
                        `bq-${bIdx}-${qIdx}`,
                        inlineOptions
                      )}
                      {isLastBlock &&
                        qIdx === block.lines.length - 1 &&
                        cursorEl}
                    </p>
                  ))}
                </blockquote>
              );
            }

            if (block.type === 'ul') {
              return (
                <ul key={`ul-${bIdx}`} className="space-y-1.5 pl-0.5">
                  {block.items.map((itemText, itemIdx) => {
                    const isLastItem =
                      isLastBlock && itemIdx === block.items.length - 1;
                    const analysis = highlightAdvisories
                      ? analyzeAdvisoryParagraph(itemText)
                      : EMPTY_ADVISORY_ANALYSIS;

                    if (analysis.domain) {
                      return (
                        <ButlerAdvisoryBlock
                          key={`ul-${bIdx}-${itemIdx}`}
                          as="li"
                          analysis={analysis}
                          powerSavingMode={powerSavingMode}
                        >
                          <div className="flex items-start gap-1.5 leading-relaxed">
                            <span
                              aria-hidden="true"
                              className={`mt-[0.52em] w-1.5 h-1.5 rounded-full shrink-0 ${
                                analysis.isHighRiskWeather
                                  ? analysis.riskLevel === 'critical'
                                    ? 'bg-red-500'
                                    : 'bg-orange-500'
                                  : 'bg-orange-500/80'
                              }`}
                            />
                            <span className="min-w-0 flex-1">
                              {renderButlerMarkdownInline(
                                itemText,
                                `ul-${bIdx}-${itemIdx}`,
                                inlineOptions
                              )}
                              {isLastItem && cursorEl}
                            </span>
                          </div>
                        </ButlerAdvisoryBlock>
                      );
                    }

                    return (
                      <li
                        key={`ul-${bIdx}-${itemIdx}`}
                        className="flex items-start gap-1.5 leading-relaxed"
                      >
                        <span
                          aria-hidden="true"
                          className="mt-[0.52em] w-1.5 h-1.5 rounded-full bg-[var(--pri)]/75 shrink-0"
                        />
                        <span className="min-w-0 flex-1">
                          {renderButlerMarkdownInline(
                            itemText,
                            `ul-${bIdx}-${itemIdx}`,
                            inlineOptions
                          )}
                          {isLastItem && cursorEl}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              );
            }

            if (block.type === 'ol') {
              return (
                <ol key={`ol-${bIdx}`} className="space-y-1.5 pl-0.5">
                  {block.items.map((item, itemIdx) => {
                    const isLastItem =
                      isLastBlock && itemIdx === block.items.length - 1;
                    const analysis = highlightAdvisories
                      ? analyzeAdvisoryParagraph(item.text)
                      : EMPTY_ADVISORY_ANALYSIS;

                    if (analysis.domain) {
                      return (
                        <ButlerAdvisoryBlock
                          key={`ol-${bIdx}-${itemIdx}`}
                          as="li"
                          analysis={analysis}
                          powerSavingMode={powerSavingMode}
                        >
                          <div className="flex items-start gap-1.5 leading-relaxed">
                            <span
                              className={`font-extrabold tabular-nums shrink-0 min-w-[1.1em] ${
                                analysis.isHighRiskWeather &&
                                analysis.riskLevel === 'critical'
                                  ? 'text-red-600 dark:text-red-300'
                                  : 'text-orange-700 dark:text-orange-300'
                              }`}
                            >
                              {item.index}.
                            </span>
                            <span className="min-w-0 flex-1">
                              {renderButlerMarkdownInline(
                                item.text,
                                `ol-${bIdx}-${itemIdx}`,
                                inlineOptions
                              )}
                              {isLastItem && cursorEl}
                            </span>
                          </div>
                        </ButlerAdvisoryBlock>
                      );
                    }

                    return (
                      <li
                        key={`ol-${bIdx}-${itemIdx}`}
                        className="flex items-start gap-1.5 leading-relaxed"
                      >
                        <span className="font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)] tabular-nums shrink-0 min-w-[1.1em]">
                          {item.index}.
                        </span>
                        <span className="min-w-0 flex-1">
                          {renderButlerMarkdownInline(
                            item.text,
                            `ol-${bIdx}-${itemIdx}`,
                            inlineOptions
                          )}
                          {isLastItem && cursorEl}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              );
            }

            // 普通段落（含高风险气象扫描光效边框与热力研判）
            const analysis = highlightAdvisories
              ? analyzeAdvisoryParagraph(block.text)
              : EMPTY_ADVISORY_ANALYSIS;

            if (analysis.domain) {
              return (
                <ButlerAdvisoryBlock
                  key={`p-${bIdx}`}
                  as="div"
                  analysis={analysis}
                  powerSavingMode={powerSavingMode}
                >
                  <p className="leading-relaxed">
                    {renderButlerMarkdownInline(
                      block.text,
                      `p-${bIdx}`,
                      inlineOptions
                    )}
                    {isLastBlock && cursorEl}
                  </p>
                </ButlerAdvisoryBlock>
              );
            }

            return (
              <p key={`p-${bIdx}`} className="leading-relaxed">
                {renderButlerMarkdownInline(
                  block.text,
                  `p-${bIdx}`,
                  inlineOptions
                )}
                {isLastBlock && cursorEl}
              </p>
            );
          })
        )}
      </div>
    );
  }

  return (
    <div
      onClick={() => {
        if (isTyping) {
          setVisibleLength(text.length);
          onCompleteRef.current?.();
        }
      }}
      title={isTyping ? '轻触立即显示完整回复' : undefined}
      className={`${className} ${isTyping ? 'cursor-pointer' : ''} space-y-1.5`}
    >
      {paragraphs.map((para, idx) => {
        const isLast = idx === paragraphs.length - 1;
        if (!para.trim()) {
          return isLast && cursorEl ? <div key={idx}>{cursorEl}</div> : null;
        }

        const analysis = highlightAdvisories
          ? analyzeAdvisoryParagraph(para)
          : EMPTY_ADVISORY_ANALYSIS;

        if (analysis.domain) {
          return (
            <ButlerAdvisoryBlock
              key={idx}
              as="div"
              analysis={analysis}
              powerSavingMode={powerSavingMode}
            >
              <p className="leading-relaxed">
                {renderInlineLeafWithEntitiesAndThermal(
                  para,
                  `plain-adv-${idx}`,
                  {
                    highlightAdvisories: true,
                    entityMatcher,
                    onEntityClick,
                    isTyping,
                  }
                )}
                {isLast && cursorEl}
              </p>
            </ButlerAdvisoryBlock>
          );
        }

        return (
          <p key={idx} className="leading-relaxed">
            {renderInlineLeafWithEntitiesAndThermal(para, `plain-${idx}`, {
              highlightAdvisories: false,
              entityMatcher,
              onEntityClick,
              isTyping,
            })}
            {isLast && cursorEl}
          </p>
        );
      })}
    </div>
  );
};

export interface ButlerStatusPreviewItem {
  key: string;
  kind: 'weather_alert' | 'pending_service';
  severity: 'severe' | 'warning' | 'active';
  eyebrow: string;
  metaLabel: string;
  nodeLabel: string;
  progressPercent: number;
  progressLabel: string;
  stepProgressText?: string;
  summary: string;
  targetTab: 'ai' | 'tickets';
  orderId: string | null;
  ticketId: string | null;
  aiPrompt?: string;
  weatherKind?: SevereWeatherAlert['kind'];
  serviceCategory?: ButlerServiceCategory;
  destination: string;
  extraPendingCount: number;
}

const URGENT_WEATHER_TICKET_REGEX =
  /气象研判|紧急预警|极端天气|强对流|雷暴|暴雨|大风|停航|封路|寒潮|暴雪|热浪/;

const PREVIEW_TICKET_PROGRESS: Record<
  ButlerRequestStatus,
  { percent: number; label: string }
> = {
  accepted: { percent: 25, label: '已接单' },
  in_progress: { percent: 55, label: '协调中' },
  ready: { percent: 85, label: '已就绪' },
  completed: { percent: 100, label: '已完成' },
  cancelled: { percent: 0, label: '已撤回' },
};

function stripMarkdownPreview(raw: string): string {
  return raw
    .replace(/\[([^\]\n]+)\]\((?:https?:\/\/|www\.)[^)\s\n]+\)/gi, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function resolvePreviewNodeContext(
  bookings: BookingOrder[],
  orderId?: string | null,
  stepId?: string,
  scheduledTime?: string,
  destination?: string
): {
  nodeLabel: string;
  stepProgressText?: string;
  orderStepRatio?: number;
} {
  const matchedOrder =
    (orderId ? bookings.find((b) => b.id === orderId) : undefined) ??
    (stepId
      ? bookings.find((b) => b.steps?.some((s) => s.id === stepId))
      : undefined) ??
    (destination
      ? bookings.find(
          (b) =>
            b.destination === destination &&
            (b.status === 'active' || b.status === 'pending_payment')
        )
      : undefined);

  const steps = matchedOrder?.steps ?? [];
  const verifiedCount = steps.filter((s) => s.verified).length;
  const totalSteps = steps.length;
  const stepProgressText =
    totalSteps > 0 ? `${verifiedCount}/${totalSteps} 节点已核销` : undefined;
  const orderStepRatio =
    totalSteps > 0 ? Math.round((verifiedCount / totalSteps) * 100) : undefined;

  const exactStep = stepId
    ? steps.find((s) => s.id === stepId)
    : undefined;
  const nextStep = steps.find((s) => !s.verified) ?? steps[0];
  const targetStep = exactStep ?? nextStep;

  if (targetStep) {
    return {
      nodeLabel: `${targetStep.day} ${targetStep.time} · ${targetStep.title}`,
      stepProgressText,
      orderStepRatio,
    };
  }

  if (scheduledTime) {
    return {
      nodeLabel: `${destination || matchedOrder?.destination || '行程节点'} · ${scheduledTime}`,
      stepProgressText,
      orderStepRatio,
    };
  }

  return {
    nodeLabel: `${destination || matchedOrder?.destination || '行程'} · 管家节点`,
    stepProgressText,
    orderStepRatio,
  };
}

export function resolveButlerStatusPreviewCandidates(
  bookings: BookingOrder[],
  butlerRequests: ButlerServiceRequest[]
): ButlerStatusPreviewItem[] {
  const candidates: ButlerStatusPreviewItem[] = [];
  const activeOrders = bookings.filter(
    (b) => b.status === 'active' || b.status === 'pending_payment'
  );
  const activeTickets = butlerRequests.filter(
    (r) => r.status !== 'completed' && r.status !== 'cancelled'
  );

  // 1. 优先识别与实时气象/交通预警相关的待处理工单（直达工单对话流）
  const weatherTickets = activeTickets.filter((req) => {
    const latestButlerMsg = [...req.messages]
      .reverse()
      .find((m) => m.sender === 'butler');
    const corpus = `${req.title} ${req.dispatchSummary ?? ''} ${
      latestButlerMsg?.tag ?? ''
    } ${latestButlerMsg?.text ?? ''}`;
    return URGENT_WEATHER_TICKET_REGEX.test(corpus);
  });

  for (const req of weatherTickets) {
    const latestMsg = [...req.messages].reverse()[0];
    const previewText = stripMarkdownPreview(
      latestMsg?.text ?? req.dispatchSummary ?? req.note
    );
    const statusLabel = BUTLER_STATUS_META[req.status].label;
    const prog = PREVIEW_TICKET_PROGRESS[req.status];
    const nodeCtx = resolvePreviewNodeContext(
      bookings,
      req.orderId,
      req.stepId,
      req.scheduledTime,
      req.destination
    );
    candidates.push({
      key: `weather-ticket:${req.id}:${req.updatedAt}`,
      kind: 'weather_alert',
      severity: 'severe',
      eyebrow: '紧急气象研判',
      metaLabel: `${req.destination} · ${statusLabel}`,
      nodeLabel: nodeCtx.nodeLabel,
      progressPercent: prog.percent,
      progressLabel: prog.label,
      stepProgressText: nodeCtx.stepProgressText,
      summary: previewText || req.title,
      targetTab: 'tickets',
      orderId: req.orderId ?? null,
      ticketId: req.id,
      weatherKind: 'gale',
      destination: req.destination,
      extraPendingCount: Math.max(0, activeTickets.length - 1),
    });
  }

  // 2. 扫描在途/待付订单的实时或气候极端天气预警（直达智能对话研判流）
  for (const order of activeOrders) {
    const livePayload = weatherForecastCache.get(order.destination) ?? null;
    const alert = evaluateSevereWeatherAlert(order, livePayload);
    if (!alert) continue;
    const alreadyHasTicket = weatherTickets.some(
      (t) => t.orderId === order.id || t.destination === order.destination
    );
    if (alreadyHasTicket) continue;

    const nodeCtx = resolvePreviewNodeContext(
      bookings,
      order.id,
      undefined,
      undefined,
      order.destination
    );
    const weatherPercent =
      typeof nodeCtx.orderStepRatio === 'number' && nodeCtx.orderStepRatio > 0
        ? Math.min(82, Math.max(28, nodeCtx.orderStepRatio))
        : alert.level === 'severe'
        ? 32
        : 45;

    candidates.push({
      key: `weather-alert:${alert.id}:${alert.metricsLabel}`,
      kind: 'weather_alert',
      severity: alert.level,
      eyebrow: alert.level === 'severe' ? '紧急气象研判' : '实时气象研判',
      metaLabel: `${order.destination} · ${alert.metricsLabel}`,
      nodeLabel: nodeCtx.nodeLabel,
      progressPercent: weatherPercent,
      progressLabel: alert.level === 'severe' ? '避险研判中' : '备选研判中',
      stepProgressText: nodeCtx.stepProgressText,
      summary: alert.summaryZh,
      targetTab: 'ai',
      orderId: order.id,
      ticketId: null,
      aiPrompt: `请立即针对「${order.destination}」订单 ${order.id} 的${alert.titleZh}（${alert.metricsLabel}）进行实时气象研判，并给出室内替代与时间微调建议`,
      weatherKind: alert.kind,
      destination: order.destination,
      extraPendingCount: activeTickets.length,
    });
  }

  // 3. 排序并收录待处理管家服务工单（已就绪 > 协调中 > 已派单，直达对应工单对话流）
  const ticketPriority: Record<ButlerRequestStatus, number> = {
    ready: 0,
    in_progress: 1,
    accepted: 2,
    completed: 3,
    cancelled: 4,
  };

  const sortedPendingTickets = [...activeTickets].sort((a, b) => {
    const pDiff = ticketPriority[a.status] - ticketPriority[b.status];
    if (pDiff !== 0) return pDiff;
    return (
      new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  });

  for (const req of sortedPendingTickets) {
    if (candidates.some((c) => c.ticketId === req.id)) continue;
    const latestMsg = [...req.messages].reverse()[0];
    const previewText = stripMarkdownPreview(
      latestMsg?.text ?? req.dispatchSummary ?? req.note
    );
    const statusLabel = BUTLER_STATUS_META[req.status].label;
    const prog = PREVIEW_TICKET_PROGRESS[req.status];
    const nodeCtx = resolvePreviewNodeContext(
      bookings,
      req.orderId,
      req.stepId,
      req.scheduledTime,
      req.destination
    );
    candidates.push({
      key: `pending-ticket:${req.id}:${req.status}:${req.updatedAt}`,
      kind: 'pending_service',
      severity: req.status === 'ready' ? 'warning' : 'active',
      eyebrow: req.status === 'ready' ? '服务已就绪' : '服务调度中',
      metaLabel: `${req.destination} · ${statusLabel}`,
      nodeLabel: nodeCtx.nodeLabel,
      progressPercent: prog.percent,
      progressLabel: prog.label,
      stepProgressText: nodeCtx.stepProgressText,
      summary: `${req.title}：${previewText}`,
      targetTab: 'tickets',
      orderId: req.orderId ?? null,
      ticketId: req.id,
      serviceCategory: req.category,
      destination: req.destination,
      extraPendingCount: Math.max(0, activeTickets.length - 1),
    });
  }

  return candidates;
}

export function resolveButlerStatusPreview(
  bookings: BookingOrder[],
  butlerRequests: ButlerServiceRequest[]
): ButlerStatusPreviewItem | null {
  return resolveButlerStatusPreviewCandidates(bookings, butlerRequests)[0] ?? null;
}

interface ButlerStatusPreviewBubbleProps {
  items?: ButlerStatusPreviewItem[];
  item?: ButlerStatusPreviewItem;
  powerSavingMode?: boolean;
  placement?: 'screen-bottom' | 'modal-bottom' | 'screen-edge' | 'modal-edge';
  onJump: (item: ButlerStatusPreviewItem) => void;
  onDismissItem?: (key: string) => void;
  onDismiss?: () => void;
  className?: string;
}

function renderStatusPreviewIcon(item: ButlerStatusPreviewItem) {
  if (item.kind === 'weather_alert') {
    const cls =
      item.severity === 'severe'
        ? 'w-3.5 h-3.5 text-rose-700 dark:text-rose-300 shrink-0'
        : 'w-3.5 h-3.5 text-amber-700 dark:text-amber-300 shrink-0';
    switch (item.weatherKind) {
      case 'storm':
        return <CloudLightning className={cls} />;
      case 'heavy_rain':
        return <CloudRain className={cls} />;
      case 'extreme_cold':
      case 'blizzard':
        return <Snowflake className={cls} />;
      case 'extreme_heat':
        return <Sun className={cls} />;
      case 'gale':
      default:
        return <Wind className={cls} />;
    }
  }
  const Icon = item.serviceCategory
    ? CATEGORY_ICON_MAP[item.serviceCategory] ?? BellRing
    : BellRing;
  return (
    <Icon className="w-3.5 h-3.5 text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0" />
  );
}

export const ButlerStatusPreviewBubble: React.FC<
  ButlerStatusPreviewBubbleProps
> = ({
  items,
  item,
  powerSavingMode = false,
  placement = 'screen-bottom',
  onJump,
  onDismissItem,
  onDismiss,
  className = '',
}) => {
  const normalizedItems = useMemo(() => {
    if (items && items.length > 0) return items;
    return item ? [item] : [];
  }, [items, item]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [swipeDir, setSwipeDir] = useState<1 | -1>(1);
  const suppressJumpRef = useRef(false);
  const bubbleRecoilX = useMotionValue(0);
  const bubbleScaleX = useMotionValue(1);
  const bubbleScaleY = useMotionValue(1);

  const safeIndex =
    normalizedItems.length > 0
      ? Math.min(activeIndex, normalizedItems.length - 1)
      : 0;
  const current = normalizedItems[safeIndex];

  useEffect(() => {
    if (activeIndex >= normalizedItems.length && normalizedItems.length > 0) {
      setActiveIndex(normalizedItems.length - 1);
    }
  }, [activeIndex, normalizedItems.length]);

  if (!current) return null;

  const totalCount = normalizedItems.length;
  const hasMultiple = totalCount > 1;
  const isWeather = current.kind === 'weather_alert';
  const isSevere = isWeather && current.severity === 'severe';
  const isReady = !isWeather && current.progressPercent >= 85;
  const isModalBar =
    placement === 'modal-bottom' || placement === 'modal-edge';

  const triggerBoundaryRebound = (dir: 1 | -1, impactPx = 560) => {
    if (powerSavingMode) return;
    bubbleRecoilX.set(dir * 8);
    animate(bubbleRecoilX, 0, APPLE_SPRING_BOUNCY);
    triggerSquashImpulse(bubbleScaleX, bubbleScaleY, 'x', impactPx);
  };

  const stepBy = (delta: 1 | -1) => {
    if (!hasMultiple) return;
    setSwipeDir(delta);
    setActiveIndex((prev) => (prev + delta + totalCount) % totalCount);
    triggerHapticFeedback('tap', !powerSavingMode);
    triggerBoundaryRebound(delta === 1 ? -1 : 1, 520);
  };

  const surfaceClass = isSevere
    ? 'bg-rose-50/84 dark:bg-rose-950/84 border-rose-300/80 dark:border-rose-700/75 shadow-[0_10px_28px_-10px_rgba(225,29,72,0.34)]'
    : isWeather
    ? 'bg-amber-50/84 dark:bg-amber-950/84 border-amber-300/80 dark:border-amber-700/75 shadow-[0_10px_28px_-10px_rgba(217,119,6,0.3)]'
    : `${
        powerSavingMode
          ? 'bg-[var(--card)]/92'
          : 'bg-[var(--card)]/80 dark:bg-[#16171a]/82'
      } border-white/45 dark:border-white/15 shadow-[0_10px_28px_-10px_rgba(15,23,42,0.18)] dark:shadow-[0_10px_28px_-10px_rgba(0,0,0,0.45)]`;

  const eyebrowClass = isSevere
    ? 'text-rose-700 dark:text-rose-300'
    : isWeather
    ? 'text-amber-700 dark:text-amber-300'
    : isReady
    ? 'text-emerald-700 dark:text-emerald-300'
    : 'text-[var(--pri-d)] dark:text-[var(--pri)]';

  const iconBoxClass = isSevere
    ? 'bg-rose-500/15 dark:bg-rose-400/20'
    : isWeather
    ? 'bg-amber-500/15 dark:bg-amber-400/20'
    : isReady
    ? 'bg-emerald-500/15 dark:bg-emerald-400/20'
    : 'bg-[var(--pri-xl)]';

  const progressFillClass = isSevere
    ? 'bg-rose-500 dark:bg-rose-400'
    : isWeather
    ? 'bg-amber-500 dark:bg-amber-400'
    : isReady
    ? 'bg-emerald-500 dark:bg-emerald-400'
    : 'bg-[var(--pri-d)] dark:bg-[var(--pri)]';

  const handleDismissCurrent = (e: React.MouseEvent) => {
    e.stopPropagation();
    triggerHapticFeedback('tap', !powerSavingMode);
    if (onDismissItem) {
      onDismissItem(current.key);
    } else if (onDismiss) {
      onDismiss();
    }
  };

  return (
    <motion.div
      initial={powerSavingMode ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={
        powerSavingMode
          ? { opacity: 0, transition: { duration: 0.1 } }
          : { opacity: 0, y: 12, scale: 0.96, transition: { duration: 0.16 } }
      }
      transition={
        powerSavingMode ? { duration: 0.12 } : APPLE_SPRING_BOUNCY
      }
      style={{ x: bubbleRecoilX, scaleX: bubbleScaleX, scaleY: bubbleScaleY }}
      className={className}
    >
      <div
        role="region"
        aria-roledescription={hasMultiple ? '可左右滑动的管家进度条' : '管家智能进度条'}
        aria-label={`管家智能进度条：${current.nodeLabel}，${current.progressLabel} ${current.progressPercent}%`}
        className={`relative overflow-hidden rounded-2xl border transition-colors ${
          powerSavingMode ? '' : 'backdrop-blur-xl'
        } ${surfaceClass} ${isModalBar ? 'px-3 py-2' : 'px-3 py-2.5'}`}
      >
        <motion.div
          drag={powerSavingMode ? false : 'x'}
          dragDirectionLock
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={hasMultiple ? 0.28 : 0.16}
          dragTransition={{ bounceStiffness: 430, bounceDamping: 15 }}
          style={{ touchAction: 'pan-y' }}
          onDragStart={() => {
            suppressJumpRef.current = true;
          }}
          onDragEnd={(_, info) => {
            window.setTimeout(() => {
              suppressJumpRef.current = false;
            }, 60);
            if (!hasMultiple) {
              if (Math.abs(info.offset.x) > 10) {
                triggerBoundaryRebound(info.offset.x > 0 ? -1 : 1, Math.max(460, Math.abs(info.velocity.x)));
                triggerHapticFeedback('tap', !powerSavingMode);
              }
              return;
            }
            if (info.offset.x < -32 || info.velocity.x < -220) {
              stepBy(1);
            } else if (info.offset.x > 32 || info.velocity.x > 220) {
              stepBy(-1);
            } else if (Math.abs(info.offset.x) > 8) {
              triggerBoundaryRebound(info.offset.x > 0 ? -1 : 1, 380);
            }
          }}
          className="select-none"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={current.key}
              initial={
                powerSavingMode
                  ? { opacity: 0 }
                  : { opacity: 0, x: swipeDir * 24 }
              }
              animate={{ opacity: 1, x: 0 }}
              exit={
                powerSavingMode
                  ? { opacity: 0, transition: { duration: 0.08 } }
                  : { opacity: 0, x: swipeDir * -24, transition: { duration: 0.14 } }
              }
              transition={
                powerSavingMode ? { duration: 0.1 } : APPLE_SPRING_BOUNCY
              }
              className="space-y-1.5"
            >
              {/* 顶部紧凑单行：行程节点 + 管家进展 + 百分比与翻页控制 */}
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (suppressJumpRef.current) return;
                    triggerHapticFeedback('tap', !powerSavingMode);
                    onJump(current);
                  }}
                  aria-label={`${current.eyebrow}（${current.nodeLabel}，${current.progressLabel} ${current.progressPercent}%）：${current.summary}，点击直达处理`}
                  className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer active:opacity-85 transition-opacity"
                >
                  <span
                    className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${iconBoxClass}`}
                  >
                    {renderStatusPreviewIcon(current)}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0 text-[11px] leading-tight">
                      <span className={`font-extrabold shrink-0 ${eyebrowClass}`}>
                        {current.eyebrow}
                      </span>
                      <span className="text-[var(--tx3)] shrink-0">·</span>
                      <span className="font-bold text-[var(--tx)] truncate">
                        {current.nodeLabel}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 min-w-0 mt-0.5 text-[10.5px] font-medium text-[var(--tx2)]">
                      <span className="truncate">{current.summary}</span>
                      <ChevronRight className="w-3 h-3 text-[var(--tx3)] shrink-0" />
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <div className="text-right pr-0.5 leading-tight">
                    <div
                      className={`text-[11px] font-extrabold tabular-nums ${eyebrowClass}`}
                    >
                      {current.progressPercent}%
                    </div>
                    <div className="text-[9.5px] font-semibold text-[var(--tx3)] whitespace-nowrap">
                      {current.progressLabel}
                    </div>
                  </div>

                  {hasMultiple && (
                    <div
                      className="flex items-center gap-0.5 pl-1 border-l border-[var(--line2)]"
                      aria-label={`服务节点 ${safeIndex + 1} / ${totalCount}，左右滑动或点击箭头切换`}
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          stepBy(-1);
                        }}
                        aria-label="上一条行程节点进展"
                        className="w-6 h-6 rounded-lg flex items-center justify-center text-[var(--tx2)] hover:text-[var(--tx)] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer transition-colors"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-[10px] font-bold text-[var(--tx2)] tabular-nums min-w-[24px] text-center">
                        {safeIndex + 1}/{totalCount}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          stepBy(1);
                        }}
                        aria-label="下一条行程节点进展"
                        className="w-6 h-6 rounded-lg flex items-center justify-center text-[var(--tx2)] hover:text-[var(--tx)] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer transition-colors"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {(onDismissItem || onDismiss) && (
                    <button
                      type="button"
                      onClick={handleDismissCurrent}
                      aria-label="收起当前节点进度条"
                      className="w-6 h-6 rounded-full flex items-center justify-center text-[var(--tx3)] hover:text-[var(--tx)] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0 transition-colors"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              {/* 底部智能进度轨道 + 多节点分段滑块指示 */}
              <div className="space-y-1">
                <div className="h-1.5 w-full rounded-full bg-[var(--bg)]/90 dark:bg-black/30 overflow-hidden">
                  <motion.div
                    initial={false}
                    animate={{ width: `${Math.max(8, current.progressPercent)}%` }}
                    transition={
                      powerSavingMode
                        ? { duration: 0 }
                        : APPLE_SPRING_GENTLE
                    }
                    className={`h-full rounded-full ${progressFillClass}`}
                  />
                </div>

                {(hasMultiple || current.stepProgressText) && (
                  <div className="flex items-center justify-between gap-2 text-[9.5px] font-semibold text-[var(--tx3)] leading-none">
                    <span className="truncate tabular-nums">
                      {current.stepProgressText
                        ? `${current.destination} · ${current.stepProgressText}`
                        : current.metaLabel}
                    </span>
                    {hasMultiple && (
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="hidden sm:inline text-[9px]">
                          左右滑动切换
                        </span>
                        <div className="flex items-center gap-1" aria-hidden="true">
                          {normalizedItems.map((navItem, idx) => (
                            <span
                              key={navItem.key}
                              className={`h-1 rounded-full transition-all duration-200 ${
                                idx === safeIndex
                                  ? `w-3.5 ${progressFillClass}`
                                  : 'w-1 bg-[var(--tx3)]/35'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        </motion.div>
      </div>
    </motion.div>
  );
};

export const ButlerServiceModal: React.FC<ButlerServiceModalProps> = ({
  bookings,
  travelers,
  butlerRequests,
  initialOrderId = null,
  initialStepId = null,
  initialPkg = null,
  initialCategory = 'shuttle',
  initialTab = 'ai',
  initialTicketId = null,
  initialAiPrompt,
  powerSavingMode = false,
  packages = PACKAGES,
  coupons = [],
  pointsBalance = 0,
  vacationPersona = null,
  browsingHistory = [],
  onDispatchRequest,
  onReplyRequest,
  onUpdateRequestStatus,
  onGoToItinerary,
  onToggleStepVerified,
  onOpenQrModal,
  onSelectPackage,
  onOpenInvoiceModal,
  onNotify,
  onClose,
}) => {
  const activeBookings = useMemo(
    () =>
      bookings.filter(
        (b) => b.status === 'active' || b.status === 'pending_payment'
      ),
    [bookings]
  );

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(() => {
    if (initialOrderId) return initialOrderId;
    if (initialPkg) return null;
    return activeBookings[0]?.id ?? bookings[0]?.id ?? null;
  });

  const selectedOrder = useMemo(
    () =>
      selectedOrderId
        ? bookings.find((b) => b.id === selectedOrderId) ?? null
        : null,
    [bookings, selectedOrderId]
  );

  const contextPkg = selectedOrder ? null : initialPkg;
  const activeStep = useMemo(() => {
    if (!selectedOrder) return null;
    if (initialStepId) {
      return (
        selectedOrder.steps.find((s) => s.id === initialStepId) ??
        selectedOrder.steps.find((s) => !s.verified) ??
        selectedOrder.steps[0] ??
        null
      );
    }
    return (
      selectedOrder.steps.find((s) => !s.verified) ??
      selectedOrder.steps[0] ??
      null
    );
  }, [selectedOrder, initialStepId]);

  const butler = useMemo(
    () =>
      resolveButlerForContext({
        order: selectedOrder,
        pkg: contextPkg,
        bookings,
        browsingHistory,
        vacationPersona,
      }),
    [selectedOrder, contextPkg, bookings, browsingHistory, vacationPersona]
  );

  const [activeTab, setActiveTab] = useState<'ai' | 'dispatch' | 'tickets'>(
    initialTab
  );
  const [selectedCategory, setSelectedCategory] =
    useState<ButlerServiceCategory>(initialCategory);
  const [customNote, setCustomNote] = useState('');
  const [scheduledTime, setScheduledTime] = useState(() =>
    activeStep ? `${activeStep.day} ${activeStep.time}` : ''
  );
  const [activeTicketId, setActiveTicketId] = useState<string | null>(
    () => initialTicketId ?? butlerRequests[0]?.id ?? null
  );
  const [confirmWithdrawId, setConfirmWithdrawId] = useState<string | null>(null);
  const [replyDraftById, setReplyDraftById] = useState<Record<string, string>>(
    {}
  );
  const [weatherCacheTick, setWeatherCacheTick] = useState(0);
  const [dismissedPreviewKeys, setDismissedPreviewKeys] = useState<string[]>([]);
  const ticketArticleRefs = useRef<Record<string, HTMLElement | null>>({});
  const ticketThreadRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // ====== AI 智能管家对话状态 ======
  const [aiInputText, setAiInputText] = useState('');
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [thinkingPhase, setThinkingPhase] = useState(0);
  const [typingMsgId, setTypingMsgId] = useState<string | null>(null);
  const [activeCapFilter, setActiveCapFilter] = useState<ButlerAiCapability | 'all'>('all');
  const chatScrollRef = useRef<HTMLDivElement>(null);

  // ====== 麦克风声控与用户语气识别状态 ======
  const [voiceDockOpen, setVoiceDockOpen] = useState(false);
  const [voiceRecordingSignal, setVoiceRecordingSignal] = useState(0);
  const [isVoiceProcessing, setIsVoiceProcessing] = useState(false);
  const [autoExecuteVoice, setAutoExecuteVoice] = useState(true);
  const [latestVoiceTelemetry, setLatestVoiceTelemetry] = useState<{
    tone: ButlerVoiceToneAnalysis;
    command: ButlerVoiceControlCommand;
    transcript: string;
  } | null>(null);
  const voiceActionTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (voiceActionTimerRef.current !== null) {
        window.clearTimeout(voiceActionTimerRef.current);
      }
    };
  }, []);

  // 工单新到达的管家回复（包含异步 Gemini 实时气象与交通研判）打字机追踪 + 就绪/完成粒子庆贺追踪
  const knownTicketMsgIdsRef = useRef<Set<string> | null>(null);
  if (knownTicketMsgIdsRef.current === null) {
    knownTicketMsgIdsRef.current = new Set(
      butlerRequests.flatMap((req) => req.messages.map((m) => m.id))
    );
  }
  const prevTicketStatusRef = useRef<Record<string, ButlerRequestStatus> | null>(
    null
  );
  if (prevTicketStatusRef.current === null) {
    const initialMap: Record<string, ButlerRequestStatus> = {};
    for (const req of butlerRequests) {
      initialMap[req.id] = req.status;
    }
    prevTicketStatusRef.current = initialMap;
  }

  const [typingTicketMsgIds, setTypingTicketMsgIds] = useState<string[]>([]);
  const [celebratingTicketMsgs, setCelebratingTicketMsgs] = useState<
    Record<string, { variant: 'ready' | 'completed'; key: number }>
  >({});
  const [celebratingAiMsgs, setCelebratingAiMsgs] = useState<
    Record<string, { variant: 'ready' | 'completed'; key: number }>
  >({});

  useEffect(() => {
    const known = knownTicketMsgIdsRef.current!;
    const prevStatusMap = prevTicketStatusRef.current!;
    const newlyArrivedButlerIds: string[] = [];
    const newBursts: Record<string, { variant: 'ready' | 'completed'; key: number }> = {};

    for (const req of butlerRequests) {
      const prevStatus = prevStatusMap[req.id];
      const statusTransitionedToCelebration =
        prevStatus !== undefined &&
        prevStatus !== req.status &&
        (req.status === 'ready' || req.status === 'completed');

      let latestButlerIdInReq: string | null = null;
      for (const m of req.messages) {
        if (m.sender === 'butler') {
          latestButlerIdInReq = m.id;
        }
        if (!known.has(m.id)) {
          known.add(m.id);
          if (m.sender === 'butler' && !powerSavingMode) {
            newlyArrivedButlerIds.push(m.id);
          }
        }
      }

      if (statusTransitionedToCelebration && latestButlerIdInReq) {
        newBursts[latestButlerIdInReq] = {
          variant: req.status as 'ready' | 'completed',
          key: Date.now() + Math.floor(Math.random() * 1000),
        };
      }
      prevStatusMap[req.id] = req.status;
    }

    if (newlyArrivedButlerIds.length > 0) {
      setTypingTicketMsgIds((prev) => [...prev, ...newlyArrivedButlerIds]);
    }

    const burstIds = Object.keys(newBursts);
    if (burstIds.length > 0) {
      setCelebratingTicketMsgs((prev) => ({ ...prev, ...newBursts }));
      const hasCompleted = Object.values(newBursts).some(
        (b) => b.variant === 'completed'
      );
      triggerHeaderButlerReaction(hasCompleted ? 'surprise' : 'supercharge', {
        playAudio: false,
        durationMs: 4200,
        decisionCueLabel: hasCompleted ? '🎉 服务圆满完成' : '⚡ 调度已就绪',
      });
      const timer = window.setTimeout(() => {
        setCelebratingTicketMsgs((prev) => {
          const next = { ...prev };
          for (const id of burstIds) {
            if (next[id]?.key === newBursts[id].key) {
              delete next[id];
            }
          }
          return next;
        });
      }, 1750);
      return () => window.clearTimeout(timer);
    }
  }, [butlerRequests, powerSavingMode]);

  useEffect(() => {
    if (!isAiThinking) {
      setThinkingPhase(0);
      return;
    }
    const interval = window.setInterval(() => {
      setThinkingPhase((prev) => (prev + 1) % THINKING_STATUS_STEPS.length);
    }, 1250);
    return () => window.clearInterval(interval);
  }, [isAiThinking]);

  const scrollChatToBottom = (smooth = true) => {
    const el = chatScrollRef.current;
    if (!el) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: smooth && !powerSavingMode ? 'smooth' : 'auto',
    });
  };

  const entityMatcher = useMemo(
    () =>
      buildButlerEntityMatcher({
        packages,
        bookings,
        selectedOrder,
      }),
    [packages, bookings, selectedOrder]
  );

  const handleEntityLinkClick = (target: ButlerInlineEntityTarget) => {
    triggerHapticFeedback('tap', !powerSavingMode);

    if (target.kind === 'booking' || target.kind === 'voucher') {
      const upper = target.code?.toUpperCase();
      const matchedOrder =
        target.order ??
        (upper
          ? bookings.find(
              (b) =>
                b.id.toUpperCase() === upper ||
                b.qrPassCode?.toUpperCase() === upper ||
                b.steps.some((s) => s.code?.toUpperCase() === upper)
            )
          : undefined) ??
        selectedOrder ??
        activeBookings[0] ??
        bookings[0];

      if (!matchedOrder) {
        onNotify(`暂未检索到关联预订凭证 ${target.code ?? target.label}`, 'warning');
        return;
      }

      if (
        (matchedOrder.status === 'active' ||
          matchedOrder.status === 'completed') &&
        onOpenQrModal
      ) {
        onClose();
        onOpenQrModal(matchedOrder);
        onNotify(
          `已为您打开「${matchedOrder.destination}」统一凭证页（${target.code ?? matchedOrder.qrPassCode ?? matchedOrder.id}）`
        );
        return;
      }

      if (onGoToItinerary) {
        onClose();
        onGoToItinerary(matchedOrder.id);
        onNotify(`已为您跳转至订单 ${matchedOrder.id} 详情页`);
        return;
      }
      return;
    }

    const matchedPkg =
      target.pkg ??
      packages.find((p) => p.title === target.label) ??
      packages.find((p) => p.destination === target.label);

    if (matchedPkg && onSelectPackage) {
      onClose();
      onSelectPackage(matchedPkg);
      onNotify(`已为您打开「${matchedPkg.title}」详情页`);
      return;
    }

    if (target.order && onGoToItinerary) {
      onClose();
      onGoToItinerary(target.order.id);
      onNotify(`已为您跳转至「${target.order.destination}」行程详情`);
    }
  };

  const personaProfile = useMemo(
    () => resolvePersonaEmotionProfile(vacationPersona),
    [vacationPersona]
  );

  const buildWelcomeChatMessage = (
    profile: PersonaEmotionProfile
  ): ButlerAiChatMessage => {
    const contextSummaryLine = selectedOrder
      ? `\n> 当前关联行程：**${selectedOrder.destination}**（预订号 \`${selectedOrder.id}\` · 通行码 \`${selectedOrder.qrPassCode || 'YQ-PASS'}\`），轻触高亮地名或代码即可直达详情或凭证页。`
      : '';
    const personaLine = vacationPersona
      ? `\n> 🎭 ${profile.buildWelcomeToneLine(vacationPersona)}`
      : '';
    return {
      id: 'welcome',
      sender: 'butler',
      text: isStaticDemo
        ? `您好！我是您的度假规划助手【**${butler.name}**】。${contextSummaryLine}${personaLine}\n\n这是静态演示：我可以基于页面样例与保存在本机的偏好提供规划和比较建议；订单、价格/余量、天气、核销、商家联系及提醒未接入实时服务。对话记录仅保存在本机，不会向商家发送请求或同步云端。`
        : `您好！我是您的专属智能管家【**${butler.name}**】。${contextSummaryLine}${personaLine}\n我已全面接入云栖度假平台，具备「**推荐 · 查询 · 处理 · 建议**」四大 AI 能力：\n• **推荐**：定制当季避世度假、特色美食与小众秘境；\n• **查询**：实时核验订单进度、全包通行码、积分与卡券资产；\n• **处理**：一键核销体验、出示通行码、开票或极速派单；\n• **建议**：结合在地天气、客流及同伴偏好提供出行锦囊。`,
      createdAt: new Date().toISOString(),
      capability: 'advice',
      capabilityLabel: vacationPersona ? profile.toneBadge : '智能管家',
      emotion: vacationPersona ? profile.welcomeEmotion : 'warm',
      emotionLabel: vacationPersona ? profile.welcomeEmotionLabel : '温情迎候',
      suggestedQuestions: vacationPersona
        ? profile.welcomeQuickPrompts
        : [
            '出示我的核销通行码',
            '查剩余未核销项目',
            '推荐当季避世套餐',
            '今日目的地天气与穿衣',
          ],
    };
  };

  const [aiMessages, setAiMessages] = useState<ButlerAiChatMessage[]>(() => [
    buildWelcomeChatMessage(resolvePersonaEmotionProfile(vacationPersona)),
  ]);

  useEffect(() => {
    setAiMessages((prev) => {
      if (prev.length !== 1 || prev[0].id !== 'welcome') return prev;
      return [buildWelcomeChatMessage(personaProfile)];
    });
  }, [butler.id, selectedOrder?.id, vacationPersona, personaProfile]);

  useEffect(() => {
    setScheduledTime(activeStep ? `${activeStep.day} ${activeStep.time}` : '');
  }, [activeStep]);

  useEffect(() => {
    scrollChatToBottom(aiMessages.length > 1 || isAiThinking);
  }, [aiMessages, isAiThinking, activeTab, typingMsgId]);

  const travelerPreferenceSummary = useMemo(() => {
    const items = travelers
      .map((t) =>
        t.dietaryOrNeed ? `${t.name}：${t.dietaryOrNeed}` : null
      )
      .filter(Boolean) as string[];
    return items.slice(0, 3);
  }, [travelers]);

  const activeRequestsCount = useMemo(
    () =>
      butlerRequests.filter(
        (r) => r.status !== 'completed' && r.status !== 'cancelled'
      ).length,
    [butlerRequests]
  );

  // 待办任务判定：包含待处理服务工单与行程中待体验/待核销的节点
  const pendingItineraryStepsCount = useMemo(
    () => selectedOrder?.steps.filter((s) => !s.verified).length ?? 0,
    [selectedOrder]
  );
  const pendingTotalTasksCount = activeRequestsCount + pendingItineraryStepsCount;
  const hasPendingTasks = pendingTotalTasksCount > 0;

  // ====== 智能管家 AR 视界与头像交互动效状态 ======
  const [isArVisionOpen, setIsArVisionOpen] = useState(false);
  const [isAvatarHolding, setIsAvatarHolding] = useState(false);
  const [avatarReaction, setAvatarReaction] = useState<{
    kind: ButlerReactionKind;
    nonce: number;
    decisionCueLabel?: string;
    isAutoDecision?: boolean;
  } | null>(null);
  const [showGlassesPrompt, setShowGlassesPrompt] = useState(false);
  const [headerHaloSettlePulse, setHeaderHaloSettlePulse] = useState<{
    key: number;
    color: string;
    scalePeak: number;
  } | null>(null);

  const avatarScaleX = useMotionValue(1);
  const avatarScaleY = useMotionValue(1);
  const promptBubbleScaleX = useMotionValue(1);
  const promptBubbleScaleY = useMotionValue(1);
  const promptBubbleX = useMotionValue(0);
  const promptBubbleY = useMotionValue(0);
  const butlerHeaderContainerRef = useRef<HTMLDivElement | null>(null);
  const promptBubbleRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showGlassesPrompt) {
      promptBubbleX.set(0);
      promptBubbleY.set(0);
    }
  }, [showGlassesPrompt, promptBubbleX, promptBubbleY]);

  const avatarHoldingTimerRef = useRef<number | null>(null);
  const avatarReactionClearTimerRef = useRef<number | null>(null);
  const headerHaloClearTimerRef = useRef<number | null>(null);
  const pendingHeaderMorphHaloRef = useRef(false);
  const avatarPointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const avatarReactionIndexRef = useRef(0);
  const avatarLongPressCompletedRef = useRef(false);

  const triggerHeaderButlerReaction = (
    kind: ButlerReactionKind,
    options?: {
      openGlassesPrompt?: boolean;
      playAudio?: boolean;
      durationMs?: number;
      decisionCueLabel?: string;
      isAutoDecision?: boolean;
    }
  ) => {
    const cfg = getButlerReactionConfig(kind);
    if (options?.playAudio !== false) {
      triggerHapticFeedback(cfg.haptic, !powerSavingMode);
      cfg.playAudio({ muted: powerSavingMode });
    }
    if (!powerSavingMode) {
      triggerSquashImpulse(avatarScaleX, avatarScaleY, 'y', 960);
    }
    setAvatarReaction({
      kind,
      nonce: Date.now(),
      decisionCueLabel: options?.decisionCueLabel,
      isAutoDecision: options?.isAutoDecision,
    });
    if (options?.openGlassesPrompt) {
      setShowGlassesPrompt(true);
    }
    if (avatarReactionClearTimerRef.current !== null) {
      window.clearTimeout(avatarReactionClearTimerRef.current);
    }
    avatarReactionClearTimerRef.current = window.setTimeout(() => {
      setAvatarReaction(null);
      avatarReactionClearTimerRef.current = null;
    }, options?.durationMs ?? 5200);
  };

  const clearAvatarTimers = () => {
    if (avatarHoldingTimerRef.current !== null) {
      window.clearTimeout(avatarHoldingTimerRef.current);
      avatarHoldingTimerRef.current = null;
    }
    setIsAvatarHolding(false);
    avatarPointerStartRef.current = null;
  };

  useEffect(() => {
    return () => {
      clearAvatarTimers();
      if (avatarReactionClearTimerRef.current !== null) {
        window.clearTimeout(avatarReactionClearTimerRef.current);
      }
      if (headerHaloClearTimerRef.current !== null) {
        window.clearTimeout(headerHaloClearTimerRef.current);
      }
    };
  }, []);

  const handleOpenArVision = () => {
    triggerHapticFeedback('verify', !powerSavingMode);
    playArHudActivateSound({ muted: powerSavingMode });
    setShowGlassesPrompt(false);
    setIsArVisionOpen(true);
  };

  const handleAvatarPointerDown = (e: React.PointerEvent) => {
    avatarPointerStartRef.current = { x: e.clientX, y: e.clientY };
    avatarLongPressCompletedRef.current = false;
    // 长按起始即通过 CSS d: path(...) 平滑收紧为小脾气/愤怒态，蓄满后舒展变形为开心态
    setIsAvatarHolding(true);
    triggerHapticFeedback('tap', !powerSavingMode);
    const HOLD_DURATION = 400;

    avatarHoldingTimerRef.current = window.setTimeout(() => {
      setIsAvatarHolding(false);
      avatarHoldingTimerRef.current = null;
      avatarLongPressCompletedRef.current = true;

      avatarReactionIndexRef.current += 1;
      const kind = pickWeightedButlerReaction(
        vacationPersona,
        avatarReaction?.kind ?? null,
        avatarReactionIndexRef.current * 17 + Date.now()
      );
      const semanticSpec = BUTLER_SEMANTIC_FEEDBACK[kind];
      pendingHeaderMorphHaloRef.current = true;

      triggerHeaderButlerReaction(kind, {
        openGlassesPrompt: true,
        playAudio: true,
        durationMs: 5500,
        decisionCueLabel: semanticSpec.cueBadge,
      });
    }, HOLD_DURATION);
  };

  const handleAvatarPointerMove = (e: React.PointerEvent) => {
    if (!avatarPointerStartRef.current) return;
    const dx = Math.abs(e.clientX - avatarPointerStartRef.current.x);
    const dy = Math.abs(e.clientY - avatarPointerStartRef.current.y);
    if (dx > 10 || dy > 10) {
      clearAvatarTimers();
    }
  };

  const handleAvatarPointerUp = () => {
    if (avatarHoldingTimerRef.current !== null) {
      setShowGlassesPrompt((prev) => !prev);
      if (!powerSavingMode) {
        triggerSquashImpulse(avatarScaleX, avatarScaleY, 'y', 560);
      }
      triggerHapticFeedback('tap', !powerSavingMode);
    }
    clearAvatarTimers();
    if (avatarLongPressCompletedRef.current) {
      window.setTimeout(() => {
        avatarLongPressCompletedRef.current = false;
      }, 0);
    }
  };

  const handleAvatarPointerCancel = () => {
    clearAvatarTimers();
    avatarLongPressCompletedRef.current = false;
  };

  const activeReactionConfig = useMemo(() => {
    if (!avatarReaction) return null;
    return (
      BUTLER_MODAL_REACTIONS.find((c) => c.id === avatarReaction.kind) ??
      BUTLER_MODAL_REACTIONS[0]
    );
  }, [avatarReaction]);

  const selectedQuickPreset = useMemo(
    () =>
      BUTLER_QUICK_SERVICES.find((q) => q.category === selectedCategory) ??
      BUTLER_QUICK_SERVICES[0],
    [selectedCategory]
  );

  // 发送 AI 对话
  const handleSendAiMessage = async (customPrompt?: string) => {
    const textToSend = (customPrompt || aiInputText).trim();
    if (!textToSend || isAiThinking) return;

    triggerHapticFeedback('tap', !powerSavingMode);
    const userMsg: ButlerAiChatMessage = {
      id: `usr-${Date.now()}`,
      sender: 'user',
      text: textToSend,
      createdAt: new Date().toISOString(),
    };

    setTypingMsgId(null);
    setAiMessages((prev) => [...prev, userMsg]);
    setAiInputText('');
    setIsAiThinking(true);

    let rememberedTravelContext = '';
    try {
      const rawContext = window.localStorage.getItem('yunqi_recent_travel_context_v1');
      if (rawContext) {
        const saved = JSON.parse(rawContext) as {
          destination?: string;
          preferredDate?: string;
          adults?: number;
          childAges?: number[];
          maxBudget?: number | null;
          theme?: string;
          scene?: string;
        };
        const summary = [
          saved.destination ? `目的地 ${saved.destination}` : '',
          saved.preferredDate ? `日期 ${saved.preferredDate}` : '',
          saved.adults ? `${saved.adults} 位成人` : '',
          saved.childAges?.length ? `儿童年龄 ${saved.childAges.join('、')} 岁` : '',
          saved.maxBudget ? `预算不高于 ¥${saved.maxBudget}` : '',
          saved.theme && saved.theme !== 'all' ? `主题 ${saved.theme}` : '',
          saved.scene && saved.scene !== 'all' ? `同行场景 ${saved.scene}` : '',
        ].filter(Boolean).join('；');
        if (summary) rememberedTravelContext = `\n\n最近一次搜索条件（本机记忆，仅在相关时沿用；库存和价格仍需重新核验）：${summary}`;
      }
    } catch {
      rememberedTravelContext = '';
    }

    const intent = activeCapFilter === 'all' ? undefined : activeCapFilter;

    try {
      const response = await fetchButlerAiAssistant(
        `${textToSend}${rememberedTravelContext}`,
        [...aiMessages, userMsg],
        {
          activeOrder: selectedOrder,
          allOrders: bookings,
          travelers,
          coupons,
          pointsBalance,
          vacationPersona,
          browsingHistory,
          catalogPackages: packages,
          weather: {
            condition: '晴好温润',
            tempMin: 14,
            tempMax: 22,
            regionLabel: selectedOrder?.destination || '度假区',
          },
        },
        intent
      );

      const analyzedEmotion = analyzeButlerHighOrderEmotion({
        emotion: response.emotion,
        emotionLabel: response.emotionLabel,
        capability: response.capability,
        userPromptText: textToSend,
        text: response.reply,
        actionCard: response.actionCard,
        recommendations: response.recommendations,
        vacationPersona,
      });

      const botMsg: ButlerAiChatMessage = {
        id: `bot-${Date.now()}`,
        sender: 'butler',
        text: response.reply,
        createdAt: new Date().toISOString(),
        capability: response.capability,
        capabilityLabel: response.capabilityLabel,
        emotion: analyzedEmotion.emotion,
        emotionLabel: analyzedEmotion.label,
        actionCard: response.actionCard,
        recommendations: response.recommendations,
        suggestedQuestions: response.suggestedQuestions,
      };

      if (!powerSavingMode) {
        setTypingMsgId(botMsg.id);
      }
      setAiMessages((prev) => [...prev, botMsg]);
      triggerHapticFeedback('save', !powerSavingMode);

      if (analyzedEmotion.isKeyDecisionMoment) {
        triggerHeaderButlerReaction(analyzedEmotion.reactionId, {
          playAudio:
            analyzedEmotion.reactionId === 'surprise' ||
            analyzedEmotion.reactionId === 'playful',
          durationMs: 4400,
          decisionCueLabel: analyzedEmotion.decisionCueLabel,
          isAutoDecision: true,
        });
      }
    } catch {
      onNotify('智能管家响应遇到网络延迟，请稍后重试', 'warning');
    } finally {
      setIsAiThinking(false);
    }
  };

  // 处理动作卡片执行
  const handleExecuteActionCard = (msgId: string, card: ButlerAiActionCard) => {
    triggerHapticFeedback('tap', !powerSavingMode);

    switch (card.type) {
      case 'verify_step': {
        if (card.orderId && card.stepId && onToggleStepVerified) {
          onToggleStepVerified(card.orderId, card.stepId);
          onNotify(`已成功完成「${card.stepTitle || '体验项目'}」核销！`);
          setAiMessages((prev) =>
            prev.map((m) =>
              m.id === msgId ? { ...m, actionExecuted: true } : m
            )
          );
          const burstKey = Date.now();
          setCelebratingAiMsgs((prev) => ({
            ...prev,
            [msgId]: { variant: 'completed', key: burstKey },
          }));
          window.setTimeout(() => {
            setCelebratingAiMsgs((prev) => {
              if (prev[msgId]?.key !== burstKey) return prev;
              const next = { ...prev };
              delete next[msgId];
              return next;
            });
          }, 1750);
        } else {
          onNotify('暂未找到可直接核销的节点参数', 'warning');
        }
        break;
      }
      case 'open_qr': {
        const ord = bookings.find((b) => b.id === card.orderId) || selectedOrder;
        if (ord && onOpenQrModal) {
          onClose();
          onOpenQrModal(ord);
          onNotify('已为您打开全包统一通行核销码');
        }
        break;
      }
      case 'view_package': {
        const pkg = packages.find((p) => p.id === card.packageId);
        if (pkg && onSelectPackage) {
          onClose();
          onSelectPackage(pkg);
        } else if (packages[0] && onSelectPackage) {
          onClose();
          onSelectPackage(packages[0]);
        }
        break;
      }
      case 'view_order': {
        if (card.orderId && onGoToItinerary) {
          onClose();
          onGoToItinerary(card.orderId);
        }
        break;
      }
      case 'open_invoice': {
        if (onOpenInvoiceModal) {
          onOpenInvoiceModal(card.orderId);
        }
        break;
      }
      case 'dispatch_service': {
        const created = onDispatchRequest({
          order: selectedOrder,
          category: (card.serviceCategory as ButlerServiceCategory) || 'shuttle',
          title: card.title,
          note: card.serviceNote || card.description,
        });
        onNotify('已为您成功生成专属管家跟进工单！');
        setActiveTicketId(created.id);
        setActiveTab('tickets');
        break;
      }
      default:
        break;
    }
  };

  // 执行 AI 解析后的语音直接控制指令
  const executeButlerVoiceCommand = (
    cmd: ButlerVoiceControlCommand,
    transcriptText: string,
    msgIdToMark?: string
  ): ButlerVoiceControlCommand => {
    if (!autoExecuteVoice || cmd.commandType === 'chat_only') {
      return { ...cmd, autoExecuted: false };
    }

    let executed = false;

    switch (cmd.commandType) {
      case 'switch_tab': {
        if (cmd.targetTab) {
          setActiveTab(cmd.targetTab);
          executed = true;
          onNotify(`声控已切换至「${cmd.targetTab === 'tickets' ? '工单' : cmd.targetTab === 'dispatch' ? '快捷派单' : '智能对话'}」`);
        }
        break;
      }
      case 'filter_capability': {
        setActiveTab('ai');
        if (cmd.capabilityFilter) {
          setActiveCapFilter(cmd.capabilityFilter);
          executed = true;
        }
        break;
      }
      case 'open_ar_vision': {
        setActiveTab('ai');
        if (voiceActionTimerRef.current !== null) {
          window.clearTimeout(voiceActionTimerRef.current);
        }
        voiceActionTimerRef.current = window.setTimeout(() => {
          handleOpenArVision();
        }, 650);
        executed = true;
        break;
      }
      case 'verify_step': {
        const targetOrder =
          bookings.find((b) => b.id === cmd.orderId) ?? selectedOrder;
        const targetStep =
          targetOrder?.steps.find((s) => s.id === cmd.stepId) ??
          targetOrder?.steps.find((s) => !s.verified);
        if (targetOrder && targetStep && onToggleStepVerified) {
          onToggleStepVerified(targetOrder.id, targetStep.id);
          onNotify(`声控已核销：「${targetStep.title}」`);
          executed = true;
          if (msgIdToMark) {
            const burstKey = Date.now();
            setCelebratingAiMsgs((prev) => ({
              ...prev,
              [msgIdToMark]: { variant: 'completed', key: burstKey },
            }));
            window.setTimeout(() => {
              setCelebratingAiMsgs((prev) => {
                if (prev[msgIdToMark]?.key !== burstKey) return prev;
                const next = { ...prev };
                delete next[msgIdToMark];
                return next;
              });
            }, 1750);
          }
        }
        break;
      }
      case 'dispatch_service': {
        const cat = (cmd.serviceCategory as ButlerServiceCategory) || 'consult';
        const created = onDispatchRequest({
          order: selectedOrder,
          pkg: contextPkg,
          stepId: activeStep?.id,
          category: cat,
          title: cmd.serviceTitle || '语音专属管家调度',
          note: cmd.serviceNote || transcriptText,
          scheduledTime: cmd.scheduledTime || undefined,
        });
        setActiveTicketId(created.id);
        onNotify(`声控已直接派单：${created.title}`);
        executed = true;
        break;
      }
      case 'reply_ticket': {
        const targetReq =
          butlerRequests.find((r) => r.id === activeTicketId) ??
          butlerRequests.find(
            (r) => r.status !== 'completed' && r.status !== 'cancelled'
          ) ??
          butlerRequests[0];
        const replyBody = (cmd.ticketReplyText || transcriptText).trim();
        if (targetReq && replyBody) {
          onReplyRequest(targetReq.id, replyBody);
          setActiveTicketId(targetReq.id);
          onNotify(`声控已向工单「${targetReq.title}」补充留言`);
          executed = true;
        }
        break;
      }
      case 'open_qr': {
        const ord =
          bookings.find((b) => b.id === cmd.orderId) ?? selectedOrder;
        if (ord && onOpenQrModal) {
          if (voiceActionTimerRef.current !== null) {
            window.clearTimeout(voiceActionTimerRef.current);
          }
          voiceActionTimerRef.current = window.setTimeout(() => {
            onClose();
            onOpenQrModal(ord);
          }, 950);
          onNotify('声控识别成功，即将为您打开统一核销码');
          executed = true;
        }
        break;
      }
      case 'open_invoice': {
        if (onOpenInvoiceModal) {
          if (voiceActionTimerRef.current !== null) {
            window.clearTimeout(voiceActionTimerRef.current);
          }
          voiceActionTimerRef.current = window.setTimeout(() => {
            onOpenInvoiceModal(cmd.orderId ?? selectedOrder?.id);
          }, 750);
          executed = true;
        }
        break;
      }
      case 'view_order': {
        const ordId = cmd.orderId ?? selectedOrder?.id;
        if (ordId && onGoToItinerary) {
          if (voiceActionTimerRef.current !== null) {
            window.clearTimeout(voiceActionTimerRef.current);
          }
          voiceActionTimerRef.current = window.setTimeout(() => {
            onClose();
            onGoToItinerary(ordId);
          }, 950);
          executed = true;
        }
        break;
      }
      case 'view_package': {
        const pkg =
          packages.find((p) => p.id === cmd.packageId) ?? packages[0];
        if (pkg && onSelectPackage) {
          if (voiceActionTimerRef.current !== null) {
            window.clearTimeout(voiceActionTimerRef.current);
          }
          voiceActionTimerRef.current = window.setTimeout(() => {
            onClose();
            onSelectPackage(pkg);
          }, 950);
          executed = true;
        }
        break;
      }
      default:
        break;
    }

    return { ...cmd, autoExecuted: executed };
  };

  // 处理麦克风语音音频与 AI 语气识别提交
  const handleSubmitVoicePayload = async (payload: CapturedVoicePayload) => {
    if (isVoiceProcessing || isAiThinking) return;
    setIsVoiceProcessing(true);
    setIsAiThinking(true);

    try {
      const response = await submitButlerVoiceCommand({
        audioBase64: payload.audioBase64,
        mimeType: payload.mimeType,
        transcript: payload.transcript,
        prosody: payload.prosody,
        activeTab,
        activeTicketId,
        activeTickets: butlerRequests.slice(0, 6).map((r) => ({
          id: r.id,
          title: r.title,
          category: r.category,
          status: r.status,
          destination: r.destination,
        })),
        history: aiMessages,
        context: {
          activeOrder: selectedOrder,
          allOrders: bookings,
          travelers,
          coupons,
          pointsBalance,
          vacationPersona,
          browsingHistory,
          catalogPackages: packages,
          weather: {
            condition: '晴好温润',
            tempMin: 14,
            tempMax: 22,
            regionLabel: selectedOrder?.destination || '度假区',
          },
        },
      });

      const userMsgId = `usr-voice-${Date.now()}`;
      const botMsgId = `bot-voice-${Date.now() + 1}`;
      const executedCmd = executeButlerVoiceCommand(
        response.controlCommand,
        response.transcript,
        botMsgId
      );

      const userMsg: ButlerAiChatMessage = {
        id: userMsgId,
        sender: 'user',
        text: response.transcript,
        createdAt: new Date().toISOString(),
        isVoiceInput: true,
        voiceDurationMs: payload.prosody.durationMs,
        voiceTone: response.toneAnalysis,
      };

      const analyzedEmotion = analyzeButlerHighOrderEmotion({
        emotion: response.emotion,
        emotionLabel: response.emotionLabel,
        capability: response.capability,
        userPromptText: response.transcript,
        text: response.reply,
        actionCard: response.actionCard,
        recommendations: response.recommendations,
        vacationPersona,
      });

      const botMsg: ButlerAiChatMessage = {
        id: botMsgId,
        sender: 'butler',
        text: response.reply,
        createdAt: new Date().toISOString(),
        capability: response.capability,
        capabilityLabel: response.capabilityLabel,
        emotion: analyzedEmotion.emotion,
        emotionLabel: analyzedEmotion.label,
        actionCard: response.actionCard,
        actionExecuted: Boolean(
          executedCmd.autoExecuted &&
            (executedCmd.commandType === 'verify_step' ||
              executedCmd.commandType === 'dispatch_service')
        ),
        recommendations: response.recommendations,
        suggestedQuestions: response.suggestedQuestions,
        voiceCommand: executedCmd,
      };

      setTypingMsgId(powerSavingMode ? null : botMsg.id);
      setAiMessages((prev) => [...prev, userMsg, botMsg]);
      setLatestVoiceTelemetry({
        tone: response.toneAnalysis,
        command: executedCmd,
        transcript: response.transcript,
      });

      const toneKind = response.toneAnalysis.tone;
      const reactionByTone: ButlerReactionKind =
        toneKind === 'urgent' || toneKind === 'anxious' || toneKind === 'dissatisfied'
          ? 'supercharge'
          : toneKind === 'playful'
          ? 'playful'
          : toneKind === 'excited'
          ? 'surprise'
          : toneKind === 'happy'
          ? personaProfile.preferredHappyMorphTarget
          : personaProfile.defaultHeaderReaction;

      triggerHeaderButlerReaction(reactionByTone, {
        playAudio: false,
        durationMs: 4400,
        decisionCueLabel: `感知语气：${response.toneAnalysis.toneLabel}`,
        isAutoDecision: true,
      });
      triggerHapticFeedback('save', !powerSavingMode);
    } finally {
      setIsVoiceProcessing(false);
      setIsAiThinking(false);
    }
  };

  const handleQuickVoiceExample = (promptText: string) => {
    void handleSubmitVoicePayload({
      transcript: promptText,
      prosody: {
        durationMs: 2100,
        rmsAvg: 0.24,
        rmsPeak: 0.48,
        activeSpeechRatio: 0.74,
        speakingRateHint: '快捷声控指令示例',
      },
    }).catch((err) => {
      onNotify(
        err instanceof Error ? err.message : '语音指令处理失败',
        'warning'
      );
    });
  };

  // 如果传入 initialAiPrompt，则自动触发
  useEffect(() => {
    if (initialAiPrompt && initialTab === 'ai') {
      void handleSendAiMessage(initialAiPrompt);
    }
  }, [initialAiPrompt]);

  // 同步外部指定工单 ID 并自动展开定位到对话流
  useEffect(() => {
    if (initialTicketId) {
      setActiveTicketId(initialTicketId);
    }
  }, [initialTicketId]);

  useEffect(() => {
    if (activeTab !== 'tickets' || !activeTicketId) return;
    const timer = window.setTimeout(() => {
      const cardEl = ticketArticleRefs.current[activeTicketId];
      cardEl?.scrollIntoView({
        behavior: powerSavingMode ? 'auto' : 'smooth',
        block: 'nearest',
      });
      const threadEl = ticketThreadRefs.current[activeTicketId];
      if (threadEl) {
        threadEl.scrollTo({
          top: threadEl.scrollHeight,
          behavior: powerSavingMode ? 'auto' : 'smooth',
        });
      }
    }, 170);
    return () => window.clearTimeout(timer);
  }, [activeTab, activeTicketId, powerSavingMode]);

  // 后台轻量化拉取在途订单实时气象（已缓存则跳过）
  useEffect(() => {
    if (powerSavingMode) return;
    const destinations = Array.from(
      new Set(activeBookings.map((b) => b.destination))
    );
    const pendingDests = destinations.filter(
      (dest) => !weatherForecastCache.has(dest)
    );
    if (pendingDests.length === 0) return;
    let mounted = true;
    const controller = new AbortController();
    Promise.all(
      pendingDests.map((dest) =>
        fetchDestinationForecast(dest, controller.signal)
      )
    ).then((results) => {
      if (mounted && results.some(Boolean)) {
        setWeatherCacheTick((n) => n + 1);
      }
    });
    return () => {
      mounted = false;
      controller.abort();
    };
  }, [activeBookings, powerSavingMode]);

  const modalPreviewItems = useMemo(() => {
    const candidates = resolveButlerStatusPreviewCandidates(
      bookings,
      butlerRequests
    );
    return candidates.filter((cand) => {
      if (dismissedPreviewKeys.includes(cand.key)) return false;
      if (
        cand.targetTab === 'tickets' &&
        activeTab === 'tickets' &&
        cand.ticketId &&
        activeTicketId === cand.ticketId
      ) {
        return false;
      }
      if (
        cand.kind === 'weather_alert' &&
        cand.targetTab === 'ai' &&
        activeTab === 'ai' &&
        aiMessages.some(
          (m) =>
            m.id !== 'welcome' &&
            m.text.includes(cand.destination) &&
            /(气象|预警|替代|调整)/.test(m.text)
        )
      ) {
        return false;
      }
      return true;
    });
  }, [
    bookings,
    butlerRequests,
    weatherCacheTick,
    dismissedPreviewKeys,
    activeTab,
    activeTicketId,
    aiMessages,
  ]);

  const handleJumpFromPreview = (item: ButlerStatusPreviewItem) => {
    if (item.orderId) {
      setSelectedOrderId(item.orderId);
    }
    if (item.targetTab === 'tickets' && item.ticketId) {
      setActiveTicketId(item.ticketId);
      setActiveTab('tickets');
      return;
    }
    if (item.targetTab === 'ai') {
      setActiveTab('ai');
      if (item.aiPrompt) {
        void handleSendAiMessage(item.aiPrompt);
      }
    }
  };

  const handleSubmitDispatch = (e: React.FormEvent) => {
    e.preventDefault();
    const noteText = customNote.trim() || selectedQuickPreset.defaultNote;
    if (!noteText) {
      onNotify('请填写您的管家服务需求', 'warning');
      return;
    }
    const created = onDispatchRequest({
      order: selectedOrder,
      pkg: contextPkg,
      stepId: activeStep?.id,
      category: selectedCategory,
      title: selectedQuickPreset.defaultTitle,
      note: noteText,
      scheduledTime: scheduledTime.trim() || undefined,
    });
    setCustomNote('');
    setActiveTicketId(created.id);
    setActiveTab('tickets');
  };

  const handleQuickOneTap = (
    item: (typeof BUTLER_QUICK_SERVICES)[number]
  ) => {
    setSelectedCategory(item.category);
    const contextualNote =
      item.category === 'dining' && travelerPreferenceSummary.length > 0
        ? `${item.defaultNote}（出行人备注：${travelerPreferenceSummary.join('；')}）`
        : activeStep
        ? `${item.defaultNote}（关联节点：${activeStep.day} ${activeStep.time} ${activeStep.title}）`
        : item.defaultNote;

    const created = onDispatchRequest({
      order: selectedOrder,
      pkg: contextPkg,
      stepId: activeStep?.id,
      category: item.category,
      title: item.defaultTitle,
      note: contextualNote,
      scheduledTime: scheduledTime.trim() || undefined,
    });
    setActiveTicketId(created.id);
    setActiveTab('tickets');
  };

  const handleSendReply = (reqId: string) => {
    const text = (replyDraftById[reqId] ?? '').trim();
    if (!text) {
      onNotify('请输入回复或补充需求内容', 'warning');
      return;
    }
    onReplyRequest(reqId, text);
    setReplyDraftById((prev) => ({ ...prev, [reqId]: '' }));
  };

  return (
    <MotionSheet
      onClose={onClose}
      ariaLabel="专属度假智能管家服务台"
      powerSavingMode={powerSavingMode}
      sheetClassName="bg-[var(--bg)] text-[var(--tx)] w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] h-[92vh] max-h-[92vh] rounded-t-3xl overflow-hidden flex flex-col shadow-2xl border-t border-[var(--line)]"
    >
      {/* 管家名片头 */}
      <div
        ref={butlerHeaderContainerRef}
        data-theme={butler.theme}
        className="relative z-30 px-5 pt-5 pb-4 bg-[var(--card)] border-b border-[var(--line)] space-y-4 shrink-0"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0 relative">
            {/* 智能管家头像区：荧光呼吸光圈 + 长按表情彩蛋 + 科技感 AR 目镜 */}
            <div className="relative group/avatar shrink-0 z-40">
              {/* 缓慢呼吸式的荧光光圈 (当有待办任务时，如工单待办或未核销行程节点) */}
              {hasPendingTasks && (
                <>
                  {!powerSavingMode ? (
                    <>
                      {/* 外层舒缓呼吸荧光光晕 */}
                      <motion.span
                        aria-hidden="true"
                        className="pointer-events-none absolute -inset-1.5 rounded-2xl border-2 border-teal-400/80 dark:border-teal-300/85 shadow-[0_0_18px_rgba(45,212,191,0.7),0_0_36px_rgba(14,165,233,0.4)]"
                        animate={{
                          scale: [1, 1.18, 1],
                          opacity: [0.35, 0.9, 0.35],
                        }}
                        transition={{
                          duration: 2.8,
                          repeat: Infinity,
                          ease: 'easeInOut',
                        }}
                      />
                      {/* 内层微光反向呼吸环 */}
                      <motion.span
                        aria-hidden="true"
                        className="pointer-events-none absolute -inset-0.5 rounded-2xl border border-cyan-300/60 shadow-[0_0_10px_rgba(34,211,238,0.5)]"
                        animate={{
                          scale: [1.08, 1, 1.08],
                          opacity: [0.65, 0.25, 0.65],
                        }}
                        transition={{
                          duration: 2.8,
                          repeat: Infinity,
                          ease: 'easeInOut',
                        }}
                      />
                    </>
                  ) : (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-1 rounded-2xl border-2 border-teal-400/80 shadow-[0_0_12px_rgba(45,212,191,0.5)] opacity-80"
                    />
                  )}
                  {/* 待办任务角标 */}
                  <span
                    title={`当前有 ${pendingTotalTasksCount} 项待处理管家任务与待核销行程`}
                    className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-gradient-to-r from-teal-500 to-cyan-500 text-white font-black text-[9px] flex items-center justify-center border-2 border-[var(--card)] shadow-[0_0_8px_rgba(45,212,191,0.85)] z-20 tabular-nums animate-pulse"
                  >
                    {pendingTotalTasksCount}
                  </span>
                </>
              )}

              {/* 语义反馈层：长按变形动画结束时额外触发一次背景光晕缩放反馈 */}
              {!powerSavingMode && headerHaloSettlePulse && (
                <motion.span
                  key={`header-semantic-halo-${headerHaloSettlePulse.key}`}
                  aria-hidden="true"
                  initial={{ scale: 0.94, opacity: 0.58 }}
                  animate={{
                    scale: [0.94, headerHaloSettlePulse.scalePeak, 1.04],
                    opacity: [0.58, 0.22, 0],
                  }}
                  transition={{ duration: 0.66, ease: APPLE_EASE }}
                  className="pointer-events-none absolute -inset-2 rounded-[20px] z-0"
                  style={{
                    background: `radial-gradient(circle, ${headerHaloSettlePulse.color} 0%, transparent 72%)`,
                    boxShadow: `0 0 18px ${headerHaloSettlePulse.color}`,
                  }}
                />
              )}

              {/* 管家头像本体（支持长按盲盒表情彩蛋、Bouncy 挤压回弹与眼镜 AR 隐藏热区） */}
              <motion.div
                role="button"
                tabIndex={0}
                onPointerDown={handleAvatarPointerDown}
                onPointerMove={handleAvatarPointerMove}
                onPointerUp={handleAvatarPointerUp}
                onPointerCancel={handleAvatarPointerCancel}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setShowGlassesPrompt((prev) => !prev);
                  }
                }}
                aria-label="专属智能管家头像（长按解锁盲盒表情，轻触或点击眼镜开启 AR 实景）"
                title="长按解锁盲盒表情 · 点击眼镜直达 AR 视界"
                className="group touch-none relative z-20 w-11 h-11 rounded-2xl text-white flex items-center justify-center shrink-0 shadow-xs select-none cursor-pointer active:scale-95 transition-transform"
                style={(() => {
                  const holdCfg = isAvatarHolding
                    ? getButlerReactionConfig('pouty')
                    : null;
                  const visualCfg = holdCfg ?? activeReactionConfig;
                  return {
                    scaleX: avatarScaleX,
                    scaleY: avatarScaleY,
                    background: visualCfg
                      ? visualCfg.bgGradient
                      : 'linear-gradient(135deg, var(--pri-d) 0%, var(--pri) 100%)',
                    boxShadow: visualCfg
                      ? `0 0 16px ${visualCfg.shadowColor}`
                      : undefined,
                    transition: powerSavingMode
                      ? undefined
                      : 'box-shadow 480ms cubic-bezier(0.22, 1, 0.36, 1)',
                  };
                })()}
              >
                {/* 长按蓄力框（GPU pathLength 驱动，零 setState 轮询） */}
                {isAvatarHolding && (
                  <svg
                    viewBox="0 0 48 48"
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-1 w-[52px] h-[52px] -rotate-90 z-20"
                  >
                    <circle
                      cx="24"
                      cy="24"
                      r="21"
                      fill="none"
                      stroke="rgba(255,255,255,0.3)"
                      strokeWidth="2.5"
                    />
                    <motion.circle
                      cx="24"
                      cy="24"
                      r="21"
                      fill="none"
                      stroke="#fde047"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.4, ease: 'linear' }}
                    />
                  </svg>
                )}

                {/* 表情外圈光环与粒子外溢动效（蓄力愤怒态 + 全部 7 种表情均触发并按 nonce 重播） */}
                {(isAvatarHolding || (avatarReaction && activeReactionConfig)) &&
                  !powerSavingMode &&
                  (() => {
                    const auraKind = isAvatarHolding
                      ? 'pouty'
                      : avatarReaction!.kind;
                    const auraCfg = getButlerReactionConfig(auraKind);
                    const auraKey = isAvatarHolding
                      ? 'modal-aura-holding-pouty'
                      : `modal-aura-${avatarReaction!.kind}-${avatarReaction!.nonce}`;
                    return (
                      <motion.span
                        key={auraKey}
                        aria-hidden="true"
                        initial={{ scale: 0.9, opacity: 0.65 }}
                        animate={{
                          scale: [0.96, 1.24, 0.98],
                          opacity: [0.55, 0.16, 0.45],
                        }}
                        transition={{
                          duration: 1.5,
                          repeat: Infinity,
                          ease: 'easeInOut',
                        }}
                        className="pointer-events-none absolute -inset-1.5 rounded-2xl z-0"
                        style={{
                          border: `2px solid ${auraCfg.accentColor}`,
                          boxShadow: `0 0 14px ${auraCfg.shadowColor}`,
                        }}
                      />
                    );
                  })()}

                {(isAvatarHolding || avatarReaction) && (
                  <ButlerReactionOverlayParticles
                    key={
                      isAvatarHolding
                        ? 'modal-particles-holding-pouty'
                        : `modal-particles-${avatarReaction!.kind}-${avatarReaction!.nonce}`
                    }
                    reactionId={
                      isAvatarHolding ? 'pouty' : avatarReaction!.kind
                    }
                    compact
                    powerSavingMode={powerSavingMode}
                  />
                )}

                {/* 始终挂载 ButlerReactionFaceSvg 以保持 SVG 路径节点持久，实现长按愤怒→开心 CSS d: path(...) 平滑插值变形 */}
                {(() => {
                  const headerReactionId: ButlerReactionKind = isAvatarHolding
                    ? 'pouty'
                    : avatarReaction?.kind ?? personaProfile.defaultHeaderReaction;
                  const headerReactionCfg =
                    getButlerReactionConfig(headerReactionId);
                  return (
                    <ButlerReactionFaceSvg
                      reactionId={headerReactionId}
                      accentColor={headerReactionCfg.accentColor}
                      powerSavingMode={powerSavingMode}
                      morphSpeed={
                        powerSavingMode
                          ? 'none'
                          : isAvatarHolding
                          ? 'hold'
                          : 'normal'
                      }
                      semanticMorphEnabled
                      onMorphComplete={(_completedKind, semantic) => {
                        if (powerSavingMode || isAvatarHolding) return;
                        if (!pendingHeaderMorphHaloRef.current) return;
                        pendingHeaderMorphHaloRef.current = false;
                        const pulseKey = Date.now();
                        setHeaderHaloSettlePulse({
                          key: pulseKey,
                          color: semantic.haloColor,
                          scalePeak: semantic.haloScalePeak,
                        });
                        if (headerHaloClearTimerRef.current !== null) {
                          window.clearTimeout(headerHaloClearTimerRef.current);
                        }
                        headerHaloClearTimerRef.current = window.setTimeout(() => {
                          setHeaderHaloSettlePulse((prev) =>
                            prev?.key === pulseKey ? null : prev
                          );
                          headerHaloClearTimerRef.current = null;
                        }, 700);
                      }}
                      className="w-6 h-6 relative z-10"
                      variant="header"
                    />
                  );
                })()}

                {/* 隐藏热区：管家眉眼 AR 护目镜（以 24px SVG 眉眼中心相对头像中轴定位，不阻断中央长按蓄力动效，轻触直达 AR 空间实景） */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (avatarLongPressCompletedRef.current) {
                      avatarLongPressCompletedRef.current = false;
                      return;
                    }
                    handleOpenArVision();
                  }}
                  aria-label="点击管家 AR 护目镜开启全景导览"
                  title="短按眼镜直达 AR 空间视界 · 长按触发盲盒表情"
                  className={`touch-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-[calc(50%+1px)] w-[22px] h-[11px] rounded-full flex items-center justify-center transition-all cursor-pointer z-30 ${
                    showGlassesPrompt || avatarReaction
                      ? 'bg-cyan-300/35 text-amber-200 ring-1 ring-cyan-200/75 opacity-100 scale-105'
                      : 'opacity-0 group-hover:opacity-95 focus:opacity-100 bg-black/25 text-cyan-200'
                  }`}
                >
                  <Glasses className="w-3 h-3" />
                </button>

                {/* 底部在线状态绿点 */}
                <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-[var(--card)] flex items-center justify-center">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                </span>
              </motion.div>

              {/* 头像彩蛋 / AR 目镜唤醒提示浮层（直接锚定在 44px 头像框下沿 4px 处，避免标题换行拉伸导致间距偏移） */}
              <AnimatePresence>
                {showGlassesPrompt && (
                  <motion.div
                    ref={promptBubbleRef}
                    key="avatar-glasses-prompt"
                    drag={!powerSavingMode}
                    dragElastic={0.34}
                    dragTransition={{ bounceStiffness: 430, bounceDamping: 14 }}
                    onDragEnd={(_, info) => {
                      if (powerSavingMode) return;
                      const speed = Math.hypot(info.velocity.x, info.velocity.y);
                      if (speed > 120) {
                        const axis =
                          Math.abs(info.velocity.x) >= Math.abs(info.velocity.y)
                            ? 'x'
                            : 'y';
                        triggerSquashImpulse(
                          promptBubbleScaleX,
                          promptBubbleScaleY,
                          axis,
                          Math.max(420, speed)
                        );
                        triggerHapticFeedback('tap', !powerSavingMode);
                      }

                      const bubbleEl = promptBubbleRef.current;
                      const parentEl =
                        butlerHeaderContainerRef.current ??
                        bubbleEl?.closest('[role="dialog"]');
                      if (!bubbleEl || !parentEl) return;

                      const vw =
                        typeof window !== 'undefined' ? window.innerWidth : 390;
                      const vh =
                        typeof window !== 'undefined' ? window.innerHeight : 760;
                      const parentRect = parentEl.getBoundingClientRect();
                      const bubbleRect = bubbleEl.getBoundingClientRect();

                      const minLeft = Math.max(8, parentRect.left + 8);
                      const maxRight = Math.min(vw - 8, parentRect.right - 8);
                      const parentMidX = (minLeft + maxRight) / 2;

                      let deltaX = 0;
                      if (bubbleRect.left < minLeft) {
                        deltaX = minLeft - bubbleRect.left;
                      } else if (bubbleRect.right > maxRight) {
                        deltaX = maxRight - bubbleRect.right;
                      } else if (Math.abs(info.velocity.x) > 320) {
                        const lockLeft =
                          info.velocity.x < 0 ||
                          bubbleRect.left + bubbleRect.width / 2 < parentMidX;
                        deltaX = lockLeft
                          ? minLeft - bubbleRect.left
                          : maxRight - bubbleRect.right;
                      }

                      const minTop = Math.max(8, parentRect.top + 8);
                      const maxBottom = Math.min(vh - 16, vh - 16);
                      let deltaY = 0;
                      if (bubbleRect.top < minTop) {
                        deltaY = minTop - bubbleRect.top;
                      } else if (bubbleRect.bottom > maxBottom) {
                        deltaY = maxBottom - bubbleRect.bottom;
                      }

                      if (deltaX !== 0 || deltaY !== 0) {
                        animate(
                          promptBubbleX,
                          promptBubbleX.get() + deltaX,
                          APPLE_SPRING_BOUNCY
                        );
                        animate(
                          promptBubbleY,
                          promptBubbleY.get() + deltaY,
                          APPLE_SPRING_BOUNCY
                        );
                      }
                    }}
                    style={{
                      x: promptBubbleX,
                      y: promptBubbleY,
                      scaleX: promptBubbleScaleX,
                      scaleY: promptBubbleScaleY,
                    }}
                    initial={
                      powerSavingMode
                        ? { opacity: 0 }
                        : { opacity: 0, y: 6, scale: 0.88 }
                    }
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={
                      powerSavingMode
                        ? { opacity: 0, transition: { duration: 0.1 } }
                        : { opacity: 0, y: 3, scale: 0.92, transition: { duration: 0.14 } }
                    }
                    transition={
                      powerSavingMode ? { duration: 0.12 } : APPLE_SPRING_BOUNCY
                    }
                    className={`touch-none overflow-hidden absolute top-[calc(100%+4px)] left-0 z-50 w-[228px] rounded-2xl rounded-tl-sm border border-white/45 dark:border-white/15 shadow-xl p-2.5 space-y-1.5 text-left cursor-grab active:cursor-grabbing ${
                      powerSavingMode
                        ? 'bg-[var(--card)]/94'
                        : 'bg-[var(--card)]/80 dark:bg-[#16171a]/84 backdrop-blur-xl'
                    }`}
                  >
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[var(--card)]/65 via-[var(--card)]/20 to-transparent z-0"
                    />
                    <div className="relative z-10 flex items-start justify-between gap-1.5">
                      <span
                        className={`inline-flex items-center px-1.5 py-0.5 rounded-md text-[9.5px] font-extrabold border ${
                          activeReactionConfig
                            ? activeReactionConfig.badgeClass
                            : 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-400/40'
                        }`}
                      >
                        {activeReactionConfig
                          ? activeReactionConfig.badge
                          : vacationPersona
                          ? `🎭 ${personaProfile.toneBadge}`
                          : '🕶️ 全息目镜待命中'}
                      </span>
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => setShowGlassesPrompt(false)}
                        aria-label="关闭彩蛋提示"
                        className="w-5 h-5 rounded-full text-[var(--tx3)] hover:text-[var(--tx)] flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="relative z-10 space-y-1">
                      <div className="text-[11.5px] font-extrabold text-[var(--tx)] leading-snug">
                        {activeReactionConfig
                          ? activeReactionConfig.modalSpeechText
                          : '轻触我的眼镜，带你透视度假全景！'}
                      </div>
                      <p className="text-[10px] text-[var(--tx2)] leading-snug">
                        {activeReactionConfig
                          ? activeReactionConfig.modalSubText
                          : vacationPersona
                          ? `已适配「${vacationPersona.personaName}」人格频率，继续长按可按性格权重解锁专属盲盒表情~`
                          : '继续长按头像还可解锁 7 种随机盲盒情绪与专属音效~'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={handleOpenArVision}
                      className="relative z-10 w-full min-h-[32px] mt-0.5 px-2.5 py-1 rounded-xl bg-gradient-to-r from-[var(--pri-d)] to-cyan-600 text-white text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <Glasses className="w-3.5 h-3.5 shrink-0" />
                      <span>戴上 AR 目镜看实景</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <div className="min-w-0 relative z-20">
              <div className="flex items-center gap-2 min-w-0 flex-wrap">
                <h2 className="text-[18px] font-bold tracking-tight text-[var(--tx)] truncate">
                  智能管家 · {butler.name}
                </h2>
                {avatarReaction && activeReactionConfig ? (
                  <motion.span
                    key={avatarReaction.nonce}
                    initial={powerSavingMode ? false : { opacity: 0, scale: 0.88 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className={`px-1.5 py-0.5 rounded-md text-[9.5px] font-extrabold shrink-0 border ${activeReactionConfig.badgeClass}`}
                  >
                    {avatarReaction.decisionCueLabel || activeReactionConfig.badge}
                  </motion.span>
                ) : vacationPersona ? (
                  <span
                    title={`当前已根据您的度假人格「${vacationPersona.personaName}」自适应管家语气与表情权重`}
                    className={`px-1.5 py-0.5 rounded-md text-[9.5px] font-extrabold shrink-0 border ${
                      EMOTION_THEME_META[personaProfile.welcomeEmotion].chipClass
                    }`}
                  >
                    {personaProfile.toneBadge} · {vacationPersona.personaTag}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleOpenArVision}
              aria-label="进入 AR 空间实景导览"
              className="min-h-[36px] px-2.5 py-1 rounded-full border border-[var(--line)] bg-[var(--bg)] text-[11px] font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)] hover:border-[var(--pri)]/50 inline-flex items-center gap-1 cursor-pointer transition-colors shrink-0 whitespace-nowrap"
            >
              <Eye className="w-3.5 h-3.5 shrink-0" />
              <span>AR 实景</span>
            </button>
            <button
              type="button"
              onClick={() => {
                triggerHapticFeedback('tap', !powerSavingMode);
                setVoiceDockOpen((prev) => !prev);
              }}
              aria-pressed={voiceDockOpen}
              aria-label="打开麦克风声控与语气识别"
              className={`min-h-[36px] px-2.5 py-1 rounded-full border text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 whitespace-nowrap ${
                voiceDockOpen || isVoiceProcessing
                  ? 'bg-[var(--acc)] text-white border-[var(--acc)] shadow-xs'
                  : 'bg-[var(--bg)] border-[var(--line)] text-[var(--tx2)] hover:text-[var(--tx)]'
              }`}
            >
              <Mic className="w-3.5 h-3.5 shrink-0" />
              <span>声控</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭专属管家服务台"
              className="w-9 h-9 rounded-full bg-[var(--bg)] border border-[var(--line)] flex items-center justify-center text-[var(--tx2)] cursor-pointer shrink-0 hover:text-[var(--tx)] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 关联行程选择器 */}
        {(bookings.length > 0 || contextPkg) && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {contextPkg && (
              <button
                type="button"
                onClick={() => setSelectedOrderId(null)}
                className={`min-h-[30px] px-2.5 py-0.5 rounded-xl text-[10.5px] font-bold whitespace-nowrap shrink-0 border cursor-pointer transition-colors ${
                  !selectedOrderId
                    ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)]'
                    : 'bg-[var(--bg)] text-[var(--tx2)] border-[var(--line)]'
                }`}
              >
                行前咨询 · {contextPkg.destination}
              </button>
            )}
            {bookings.slice(0, 5).map((ord) => {
              const isSel = selectedOrderId === ord.id;
              return (
                <button
                  key={ord.id}
                  type="button"
                  onClick={() => setSelectedOrderId(ord.id)}
                  className={`min-h-[30px] px-2.5 py-0.5 rounded-xl text-[10.5px] font-bold whitespace-nowrap shrink-0 border cursor-pointer transition-colors tabular-nums ${
                    isSel
                      ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)]'
                      : 'bg-[var(--bg)] text-[var(--tx2)] border-[var(--line)]'
                  }`}
                >
                  {ord.destination} · {ord.checkInDate.slice(5)}
                </button>
              );
            })}
          </div>
        )}

        {/* 模式分段切换：智能 AI 对话 / 快捷派单 / 服务工单 */}
        <div
          role="tablist"
          aria-label="管家服务功能切换"
          className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--bg)] border border-[var(--line)]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'ai'}
            onClick={() => {
              triggerHapticFeedback('tap', !powerSavingMode);
              setActiveTab('ai');
            }}
            className={`relative min-h-[36px] rounded-lg text-xs font-extrabold cursor-pointer transition-colors inline-flex items-center justify-center gap-1 whitespace-nowrap ${
              activeTab === 'ai'
                ? 'text-[var(--pri-d)] dark:text-[var(--pri)]'
                : 'text-[var(--tx2)]'
            }`}
          >
            {activeTab === 'ai' && (
              <SegmentedSlidePill
                layoutId="butler-mode-pill"
                className="bg-[var(--card)] shadow-2xs"
              />
            )}
            <Sparkles className="relative z-10 w-3.5 h-3.5 text-[var(--acc)] shrink-0" />
            <span className="relative z-10">智能对话</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'dispatch'}
            onClick={() => {
              triggerHapticFeedback('tap', !powerSavingMode);
              setActiveTab('dispatch');
            }}
            className={`relative min-h-[36px] rounded-lg text-xs font-extrabold cursor-pointer transition-colors inline-flex items-center justify-center gap-1 whitespace-nowrap ${
              activeTab === 'dispatch'
                ? 'text-[var(--pri-d)] dark:text-[var(--pri)]'
                : 'text-[var(--tx2)]'
            }`}
          >
            {activeTab === 'dispatch' && (
              <SegmentedSlidePill
                layoutId="butler-mode-pill"
                className="bg-[var(--card)] shadow-2xs"
              />
            )}
            <Bot className="relative z-10 w-3.5 h-3.5 shrink-0" />
            <span className="relative z-10">快捷派单</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'tickets'}
            onClick={() => {
              triggerHapticFeedback('tap', !powerSavingMode);
              setActiveTab('tickets');
            }}
            className={`relative min-h-[36px] rounded-lg text-xs font-extrabold cursor-pointer transition-colors inline-flex items-center justify-center gap-1 whitespace-nowrap tabular-nums ${
              activeTab === 'tickets'
                ? 'text-[var(--pri-d)] dark:text-[var(--pri)]'
                : 'text-[var(--tx2)]'
            }`}
          >
            {activeTab === 'tickets' && (
              <SegmentedSlidePill
                layoutId="butler-mode-pill"
                className="bg-[var(--card)] shadow-2xs"
              />
            )}
            <ClipboardList className="relative z-10 w-3.5 h-3.5 shrink-0" />
            <span className="relative z-10">
              工单 {activeRequestsCount > 0 ? `(${activeRequestsCount})` : ''}
            </span>
          </button>
        </div>
      </div>

      {/* 主内容区 */}
      <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
        {/* 跨分页常驻麦克风声控与 AI 用户语气识别面板 */}
        <ButlerVoiceControlDock
          isOpen={voiceDockOpen}
          isProcessing={isVoiceProcessing}
          autoExecute={autoExecuteVoice}
          onToggleAutoExecute={() => setAutoExecuteVoice((v) => !v)}
          latestTone={latestVoiceTelemetry?.tone ?? null}
          latestCommand={latestVoiceTelemetry?.command ?? null}
          latestTranscript={latestVoiceTelemetry?.transcript}
          powerSavingMode={powerSavingMode}
          recordingSignal={voiceRecordingSignal}
          onSubmitVoicePayload={handleSubmitVoicePayload}
          onQuickVoicePrompt={handleQuickVoiceExample}
          onClearToneBanner={() => setLatestVoiceTelemetry(null)}
          onCloseDock={() => setVoiceDockOpen(false)}
          onNotify={onNotify}
        />
        {/* ===================== TAB 1: 智能管家 AI 对话 (推荐/查询/处理/建议) ===================== */}
        {activeTab === 'ai' && (
          <div className="flex-1 flex flex-col h-full min-h-0">
            {/* 顶部四大 AI 能力快捷分类导航 */}
            <div className="px-4 pt-3 pb-3 bg-[var(--card)] border-b border-[var(--line2)] space-y-3 shrink-0">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--tx)]">
                <Wand2 className="w-3.5 h-3.5 text-[var(--acc)]" />
                <span>管家核心 AI 赋能</span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {CAPABILITY_PILL_CONFIG.map((cap) => {
                  const Icon = cap.icon;
                  const isSel = activeCapFilter === cap.key;
                  return (
                    <button
                      key={cap.key}
                      type="button"
                      onClick={() => {
                        triggerHapticFeedback('tap', !powerSavingMode);
                        setActiveCapFilter((curr) =>
                          curr === cap.key ? 'all' : cap.key
                        );
                      }}
                      className={`min-h-[42px] px-1.5 py-1 rounded-xl border flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-all ${
                        isSel
                          ? 'bg-[var(--pri-xl)] border-[var(--pri)] text-[var(--pri-d)] dark:text-[var(--pri)] shadow-xs scale-[1.02]'
                          : 'bg-[var(--bg)] border-[var(--line)] text-[var(--tx2)] hover:text-[var(--tx)]'
                      }`}
                    >
                      <div className="flex items-center gap-1">
                        <Icon className="w-3.5 h-3.5" />
                        <span className="text-[11px] font-extrabold">
                          {cap.label}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* 针对当前选中能力的智能快捷提问标签 */}
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pt-0.5">
                {(activeCapFilter === 'all'
                  ? vacationPersona
                    ? [...personaProfile.welcomeQuickPrompts, '我的积分与优惠券']
                    : [
                        '出示我的核销通行码',
                        '待核销体验项目',
                        '推荐当季避世套餐',
                        '今日天气与穿衣指南',
                        '我的积分与优惠券',
                      ]
                  : CAPABILITY_PILL_CONFIG.find(
                      (c) => c.key === activeCapFilter
                    )?.quickPrompts ?? []
                ).map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void handleSendAiMessage(prompt)}
                    className="min-h-[26px] px-2 py-0.5 rounded-full bg-[var(--bg)] border border-[var(--line2)] text-[10.5px] font-bold text-[var(--tx2)] hover:text-[var(--pri-d)] dark:hover:text-[var(--pri)] whitespace-nowrap shrink-0 cursor-pointer active:scale-95 transition-transform"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>

            {/* 对话消息滚动流 */}
            <div
              ref={chatScrollRef}
              className="flex-1 overflow-y-auto overscroll-contain px-4 pt-5 pb-4 space-y-4 min-h-0"
            >
              <AnimatePresence>
                {aiMessages.map((msg, msgIdx) => {
                  const isCurrentlyTyping =
                    msg.sender === 'butler' &&
                    msg.id === typingMsgId &&
                    !powerSavingMode;

                  const isLatestButlerMsg =
                    msg.sender === 'butler' &&
                    msgIdx === aiMessages.length - 1;

                  const prevUserAiMsg =
                    msgIdx > 0 && aiMessages[msgIdx - 1]?.sender === 'user'
                      ? aiMessages[msgIdx - 1].text
                      : undefined;

                  const resolvedAiEmotion =
                    msg.sender === 'butler'
                      ? resolveButlerEmotion({
                          emotion: msg.emotion,
                          emotionLabel: msg.emotionLabel,
                          capability: msg.capability,
                          userPromptText: prevUserAiMsg,
                          text: msg.text,
                          actionCard: msg.actionCard,
                          recommendations: msg.recommendations,
                          vacationPersona,
                        })
                      : null;

                  const aiBubbleGlowMeta = resolvedAiEmotion
                    ? EMOTION_THEME_META[resolvedAiEmotion.emotion]
                    : EMOTION_THEME_META.warm;
                  const isRunningAiBubble =
                    !powerSavingMode && (isCurrentlyTyping || isLatestButlerMsg);

                  return (
                    <motion.div
                      key={msg.id}
                      layout={powerSavingMode ? false : 'position'}
                      initial={
                        powerSavingMode
                          ? false
                          : msg.sender === 'user'
                          ? { opacity: 0, y: 14, scale: 0.94 }
                          : { opacity: 0, y: 16, scale: 0.96 }
                      }
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={
                        msg.sender === 'user'
                          ? APPLE_SPRING_SNAPPY
                          : {
                              ...APPLE_SPRING_GENTLE,
                              delay: msgIdx === 0 ? 0.04 : 0,
                              opacity: { duration: 0.34, ease: 'easeOut' },
                            }
                      }
                      style={{
                        transformOrigin:
                          msg.sender === 'user' ? 'bottom right' : 'bottom left',
                      }}
                      className={`flex flex-col ${
                        msg.sender === 'user' ? 'items-end' : 'items-start'
                      }`}
                    >
                      {msg.sender === 'user' ? (
                        <div className="max-w-[86%] flex flex-col items-end gap-1">
                          {msg.isVoiceInput && msg.voiceTone && (
                            <div className="flex items-center gap-1 flex-wrap justify-end">
                              <UserVoiceToneBadge
                                analysis={msg.voiceTone}
                                compact
                              />
                            </div>
                          )}
                          <div className="w-full rounded-2xl rounded-tr-xs px-3.5 py-2.5 bg-[var(--pri-d)] text-white dark:bg-[var(--pri)] dark:text-[#0b0c0e] text-xs leading-relaxed shadow-xs">
                            {msg.isVoiceInput && (
                              <div className="flex items-center gap-1 text-[10px] font-bold opacity-85 mb-0.5">
                                <Mic className="w-3 h-3 shrink-0" />
                                <span>
                                  语音指令
                                  {msg.voiceDurationMs
                                    ? ` · ${(msg.voiceDurationMs / 1000).toFixed(1)}s`
                                    : ''}
                                </span>
                              </div>
                            )}
                            <p className="whitespace-pre-wrap">{msg.text}</p>
                            <div className="text-[9.5px] opacity-75 text-right mt-1 tabular-nums">
                              {formatTimeShort(msg.createdAt)}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start gap-2.5 max-w-[97%]">
                          {/* AI 情感拟人头像（高阶情绪解析映射至 ButlerReactionConfig SVG 动效库） */}
                          {resolvedAiEmotion && (
                            <div className="pt-0.5 shrink-0 relative z-30">
                              <ButlerEmotionAvatar
                                emotion={resolvedAiEmotion.emotion}
                                emotionLabel={resolvedAiEmotion.label}
                                reactionId={resolvedAiEmotion.reactionId}
                                preferredHappyReaction={
                                  personaProfile.preferredHappyMorphTarget
                                }
                                isKeyDecisionMoment={resolvedAiEmotion.isKeyDecisionMoment}
                                decisionCueLabel={resolvedAiEmotion.decisionCueLabel}
                                size="md"
                                active={isCurrentlyTyping}
                                powerSavingMode={powerSavingMode}
                                onTriggerReaction={(kind, cueLabel) =>
                                  triggerHeaderButlerReaction(kind, {
                                    playAudio: true,
                                    durationMs: 4200,
                                    decisionCueLabel: cueLabel,
                                    isAutoDecision: true,
                                  })
                                }
                              />
                            </div>
                          )}

                          <div className="relative z-20 flex-1 min-w-0 space-y-1.5">
                            {/* AI 卡片执行成功时在气泡上方释放轻量粒子动效 */}
                            {celebratingAiMsgs[msg.id] && (
                              <ButlerSuccessParticleBurst
                                variant={celebratingAiMsgs[msg.id].variant}
                                burstKey={celebratingAiMsgs[msg.id].key}
                                powerSavingMode={powerSavingMode}
                              />
                            )}
                            {/* 管家回复气泡上方：上下文标签（与 ButlerReactionConfig 一致的轻量化色彩标记） */}
                            {(() => {
                              const contextBadge = resolveButlerContextBadge({
                                text: msg.text,
                                userPromptText: prevUserAiMsg,
                                capability: msg.capability,
                                actionCardType: msg.actionCard?.type,
                                orderStatus: selectedOrder?.status,
                                isPreBookingConsult: Boolean(contextPkg && !selectedOrder),
                                isWelcome: msg.id === 'welcome',
                              });
                              const contextPlace =
                                selectedOrder?.destination ?? contextPkg?.destination;
                              return (
                                <div className="flex items-center gap-1.5 px-0.5 flex-wrap">
                                  <span
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[9.5px] font-extrabold leading-tight tracking-wide ${contextBadge.badgeClass}`}
                                  >
                                    <span
                                      aria-hidden="true"
                                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${contextBadge.dotClass}`}
                                    />
                                    <span>{contextBadge.label}</span>
                                  </span>
                                  {resolvedAiEmotion?.isKeyDecisionMoment &&
                                    resolvedAiEmotion.decisionCueLabel && (
                                      <span
                                        className={`inline-flex items-center px-1.5 py-0.5 rounded-full border text-[9px] font-extrabold leading-tight ${resolvedAiEmotion.reactionConfig.badgeClass}`}
                                      >
                                        {resolvedAiEmotion.decisionCueLabel}
                                      </span>
                                    )}
                                  {contextPlace && (
                                    <span className="text-[9.5px] font-semibold text-[var(--tx3)] truncate">
                                      · {contextPlace}
                                    </span>
                                  )}
                                </div>
                              );
                            })()}
                            {/* 管家回复气泡（含 0->1 淡入加载、正在运行 CSS 呼吸动效及基于 emotion 的 1px 半透明光晕边框） */}
                            <motion.div
                              layout={powerSavingMode ? false : 'size'}
                              initial={powerSavingMode ? false : { opacity: 0 }}
                              animate={{ opacity: 1 }}
                              transition={{
                                ...APPLE_SPRING_GENTLE,
                                opacity: { duration: 0.36, ease: [0.22, 1, 0.36, 1] },
                              }}
                            >
                              <div
                                className={`relative overflow-hidden rounded-2xl rounded-tl-xs px-3.5 py-3 border text-xs text-[var(--tx)] space-y-2 transition-shadow ${
                                  powerSavingMode
                                    ? 'bg-[var(--card)]/94'
                                    : 'bg-[var(--card)]/86 backdrop-blur-sm'
                                } ${
                                  aiBubbleGlowMeta.bubbleBorderGlowClass
                                } ${isRunningAiBubble ? 'butler-reply-breathing' : ''}`}
                              >
                                {/* 轻微感知呼吸光晕层（仅最新管家气泡或回复生成中激活） */}
                                {!powerSavingMode &&
                                  (isCurrentlyTyping || isLatestButlerMsg) && (
                                    <motion.div
                                      aria-hidden="true"
                                      animate={{
                                        opacity: isCurrentlyTyping
                                          ? [0.04, 0.14, 0.04]
                                          : [0.02, 0.08, 0.02],
                                      }}
                                      transition={{
                                        duration: isCurrentlyTyping ? 1.8 : 3.2,
                                        repeat: Infinity,
                                        ease: 'easeInOut',
                                      }}
                                      className={`pointer-events-none absolute inset-0 rounded-2xl bg-radial ${aiBubbleGlowMeta.bubbleInnerGlowClass} via-transparent to-transparent`}
                                    />
                                  )}

                                {/* 气泡底部淡淡遮罩渐变，提升表情光晕叠加时的文字对比度与可读性 */}
                                <div
                                  aria-hidden="true"
                                  className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[var(--card)]/65 via-[var(--card)]/22 to-transparent z-0"
                                />

                                {/* 头部管家标识、呼吸灯感知点、情绪倾向与能力徽标 */}
                                <div className="relative z-10 flex items-center justify-between gap-1.5 border-b border-[var(--line2)] pb-1.5">
                                  <div className="flex items-center gap-1.5 min-w-0 font-extrabold text-[var(--tx)]">
                                    <span className="truncate">{butler.name}</span>
                                    <ButlerPresenceBreathingDot
                                      active={isCurrentlyTyping}
                                      powerSavingMode={powerSavingMode}
                                    />
                                  {resolvedAiEmotion && (
                                    <span
                                      className={`px-1.5 py-[1px] rounded-md border text-[9px] font-bold leading-tight whitespace-nowrap shrink-0 ${
                                        EMOTION_THEME_META[resolvedAiEmotion.emotion].chipClass
                                      }`}
                                    >
                                      {resolvedAiEmotion.label}
                                    </span>
                                  )}
                                  {isCurrentlyTyping && (
                                    <span className="text-[9.5px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] animate-pulse whitespace-nowrap shrink-0">
                                      回复中
                                    </span>
                                  )}
                                </div>
                                {msg.capabilityLabel && (
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border whitespace-nowrap shrink-0 ${
                                      msg.capability === 'recommend'
                                        ? 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-400/30'
                                        : msg.capability === 'query'
                                        ? 'bg-sky-500/10 text-sky-800 dark:text-sky-300 border-sky-400/30'
                                        : msg.capability === 'action'
                                        ? 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-400/30'
                                        : 'bg-violet-500/10 text-violet-800 dark:text-violet-300 border-violet-400/30'
                                    }`}
                                  >
                                    {msg.capabilityLabel}
                                  </span>
                                )}
                              </div>

                            {/* 回复内容（置于 z-10 层，支持 Markdown 排版、目的地/预订码可交互链接、打字机与气象/交通热力标记） */}
                            <div className="relative z-10 space-y-2">
                            <ButlerTypewriterText
                              text={msg.text}
                              active={isCurrentlyTyping}
                              powerSavingMode={powerSavingMode}
                              highlightAdvisories
                              enableRichFormatting
                              entityMatcher={entityMatcher}
                              onEntityClick={handleEntityLinkClick}
                              onProgress={() => scrollChatToBottom(false)}
                              onComplete={() => {
                                setTypingMsgId((curr) =>
                                  curr === msg.id ? null : curr
                                );
                              }}
                              className="leading-relaxed text-[12.5px] text-[var(--tx)]"
                            />

                            {msg.voiceCommand &&
                              msg.voiceCommand.commandType !== 'chat_only' &&
                              !isCurrentlyTyping && (
                                <VoiceCommandExecutionChip
                                  command={msg.voiceCommand}
                                />
                              )}

                            {/* 核心动作卡片（打字完成后弹簧渐显） */}
                            <AnimatePresence>
                              {msg.actionCard && !isCurrentlyTyping && (
                                <motion.div
                                  initial={
                                    powerSavingMode
                                      ? false
                                      : { opacity: 0, y: 10, scale: 0.96 }
                                  }
                                  animate={{ opacity: 1, y: 0, scale: 1 }}
                                  transition={APPLE_SPRING_GENTLE}
                                  className="mt-2 p-3 rounded-xl bg-[var(--bg)] border border-[var(--line)] space-y-2"
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="space-y-0.5 min-w-0">
                                      <div className="text-xs font-extrabold text-[var(--tx)] flex items-center gap-1.5">
                                        {msg.actionCard.type === 'verify_step' ? (
                                          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                        ) : msg.actionCard.type === 'open_qr' ? (
                                          <QrCode className="w-4 h-4 text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0" />
                                        ) : msg.actionCard.type === 'view_package' ? (
                                          <Compass className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                        ) : msg.actionCard.type === 'open_invoice' ? (
                                          <Receipt className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                                        ) : (
                                          <Car className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                                        )}
                                        <span className="truncate">
                                          {msg.actionCard.title}
                                        </span>
                                      </div>
                                      <p className="text-[11px] text-[var(--tx2)] leading-snug line-clamp-2">
                                        {msg.actionCard.description}
                                      </p>
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    disabled={msg.actionExecuted}
                                    onClick={() =>
                                      handleExecuteActionCard(
                                        msg.id,
                                        msg.actionCard!
                                      )
                                    }
                                    className={`w-full min-h-[38px] rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-transform active:scale-98 ${
                                      msg.actionExecuted
                                        ? 'bg-emerald-600 text-white cursor-default'
                                        : 'bg-[var(--pri-d)] text-white hover:opacity-95'
                                    }`}
                                  >
                                    {msg.actionExecuted ? (
                                      <>
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        <span>已完成执行</span>
                                      </>
                                    ) : (
                                      <>
                                        <Zap className="w-3.5 h-3.5" />
                                        <span>{msg.actionCard.actionLabel}</span>
                                        <ArrowRight className="w-3.5 h-3.5" />
                                      </>
                                    )}
                                  </button>
                                </motion.div>
                              )}
                            </AnimatePresence>

                            {/* 推荐卡片列表（打字完成后分步弹簧进场） */}
                            <AnimatePresence>
                              {msg.recommendations &&
                                msg.recommendations.length > 0 &&
                                !isCurrentlyTyping && (
                                  <motion.div
                                    initial={
                                      powerSavingMode
                                        ? false
                                        : { opacity: 0, y: 8 }
                                    }
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={APPLE_SPRING_GENTLE}
                                    className="space-y-1.5 mt-2"
                                  >
                                    <div className="text-[11px] font-bold text-[var(--tx2)]">
                                      管家专属匹配方案：
                                    </div>
                                    <div className="space-y-1.5">
                                      {msg.recommendations.map((rec, idx) => (
                                        <motion.div
                                          key={`${rec.title}-${idx}`}
                                          initial={
                                            powerSavingMode
                                              ? false
                                              : { opacity: 0, y: 10, scale: 0.97 }
                                          }
                                          animate={{ opacity: 1, y: 0, scale: 1 }}
                                          transition={{
                                            ...APPLE_SPRING_GENTLE,
                                            delay: idx * 0.06,
                                          }}
                                          className="p-2.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] flex items-center justify-between gap-2"
                                        >
                                          <div className="min-w-0 space-y-0.5">
                                            <div className="flex items-center gap-1 text-[10.5px]">
                                              <span className="px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 font-extrabold">
                                                {rec.badge}
                                              </span>
                                              <span className="font-extrabold text-[var(--tx)] truncate">
                                                {rec.title}
                                              </span>
                                            </div>
                                            <p className="text-[10px] text-[var(--tx2)] truncate">
                                              {rec.reason}
                                            </p>
                                            <div className="text-xs font-extrabold text-[var(--tx)]">
                                              ¥{rec.price} 起
                                            </div>
                                          </div>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              const pkg =
                                                packages.find(
                                                  (p) => p.id === rec.packageId
                                                ) ??
                                                packages.find(
                                                  (p) =>
                                                    p.destination ===
                                                    rec.destination
                                                ) ??
                                                packages[0];
                                              if (pkg && onSelectPackage) {
                                                onClose();
                                                onSelectPackage(pkg);
                                              }
                                            }}
                                            className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)] border border-[var(--pri)]/25 text-[10.5px] font-extrabold whitespace-nowrap cursor-pointer shrink-0"
                                          >
                                            探索详情
                                          </button>
                                        </motion.div>
                                      ))}
                                    </div>
                                  </motion.div>
                                )}
                            </AnimatePresence>

                            {/* 消息时间 */}
                            <div className="text-[9.5px] text-[var(--tx3)] tabular-nums pt-1 text-right">
                              {formatTimeShort(msg.createdAt)}
                            </div>
                            </div>
                              </div>
                            </motion.div>

                          {/* 快捷追问气泡（打字完成后交错弹簧弹出） */}
                          <AnimatePresence>
                            {msg.suggestedQuestions &&
                              msg.suggestedQuestions.length > 0 &&
                              !isCurrentlyTyping && (
                                <motion.div
                                  initial={
                                    powerSavingMode
                                      ? false
                                      : { opacity: 0, y: 6 }
                                  }
                                  animate={{ opacity: 1, y: 0 }}
                                  transition={APPLE_SPRING_GENTLE}
                                  className="flex items-center gap-1.5 flex-wrap pt-0.5"
                                >
                                  {msg.suggestedQuestions.map((q, qIdx) => (
                                    <motion.button
                                      key={q}
                                      type="button"
                                      initial={
                                        powerSavingMode
                                          ? false
                                          : { opacity: 0, y: 6, scale: 0.94 }
                                      }
                                      animate={{ opacity: 1, y: 0, scale: 1 }}
                                      transition={{
                                        ...APPLE_SPRING_SNAPPY,
                                        delay: 0.03 + qIdx * 0.04,
                                      }}
                                      onClick={() => void handleSendAiMessage(q)}
                                      className="min-h-[26px] px-2.5 py-1 rounded-full bg-[var(--card)] border border-[var(--line)] text-[10.5px] text-[var(--tx2)] font-bold hover:text-[var(--pri-d)] dark:hover:text-[var(--pri)] hover:border-[var(--pri)]/40 cursor-pointer transition-colors active:scale-95"
                                    >
                                      {q}
                                    </motion.button>
                                  ))}
                                </motion.div>
                              )}
                          </AnimatePresence>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  );
                })}
              </AnimatePresence>

              {/* 思考中加载态（0->1 淡入 + CSS 呼吸动效 opacity 0.8->1 + 阶段式状态文案） */}
              <AnimatePresence>
                {isAiThinking && (
                  <motion.div
                    key="butler-thinking-pill"
                    initial={
                      powerSavingMode ? false : { opacity: 0, y: 12, scale: 0.94 }
                    }
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={
                      powerSavingMode ? undefined : { opacity: 0, y: -4, scale: 0.96 }
                    }
                    transition={{
                      ...APPLE_SPRING_GENTLE,
                      opacity: { duration: 0.3, ease: 'easeOut' },
                    }}
                    style={{ transformOrigin: 'bottom left' }}
                    className="w-fit"
                  >
                    <div
                      className={`relative overflow-hidden flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl rounded-tl-xs bg-[var(--card)] border text-xs text-[var(--tx2)] ${
                        EMOTION_THEME_META[
                          activeCapFilter === 'recommend'
                            ? 'enthusiastic'
                            : activeCapFilter === 'advice'
                            ? 'attentive'
                            : activeCapFilter === 'query'
                            ? 'thoughtful'
                            : 'reassuring'
                        ].bubbleBorderGlowClass
                      } ${!powerSavingMode ? 'butler-reply-breathing' : ''}`}
                    >
                      {!powerSavingMode && (
                        <motion.span
                          aria-hidden="true"
                          animate={{ opacity: [0.04, 0.14, 0.04] }}
                          transition={{
                            duration: 1.6,
                            repeat: Infinity,
                            ease: 'easeInOut',
                          }}
                          className={`pointer-events-none absolute inset-0 bg-radial ${
                            EMOTION_THEME_META[
                              activeCapFilter === 'recommend'
                                ? 'enthusiastic'
                                : activeCapFilter === 'advice'
                                ? 'attentive'
                                : activeCapFilter === 'query'
                                ? 'thoughtful'
                                : 'reassuring'
                            ].bubbleInnerGlowClass
                          } via-transparent to-transparent`}
                        />
                      )}
                      <ButlerPresenceBreathingDot
                        active
                        powerSavingMode={powerSavingMode}
                      />
                      <div className="flex items-center gap-1" aria-hidden="true">
                        {[0, 1, 2].map((dotIdx) => (
                          <motion.span
                            key={dotIdx}
                            animate={
                              powerSavingMode
                                ? undefined
                                : {
                                    y: [0, -3.5, 0],
                                    opacity: [0.45, 1, 0.45],
                                  }
                            }
                            transition={{
                              duration: 0.9,
                              repeat: Infinity,
                              ease: 'easeInOut',
                              delay: dotIdx * 0.16,
                            }}
                            className="w-1.5 h-1.5 rounded-full bg-[var(--pri-d)] dark:bg-[var(--pri)]"
                          />
                        ))}
                      </div>
                      <AnimatePresence mode="wait">
                        <motion.span
                          key={thinkingPhase}
                          initial={powerSavingMode ? false : { opacity: 0, y: 3 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={powerSavingMode ? undefined : { opacity: 0, y: -3 }}
                          transition={{ duration: 0.2 }}
                          className="text-[11.5px] font-medium"
                        >
                          {THINKING_STATUS_STEPS[thinkingPhase]}
                        </motion.span>
                      </AnimatePresence>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* 弹窗内底部智能进度条（AI 对话输入框上方固定停靠，支持左右滑动切换多节点进度） */}
            <AnimatePresence>
              {modalPreviewItems.length > 0 && (
                <ButlerStatusPreviewBubble
                  key="modal-ai-smart-progress-bar"
                  items={modalPreviewItems}
                  powerSavingMode={powerSavingMode}
                  placement="modal-bottom"
                  onJump={handleJumpFromPreview}
                  onDismissItem={(dismissedKey) =>
                    setDismissedPreviewKeys((prev) =>
                      prev.includes(dismissedKey)
                        ? prev
                        : [...prev, dismissedKey]
                    )
                  }
                  className="px-3 pb-2 pt-1 bg-[var(--bg)]/90 border-t border-[var(--line2)] shrink-0"
                />
              )}
            </AnimatePresence>

            {/* 底部输入框（集成麦克风声控按钮） */}
            <div className="p-3 bg-[var(--card)] border-t border-[var(--line)] space-y-2 shrink-0">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSendAiMessage();
                }}
                className="flex items-center gap-2"
              >
                <button
                  type="button"
                  disabled={isAiThinking || isVoiceProcessing}
                  onClick={() => {
                    setVoiceDockOpen(true);
                    setVoiceRecordingSignal((s) => s + 1);
                  }}
                  aria-label="语音指令控制管家"
                  title="点击说话：语音控制管家服务并同步识别您的语气"
                  className={`w-10 h-10 min-w-[40px] rounded-2xl border flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed active:scale-95 transition-all shrink-0 ${
                    voiceDockOpen
                      ? 'bg-[var(--acc)] text-white border-[var(--acc)] shadow-xs'
                      : 'bg-[var(--bg)] border-[var(--line)] text-[var(--pri-d)] dark:text-[var(--pri)] hover:border-[var(--pri)]/45'
                  }`}
                >
                  <Mic className="w-4 h-4" />
                </button>
                <input
                  type="text"
                  value={aiInputText}
                  onChange={(e) => setAiInputText(e.target.value)}
                  placeholder="向专属管家提问，或点左侧麦克风语音直控..."
                  className="flex-1 min-w-0 min-h-[42px] px-3.5 py-2 rounded-2xl bg-[var(--bg)] border border-[var(--line)] text-xs text-[var(--tx)] focus:outline-hidden focus:border-[var(--pri)] transition-colors"
                />
                <button
                  type="submit"
                  disabled={!aiInputText.trim() || isAiThinking}
                  aria-label="发送消息"
                  className="w-10 h-10 min-w-[40px] rounded-2xl bg-[var(--acc)] text-white flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed active:scale-95 transition-transform shrink-0 shadow-xs"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        )}

        {/* ===================== TAB 2: 快捷派单服务 (线下专车/行李/定制) ===================== */}
        {activeTab === 'dispatch' && (
          <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-5">
            {/* 上下文感知提示 */}
            {(selectedOrder || travelerPreferenceSummary.length > 0) && (
              <div className="rounded-2xl bg-[var(--card)] border border-[var(--line)] p-4 space-y-2">
                <div className="text-xs font-bold text-[var(--pri-d)] dark:text-[var(--pri)] flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>关联行程与出行人偏好</span>
                </div>
                {selectedOrder && activeStep && (
                  <p className="text-[11px] text-[var(--tx2)] leading-snug">
                    {selectedOrder.packageTitle}（{activeStep.day}{' '}
                    {activeStep.time} · {activeStep.title}）
                  </p>
                )}
                {travelerPreferenceSummary.length > 0 && (
                  <p className="text-[10.5px] text-[var(--tx3)] leading-snug">
                    {travelerPreferenceSummary.join(' · ')}
                  </p>
                )}
              </div>
            )}

            {/* 常用管家服务 · 一键派单 */}
            <div className="space-y-3">
              <div className="text-[14px] font-bold text-[var(--tx)]">
                常用管家服务
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {BUTLER_QUICK_SERVICES.map((item) => {
                  const Icon = CATEGORY_ICON_MAP[item.category];
                  const isSelected = selectedCategory === item.category;
                  return (
                    <button
                      key={item.category}
                      type="button"
                      onClick={() => handleQuickOneTap(item)}
                      className={`min-h-[56px] p-3.5 rounded-2xl border text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[var(--pri-xl)] border-[var(--pri)]/45'
                          : 'bg-[var(--card)] border-[var(--line)] hover:border-[var(--pri)]/40'
                      }`}
                    >
                      <span className="text-xs font-bold text-[var(--tx)] truncate">
                        {item.label}
                      </span>
                      <Icon className="w-4 h-4 text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 自定义需求留言表单 */}
            <form
              onSubmit={handleSubmitDispatch}
              className="rounded-2xl bg-[var(--card)] border border-[var(--line)] p-4 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[14px] font-bold text-[var(--tx)]">
                  定制需求留言给 {butler.name}
                </span>
                <span className="text-[11px] text-[var(--tx3)]">
                  {butler.specialty.split('·')[0].trim()}
                </span>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {BUTLER_QUICK_SERVICES.map((item) => {
                  const active = selectedCategory === item.category;
                  return (
                    <button
                      key={item.category}
                      type="button"
                      onClick={() => setSelectedCategory(item.category)}
                      className={`min-h-[30px] px-2.5 py-1 rounded-xl text-[10.5px] font-bold whitespace-nowrap shrink-0 border cursor-pointer ${
                        active
                          ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)]'
                          : 'bg-[var(--bg)] text-[var(--tx2)] border-[var(--line)]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="butler-scheduled-time"
                  className="text-xs font-medium text-[var(--tx2)] flex items-center gap-1.5"
                >
                  <Calendar className="w-3.5 h-3.5 text-[var(--pri)]" />
                  <span>期望服务时间</span>
                </label>
                <input
                  id="butler-scheduled-time"
                  type="text"
                  value={scheduledTime}
                  onChange={(e) => setScheduledTime(e.target.value)}
                  placeholder="例如：D1 13:30 抵站前 / 入住当日傍晚"
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs text-[var(--tx)]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="butler-custom-note"
                  className="text-xs font-medium text-[var(--tx2)]"
                >
                  具体说明
                </label>
                <textarea
                  id="butler-custom-note"
                  rows={3}
                  value={customNote}
                  onChange={(e) => setCustomNote(e.target.value)}
                  placeholder={`默认建议：${selectedQuickPreset.defaultNote}`}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs text-[var(--tx)] resize-none leading-relaxed"
                />
              </div>

              <button
                type="submit"
                className="w-full min-h-[44px] rounded-2xl text-xs font-extrabold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs active:scale-98 transition-transform"
                style={{ backgroundColor: 'var(--pri-d)' }}
              >
                <Send className="w-3.5 h-3.5 shrink-0" />
                <span>发送需求给 {butler.name}</span>
              </button>
            </form>
          </div>
        )}

        {/* ===================== TAB 3: 服务工单 (状态跟进与回复) ===================== */}
        {activeTab === 'tickets' && (
          <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-4">
            {butlerRequests.length === 0 ? (
              <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-8 text-center space-y-4">
                <div className="text-[14px] font-bold text-[var(--tx)]">
                  暂无管家服务工单
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('ai')}
                  className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-extrabold text-white cursor-pointer"
                  style={{ backgroundColor: 'var(--pri-d)' }}
                >
                  与智能管家对话
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {butlerRequests.map((req) => {
                  const statusMeta = BUTLER_STATUS_META[req.status];
                  const statusProg = TICKET_STATUS_PROGRESS[req.status];
                  const Icon = CATEGORY_ICON_MAP[req.category] ?? Bot;
                  const isExpanded =
                    activeTicketId === req.id || butlerRequests.length === 1;
                  const draftVal = replyDraftById[req.id] ?? '';

                  return (
                    <motion.article
                      ref={(el) => {
                        ticketArticleRefs.current[req.id] = el;
                      }}
                      layout={powerSavingMode ? false : 'position'}
                      key={req.id}
                      transition={APPLE_SPRING_GENTLE}
                      className={`bg-[var(--card)] border rounded-2xl p-3.5 space-y-2.5 transition-colors ${
                        activeTicketId === req.id
                          ? 'border-[var(--pri)]/45 shadow-xs'
                          : 'border-[var(--line)]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setActiveTicketId((prev) =>
                            prev === req.id ? null : req.id
                          )
                        }
                        className="w-full text-left flex items-start justify-between gap-2 cursor-pointer"
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span className="w-8 h-8 rounded-xl bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)] flex items-center justify-center shrink-0 mt-0.5">
                            <Icon className="w-4 h-4" />
                          </span>
                          <div className="min-w-0 space-y-0.5">
                            <div className="text-xs font-extrabold text-[var(--tx)] truncate">
                              {req.title}
                            </div>
                            <div className="text-[10.5px] text-[var(--tx2)] truncate tabular-nums">
                              {req.destination} · 管家 {req.butlerName}
                              {req.scheduledTime ? ` · ${req.scheduledTime}` : ''}
                            </div>
                          </div>
                        </div>
                        <AnimatePresence mode="wait">
                          <motion.span
                            key={req.status}
                            initial={
                              powerSavingMode
                                ? false
                                : { opacity: 0, y: -4, scale: 0.88 }
                            }
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={
                              powerSavingMode
                                ? undefined
                                : { opacity: 0, y: 4, scale: 0.88 }
                            }
                            transition={APPLE_SPRING_SNAPPY}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-extrabold whitespace-nowrap shrink-0 ${statusProg.pillClass}`}
                          >
                            {req.status === 'ready' && !powerSavingMode && (
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            )}
                            {req.status === 'completed' && (
                              <CheckCircle2 className="w-3 h-3 shrink-0" />
                            )}
                            <span>{statusMeta.label}</span>
                          </motion.span>
                        </AnimatePresence>
                      </button>

                      {/* 细腻工单状态履约进度条 */}
                      <div className="space-y-1">
                        <div className="h-1 w-full rounded-full bg-[var(--bg)] overflow-hidden">
                          <motion.div
                            initial={false}
                            animate={{ width: `${statusProg.percent}%` }}
                            transition={
                              powerSavingMode
                                ? { duration: 0 }
                                : APPLE_SPRING_GENTLE
                            }
                            className={`h-full rounded-full ${statusProg.barClass}`}
                          />
                        </div>
                        {req.status !== 'cancelled' && (
                          <div className="flex items-center justify-between text-[9px] font-bold text-[var(--tx3)] px-0.5">
                            {(['accepted', 'in_progress', 'ready', 'completed'] as const).map(
                              (stKey) => {
                                const orderIdx = {
                                  accepted: 0,
                                  in_progress: 1,
                                  ready: 2,
                                  completed: 3,
                                  cancelled: -1,
                                }[req.status];
                                const curIdx = {
                                  accepted: 0,
                                  in_progress: 1,
                                  ready: 2,
                                  completed: 3,
                                }[stKey];
                                const reached = orderIdx >= curIdx;
                                const isCurrent = req.status === stKey;
                                return (
                                  <span
                                    key={stKey}
                                    className={`transition-colors duration-300 ${
                                      isCurrent
                                        ? stKey === 'ready' || stKey === 'completed'
                                          ? 'text-emerald-700 dark:text-emerald-300 font-extrabold'
                                          : 'text-[var(--pri-d)] dark:text-[var(--pri)] font-extrabold'
                                        : reached
                                        ? 'text-[var(--tx2)]'
                                        : 'opacity-55'
                                    }`}
                                  >
                                    {TICKET_STATUS_PROGRESS[stKey].stepLabel}
                                  </span>
                                );
                              }
                            )}
                          </div>
                        )}
                      </div>

                      {req.dispatchSummary && (
                        <div className="px-2.5 py-1.5 rounded-xl bg-[var(--bg)] border border-[var(--line2)] text-[10.5px] font-semibold text-[var(--tx2)] flex items-center justify-between gap-2 overflow-hidden">
                          <AnimatePresence mode="wait">
                            <motion.span
                              key={req.dispatchSummary}
                              initial={
                                powerSavingMode ? false : { opacity: 0, y: 4 }
                              }
                              animate={{ opacity: 1, y: 0 }}
                              exit={
                                powerSavingMode
                                  ? undefined
                                  : { opacity: 0, y: -4 }
                              }
                              transition={{ duration: 0.22 }}
                              className="truncate"
                            >
                              {req.dispatchSummary}
                            </motion.span>
                          </AnimatePresence>
                          <span className="text-[10px] text-[var(--tx3)] tabular-nums shrink-0">
                            {formatTimeShort(req.updatedAt)}
                          </span>
                        </div>
                      )}

                      <ExpandableCollapse
                        open={isExpanded}
                        powerSavingMode={powerSavingMode}
                      >
                        <div className="pt-2 border-t border-[var(--line2)] space-y-2.5">
                          {/* 对话消息流（预留顶部 pt-3.5 空间展示就绪/完成礼花粒子） */}
                          <div
                            ref={(el) => {
                              ticketThreadRefs.current[req.id] = el;
                            }}
                            className="space-y-2 max-h-60 overflow-y-auto pr-0.5 pt-5"
                          >
                            <AnimatePresence initial={false}>
                              {req.messages.map((msg, tMsgIdx) => {
                                const isTicketTyping =
                                  msg.sender === 'butler' &&
                                  typingTicketMsgIds.includes(msg.id) &&
                                  !powerSavingMode;
                                const isLatestTicketButlerMsg =
                                  msg.sender === 'butler' &&
                                  tMsgIdx === req.messages.length - 1;
                                const prevUserTicketMsg =
                                  tMsgIdx > 0 &&
                                  req.messages[tMsgIdx - 1]?.sender === 'user'
                                    ? req.messages[tMsgIdx - 1].text
                                    : undefined;
                                const resolvedTicketEmotion =
                                  msg.sender === 'butler'
                                    ? resolveButlerEmotion({
                                        emotion: msg.emotion,
                                        emotionLabel: msg.emotionLabel,
                                        serviceCategory: req.category,
                                        userPromptText: prevUserTicketMsg,
                                        text: msg.text,
                                        tag: msg.tag,
                                        ticketStatus: req.status,
                                        vacationPersona,
                                      })
                                    : null;
                                const ticketBubbleGlowMeta = resolvedTicketEmotion
                                  ? EMOTION_THEME_META[resolvedTicketEmotion.emotion]
                                  : EMOTION_THEME_META.warm;
                                const isTicketActiveStatus =
                                  req.status !== 'completed' &&
                                  req.status !== 'cancelled';
                                const isRunningTicketBubble =
                                  !powerSavingMode &&
                                  msg.sender === 'butler' &&
                                  (isTicketTyping ||
                                    (isLatestTicketButlerMsg &&
                                      isTicketActiveStatus));

                                return (
                                  <motion.div
                                    key={msg.id}
                                    ref={(el) => {
                                      if (el && celebratingTicketMsgs[msg.id]) {
                                        el.scrollIntoView({
                                          behavior: powerSavingMode
                                            ? 'auto'
                                            : 'smooth',
                                          block: 'nearest',
                                        });
                                      }
                                    }}
                                    layout={powerSavingMode ? false : 'position'}
                                    initial={
                                      powerSavingMode
                                        ? false
                                        : msg.sender === 'user'
                                        ? { opacity: 0, y: 12, scale: 0.94 }
                                        : { opacity: 0, y: 14, scale: 0.95 }
                                    }
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    transition={
                                      msg.sender === 'user'
                                        ? APPLE_SPRING_SNAPPY
                                        : {
                                            ...APPLE_SPRING_GENTLE,
                                            opacity: { duration: 0.34, ease: 'easeOut' },
                                          }
                                    }
                                    style={{
                                      transformOrigin:
                                        msg.sender === 'user'
                                          ? 'bottom right'
                                          : 'bottom left',
                                    }}
                                    className={`flex flex-col ${
                                      msg.sender === 'user'
                                        ? 'items-end'
                                        : 'items-start'
                                    }`}
                                  >
                                    <div
                                      className={`flex items-start gap-2 ${
                                        msg.sender === 'user'
                                          ? 'max-w-[88%] justify-end'
                                          : 'max-w-[95%]'
                                      }`}
                                    >
                                      {msg.sender === 'butler' && resolvedTicketEmotion && (
                                        <div className="pt-0.5 shrink-0 relative z-30">
                                          <ButlerEmotionAvatar
                                            emotion={resolvedTicketEmotion.emotion}
                                            emotionLabel={resolvedTicketEmotion.label}
                                            reactionId={resolvedTicketEmotion.reactionId}
                                            preferredHappyReaction={
                                              personaProfile.preferredHappyMorphTarget
                                            }
                                            isKeyDecisionMoment={resolvedTicketEmotion.isKeyDecisionMoment}
                                            decisionCueLabel={resolvedTicketEmotion.decisionCueLabel}
                                            size="sm"
                                            active={isTicketTyping}
                                            powerSavingMode={powerSavingMode}
                                            onTriggerReaction={(kind, cueLabel) =>
                                              triggerHeaderButlerReaction(kind, {
                                                playAudio: true,
                                                durationMs: 4200,
                                                decisionCueLabel: cueLabel,
                                                isAutoDecision: true,
                                              })
                                            }
                                          />
                                        </div>
                                      )}
                                      <div className="relative z-20 flex-1 min-w-0 space-y-1">
                                        {/* 状态变更为「已就绪」或「已完成」时在消息气泡上方触发微礼花/成功粒子 */}
                                        {msg.sender === 'butler' &&
                                          celebratingTicketMsgs[msg.id] && (
                                            <ButlerSuccessParticleBurst
                                              variant={
                                                celebratingTicketMsgs[msg.id]
                                                  .variant
                                              }
                                              burstKey={
                                                celebratingTicketMsgs[msg.id].key
                                              }
                                              powerSavingMode={powerSavingMode}
                                            />
                                          )}
                                        {/* 管家回复气泡上方：上下文标签（与 ButlerReactionConfig 一致的轻量化色彩标记） */}
                                        {msg.sender === 'butler' &&
                                          (() => {
                                            const relatedOrd = req.orderId
                                              ? bookings.find((o) => o.id === req.orderId)
                                              : undefined;
                                            const ticketContextBadge = resolveButlerContextBadge({
                                              text: msg.text,
                                              userPromptText: prevUserTicketMsg,
                                              explicitTag: msg.tag,
                                              orderStatus: relatedOrd?.status,
                                              serviceCategory: req.category,
                                            });
                                            return (
                                              <div className="flex items-center gap-1.5 px-0.5 flex-wrap">
                                                <span
                                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[9.5px] font-extrabold leading-tight tracking-wide ${ticketContextBadge.badgeClass}`}
                                                >
                                                  <span
                                                    aria-hidden="true"
                                                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${ticketContextBadge.dotClass}`}
                                                  />
                                                  <span>{ticketContextBadge.label}</span>
                                                </span>
                                                {resolvedTicketEmotion?.isKeyDecisionMoment &&
                                                  resolvedTicketEmotion.decisionCueLabel && (
                                                    <span
                                                      className={`inline-flex items-center px-1.5 py-0.5 rounded-full border text-[8.5px] font-extrabold leading-tight ${resolvedTicketEmotion.reactionConfig.badgeClass}`}
                                                    >
                                                      {resolvedTicketEmotion.decisionCueLabel}
                                                    </span>
                                                  )}
                                                {req.destination && (
                                                  <span className="text-[9.5px] font-semibold text-[var(--tx3)] truncate">
                                                    · {req.destination}
                                                  </span>
                                                )}
                                              </div>
                                            );
                                          })()}
                                        <motion.div
                                          initial={
                                            powerSavingMode ||
                                            msg.sender === 'user'
                                              ? false
                                              : { opacity: 0 }
                                          }
                                          animate={{ opacity: 1 }}
                                          transition={{
                                            duration: 0.34,
                                            ease: [0.22, 1, 0.36, 1],
                                          }}
                                        >
                                          <div
                                            className={`relative overflow-hidden w-full rounded-2xl px-3 py-2 text-[11px] leading-relaxed ${
                                              msg.sender === 'user'
                                                ? 'bg-[var(--pri-d)] text-white'
                                                : `${
                                                    powerSavingMode
                                                      ? 'bg-[var(--bg)]/94'
                                                      : 'bg-[var(--bg)]/86 backdrop-blur-sm'
                                                  } border text-[var(--tx)] rounded-tl-xs transition-shadow ${
                                                    ticketBubbleGlowMeta.bubbleBorderGlowClass
                                                  } ${
                                                    isRunningTicketBubble
                                                      ? 'butler-reply-breathing'
                                                      : ''
                                                  }`
                                            }`}
                                          >
                                            {!powerSavingMode &&
                                              msg.sender === 'butler' &&
                                              (isTicketTyping ||
                                                isLatestTicketButlerMsg) && (
                                                <motion.div
                                                  aria-hidden="true"
                                                  animate={{
                                                    opacity: isTicketTyping
                                                      ? [0.04, 0.14, 0.04]
                                                      : [0.02, 0.07, 0.02],
                                                  }}
                                                  transition={{
                                                    duration: isTicketTyping
                                                      ? 1.8
                                                      : 3.2,
                                                    repeat: Infinity,
                                                    ease: 'easeInOut',
                                                  }}
                                                  className={`pointer-events-none absolute inset-0 rounded-2xl bg-radial ${ticketBubbleGlowMeta.bubbleInnerGlowClass} via-transparent to-transparent`}
                                                />
                                              )}
                                            {msg.sender === 'butler' && (
                                              <div
                                                aria-hidden="true"
                                                className="pointer-events-none absolute inset-x-0 bottom-0 h-7 bg-gradient-to-t from-[var(--bg)]/95 via-[var(--bg)]/55 to-transparent z-0"
                                              />
                                            )}
                                            {msg.sender === 'butler' && (
                                              <div className="relative z-10 flex items-center justify-between gap-1.5 text-[10px] font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)] mb-0.5">
                                                <div className="flex items-center gap-1.5 min-w-0">
                                                  <ButlerPresenceBreathingDot
                                                    active={isTicketTyping}
                                                    powerSavingMode={
                                                      powerSavingMode
                                                    }
                                                  />
                                                  <span className="truncate">
                                                    {req.butlerName}
                                                  </span>
                                                </div>
                                                {resolvedTicketEmotion && (
                                                  <span
                                                    className={`px-1 py-[0.5px] rounded border text-[8.5px] font-bold leading-tight whitespace-nowrap shrink-0 ${
                                                      EMOTION_THEME_META[
                                                        resolvedTicketEmotion
                                                          .emotion
                                                      ].chipClass
                                                    }`}
                                                  >
                                                    {resolvedTicketEmotion.label}
                                                  </span>
                                                )}
                                              </div>
                                            )}
                                            <div className="relative z-10">
                                              <ButlerTypewriterText
                                                text={msg.text}
                                                active={isTicketTyping}
                                                powerSavingMode={powerSavingMode}
                                                highlightAdvisories={
                                                  msg.sender === 'butler'
                                                }
                                                enableRichFormatting={
                                                  msg.sender === 'butler'
                                                }
                                                entityMatcher={
                                                  msg.sender === 'butler'
                                                    ? entityMatcher
                                                    : undefined
                                                }
                                                onEntityClick={
                                                  msg.sender === 'butler'
                                                    ? handleEntityLinkClick
                                                    : undefined
                                                }
                                                onComplete={() => {
                                                  setTypingTicketMsgIds((prev) =>
                                                    prev.filter(
                                                      (id) => id !== msg.id
                                                    )
                                                  );
                                                }}
                                                className={
                                                  msg.sender === 'butler'
                                                    ? 'leading-relaxed'
                                                    : 'whitespace-pre-line'
                                                }
                                              />
                                            </div>
                                          </div>
                                        </motion.div>
                                      </div>
                                    </div>
                                    <span
                                      className={`text-[9.5px] text-[var(--tx3)] mt-0.5 tabular-nums ${
                                        msg.sender === 'butler' ? 'pl-7' : ''
                                      }`}
                                    >
                                      {formatTimeShort(msg.createdAt)}
                                    </span>
                                  </motion.div>
                                );
                              })}
                            </AnimatePresence>
                          </div>

                          {/* 追加对话 */}
                          {req.status !== 'cancelled' &&
                            req.status !== 'completed' && (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={draftVal}
                                  onChange={(e) =>
                                    setReplyDraftById((prev) => ({
                                      ...prev,
                                      [req.id]: e.target.value,
                                    }))
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      handleSendReply(req.id);
                                    }
                                  }}
                                  placeholder={`向 ${req.butlerName} 补充时间或提问...`}
                                  className="flex-1 min-w-0 min-h-[38px] px-3 py-1.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs text-[var(--tx)]"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSendReply(req.id)}
                                  aria-label="发送回复"
                                  className="min-h-[38px] px-3 rounded-xl text-white text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0 active:scale-95 transition-transform"
                                  style={{ backgroundColor: 'var(--pri-d)' }}
                                >
                                  <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                                  <span>发送</span>
                                </button>
                              </div>
                            )}

                          {/* 工单进度操作栏 */}
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <div className="flex items-center gap-1.5">
                              {req.orderId && onGoToItinerary && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    onGoToItinerary(req.orderId!);
                                  }}
                                  className="min-h-[34px] px-2.5 py-1 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-[10.5px] font-bold text-[var(--tx2)] cursor-pointer"
                                >
                                  查看订单行程
                                </button>
                              )}
                              {req.status !== 'cancelled' &&
                                req.status !== 'completed' &&
                                (confirmWithdrawId === req.id ? (
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onUpdateRequestStatus(
                                          req.id,
                                          'cancelled'
                                        );
                                        setConfirmWithdrawId(null);
                                      }}
                                      className="min-h-[32px] px-2.5 py-1 rounded-xl bg-rose-600 text-white text-[10.5px] font-extrabold cursor-pointer"
                                    >
                                      确认撤回
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setConfirmWithdrawId(null)
                                      }
                                      className="min-h-[32px] px-2 py-1 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-[10.5px] font-bold text-[var(--tx2)] cursor-pointer"
                                    >
                                      保留
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmWithdrawId(req.id)}
                                    className="min-h-[34px] px-2.5 py-1 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-[10.5px] font-bold text-[var(--tx3)] hover:text-rose-600 cursor-pointer"
                                  >
                                    撤回需求
                                  </button>
                                ))}
                            </div>

                            <AnimatePresence mode="wait">
                              {statusMeta.nextStatus &&
                                statusMeta.nextActionLabel && (
                                  <motion.button
                                    key={`${req.id}-${req.status}`}
                                    type="button"
                                    initial={
                                      powerSavingMode
                                        ? false
                                        : { opacity: 0, scale: 0.92, y: 4 }
                                    }
                                    animate={{ opacity: 1, scale: 1, y: 0 }}
                                    exit={
                                      powerSavingMode
                                        ? undefined
                                        : { opacity: 0, scale: 0.92, y: -4 }
                                    }
                                    whileTap={
                                      powerSavingMode ? undefined : { scale: 0.94 }
                                    }
                                    transition={APPLE_SPRING_SNAPPY}
                                    onClick={() => {
                                      triggerHapticFeedback('save', !powerSavingMode);
                                      onUpdateRequestStatus(
                                        req.id,
                                        statusMeta.nextStatus!
                                      );
                                    }}
                                    className={`min-h-[34px] px-3 py-1 rounded-xl text-[10.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer border transition-colors ${
                                      statusMeta.nextStatus === 'ready' ||
                                      statusMeta.nextStatus === 'completed'
                                        ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-400/35 hover:bg-emerald-500/18'
                                        : 'bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)] border-[var(--pri)]/25'
                                    }`}
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                    <span>{statusMeta.nextActionLabel}</span>
                                  </motion.button>
                                )}
                            </AnimatePresence>
                          </div>
                        </div>
                      </ExpandableCollapse>
                    </motion.article>
                  );
                })}
              </div>
            )}
          </div>
        )}
        {/* 非 AI 对话分页时，在模态框底部停靠智能进度条 */}
        <AnimatePresence>
          {activeTab !== 'ai' && modalPreviewItems.length > 0 && (
            <ButlerStatusPreviewBubble
              key="modal-footer-smart-progress-bar"
              items={modalPreviewItems}
              powerSavingMode={powerSavingMode}
              placement="modal-bottom"
              onJump={handleJumpFromPreview}
              onDismissItem={(dismissedKey) =>
                setDismissedPreviewKeys((prev) =>
                  prev.includes(dismissedKey)
                    ? prev
                    : [...prev, dismissedKey]
                )
              }
              className="px-3 pb-2.5 pt-1.5 bg-[var(--bg)]/95 border-t border-[var(--line2)] shrink-0"
            />
          )}
        </AnimatePresence>
      </div>

      {/* 智能管家 AR 视界空间全息实景透视弹窗 */}
      <ButlerArVisionModal
        isOpen={isArVisionOpen}
        onClose={() => setIsArVisionOpen(false)}
        butler={butler}
        order={selectedOrder}
        pkg={contextPkg}
        butlerRequests={butlerRequests}
        powerSavingMode={powerSavingMode}
        onToggleStepVerified={onToggleStepVerified}
        onOpenQrModal={onOpenQrModal}
        onNotify={onNotify}
      />
    </MotionSheet>
  );
};
