import type { VacationPersonaResult } from '../components/VacationPersonalityModule';
import type { ButlerReplyEmotion } from '../types/resort';
import {
  playButlerDizzySound,
  playButlerPlayfulSound,
  playButlerPoutySound,
  playButlerSingingMelody,
  playButlerSuperchargeSound,
  playButlerSurpriseSound,
  playButlerTickleSound,
} from '../utils/haptics';

export type ButlerReactionKind =
  | 'pouty'
  | 'singing'
  | 'dizzy'
  | 'tickle'
  | 'supercharge'
  | 'surprise'
  | 'playful';

export interface ButlerReactionConfig {
  id: ButlerReactionKind;
  badge: string;
  badgeClass: string;
  dotClass: string;
  accentColor: string;
  speechText: string;
  escalatedSpeechText?: string;
  subText: string;
  escalatedSubText?: string;
  modalSpeechText: string;
  modalSubText: string;
  bgGradient: string;
  shadowColor: string;
  haptic: 'verify' | 'save' | 'tap';
  playAudio: (opts: { muted?: boolean }) => void;
}

export const BUTLER_REACTION_CONFIGS: ButlerReactionConfig[] = [
  {
    id: 'pouty',
    badge: '💢 人家有小脾气了',
    badgeClass:
      'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-300/40',
    dotClass: 'bg-rose-500',
    accentColor: '#f43f5e',
    speechText: '放开我～人家要有小脾气了！',
    escalatedSpeechText: '放开我～人家真的要生气了！( > ﹏ < )',
    subText: '再捏就变河豚啦，快点我对话~',
    escalatedSubText: '噗噗噗~ 头顶冒烟啦，快放手！',
    modalSpeechText: '放开我～人家要有小脾气了！( > ﹏ < )',
    modalSubText: '再捏就变河豚啦，快戴上AR目镜带你看全景~',
    bgGradient: 'linear-gradient(135deg, #f43f5e 0%, #fb923c 100%)',
    shadowColor: 'rgba(244,63,94,0.48)',
    haptic: 'verify',
    playAudio: playButlerPoutySound,
  },
  {
    id: 'singing',
    badge: '♪ 欢乐轻哼',
    badgeClass:
      'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-300/40',
    dotClass: 'bg-teal-500',
    accentColor: '#14b8a6',
    speechText: '♪ 哼着小曲待命，点我对话',
    subText: '今日宜出行，随时为您效劳',
    modalSpeechText: '♪ 哼着小曲待命中，戴上眼镜透视实景',
    modalSubText: '已为您唤醒 AR 全息目镜，点击立即开启空间视角',
    bgGradient: 'linear-gradient(135deg, var(--pri-d) 0%, var(--pri) 100%)',
    shadowColor: 'rgba(13,148,136,0.48)',
    haptic: 'verify',
    playAudio: playButlerSingingMelody,
  },
  {
    id: 'dizzy',
    badge: '💫 晕头转向',
    badgeClass:
      'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-300/40',
    dotClass: 'bg-violet-500',
    accentColor: '#8b5cf6',
    speechText: '哎呀好晕~ 星星都在转了！',
    subText: '快放开我，点我开启清晰对话~',
    modalSpeechText: '哎呀好晕~ 眼镜里星星都在转了！',
    modalSubText: '快点击管家眼镜，开启360°空间定锚透视~',
    bgGradient: 'linear-gradient(135deg, #8b5cf6 0%, #06b6d4 100%)',
    shadowColor: 'rgba(139,92,246,0.48)',
    haptic: 'save',
    playAudio: playButlerDizzySound,
  },
  {
    id: 'tickle',
    badge: '(≧∇≦) 咯咯直笑',
    badgeClass:
      'bg-pink-500/15 text-pink-700 dark:text-pink-300 border-pink-300/40',
    dotClass: 'bg-pink-500',
    accentColor: '#ec4899',
    speechText: '哈哈别按啦！人家超怕痒的~',
    subText: '点我立即召唤专属管家',
    modalSpeechText: '哈哈别按啦！人家超怕痒的~',
    modalSubText: '目镜已点亮，点击管家眼镜进入实景核销视界',
    bgGradient: 'linear-gradient(135deg, #ec4899 0%, #f59e0b 100%)',
    shadowColor: 'rgba(236,72,153,0.48)',
    haptic: 'tap',
    playAudio: playButlerTickleSound,
  },
  {
    id: 'supercharge',
    badge: '⚡ 100% 满电',
    badgeClass:
      'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-300/40',
    dotClass: 'bg-emerald-500',
    accentColor: '#10b981',
    speechText: '哔哔！超能待命，管家已就绪',
    subText: '行程、接驳、气象随时呼叫',
    modalSpeechText: '哔哔！AR 空间视界全息目镜已充能就绪',
    modalSubText: '点击管家眼镜，即刻进入360°空间定位与风场雷达',
    bgGradient: 'linear-gradient(135deg, #0284c7 0%, #10b981 100%)',
    shadowColor: 'rgba(2,132,199,0.48)',
    haptic: 'verify',
    playAudio: playButlerSuperchargeSound,
  },
  {
    id: 'surprise',
    badge: '✨ 惊喜发现',
    badgeClass:
      'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-400/45',
    dotClass: 'bg-amber-500',
    accentColor: '#f59e0b',
    speechText: '哇！为您解锁高光惊喜礼遇啦！',
    subText: '独家隐藏福利与最优方案已就位~',
    modalSpeechText: '哇！为您发掘到了高光惊喜隐藏福利！',
    modalSubText: '关键推荐与限时礼遇已就绪，点击查看专属详情',
    bgGradient: 'linear-gradient(135deg, #f59e0b 0%, #ec4899 100%)',
    shadowColor: 'rgba(245,158,11,0.52)',
    haptic: 'verify',
    playAudio: playButlerSurpriseSound,
  },
  {
    id: 'playful',
    badge: '😜 俏皮眨眼',
    badgeClass:
      'bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300 border-fuchsia-300/45',
    dotClass: 'bg-fuchsia-500',
    accentColor: '#d946ef',
    speechText: '嘿嘿~ 悄悄给您留了小彩蛋攻略！',
    subText: '点我解锁管家私藏玩法与暗号~',
    modalSpeechText: '嘿嘿~ 这份私藏彩蛋攻略我只悄悄告诉您！',
    modalSubText: '管家灵动暗号已触发，关键时刻有惊喜哦~',
    bgGradient: 'linear-gradient(135deg, #d946ef 0%, #6366f1 100%)',
    shadowColor: 'rgba(217,70,239,0.48)',
    haptic: 'tap',
    playAudio: playButlerPlayfulSound,
  },
];

