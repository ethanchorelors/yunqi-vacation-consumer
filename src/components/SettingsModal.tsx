import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BatteryCharging,
  BookOpen,
  ChevronDown,
  Compass,
  HelpCircle,
  Languages,
  Moon,
  Navigation,
  SlidersHorizontal,
  Sparkles,
  Sun,
  UserCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  ExpandableCollapse,
  MotionSheet,
  MotionSwitch,
  SegmentedSlidePill,
} from './MotionPrimitives';
import { ItineraryLocale } from '../utils/itineraryI18n';
import { EtiquetteClassroomModule } from './EtiquetteClassroomModule';
import {
  AppThemeSetting,
  ThemePreviewCarousel,
} from './ThemePreviewCarousel';
import { triggerHapticFeedback } from '../utils/haptics';
import { THEME_LIBRARY } from '../data/resortData';

interface SettingsModalProps {
  appTheme: AppThemeSetting;
  isDarkMode: boolean;
  darkModePreference: boolean;
  powerSavingMode: boolean;
  aiFeaturesEnabled: boolean;
  itineraryLocale: ItineraryLocale;
  autoScrollEnabled: boolean;
  isMuted: boolean;
  isOnline: boolean;
  personaEnabled: boolean;
  recommendationEngineEnabled: boolean;
  onApplyAppTheme: (theme: AppThemeSetting) => void;
  onToggleDarkMode: () => void;
  onTogglePowerSaving: () => void;
  onToggleAiFeatures: () => void;
  onChangeItineraryLocale: (locale: ItineraryLocale) => void;
  onToggleAutoScroll: () => void;
  onToggleMute: () => void;
  onTogglePersona: () => void;
  onToggleRecommendationEngine: () => void;
  onClose: () => void;
}

const SETTING_HELP_TEXTS: Record<string, { title: string; desc: string }> = {
  dark_mode: {
    title: '暗夜沉浸美学模式',
    desc: '开启后锁定高雅的暗夜主题，完美适配低光环境，呵护双眼并大幅降低屏幕能耗。',
  },
  locale: {
    title: '多语种漫游语言',
    desc: '无缝切换中文简体与英文漫游视图，让国内外同伴随时随地顺畅查阅行程秘境。',
  },
  ai_features: {
    title: 'AI 避世选品与行程智谋',
    desc: '启用云栖智能引擎，为您实时洞察气候、客流与同伴喜好，提供独家避世路线。',
  },
  power_saving: {
    title: '山野长效低功耗模式',
    desc: '户外游玩时的电量守护神：减弱粒子特效动画、强制深色节能并锁定非关键网络轮询。',
  },
  auto_scroll: {
    title: '行程卡片丝滑寻迹',
    desc: '在多状态行程筛选时，智能平滑滚动聚焦至首张匹配订单，告别手动上下翻找。',
  },
  mute: {
    title: '山野静谧沉浸静音',
    desc: '收起火箭点火轰鸣与轻触微音，在静谧山林或深夜阅读时为您留出一方纯粹安宁。',
  },
  persona: {
    title: '度假人格基因画像',
    desc: '深度记录您的旅行气质（如松弛慢旅、艺术寻踪），让管家与首页推荐完全贴合您的灵魂节奏。',
  },
  rec_engine: {
    title: '心意灵感推荐引擎',
    desc: '基于您的点击涟漪与收藏足迹，动态重构当季避世榜单排序，每一次开启都有惊喜。',
  },
};

