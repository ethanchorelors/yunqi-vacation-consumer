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
