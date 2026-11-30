import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  ChevronRight,
  Compass,
  Landmark,
  Sparkles,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { PACKAGES, THEME_LIBRARY } from '../data/resortData';
import { PackageItem, ThemeKey } from '../types/resort';
import { triggerHapticFeedback } from '../utils/haptics';
import { APPLE_EASE, APPLE_SPRING_SNAPPY } from '../utils/motionPrimitives';
import {
  SegmentedSlidePill,
  StaggerRevealItem,
  useScrollReveal,
} from './MotionPrimitives';
import { ThemeArtwork } from './ThemeArtwork';

export type CustomsCategoryKey = 'all' | 'exotic' | 'heritage' | 'nature';

export interface CulturalDimensionScore {
  label: string;
  score: number;
  highlight: string;
}

export interface RegionalCustomsItem {
  id: string;
  category: Exclude<CustomsCategoryKey, 'all'>;
  destination: string;
  region: string;
  exoticVibe: string;
  theme: ThemeKey;
  gradient: 'g1' | 'g2' | 'g3' | 'g4';
  culturalIndex: {
    totalScore: number;
    levelLabel: string;
    levelTag: string;
    dimensions: CulturalDimensionScore[];
    curatedTip: string;
  };
  distinctiveCulture: {
    title: string;
    brief: string;
  };
  landmarkArchitecture: {
    landmarks: string;
  };
  seasonalLandscape: {
    seasonLabel: string;
    bestMonth: string;
  };
  associatedPackageId: string;
}

const CUSTOMS_CATEGORY_TABS: Array<{ key: CustomsCategoryKey; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'exotic', label: '边疆异域' },
  { key: 'heritage', label: '人文古建' },
  { key: 'nature', label: '山海秘境' },
];