export function getButlerReactionConfig(
  kind: ButlerReactionKind
): ButlerReactionConfig {
  return (
    BUTLER_REACTION_CONFIGS.find((c) => c.id === kind) ??
    BUTLER_REACTION_CONFIGS[0]
  );
}

export type PersonaArchetypeId =
  | 'explorer'
  | 'relaxation'
  | 'aesthetic'
  | 'social_festive'
  | 'planner'
  | 'balanced';

export interface PersonaEmotionProfile {
  archetype: PersonaArchetypeId;
  archetypeLabel: string;
  toneBadge: string;
  emotionBoosts: Partial<Record<ButlerReplyEmotion, number>>;
  reactionWeights: Record<ButlerReactionKind, number>;
  defaultHeaderReaction: ButlerReactionKind;
  preferredHappyMorphTarget: ButlerReactionKind;
  welcomeEmotion: ButlerReplyEmotion;
  welcomeEmotionLabel: string;
  welcomeQuickPrompts: string[];
  replyStyleHint: string;
  buildWelcomeToneLine: (persona: VacationPersonaResult | null) => string;
  buildReplyClosingTone: (persona: VacationPersonaResult | null) => string;
}

const NEUTRAL_REACTION_WEIGHTS: Record<ButlerReactionKind, number> = {
  pouty: 1,
  singing: 1,
  dizzy: 1,
  tickle: 1,
  supercharge: 1,
  surprise: 1,
  playful: 1,
};

