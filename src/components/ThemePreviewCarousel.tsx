import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Palette,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { THEME_LIBRARY } from '../data/resortData';
import { ThemeKey } from '../types/resort';

export type AppThemeSetting = 'neutral' | ThemeKey;

interface ThemePreviewCarouselProps {
  appliedTheme: AppThemeSetting;
  isDarkMode: boolean;
  onApplyTheme: (theme: AppThemeSetting) => void;
}

interface PresetOption {
  key: ThemeKey;
  enName: string;
  zhName: string;
  swatch: string;
  description: string;
}

const PRESET_OPTIONS: PresetOption[] = (
  [
    'ocean',
    'forest',
    'heritage',
    'grassland',
    'snow',
    'city',
    'desert',
    'blossom',
    'autumn',
  ] as ThemeKey[]
).map((key) => ({
  key,
  enName: key.charAt(0).toUpperCase() + key.slice(1),
  zhName: THEME_LIBRARY[key].name,
  swatch: THEME_LIBRARY[key].swatch,
  description: THEME_LIBRARY[key].description,
}));

const SLIDE_LABELS = ['封面与按钮', '行程节点态', 'CSS 变量色板'];

export const ThemePreviewCarousel: React.FC<ThemePreviewCarouselProps> = ({
  appliedTheme,
  isDarkMode,
  onApplyTheme,
}) => {
  const initialPreset: ThemeKey =
    appliedTheme === 'neutral' ? 'ocean' : appliedTheme;
  const [previewTheme, setPreviewTheme] = useState<ThemeKey>(initialPreset);
  const [slideIndex, setSlideIndex] = useState(0);
  const [slideDir, setSlideDir] = useState(1);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);
  const [computedVars, setComputedVars] = useState<{
    pri: string;
    priD: string;
    acc: string;
    priL: string;
  }>({
    pri: '#0b73aa',
    priD: '#08557f',
    acc: '#c94c2c',
    priL: '#e3f1fa',
  });

  // Read live computed CSS variables from the preview container whenever theme or dark mode changes
  useEffect(() => {
    const el = previewContainerRef.current;
    if (!el || typeof window === 'undefined') return;
    const styles = window.getComputedStyle(el);
    setComputedVars({
      pri: styles.getPropertyValue('--pri').trim() || '#0b73aa',
      priD: styles.getPropertyValue('--pri-d').trim() || '#08557f',
      acc: styles.getPropertyValue('--acc').trim() || '#c94c2c',
      priL: styles.getPropertyValue('--pri-l').trim() || '#e3f1fa',
    });
  }, [previewTheme, isDarkMode]);

  const activePreset =
    PRESET_OPTIONS.find((item) => item.key === previewTheme) ??
    PRESET_OPTIONS[0];
  const isAlreadyApplied = appliedTheme === previewTheme;

  const goToSlide = (nextIdx: number) => {
    const total = SLIDE_LABELS.length;
    const normalized = ((nextIdx % total) + total) % total;
    setSlideDir(nextIdx >= slideIndex ? 1 : -1);
    setSlideIndex(normalized);
  };

  return (
    <section
      aria-label="主题预览轮播图"
      className="rounded-2xl bg-[var(--bg)] border border-[var(--line)] p-3 space-y-2.5"
    >
      {/* 标题栏 */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Palette className="w-4 h-4 text-[var(--pri)] shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-[var(--tx)] truncate">
              主题预设实时预览
            </div>
            <p className="text-[10px] text-[var(--tx3)] truncate">
              点击预设即时更新下方预览图 CSS 变量，满意后再应用
            </p>
          </div>
        </div>

        {appliedTheme !== 'neutral' && (
          <button
            type="button"
            onClick={() => onApplyTheme('neutral')}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--card)] border border-[var(--line)] text-[10px] font-bold text-[var(--tx2)] hover:text-[var(--tx)] cursor-pointer shrink-0 whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3" />
            <span>恢复中性</span>
          </button>
        )}
      </div>

      {/* 横向主题预设切换条（Ocean, Forest, Heritage ...） */}
      <div
        role="tablist"
        aria-label="选择主题预设"
        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
      >
        {PRESET_OPTIONS.map((preset) => {
          const selected = previewTheme === preset.key;
          const isApplied = appliedTheme === preset.key;
          return (
            <button
              key={preset.key}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setPreviewTheme(preset.key)}
              className={`min-h-[36px] px-2.5 py-1 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors shrink-0 ${
                selected
                  ? 'bg-[var(--card)] border-[var(--tx)]/45 text-[var(--tx)] shadow-2xs'
                  : 'bg-[var(--card)]/65 border-[var(--line)] text-[var(--tx2)] hover:border-[var(--tx3)]'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/15"
                style={{ backgroundColor: preset.swatch }}
              />
              <span>
                {preset.enName} · {preset.zhName}
              </span>
              {isApplied && (
                <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
              )}
            </button>
          );
        })}
      </div>

      {/* 预览轮播图画布：绑定 data-theme={previewTheme} 实现实时 CSS 变量级联 */}
      <div
        ref={previewContainerRef}
        data-theme={previewTheme}
        className="rounded-2xl bg-[var(--card)] border border-[var(--line)] overflow-hidden shadow-xs"
      >
        {/* 轮播顶部状态条 */}
        <div
          className="px-3 py-1.5 flex items-center justify-between gap-2 border-b transition-colors duration-200"
          style={{
            backgroundColor: 'var(--pri-xl)',
            borderColor: 'var(--pri-l)',
          }}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="w-2 h-2 rounded-full shrink-0 transition-colors duration-200"
              style={{ backgroundColor: 'var(--pri)' }}
            />
            <span
              className="text-[10.5px] font-extrabold truncate transition-colors duration-200"
              style={{ color: 'var(--pri-d)' }}
            >
              {activePreset.enName}（{activePreset.zhName}）
            </span>
          </div>
          <span className="text-[10px] font-bold text-[var(--tx3)] tabular-nums shrink-0">
            {SLIDE_LABELS[slideIndex]} · {slideIndex + 1}/{SLIDE_LABELS.length}
          </span>
        </div>

        {/* 轮播主视图区 */}
        <div className="relative h-[138px] overflow-hidden">
          <AnimatePresence mode="wait" initial={false} custom={slideDir}>
            {slideIndex === 0 && (
              <motion.div
                key={`slide-0-${previewTheme}`}
                custom={slideDir}
                initial={{ opacity: 0, x: slideDir >= 0 ? 18 : -18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: slideDir >= 0 ? -14 : 14 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="h-full p-2.5 flex flex-col justify-between gap-2"
              >
                <div className="theme-g1 rounded-xl p-2.5 text-white flex items-start justify-between gap-2 shadow-2xs">
                  <div className="min-w-0">
                    <span
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9.5px] font-extrabold text-white"
                      style={{ backgroundColor: 'var(--acc)' }}
                    >
                      <Sparkles className="w-2.5 h-2.5" />
                      <span>主题氛围预览</span>
                    </span>
                    <div className="text-xs font-extrabold mt-1 truncate">
                      {activePreset.zhName}秘境度假灵感
                    </div>
                    <p className="text-[10px] text-white/85 truncate">
                      {activePreset.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span
                    className="px-2 py-1 rounded-lg text-[10px] font-bold truncate transition-colors duration-200"
                    style={{
                      backgroundColor: 'var(--pri-xl)',
                      color: 'var(--pri-d)',
                    }}
                  >
                    主色按钮与强调标签联动
                  </span>
                  <span
                    className="px-3 py-1 rounded-full text-[10.5px] font-extrabold text-white shrink-0 transition-colors duration-200"
                    style={{ backgroundColor: 'var(--pri-d)' }}
                  >
                    立即体验
                  </span>
                </div>
              </motion.div>
            )}

            {slideIndex === 1 && (
              <motion.div
                key={`slide-1-${previewTheme}`}
                custom={slideDir}
                initial={{ opacity: 0, x: slideDir >= 0 ? 18 : -18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: slideDir >= 0 ? -14 : 14 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="h-full p-2.5 flex flex-col justify-between gap-2"
              >
                <div
                  className="rounded-xl p-2.5 border space-y-1.5 transition-colors duration-200"
                  style={{
                    backgroundColor: 'var(--pri-xl)',
                    borderColor: 'var(--pri-l)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-[10.5px] font-extrabold tabular-nums"
                      style={{ color: 'var(--pri-d)' }}
                    >
                      第1天 · 14:30
                    </span>
                    <span
                      className="px-1.5 py-0.5 rounded-md text-[9.5px] font-bold text-white"
                      style={{ backgroundColor: 'var(--acc)' }}
                    >
                      一码核销
                    </span>
                  </div>
                  <div className="text-xs font-extrabold text-[var(--tx)] truncate">
                    海崖日落观景露台办理入住
                  </div>
                  <div className="flex items-center gap-1 text-[10px] text-[var(--tx2)] truncate">
                    <MapPin
                      className="w-3 h-3 shrink-0"
                      style={{ color: 'var(--pri)' }}
                    />
                    <span>专属礼宾接驳已就绪</span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="text-[var(--tx3)] truncate">
                    节点高亮与核销色随主题实时变化
                  </span>
                  <span
                    className="px-2 py-0.5 rounded-md font-extrabold shrink-0"
                    style={{
                      backgroundColor: 'var(--acc-l)',
                      color: 'var(--acc-d)',
                    }}
                  >
                    提醒标记
                  </span>
                </div>
              </motion.div>
            )}

            {slideIndex === 2 && (
              <motion.div
                key={`slide-2-${previewTheme}`}
                custom={slideDir}
                initial={{ opacity: 0, x: slideDir >= 0 ? 18 : -18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: slideDir >= 0 ? -14 : 14 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="h-full p-2.5 flex flex-col justify-between gap-2"
              >
                <div className="grid grid-cols-4 gap-1.5">
                  <div className="rounded-xl border border-[var(--line)] p-1.5 text-center space-y-1">
                    <div
                      className="h-7 rounded-lg"
                      style={{ backgroundColor: 'var(--pri)' }}
                    />
                    <div className="text-[9.5px] font-bold text-[var(--tx)]">
                      --pri
                    </div>
                  </div>
                  <div className="rounded-xl border border-[var(--line)] p-1.5 text-center space-y-1">
                    <div
                      className="h-7 rounded-lg"
                      style={{ backgroundColor: 'var(--pri-d)' }}
                    />
                    <div className="text-[9.5px] font-bold text-[var(--tx)]">
                      --pri-d
                    </div>
                  </div>
                  <div className="rounded-xl border border-[var(--line)] p-1.5 text-center space-y-1">
                    <div
                      className="h-7 rounded-lg"
                      style={{ backgroundColor: 'var(--acc)' }}
                    />
                    <div className="text-[9.5px] font-bold text-[var(--tx)]">
                      --acc
                    </div>
                  </div>
                  <div className="rounded-xl border border-[var(--line)] p-1.5 text-center space-y-1">
                    <div
                      className="h-7 rounded-lg"
                      style={{ backgroundColor: 'var(--pri-l)' }}
                    />
                    <div className="text-[9.5px] font-bold text-[var(--tx)]">
                      --pri-l
                    </div>
                  </div>
                </div>

                <div className="rounded-lg bg-[var(--bg)] border border-[var(--line2)] px-2.5 py-1.5 flex items-center justify-between gap-2 text-[9.5px] font-mono text-[var(--tx2)] tabular-nums">
                  <span className="truncate">
                    pri:{computedVars.pri} · acc:{computedVars.acc}
                  </span>
                  <span className="shrink-0 text-[var(--tx3)]">
                    {isDarkMode ? 'Dark' : 'Light'}
                  </span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* 轮播控制底栏（左右切换 + 圆点 + 一键应用） */}
        <div className="px-2.5 py-2 border-t border-[var(--line2)] bg-[var(--bg)]/60 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => goToSlide(slideIndex - 1)}
              aria-label="上一张预览"
              className="w-8 h-8 rounded-lg bg-[var(--card)] border border-[var(--line)] flex items-center justify-center text-[var(--tx2)] hover:text-[var(--tx)] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1 px-1">
              {SLIDE_LABELS.map((label, idx) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => goToSlide(idx)}
                  aria-label={`切换到${label}`}
                  className="p-1 cursor-pointer"
                >
                  <span
                    className="block h-1.5 rounded-full transition-all duration-200"
                    style={{
                      width: idx === slideIndex ? '16px' : '6px',
                      backgroundColor:
                        idx === slideIndex ? 'var(--pri-d)' : 'var(--line)',
                    }}
                  />
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => goToSlide(slideIndex + 1)}
              aria-label="下一张预览"
              className="w-8 h-8 rounded-lg bg-[var(--card)] border border-[var(--line)] flex items-center justify-center text-[var(--tx2)] hover:text-[var(--tx)] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            disabled={isAlreadyApplied}
            onClick={() => onApplyTheme(previewTheme)}
            className="min-h-[34px] px-3 py-1 rounded-full text-[11px] font-extrabold text-white inline-flex items-center gap-1 cursor-pointer disabled:opacity-65 whitespace-nowrap transition-colors duration-200"
            style={{ backgroundColor: 'var(--pri-d)' }}
          >
            <Check className="w-3.5 h-3.5" />
            <span>{isAlreadyApplied ? '已应用此主题' : '应用此主题'}</span>
          </button>
        </div>
      </div>
    </section>
  );
};