export const REGIONAL_CUSTOMS_DATA: RegionalCustomsItem[] = [
  {
    id: 'customs-kanas',
    category: 'exotic',
    destination: '喀纳斯',
    region: '新疆阿勒泰',
    exoticVibe: '图瓦木楞部落风情',
    theme: 'autumn',
    gradient: 'g1',
    culturalIndex: {
      totalScore: 97,
      levelLabel: '阿尔泰原始部落遗产',
      levelTag: '图瓦古村',
      dimensions: [
        { label: '非遗民俗', score: 98, highlight: '图瓦「楚尔」草乐 · 毛皮滑雪板' },
        { label: '地标古建', score: 94, highlight: '全木榫卯人字木楞房 · 观鱼台' },
        { label: '在地风物', score: 96, highlight: '额尔齐斯冷水烤鱼 · 奶酒酥油' },
        { label: '时令美学', score: 99, highlight: '翡翠变色湖 · 神仙湾晨雾' },
      ],
      curatedTip:
        '破晓前沿神仙湾木栈道听图瓦草乐吹奏，看晨雾贴着翡翠湖面缓缓流淌。',
    },
    distinctiveCulture: {
      title: '楚尔草乐与古老滑雪',
      brief: '以中空草茎吹奏风声水韵，全木榫卯人字木屋散落雪岭白桦林间。',
    },
    landmarkArchitecture: {
      landmarks: '图瓦老村木屋群 · 观鱼台',
    },
    seasonalLandscape: {
      seasonLabel: '翡翠变色湖 · 晨雾白桦',
      bestMonth: '6月–10月',
    },
    associatedPackageId: 'pkg-kanas-autumn',
  },
  {
    id: 'customs-hulun',
    category: 'exotic',
    destination: '呼伦贝尔',
    region: '中俄蒙边境',
    exoticVibe: '草原长调与俄式木刻楞',
    theme: 'grassland',
    gradient: 'g1',
    culturalIndex: {
      totalScore: 96,
      levelLabel: '中俄蒙交界游牧史诗',
      levelTag: '联合国非遗',
      dimensions: [
        { label: '非遗民俗', score: 98, highlight: '蒙古族长调 · 呼麦 · 马头琴' },
        { label: '地标古建', score: 93, highlight: '金帐汗毡房 · 恩和俄式木刻楞' },
        { label: '在地风物', score: 97, highlight: '手把肉 · 现烤列巴 · 察干伊德' },
        { label: '时令美学', score: 96, highlight: '莫日格勒九曲落日 · 草原星夜' },
      ],
      curatedTip:
        '黄昏登高俯瞰莫日格勒九曲玉带，夜宿恩和原木雕花木刻楞小屋品现烤列巴。',
    },
    distinctiveCulture: {
      title: '长调呼麦 · 边境木刻楞',
      brief: '游牧长调迎宾下马酒与彩绘俄式尖顶木屋交融，演绎边境草原双面风情。',
    },
    landmarkArchitecture: {
      landmarks: '金帐汗大营 · 恩和木刻楞',
    },
    seasonalLandscape: {
      seasonLabel: '九曲碧野 · 骏马流光',
      bestMonth: '6月–9月',
    },
    associatedPackageId: 'pkg-hulun-grass',
  },
  {
    id: 'customs-hongcun',
    category: 'heritage',
    destination: '宏村',
    region: '安徽黄山',
    exoticVibe: '水墨徽派三雕古村',
    theme: 'heritage',
    gradient: 'g2',
    culturalIndex: {
      totalScore: 99,
      levelLabel: '世界文化遗产典范',
      levelTag: '徽州非遗',
      dimensions: [
        { label: '非遗民俗', score: 98, highlight: '徽墨歙砚 · 徽州三雕 · 新安理学' },
        { label: '地标古建', score: 99, highlight: '承志堂百雕楼 · 月沼 · 南湖画桥' },
        { label: '在地风物', score: 96, highlight: '黄山毛峰 · 臭鳜鱼 · 腊八豆腐' },
        { label: '时令美学', score: 98, highlight: '月沼晨雾倒影 · 塔川秋色' },
      ],
      curatedTip:
        '清晨 06:20 漫步月沼青石板巷，细赏承志堂贴金木雕与南宋牛形水系营造智慧。',
    },
    distinctiveCulture: {
      title: '牛形古水系 · 徽州三雕',
      brief: '家家清泉穿门而过，粉墙黛瓦间镌刻着百年徽商文脉与贴金木雕绝艺。',
    },
    landmarkArchitecture: {
      landmarks: '月沼半月塘 · 承志堂 · 南湖',
    },
    seasonalLandscape: {
      seasonLabel: '烟雨画桥 · 水墨倒影',
      bestMonth: '3月–5月 / 10月–11月',
    },
    associatedPackageId: 'pkg-huizhou-family',
  },
  {
    id: 'customs-nyingchi',
    category: 'exotic',
    destination: '林芝',
    region: '西藏林芝',
    exoticVibe: '工布藏乡与雪域桃谷',
    theme: 'blossom',
    gradient: 'g1',
    culturalIndex: {
      totalScore: 97,
      levelLabel: '雪域江南人文秘境',
      levelTag: '工布非遗',
      dimensions: [
        { label: '非遗民俗', score: 97, highlight: '工布射响箭 · 门巴萨玛古调' },
        { label: '地标古建', score: 95, highlight: '秀巴千年古堡 · 索松村碉房' },
        { label: '在地风物', score: 98, highlight: '墨脱手凿石锅鸡 · 野生松茸' },
        { label: '时令美学', score: 99, highlight: '南迦巴瓦日照金山 · 百年野桃' },
      ],
      curatedTip:
        '在索松村悬崖藏式院落守候南迦巴瓦神峰破云，品热气腾腾的墨脱石锅松茸鸡。',
    },
    distinctiveCulture: {
      title: '工布响箭 · 墨脱石锅宴',
      brief: '工布藏家着毛呢古袍射响箭祈福，手凿皂石锅慢炖高原松茸鲜香浓郁。',
    },
    landmarkArchitecture: {
      landmarks: '南迦巴瓦峰 · 秀巴千年古堡',
    },
    seasonalLandscape: {
      seasonLabel: '雪峰野桃 · 碧江云海',
      bestMonth: '3月–4月 / 9月–10月',
    },
    associatedPackageId: 'pkg-nyingchi-blossom',
  },
  {
    id: 'customs-tengger',
    category: 'exotic',
    destination: '腾格里',
    region: '宁夏中卫',
    exoticVibe: '古丝路大漠星野渡口',
    theme: 'desert',
    gradient: 'g1',
    culturalIndex: {
      totalScore: 94,
      levelLabel: '丝路大漠星空奇观',
      levelTag: '暗夜营地',
      dimensions: [
        { label: '非遗民俗', score: 95, highlight: '黄河羊皮筏子 · 西北花儿民歌' },
        { label: '地标古建', score: 92, highlight: '沙漠星星穹顶 · 明长城烽燧' },
        { label: '在地风物', score: 95, highlight: '中宁枸杞 · 滩羊手抓肉' },
        { label: '时令美学', score: 96, highlight: '长河落日 · 零光污沙漠银河' },
      ],
      curatedTip:
        '日暮乘非遗羊皮筏子顺黄河而下，入夜卧于沙脊穹顶露台仰望璀璨银河拱桥。',
    },
    distinctiveCulture: {
      title: '黄河羊皮筏 · 丝路驼铃',
      brief: '整羊皮古法扎成古老渡筏横渡母亲河，与草方格治沙奇迹共写大漠史诗。',
    },
    landmarkArchitecture: {
      landmarks: '沙漠星星穹顶 · 沙坡头水车',
    },
    seasonalLandscape: {
      seasonLabel: '长河落日 · 银河天幕',
      bestMonth: '5月–10月',
    },
    associatedPackageId: 'pkg-tengger-desert',
  },
  {
    id: 'customs-moganshan',
    category: 'heritage',
    destination: '莫干山',
    region: '浙江德清',
    exoticVibe: '万国石筑老别墅山居',
    theme: 'forest',
    gradient: 'g1',
    culturalIndex: {
      totalScore: 96,
      levelLabel: '近代万国建筑博物馆',
      levelTag: '百年石堡',
      dimensions: [
        { label: '非遗民俗', score: 94, highlight: '莫干黄芽制茶 · 山林竹编' },
        { label: '地标古建', score: 98, highlight: '芦花荡老别墅群 · 裸心石堡' },
        { label: '在地风物', score: 95, highlight: '高山野笋 · 竹林茶宴焖饭' },
        { label: '时令美学', score: 97, highlight: '盛夏幽篁避暑 · 深秋水杉红枫' },
      ],
      curatedTip:
        '沿荫山街寻访掩映在金钱松间的百年欧式石头洋房，品一杯现炒莫干黄芽清茶。',
    },
    distinctiveCulture: {
      title: '中西石筑 · 黄芽禅茶',
      brief: '两百余幢近代欧式石堡掩映江南翠竹，英伦壁炉与青瓦屋檐奇妙共生。',
    },
    landmarkArchitecture: {
      landmarks: '芦花荡别墅群 · 裸心堡',
    },
    seasonalLandscape: {
      seasonLabel: '万亩幽篁 · 鸣泉翠雾',
      bestMonth: '4月–10月',
    },
    associatedPackageId: 'pkg-moganshan-cloud',
  },
  {
    id: 'customs-shanghai',
    category: 'heritage',
    destination: '上海',
    region: '华东都市',
    exoticVibe: '海派万国建筑与石库门',
    theme: 'city',
    gradient: 'g1',
    culturalIndex: {
      totalScore: 95,
      levelLabel: '海派摩登多元风情',
      levelTag: 'Art Deco',
      dimensions: [
        { label: '非遗民俗', score: 94, highlight: '海派盘扣旗袍 · 江南评弹雅集' },
        { label: '地标古建', score: 98, highlight: '外滩万国建筑群 · 武康大楼' },
        { label: '在地风物', score: 95, highlight: '精品手冲咖啡 · 海派本帮酥点' },
        { label: '时令美学', score: 93, highlight: '法桐落叶街区 · 浦江夜色霓虹' },
      ],
      curatedTip:
        '从武康大楼穿行至梧桐洋房露台，傍晚看万国钟楼在浦江晚霞中依次亮灯。',
    },
    distinctiveCulture: {
      title: '海派摩登 · 梧桐咖啡香',
      brief: '清水红砖石库门里弄与 Art Deco 街角建筑共织出兼容并蓄的海派日常。',
    },
    landmarkArchitecture: {
      landmarks: '外滩万国群 · 武康大楼',
    },
    seasonalLandscape: {
      seasonLabel: '梧桐光影 · 浦江星夜',
      bestMonth: '4月–5月 / 10月–11月',
    },
    associatedPackageId: 'pkg-shanghai-roof',
  },
  {
    id: 'customs-dongji',
    category: 'nature',
    destination: '东极岛',
    region: '浙江舟山',
    exoticVibe: '海上布达拉宫石屋渔村',
    theme: 'ocean',
    gradient: 'g1',
    culturalIndex: {
      totalScore: 94,
      levelLabel: '纯正东海海洋原石聚落',
      levelTag: '中国最东极',
      dimensions: [
        { label: '非遗民俗', score: 95, highlight: '舟山渔歌号子 · 渔绳结工艺' },
        { label: '地标古建', score: 93, highlight: '青浜岛悬崖石屋 · 东极灯塔' },
        { label: '在地风物', score: 97, highlight: '海钓大黄鱼 · 舟山梭子蟹' },
        { label: '时令美学', score: 96, highlight: '东海第一缕日出 · 初夏蓝眼泪' },
      ],
      curatedTip:
        '凌晨 04:30 守候东极红白灯塔崖壁迎接第一缕日出，再探访青浜岛悬崖石城。',
    },
    distinctiveCulture: {
      title: '舟山渔歌 · 原石筑屋',
      brief: '岛民以花岗岩干垒防台风石屋面朝太平洋，伴随千年开洋渔歌看潮起潮落。',
    },
    landmarkArchitecture: {
      landmarks: '青浜岛石屋群 · 东极灯塔',
    },
    seasonalLandscape: {
      seasonLabel: '曙光破晓 · 蓝眼泪荧光',
      bestMonth: '5月–10月',
    },
    associatedPackageId: 'pkg-dongji-listen',
  },
  {
    id: 'customs-changbai',
    category: 'nature',
    destination: '长白山',
    region: '吉林白山',
    exoticVibe: '关东圣山火山温泉',
    theme: 'snow',
    gradient: 'g1',
    culturalIndex: {
      totalScore: 97,
      levelLabel: '国家级采参非遗山地',
      levelTag: '三江之源',
      dimensions: [
        { label: '非遗民俗', score: 97, highlight: '「放山」采参习俗 · 满族剪纸' },
        { label: '地标古建', score: 95, highlight: '天池十六峰 · 聚龙火山汤池' },
        { label: '在地风物', score: 96, highlight: '林下野山参 · 椴树雪蜜松茸' },
        { label: '时令美学', score: 99, highlight: '天池深蓝镜面 · 雾凇林海' },
      ],
      curatedTip:
        '沿长白瀑布栈道品尝火山温泉蛋，入夜浸泡于雪杉环抱的聚龙户外硫磺汤池。',
    },
    distinctiveCulture: {
      title: '放山采参 · 火山木楞屋',
      brief: '百年「放山」采参古礼敬畏山林生灵，原木木楞建筑与地热温泉共成奇观。',
    },
    landmarkArchitecture: {
      landmarks: '天池十六峰 · 聚龙温泉群',
    },
    seasonalLandscape: {
      seasonLabel: '天池映雪 · 温泉生烟',
      bestMonth: '6月–9月 / 12月–3月',
    },
    associatedPackageId: 'pkg-changbai-snow',
  },
];