const PERSONA_PROFILES: Record<PersonaArchetypeId, PersonaEmotionProfile> = {
  explorer: {
    archetype: 'explorer',
    archetypeLabel: '探索型',
    toneBadge: '探索共振',
    emotionBoosts: {
      enthusiastic: 1.55,
      surprised: 1.45,
      playful: 1.1,
      happy: 0.9,
    },
    reactionWeights: {
      surprise: 3.8,
      playful: 3.1,
      tickle: 2.2,
      supercharge: 1.9,
      singing: 1.1,
      dizzy: 1.0,
      pouty: 0.5,
    },
    defaultHeaderReaction: 'surprise',
    preferredHappyMorphTarget: 'surprise',
    welcomeEmotion: 'enthusiastic',
    welcomeEmotionLabel: '探索共振',
    welcomeQuickPrompts: [
      '解锁小众秘境玩法',
      '查待核销体验节点',
      '当季高光探索机位',
      '今日天气与户外装备',
    ],
    replyStyleHint: '轻快跃动、富有发现感与探索激情，优先挖掘小众秘境与惊喜隐藏玩法',
    buildWelcomeToneLine: (p) =>
      `已捕捉到您的「**${p?.personaName ?? '探索型'}**」度假频率——今天我也会保持元气好奇心，随时带您解锁地图之外的高光秘境与限定彩蛋！`,
    buildReplyClosingTone: () =>
      '如果您还想挖掘周边鲜为人知的小众动线或日出日落秘境机位，随时喊我探索！',
  },
  relaxation: {
    archetype: 'relaxation',
    archetypeLabel: '休憩型',
    toneBadge: '松弛疗愈',
    emotionBoosts: {
      warm: 1.65,
      attentive: 1.25,
      thoughtful: 0.9,
      happy: 0.65,
    },
    reactionWeights: {
      singing: 4.0,
      tickle: 2.4,
      supercharge: 1.8,
      dizzy: 1.4,
      playful: 0.9,
      surprise: 0.8,
      pouty: 0.45,
    },
    defaultHeaderReaction: 'singing',
    preferredHappyMorphTarget: 'singing',
    welcomeEmotion: 'warm',
    welcomeEmotionLabel: '松弛守候',
    welcomeQuickPrompts: [
      '找一处人少私汤慢旅',
      '查我的核销通行码',
      '不赶路的放空动线',
      '今日温差与舒心穿衣',
    ],
    replyStyleHint: '柔和舒缓、不疾不徐、贴心留白，注重私密静谧体验、减压与零赶路安排',
    buildWelcomeToneLine: (p) =>
      `已同步您的「**${p?.personaName ?? '休憩型'}**」松弛节奏——假期不必赶路，我会为您过滤喧嚣，备好清静私汤、柔和动线与随时兜底的妥帖照料。`,
    buildReplyClosingTone: () =>
      '您只管放慢脚步安心休整，接驳、留座与一切琐事都交给我来轻声协调。',
  },
  aesthetic: {
    archetype: 'aesthetic',
    archetypeLabel: '风雅审美型',
    toneBadge: '诗意共鸣',
    emotionBoosts: {
      thoughtful: 1.45,
      enthusiastic: 1.15,
      warm: 1.0,
      festive: 0.75,
    },
    reactionWeights: {
      dizzy: 3.4,
      singing: 2.9,
      playful: 2.3,
      surprise: 2.1,
      tickle: 1.5,
      supercharge: 1.2,
      pouty: 0.55,
    },
    defaultHeaderReaction: 'dizzy',
    preferredHappyMorphTarget: 'tickle',
    welcomeEmotion: 'thoughtful',
    welcomeEmotionLabel: '灵感共鸣',
    welcomeQuickPrompts: [
      '光影绝佳的旅拍机位',
      '在地风物私宴推荐',
      '查行程核销进度',
      '非遗手作与文化沙龙',
    ],
    replyStyleHint: '细腻优雅、重光影构图与在地风物叙事，兼顾审美格调与风味细节',
    buildWelcomeToneLine: (p) =>
      `已读懂您的「**${p?.personaName ?? '审美灵感派'}**」风雅视角——无论是黄金时段的光影构图，还是隐于巷陌的在地风物，我都会为您细细甄选。`,
    buildReplyClosingTone: () =>
      '需要调整至光影更柔顺的时段或加约在地风物体验，随时告诉我。',
  },
  social_festive: {
    archetype: 'social_festive',
    archetypeLabel: '欢聚仪式型',
    toneBadge: '欢喜同频',
    emotionBoosts: {
      happy: 1.6,
      festive: 1.5,
      playful: 1.3,
      surprised: 1.0,
    },
    reactionWeights: {
      tickle: 3.8,
      playful: 3.2,
      surprise: 2.6,
      singing: 2.0,
      supercharge: 1.5,
      dizzy: 0.9,
      pouty: 0.65,
    },
    defaultHeaderReaction: 'tickle',
    preferredHappyMorphTarget: 'tickle',
    welcomeEmotion: 'happy',
    welcomeEmotionLabel: '欢聚同行',
    welcomeQuickPrompts: [
      '亲子欢聚定制推荐',
      '预约专属接驳与礼遇',
      '查我的核销通行码',
      '节庆氛围特别布置',
    ],
    replyStyleHint: '明快热络、充满欢庆仪式感与同伴关怀，善于营造惊喜与互动乐趣',
    buildWelcomeToneLine: (p) =>
      `已接入您的「**${p?.personaName ?? '欢聚乐活派'}**」快乐磁场——无论是结伴同游的趣味玩法还是满分仪式感布置，我都已蓄满欢喜随时待命！`,
    buildReplyClosingTone: () =>
      '若有庆生惊喜、多人专车或贴心小彩蛋想悄悄安排，尽管向我眨眼示意！',
  },
  planner: {
    archetype: 'planner',
    archetypeLabel: '秩序掌控型',
    toneBadge: '稳妥护航',
    emotionBoosts: {
      reassuring: 1.6,
      thoughtful: 1.4,
      attentive: 1.05,
    },
    reactionWeights: {
      supercharge: 4.0,
      dizzy: 2.5,
      singing: 2.0,
      surprise: 1.4,
      tickle: 1.2,
      playful: 0.85,
      pouty: 0.55,
    },
    defaultHeaderReaction: 'supercharge',
    preferredHappyMorphTarget: 'supercharge',
    welcomeEmotion: 'reassuring',
    welcomeEmotionLabel: '稳妥护航',
    welcomeQuickPrompts: [
      '核验全部待核销节点',
      '出示全包通行码',
      '核查积分与优惠券',
      '错峰接驳与开票服务',
    ],
    replyStyleHint: '条理清晰、数据明确、高效率兜底，优先给出精确时段、码号与备选预案',
    buildWelcomeToneLine: (p) =>
      `已对齐您的「**${p?.personaName ?? '秩序规划派'}**」高效节奏——关键节点时间窗、核销凭证、接驳专车与气象备用方案均已为您实时锁定备查。`,
    buildReplyClosingTone: () =>
      '所有时间窗与凭证均已对齐校验，如需一键核销或提前锁单派车可直达执行。',
  },
  balanced: {
    archetype: 'balanced',
    archetypeLabel: '随心漫游',
    toneBadge: '专属定制',
    emotionBoosts: {},
    reactionWeights: NEUTRAL_REACTION_WEIGHTS,
    defaultHeaderReaction: 'singing',
    preferredHappyMorphTarget: 'tickle',
    welcomeEmotion: 'warm',
    welcomeEmotionLabel: '温情迎候',
    welcomeQuickPrompts: [
      '出示我的核销通行码',
      '查剩余未核销项目',
      '推荐当季避世套餐',
      '今日目的地天气与穿衣',
    ],
    replyStyleHint: '亲切专业、从容细致，兼顾松弛度假体验与高效行程保障',
    buildWelcomeToneLine: () => '',
    buildReplyClosingTone: () => '',
  },
};

