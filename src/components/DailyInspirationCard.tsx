import React, { useMemo } from 'react';
import { ArrowRight, Compass, SunMedium } from 'lucide-react';
import { THEME_LIBRARY } from '../data/resortData';
import { PackageItem, ThemeKey } from '../types/resort';
import { getTodayInspiration } from '../utils/productMetrics';
import { ThemeArtwork } from './ThemeArtwork';

interface DailyInspirationCardProps {
  preferredThemes?: ThemeKey[];
  onExploreTheme: (theme: ThemeKey, previewPkg: PackageItem) => void;
  onSelectPackage: (pkg: PackageItem) => void;
}

export const DailyInspirationCard: React.FC<DailyInspirationCardProps> = ({
  preferredThemes = [],
  onExploreTheme,
  onSelectPackage,
}) => {
  const inspiration = useMemo(
    () => getTodayInspiration(new Date(), preferredThemes),
    [preferredThemes]
  );
  const themeMeta = THEME_LIBRARY[inspiration.theme];

  return (
    <section
      aria-label="度假晨间灵感"
      data-theme={inspiration.theme}
      className="pt-3"
    >
      <div
        onClick={() =>
          onExploreTheme(inspiration.theme, inspiration.previewPkg)
        }
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onExploreTheme(inspiration.theme, inspiration.previewPkg);
          }
        }}
        className="relative rounded-3xl overflow-hidden border border-[var(--pri)]/25 bg-[var(--card)] shadow-xs cursor-pointer group"
      >
        <div className="relative h-28 overflow-hidden">
          <ThemeArtwork
            theme={inspiration.theme}
            gradient={inspiration.previewPkg.gradient}
            compact
            className="w-full h-full transition-transform duration-300 group-hover:scale-[1.03]"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/45 to-black/20" />

          <div className="absolute inset-0 p-3.5 flex flex-col justify-between text-white">
            <div className="flex items-center justify-between gap-2 text-[10.5px] font-bold">
              <span className="inline-flex items-center gap-1.5 bg-white/18 backdrop-blur-xs px-2.5 py-0.5 rounded-full">
                <SunMedium className="w-3 h-3 text-amber-300 shrink-0" />
                <span>度假晨间灵感 · {inspiration.seasonLabel}</span>
              </span>
              <span className="inline-flex items-center gap-1 text-white/90">
                <span
                  className="w-2 h-2 rounded-full border border-white/75"
                  style={{ backgroundColor: themeMeta.swatch }}
                />
                <span>{themeMeta.name}</span>
              </span>
            </div>

            <div>
              <div className="text-[10px] text-amber-200/95 font-semibold">
                今日主题度假晨语 · {inspiration.previewPkg.destination}专题
              </div>
              <p className="font-editorial text-[15px] font-bold leading-snug mt-0.5 line-clamp-2">
                “{inspiration.maxim}”
              </p>
            </div>
          </div>
        </div>

        {/* 对应目的地专题预览与直达入口 */}
        <div className="px-3.5 py-2.5 bg-[var(--pri-xl)] flex items-center justify-between gap-2.5">
          <div
            onClick={(e) => {
              e.stopPropagation();
              onSelectPackage(inspiration.previewPkg);
            }}
            className="min-w-0 flex-1"
          >
            <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-[var(--tx)] truncate">
              <Compass className="w-3.5 h-3.5 text-[var(--pri-d)] shrink-0" />
              <span className="truncate">{inspiration.previewPkg.title}</span>
              <span className="text-[var(--acc)] tabular-nums shrink-0">
                ¥{inspiration.previewPkg.price.toLocaleString()}
              </span>
            </div>
            <div className="mt-0.5 text-[10px] text-[var(--tx2)] truncate">
              {inspiration.itinerarySnippets.join(' · ')}
            </div>
          </div>

          <span
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[10.5px] font-extrabold text-white shrink-0 min-h-[34px]"
            style={{ backgroundColor: 'var(--pri-d)' }}
          >
            <span>{inspiration.previewPkg.destination}专题</span>
            <ArrowRight className="w-3 h-3" />
          </span>
        </div>
      </div>
    </section>
  );
};