export const SettingsModal: React.FC<SettingsModalProps> = ({
  appTheme,
  isDarkMode,
  darkModePreference,
  powerSavingMode,
  aiFeaturesEnabled,
  itineraryLocale,
  autoScrollEnabled,
  isMuted,
  isOnline,
  personaEnabled,
  recommendationEngineEnabled,
  onApplyAppTheme,
  onToggleDarkMode,
  onTogglePowerSaving,
  onToggleAiFeatures,
  onChangeItineraryLocale,
  onToggleAutoScroll,
  onToggleMute,
  onTogglePersona,
  onToggleRecommendationEngine,
  onClose,
}) => {
  const [etiquetteExpanded, setEtiquetteExpanded] = useState(false);
  const [activeTooltipKey, setActiveTooltipKey] = useState<string | null>(null);

  if (typeof document === 'undefined') return null;

  const themeNameZh =
    appTheme === 'neutral'
      ? '默认中性'
      : THEME_LIBRARY[appTheme as keyof typeof THEME_LIBRARY]?.name ?? '度假主题';

  const toggleHelp = (key: string) => {
    triggerHapticFeedback('tap', !powerSavingMode);
    setActiveTooltipKey((current) => (current === key ? null : key));
  };

  return createPortal(
    <MotionSheet
      onClose={onClose}
      ariaLabel="度假美学与心意调校中心"
      dataTheme={appTheme}
      powerSavingMode={powerSavingMode}
      backdropClassName="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      sheetClassName="w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] bg-[var(--card)] rounded-t-3xl sm:rounded-3xl px-4 sm:px-6 pb-6 space-y-4 shadow-2xl max-h-[88vh] overflow-y-auto"
    >
      <div className="flex items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)] flex items-center justify-center shrink-0">
            <SlidersHorizontal className="w-[18px] h-[18px]" strokeWidth={1.65} />
          </div>
          <div className="min-w-0">
            <h2 className="text-[18px] font-bold text-[var(--tx)] leading-tight">
              度假美学与心意调校
            </h2>
            <p className="text-xs text-[var(--tx2)] font-normal truncate mt-0.5">
              定制专属山野节奏 · 唤醒属于你的避世灵感
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            triggerHapticFeedback('tap', !powerSavingMode);
            onClose();
          }}
          aria-label="关闭偏好设置"
          className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[var(--bg)] flex items-center justify-center text-[var(--tx2)] hover:text-[var(--tx)] cursor-pointer shrink-0 active:scale-95 transition-transform"
        >
          <X className="w-[18px] h-[18px]" strokeWidth={1.65} />
        </button>
      </div>

      {/* 状态总览小卡片 */}
      <div className="rounded-2xl bg-[var(--bg)] px-4 py-3 flex items-center justify-between gap-2 text-xs font-medium text-[var(--tx2)] transition-colors duration-350">
        <div className="flex items-center gap-2 min-w-0 truncate">
          <span className="w-2 h-2 rounded-full bg-[var(--pri)] shrink-0 animate-pulse transition-colors duration-350" />
          <span className="truncate font-semibold text-[var(--tx)]">
            当前山野美学：{themeNameZh}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="px-2.5 py-1 rounded-full bg-[var(--card)] text-[11px] font-medium text-[var(--tx2)]">
            {itineraryLocale === 'zh' ? '中文漫游' : 'English'}
          </span>
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
              personaEnabled
                ? 'bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)]'
                : 'bg-[var(--card)] text-[var(--tx3)]'
            }`}
          >
            {personaEnabled ? '基因画像已激活' : '标准模式'}
          </span>
        </div>
      </div>

      {/* 0. 主题预设实时预览轮播图 */}
      <ThemePreviewCarousel
        appliedTheme={appTheme}
        isDarkMode={isDarkMode}
        onApplyTheme={(th) => {
          triggerHapticFeedback('save', !powerSavingMode);
          onApplyAppTheme(th);
        }}
      />

      {/* 1. 度假深度定制：人格画像与推荐引擎 */}
      <section
        aria-label="度假基因与灵感智选"
        className="rounded-2xl bg-[var(--bg)] p-4 space-y-4"
      >
        <div className="flex items-center justify-between gap-2 text-xs font-bold text-[var(--tx2)] tracking-wide">
          <span>度假基因与灵感智选</span>
          <span className="font-semibold text-[11px] text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0">
            心意定制
          </span>
        </div>

        {/* 1.1 度假人格画像开关 */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-6 h-6 flex items-center justify-center shrink-0">
                <UserCheck className="w-[18px] h-[18px] text-[var(--pri)]" strokeWidth={1.65} />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[var(--tx)] flex items-center gap-1">
                  <span>度假人格基因画像</span>
                  <button
                    type="button"
                    onClick={() => toggleHelp('persona')}
                    aria-label="查看度假人格基因画像说明"
                    className="w-6 h-6 inline-flex items-center justify-center text-[var(--tx3)] hover:text-[var(--pri)] cursor-pointer"
                  >
                    <HelpCircle className="w-4 h-4" strokeWidth={1.65} />
                  </button>
                </div>
                <p className="text-xs text-[var(--tx2)] font-normal mt-1">
                  {personaEnabled
                    ? '已唤醒专属度假性格，管家与推荐全面契合心灵节奏'
                    : '暂以通用视角漫游度假村'}
                </p>
              </div>
            </div>
            <MotionSwitch
              ariaLabel="度假人格基因画像"
              checked={personaEnabled}
              onToggle={onTogglePersona}
            />
          </div>
          <ExpandableCollapse open={activeTooltipKey === 'persona'} powerSavingMode={powerSavingMode}>
            <div className="rounded-xl bg-[var(--card)] p-3 text-xs text-[var(--tx2)] space-y-1">
              <div className="font-semibold text-[var(--tx)]">
                {SETTING_HELP_TEXTS.persona.title}
              </div>
              <div className="leading-relaxed">{SETTING_HELP_TEXTS.persona.desc}</div>
            </div>
          </ExpandableCollapse>
        </div>

        {/* 1.2 个性化推荐引擎开关 */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-6 h-6 flex items-center justify-center shrink-0">
                <Compass className="w-[18px] h-[18px] text-[var(--acc)]" strokeWidth={1.65} />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[var(--tx)] flex items-center gap-1">
                  <span>心意灵感推荐引擎</span>
                  <button
                    type="button"
                    onClick={() => toggleHelp('rec_engine')}
                    aria-label="查看心意灵感推荐引擎说明"
                    className="w-6 h-6 inline-flex items-center justify-center text-[var(--tx3)] hover:text-[var(--acc)] cursor-pointer"
                  >
                    <HelpCircle className="w-4 h-4" strokeWidth={1.65} />
                  </button>
                </div>
                <p className="text-xs text-[var(--tx2)] font-normal mt-1">
                  {recommendationEngineEnabled
                    ? '根据您的点击涟漪与收藏足迹动态重构榜单'
                    : '当前为经典官方默认榜单'}
                </p>
              </div>
            </div>
            <MotionSwitch
              ariaLabel="心意灵感推荐引擎"
              checked={recommendationEngineEnabled}
              onToggle={onToggleRecommendationEngine}
              activeTrackClass="bg-[var(--acc)]"
            />
          </div>
          <ExpandableCollapse open={activeTooltipKey === 'rec_engine'} powerSavingMode={powerSavingMode}>
            <div className="rounded-xl bg-[var(--card)] p-3 text-xs text-[var(--tx2)] space-y-1">
              <div className="font-semibold text-[var(--tx)]">
                {SETTING_HELP_TEXTS.rec_engine.title}
              </div>
              <div className="leading-relaxed">{SETTING_HELP_TEXTS.rec_engine.desc}</div>
            </div>
          </ExpandableCollapse>
        </div>
      </section>

      {/* 2. 外观与语言 */}
      <section
        aria-label="沉浸美学与多语种漫游"
        className="rounded-2xl bg-[var(--bg)] p-4 space-y-4"
      >
        <div className="text-xs font-bold text-[var(--tx2)] tracking-wide">
          沉浸美学与多语种漫游
        </div>

        {/* 2.1 全局深色模式 */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-6 h-6 flex items-center justify-center shrink-0">
                {isDarkMode ? (
                  <Moon className="w-[18px] h-[18px] text-amber-400" strokeWidth={1.65} />
                ) : (
                  <Sun className="w-[18px] h-[18px] text-[var(--pri)]" strokeWidth={1.65} />
                )}
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[var(--tx)] flex items-center gap-1 flex-wrap">
                  <span>暗夜沉浸美学模式</span>
                  <button
                    type="button"
                    onClick={() => toggleHelp('dark_mode')}
                    aria-label="查看暗夜沉浸美学模式说明"
                    className="w-6 h-6 inline-flex items-center justify-center text-[var(--tx3)] hover:text-[var(--pri)] cursor-pointer"
                  >
                    <HelpCircle className="w-4 h-4" strokeWidth={1.65} />
                  </button>
                  {powerSavingMode && (
                    <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      · 省电强制锁定
                    </span>
                  )}
                </div>
                <p className="text-xs text-[var(--tx2)] font-normal mt-1">
                  {powerSavingMode
                    ? '省电模式已锁定暗夜深色以节省电量'
                    : darkModePreference
                    ? '当前为高雅暗夜沉浸视觉'
                    : '当前为明媚日间山野视觉'}
                </p>
              </div>
            </div>
            <MotionSwitch
              ariaLabel="暗夜沉浸美学模式"
              checked={darkModePreference || powerSavingMode}
              onToggle={onToggleDarkMode}
            />
          </div>
          <ExpandableCollapse open={activeTooltipKey === 'dark_mode'} powerSavingMode={powerSavingMode}>
            <div className="rounded-xl bg-[var(--card)] p-3 text-xs text-[var(--tx2)] space-y-1">
              <div className="font-semibold text-[var(--tx)]">
                {SETTING_HELP_TEXTS.dark_mode.title}
              </div>
              <div className="leading-relaxed">{SETTING_HELP_TEXTS.dark_mode.desc}</div>
            </div>
          </ExpandableCollapse>
        </div>

        {/* 2.2 行程展示语言 */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-6 h-6 flex items-center justify-center shrink-0">
                <Languages className="w-[18px] h-[18px] text-[var(--pri)]" strokeWidth={1.65} />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[var(--tx)] flex items-center gap-1">
                  <span>多语种漫游语言</span>
                  <button
                    type="button"
                    onClick={() => toggleHelp('locale')}
                    aria-label="查看多语种漫游语言说明"
                    className="w-6 h-6 inline-flex items-center justify-center text-[var(--tx3)] hover:text-[var(--pri)] cursor-pointer"
                  >
                    <HelpCircle className="w-4 h-4" strokeWidth={1.65} />
                  </button>
                </div>
                <p className="text-xs text-[var(--tx2)] font-normal mt-1">
                  无缝切换中文漫游与英文全境视图
                </p>
              </div>
            </div>

            <div
              role="group"
              aria-label="行程语言切换"
              className="inline-flex items-center rounded-xl bg-[var(--card)] p-1 shrink-0"
            >
              <button
                type="button"
                onClick={() => onChangeItineraryLocale('zh')}
                aria-pressed={itineraryLocale === 'zh'}
                className={`relative min-h-[36px] min-w-[44px] px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  itineraryLocale === 'zh'
                    ? 'text-white'
                    : 'text-[var(--tx2)]'
                }`}
              >
                {itineraryLocale === 'zh' && (
                  <SegmentedSlidePill layoutId="settings-locale-pill" />
                )}
                <span className="relative z-10">中文</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeItineraryLocale('en')}
                aria-pressed={itineraryLocale === 'en'}
                className={`relative min-h-[36px] min-w-[44px] px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  itineraryLocale === 'en'
                    ? 'text-white'
                    : 'text-[var(--tx2)]'
                }`}
              >
                {itineraryLocale === 'en' && (
                  <SegmentedSlidePill layoutId="settings-locale-pill" />
                )}
                <span className="relative z-10">EN</span>
              </button>
            </div>
          </div>
          <ExpandableCollapse open={activeTooltipKey === 'locale'} powerSavingMode={powerSavingMode}>
            <div className="rounded-xl bg-[var(--card)] p-3 text-xs text-[var(--tx2)] space-y-1">
              <div className="font-semibold text-[var(--tx)]">
                {SETTING_HELP_TEXTS.locale.title}
              </div>
              <div className="leading-relaxed">{SETTING_HELP_TEXTS.locale.desc}</div>
            </div>
          </ExpandableCollapse>
        </div>
      </section>

      {/* 3. 平台智能助手与体验优化 */}
      <section
        aria-label="智能管家助手与长效续航调优"
        className="rounded-2xl bg-[var(--bg)] p-4 space-y-4"
      >
        <div className="flex items-center justify-between gap-2 text-xs font-bold text-[var(--tx2)] tracking-wide">
          <span>智能管家助手与长效续航调优</span>
          <span className="font-semibold text-[11px] shrink-0">
            {aiFeaturesEnabled ? 'AI 智谋在线' : '极简模式'}
          </span>
        </div>

        {/* 3.1 AI 智能辅助开关 */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-6 h-6 flex items-center justify-center shrink-0">
                <Sparkles className="w-[18px] h-[18px] text-[var(--acc)]" strokeWidth={1.65} />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[var(--tx)] flex items-center gap-1">
                  <span>AI 避世选品与行程智谋</span>
                  <button
                    type="button"
                    onClick={() => toggleHelp('ai_features')}
                    aria-label="查看AI避世选品说明"
                    className="w-6 h-6 inline-flex items-center justify-center text-[var(--tx3)] hover:text-[var(--acc)] cursor-pointer"
                  >
                    <HelpCircle className="w-4 h-4" strokeWidth={1.65} />
                  </button>
                </div>
                <p className="text-xs text-[var(--tx2)] font-normal mt-1">
                  智能分析生成您的专属避世建议与气候备用预案
                </p>
              </div>
            </div>
            <MotionSwitch
              ariaLabel="AI 避世选品与行程智谋"
              checked={aiFeaturesEnabled}
              onToggle={onToggleAiFeatures}
            />
          </div>
          <ExpandableCollapse open={activeTooltipKey === 'ai_features'} powerSavingMode={powerSavingMode}>
            <div className="rounded-xl bg-[var(--card)] p-3 text-xs text-[var(--tx2)] space-y-1">
              <div className="font-semibold text-[var(--tx)]">
                {SETTING_HELP_TEXTS.ai_features.title}
              </div>
              <div className="leading-relaxed">{SETTING_HELP_TEXTS.ai_features.desc}</div>
            </div>
          </ExpandableCollapse>
        </div>

        {/* 3.2 智能省电模式 */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-6 h-6 flex items-center justify-center shrink-0">
                <BatteryCharging className="w-[18px] h-[18px] text-emerald-500" strokeWidth={1.65} />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[var(--tx)] flex items-center gap-1">
                  <span>山野长效低功耗模式</span>
                  <button
                    type="button"
                    onClick={() => toggleHelp('power_saving')}
                    aria-label="查看山野长效低功耗说明"
                    className="w-6 h-6 inline-flex items-center justify-center text-[var(--tx3)] hover:text-emerald-500 cursor-pointer"
                  >
                    <HelpCircle className="w-4 h-4" strokeWidth={1.65} />
                  </button>
                </div>
                <p className="text-xs text-[var(--tx2)] font-normal mt-1">
                  户外游玩时智能降低动效并节能锁定，守护全天电量
                </p>
              </div>
            </div>
            <MotionSwitch
              ariaLabel="山野长效低功耗模式"
              checked={powerSavingMode}
              onToggle={onTogglePowerSaving}
              activeTrackClass="bg-emerald-600"
            />
          </div>
          <ExpandableCollapse open={activeTooltipKey === 'power_saving'} powerSavingMode={powerSavingMode}>
            <div className="rounded-xl bg-[var(--card)] p-3 text-xs text-[var(--tx2)] space-y-1">
              <div className="font-semibold text-[var(--tx)]">
                {SETTING_HELP_TEXTS.power_saving.title}
              </div>
              <div className="leading-relaxed">{SETTING_HELP_TEXTS.power_saving.desc}</div>
            </div>
          </ExpandableCollapse>
        </div>

        {/* 3.3 筛选自动滚动定位 */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-6 h-6 flex items-center justify-center shrink-0">
                <Navigation className="w-[18px] h-[18px] text-[var(--pri)]" strokeWidth={1.65} />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[var(--tx)] flex items-center gap-1">
                  <span>行程卡片丝滑寻迹</span>
                  <button
                    type="button"
                    onClick={() => toggleHelp('auto_scroll')}
                    aria-label="查看行程卡片丝滑寻迹说明"
                    className="w-6 h-6 inline-flex items-center justify-center text-[var(--tx3)] hover:text-[var(--pri)] cursor-pointer"
                  >
                    <HelpCircle className="w-4 h-4" strokeWidth={1.65} />
                  </button>
                </div>
                <p className="text-xs text-[var(--tx2)] font-normal mt-1">
                  多状态订单筛选时自动平滑聚焦至首张匹配卡片
                </p>
              </div>
            </div>
            <MotionSwitch
              ariaLabel="行程卡片丝滑寻迹"
              checked={autoScrollEnabled}
              onToggle={onToggleAutoScroll}
            />
          </div>
          <ExpandableCollapse open={activeTooltipKey === 'auto_scroll'} powerSavingMode={powerSavingMode}>
            <div className="rounded-xl bg-[var(--card)] p-3 text-xs text-[var(--tx2)] space-y-1">
              <div className="font-semibold text-[var(--tx)]">
                {SETTING_HELP_TEXTS.auto_scroll.title}
              </div>
              <div className="leading-relaxed">{SETTING_HELP_TEXTS.auto_scroll.desc}</div>
            </div>
          </ExpandableCollapse>
        </div>

        {/* 3.4 静音模式 */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-6 h-6 flex items-center justify-center shrink-0">
                {isMuted ? (
                  <VolumeX className="w-[18px] h-[18px] text-[var(--tx3)]" strokeWidth={1.65} />
                ) : (
                  <Volume2 className="w-[18px] h-[18px] text-[var(--pri)]" strokeWidth={1.65} />
                )}
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[var(--tx)] flex items-center gap-1">
                  <span>山野静谧沉浸静音</span>
                  <button
                    type="button"
                    onClick={() => toggleHelp('mute')}
                    aria-label="查看山野静谧静音说明"
                    className="w-6 h-6 inline-flex items-center justify-center text-[var(--tx3)] hover:text-[var(--pri)] cursor-pointer"
                  >
                    <HelpCircle className="w-4 h-4" strokeWidth={1.65} />
                  </button>
                </div>
                <p className="text-xs text-[var(--tx2)] font-normal mt-1">
                  {isMuted
                    ? '已开启静谧模式，点按微音与火箭喷射已静默'
                    : '已恢复轻柔交互音效与火箭点火微音'}
                </p>
              </div>
            </div>
            <MotionSwitch
              ariaLabel="山野静谧沉浸静音"
              checked={isMuted}
              onToggle={onToggleMute}
            />
          </div>
          <ExpandableCollapse open={activeTooltipKey === 'mute'} powerSavingMode={powerSavingMode}>
            <div className="rounded-xl bg-[var(--card)] p-3 text-xs text-[var(--tx2)] space-y-1">
              <div className="font-semibold text-[var(--tx)]">
                {SETTING_HELP_TEXTS.mute.title}
              </div>
              <div className="leading-relaxed">{SETTING_HELP_TEXTS.mute.desc}</div>
            </div>
          </ExpandableCollapse>
        </div>
      </section>

      {/* 4. 折叠入口：行前度假礼仪速查 */}
      <section className="rounded-2xl bg-[var(--bg)] overflow-hidden">
        <button
          type="button"
          onClick={() => {
            triggerHapticFeedback('tap', !powerSavingMode);
            setEtiquetteExpanded((v) => !v);
          }}
          aria-expanded={etiquetteExpanded}
          className="w-full min-h-[44px] p-4 flex items-center justify-between gap-3 text-left cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-6 h-6 flex items-center justify-center shrink-0">
              <BookOpen className="w-[18px] h-[18px] text-[var(--acc)]" strokeWidth={1.65} />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[var(--tx)]">
                在地风俗与无痕山野修行手册
              </div>
              <p className="text-xs text-[var(--tx2)] font-normal mt-1">
                按目的地探索在地人文禁忌与生态环保雅士贴士
              </p>
            </div>
          </div>
          <ChevronDown
            className={`w-[18px] h-[18px] text-[var(--tx3)] shrink-0 transition-transform duration-200 ${
              etiquetteExpanded ? 'rotate-180' : ''
            }`}
            strokeWidth={1.65}
          />
        </button>

        <ExpandableCollapse
          open={etiquetteExpanded}
          powerSavingMode={powerSavingMode}
        >
          <div className="px-4 pb-4 pt-1">
            <EtiquetteClassroomModule isOnline={isOnline} />
          </div>
        </ExpandableCollapse>
      </section>
    </MotionSheet>,
    document.body
  );
};