export function classifyVacationPersonaArchetype(
  persona?: VacationPersonaResult | null
): PersonaArchetypeId {
  if (!persona) return 'balanced';
  const corpus = [
    persona.personaName,
    persona.personaTag,
    ...(persona.personaSubTags ?? []),
    persona.analysis,
  ]
    .filter(Boolean)
    .join(' ');

  if (
    /探索|探险|冒险|秘境|猎奇|徒步|野奢|山野|踏浪|冲浪|跃动|开拓|奇趣|奔赴|追风|探寻|极限|越野/.test(
      corpus
    )
  ) {
    return 'explorer';
  }
  if (
    /休憩|松弛|疗愈|慢旅|隐居|放空|躺平|静谧|温泉|私汤|竹林|茶叙|禅意|慵懒|舒缓|舒展|避世|独处|养生|睡眠/.test(
      corpus
    )
  ) {
    return 'relaxation';
  }
  if (
    /派对|欢聚|亲子|家庭|节庆|狂欢|热闹|仪式感|蜜月|庆典|社交|活力|合家欢|童趣/.test(
      corpus
    )
  ) {
    return 'social_festive';
  }
  if (
    /文艺|美学|摄影|旅拍|人文|古镇|非遗|风物|美食|味蕾|咖啡|诗意|浪漫|艺术|建筑|手作|灵感/.test(
      corpus
    )
  ) {
    return 'aesthetic';
  }
  if (
    /规划|高效|精准|尊享|奢华|秩序|掌控|商务|VIP|稳妥|从容|细致|条理|攻略派/.test(
      corpus
    )
  ) {
    return 'planner';
  }

  switch (persona.idealTheme) {
    case 'ocean':
    case 'snow':
    case 'desert':
    case 'grassland':
      return 'explorer';
    case 'forest':
    case 'autumn':
      return 'relaxation';
    case 'heritage':
    case 'blossom':
      return 'aesthetic';
    case 'city':
      return 'planner';
    default:
      return 'relaxation';
  }
}