interface RegionalCustomsSectionProps {
  powerSavingMode?: boolean;
  onSelectPackage?: (pkg: PackageItem) => void;
  onSelectDestination?: (destName: string) => void;
  onOpenAll?: () => void;
}

export const RegionalCustomsSection: React.FC<RegionalCustomsSectionProps> = ({
  powerSavingMode = false,
  onSelectPackage,
  onSelectDestination,
  onOpenAll,
}) => {
  const [selectedCategory, setSelectedCategory] =
    useState<CustomsCategoryKey>('all');
  const [pinnedCustomsId, setPinnedCustomsId] = useState<string | null>(null);
  const [hoveredCustomsId, setHoveredCustomsId] = useState<string | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const {
    ref: sectionRef,
    isRevealed,
    shouldReduce,
  } = useScrollReveal<HTMLElement>({
    disabled: powerSavingMode,
  });

  const visibleItems = useMemo(() => {
    if (selectedCategory === 'all') return REGIONAL_CUSTOMS_DATA;
    return REGIONAL_CUSTOMS_DATA.filter(
      (item) => item.category === selectedCategory
    );
  }, [selectedCategory]);

  useEffect(() => {
    if (!pinnedCustomsId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPinnedCustomsId(null);
        setHoveredCustomsId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pinnedCustomsId]);

  const handleToggleLayer = (item: RegionalCustomsItem) => {
    triggerHapticFeedback('tap', !powerSavingMode);
    setPinnedCustomsId((prev) => (prev === item.id ? null : item.id));
    setHoveredCustomsId(null);
  };

  const handleExplorePackage = (
    e: React.MouseEvent,
    pkgId: string,
    destName: string
  ) => {
    e.stopPropagation();
    triggerHapticFeedback('save', !powerSavingMode);
    const targetPkg = PACKAGES.find((p) => p.id === pkgId);
    if (targetPkg && onSelectPackage) {
      onSelectPackage(targetPkg);
    } else if (onSelectDestination) {
      onSelectDestination(destName);
    }
  };

  return (
    <section
      ref={sectionRef}
      aria-label="异域风情与在地人文"
      className="flex flex-col gap-3"
    >
      {/* 与全站完全统一的板块头部 */}
      <motion.div
        initial={shouldReduce ? false : { opacity: 0, y: 10 }}
        animate={
          isRevealed ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }
        }
        transition={{
          duration: shouldReduce ? 0.1 : 0.34,
          ease: APPLE_EASE,
        }}
        className="flex items-center justify-between gap-2"
      >
        <h2 className="font-editorial text-[18px] sm:text-[20px] font-bold tracking-tight text-[var(--tx)] leading-tight">
          地域与异域风情
        </h2>

        {selectedCategory !== 'all' ? (
          <button
            type="button"
            onClick={() => {
              triggerHapticFeedback('tap', !powerSavingMode);
              setSelectedCategory('all');
            }}
            className="inline-flex items-center gap-1 min-h-9 px-3 rounded-xl text-[12px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] hover:bg-[var(--pri-xl)] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <span>查看全部</span>
            <ChevronRight className="w-4 h-4" strokeWidth={1.6} />
          </button>
        ) : onOpenAll ? (
          <button
            type="button"
            onClick={() => {
              triggerHapticFeedback('tap', !powerSavingMode);
              onOpenAll();
            }}
            className="inline-flex items-center gap-1 min-h-9 px-3 rounded-xl text-[12px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] hover:bg-[var(--pri-xl)] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <span>全部风情</span>
            <ChevronRight className="w-4 h-4" strokeWidth={1.6} />
          </button>
        ) : null}
      </motion.div>

      {/* 与发现页完全统一的分段选择器 */}
      <div
        role="tablist"
        aria-label="风情目的地分类"
        className="grid grid-cols-4 w-full sm:w-auto sm:inline-grid sm:min-w-[360px] gap-1 p-1 rounded-xl bg-[var(--card)] border border-[var(--line)]"
      >
        {CUSTOMS_CATEGORY_TABS.map((tab) => {
          const active = selectedCategory === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                if (!active) {
                  triggerHapticFeedback('tap', !powerSavingMode);
                  setSelectedCategory(tab.key);
                  setPinnedCustomsId(null);
                  setHoveredCustomsId(null);
                  scrollContainerRef.current?.scrollTo({
                    left: 0,
                    behavior: powerSavingMode ? 'auto' : 'smooth',
                  });
                }
              }}
              className={`relative min-w-0 min-h-[36px] truncate py-1.5 px-3 rounded-lg text-[12px] whitespace-nowrap cursor-pointer transition-colors ${
                active
                  ? 'text-[var(--pri-d)] dark:text-[var(--tx)] font-semibold'
                  : 'text-[var(--tx2)] hover:text-[var(--tx)] font-medium'
              }`}
            >
              {active && (
                <SegmentedSlidePill
                  layoutId="regional-customs-tab-pill"
                  className="bg-[var(--pri-xl)] dark:bg-[var(--bg)] shadow-2xs"
                />
              )}
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 横向卡片流：支持磁吸对齐、分类切换过渡与右缘渐隐提示 */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={selectedCategory}
          ref={scrollContainerRef}
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={
            powerSavingMode
              ? { opacity: 0, transition: { duration: 0.08 } }
              : { opacity: 0, y: -6, transition: { duration: 0.12, ease: APPLE_EASE } }
          }
          onPointerDown={(e) => e.stopPropagation()}
          className="w-full min-w-0 flex items-stretch gap-4 overflow-x-auto no-scrollbar py-1 -my-1 pr-4 scroll-smooth snap-x snap-mandatory [mask-image:linear-gradient(to_right,black_calc(100%-20px),transparent)]"
        >
          {visibleItems.map((item, cardIdx) => {
          const themeMeta = THEME_LIBRARY[item.theme];
          const isLayerOpen =
            pinnedCustomsId === item.id || hoveredCustomsId === item.id;

          return (
            <StaggerRevealItem
              key={`${selectedCategory}-${item.id}`}
              revealed={isRevealed}
              index={cardIdx}
              powerSavingMode={powerSavingMode}
              className="w-[252px] sm:w-[264px] lg:w-[272px] shrink-0 snap-start flex"
            >
              <article
                data-theme={item.theme}
                onMouseLeave={() => {
                  if (hoveredCustomsId === item.id) {
                    setHoveredCustomsId(null);
                  }
                }}
                className="group relative w-full rounded-2xl bg-[var(--card)] surface-card-interactive overflow-hidden flex flex-col select-none"
              >
              {/* 顶部艺术主题插画区 (与 PackageCard / 本周错峰立省 保持一致高度与构图) */}
              <div
                onClick={() => handleToggleLayer(item)}
                className="relative h-32 w-full overflow-hidden cursor-pointer shrink-0"
              >
                <ThemeArtwork
                  theme={item.theme}
                  gradient={item.gradient}
                  compact
                  className="w-full h-full transition-transform duration-500 ease-out group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />

                {/* 右上角：悬浮文化指数触发标签 */}
                <button
                  type="button"
                  onMouseEnter={(e) => {
                    if (
                      (e.nativeEvent as PointerEvent).pointerType !== 'touch'
                    ) {
                      setHoveredCustomsId(item.id);
                    }
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggleLayer(item);
                  }}
                  aria-label={`查看 ${item.destination} 文化指数 ${item.culturalIndex.totalScore}`}
                  className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/48 hover:bg-black/68 backdrop-blur-xs border border-white/25 text-[12px] font-medium text-white cursor-pointer transition-colors tabular-nums"
                >
                  <Sparkles className="w-[14px] h-[14px] text-amber-300 shrink-0" strokeWidth={1.5} />
                  <span>文化指数 {item.culturalIndex.totalScore}</span>
                </button>

                {/* 左下角：目的地与区域 */}
                <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-white text-[12px] font-medium">
                  <span className="inline-flex items-center gap-2 truncate">
                    <span
                      className="w-2 h-2 rounded-full border border-white/80 shrink-0"
                      style={{ backgroundColor: themeMeta.swatch }}
                    />
                    <span className="truncate">{item.destination}</span>
                    <span aria-hidden="true" className="opacity-70">
                      ·
                    </span>
                    <span className="opacity-90 truncate">{item.region}</span>
                  </span>
                  <span className="text-[12px] opacity-90 shrink-0">
                    {item.culturalIndex.levelTag}
                  </span>
                </div>
              </div>

              {/* 下半部分：纯正纸面主题正文区 */}
              <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                <div
                  onClick={() => handleToggleLayer(item)}
                  className="cursor-pointer space-y-2"
                >
                  <div className="text-[12px] font-medium text-[var(--pri-d)] dark:text-[var(--pri)] truncate">
                    {item.distinctiveCulture.title}
                  </div>

                  <h3 className="font-editorial text-[16px] font-semibold text-[var(--tx)] leading-snug truncate">
                    {item.exoticVibe}
                  </h3>

                  <p className="text-[14px] text-[var(--tx2)] font-normal leading-relaxed line-clamp-2">
                    {item.distinctiveCulture.brief}
                  </p>

                  {/* 地标建筑与季节性景观精简信息行（去嵌套盒） */}
                  <div className="pt-1 space-y-1 text-[12px] text-[var(--tx2)]">
                    <div className="flex items-center gap-2 font-medium text-[var(--pri-d)] dark:text-[var(--pri)]">
                      <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
                        <Landmark className="w-[18px] h-[18px]" strokeWidth={1.5} />
                      </span>
                      <span className="truncate">
                        {item.landmarkArchitecture.landmarks}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 truncate">
                        <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
                          <Calendar className="w-[18px] h-[18px] text-[var(--tx3)]" strokeWidth={1.5} />
                        </span>
                        <span className="truncate">
                          {item.seasonalLandscape.seasonLabel}
                        </span>
                      </span>
                      <span className="text-[12px] font-medium text-[var(--tx3)] tabular-nums shrink-0">
                        {item.seasonalLandscape.bestMonth}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 底部快捷交互行（去分割线） */}
                <div className="pt-1 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggleLayer(item);
                    }}
                    className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] hover:underline cursor-pointer"
                  >
                    <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
                      <Compass className="w-[18px] h-[18px]" strokeWidth={1.5} />
                    </span>
                    <span>{isLayerOpen ? '收起指数' : '文化指数'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) =>
                      handleExplorePackage(
                        e,
                        item.associatedPackageId,
                        item.destination
                      )
                    }
                    className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--acc)] hover:brightness-110 cursor-pointer active:scale-95 transition-transform"
                  >
                    <span>看路线</span>
                    <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
                      <ArrowRight className="w-[18px] h-[18px]" strokeWidth={1.5} />
                    </span>
                  </button>
                </div>
              </div>

              {/* 悬浮信息层（Floating Cultural Index Layer） */}
              <AnimatePresence>
                {isLayerOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    transition={
                      powerSavingMode ? { duration: 0.1 } : APPLE_SPRING_SNAPPY
                    }
                    onClick={(e) => e.stopPropagation()}
                    className="absolute inset-0 z-20 p-4 bg-[var(--card)]/98 backdrop-blur-md flex flex-col justify-between border border-[var(--line)] shadow-lg"
                  >
                    <div className="space-y-3 overflow-y-auto no-scrollbar pr-1">
                      {/* 悬浮层头部 */}
                      <div className="flex items-start justify-between gap-2 pb-2">
                        <div className="min-w-0">
                          <div className="text-[12px] font-medium text-[var(--pri-d)] dark:text-[var(--pri)]">
                            {item.destination} · 文化指数
                          </div>
                          <div className="flex items-baseline gap-2 mt-1">
                            <span className="font-editorial text-[24px] font-bold tabular-nums text-[var(--tx)] leading-none">
                              {item.culturalIndex.totalScore}
                            </span>
                            <span className="text-[12px] font-normal text-[var(--tx3)] tabular-nums">
                              / 100
                            </span>
                            <span className="text-[12px] font-semibold text-[var(--acc)] truncate">
                              · {item.culturalIndex.levelLabel}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            triggerHapticFeedback('tap', !powerSavingMode);
                            setPinnedCustomsId(null);
                            setHoveredCustomsId(null);
                          }}
                          aria-label="关闭文化指数详情"
                          className="w-9 h-9 rounded-full bg-[var(--bg)] text-[var(--tx2)] hover:text-[var(--tx)] active:scale-95 flex items-center justify-center cursor-pointer transition-all shrink-0"
                        >
                          <X className="w-[18px] h-[18px]" strokeWidth={1.5} />
                        </button>
                      </div>

                      {/* 四维文化指数条 */}
                      <div className="space-y-2">
                        {item.culturalIndex.dimensions.map((dim, idx) => (
                          <div key={dim.label} className="space-y-1">
                            <div className="flex items-center justify-between text-[12px]">
                              <span className="font-semibold text-[var(--tx)]">
                                {dim.label}
                              </span>
                              <span className="font-semibold text-[var(--pri-d)] dark:text-[var(--pri)] tabular-nums">
                                {dim.score}
                              </span>
                            </div>
                            <div className="w-full h-1.5 rounded-full bg-[var(--pri-l)] overflow-hidden">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${dim.score}%` }}
                                transition={{
                                  duration: powerSavingMode ? 0.1 : 0.45,
                                  delay: powerSavingMode ? 0 : idx * 0.05,
                                  ease: APPLE_EASE,
                                }}
                                className="h-full rounded-full"
                                style={{ backgroundColor: 'var(--pri)' }}
                              />
                            </div>
                            <p className="text-[12px] text-[var(--tx2)] truncate">
                              {dim.highlight}
                            </p>
                          </div>
                        ))}
                      </div>

                      {/* 管家在地游历建议（去内嵌灰盒） */}
                      <p className="pt-1 text-[12px] text-[var(--tx2)] leading-relaxed line-clamp-2">
                        {item.culturalIndex.curatedTip}
                      </p>
                    </div>

                    {/* 底部直达行动按钮 */}
                    <button
                      type="button"
                      onClick={(e) =>
                        handleExplorePackage(
                          e,
                          item.associatedPackageId,
                          item.destination
                        )
                      }
                      className="mt-3 w-full min-h-[40px] px-4 py-2 rounded-xl text-white font-semibold text-[12px] flex items-center justify-center gap-1 cursor-pointer hover:brightness-105 active:scale-[0.98] transition-all shrink-0"
                      style={{ backgroundColor: 'var(--acc)' }}
                    >
                      <span>探索{item.destination}风情路线</span>
                      <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
                        <ArrowRight className="w-[18px] h-[18px]" strokeWidth={1.5} />
                      </span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
              </article>
            </StaggerRevealItem>
          );
        })}
        </motion.div>
      </AnimatePresence>
    </section>
  );
};