export function resolvePersonaEmotionProfile(
  persona?: VacationPersonaResult | null
): PersonaEmotionProfile {
  const archetype = classifyVacationPersonaArchetype(persona);
  return PERSONA_PROFILES[archetype];
}

export function pickWeightedButlerReaction(
  persona?: VacationPersonaResult | null,
  excludeKind?: ButlerReactionKind | null,
  seedHint?: number
): ButlerReactionKind {
  const profile = resolvePersonaEmotionProfile(persona);
  const candidates = (
    Object.keys(profile.reactionWeights) as ButlerReactionKind[]
  ).filter((k) => k !== excludeKind);

  const pool =
    candidates.length > 0
      ? candidates
      : (Object.keys(profile.reactionWeights) as ButlerReactionKind[]);

  const totalWeight = pool.reduce(
    (sum, k) => sum + Math.max(0.1, profile.reactionWeights[k] ?? 1),
    0
  );

  const rand =
    typeof seedHint === 'number'
      ? Math.abs(Math.sin(seedHint * 9301 + 49297)) % 1
      : Math.random();
  let cursor = rand * totalWeight;

  for (const kind of pool) {
    cursor -= Math.max(0.1, profile.reactionWeights[kind] ?? 1);
    if (cursor <= 0) {
      return kind;
    }
  }
  return pool[0];
}
