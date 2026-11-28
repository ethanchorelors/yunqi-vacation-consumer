import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Flame,
  Heart,
  PiggyBank,
  Play,
  Plus,
  Radar,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { PACKAGES, THEME_LIBRARY } from '../data/resortData';
import {
  BookingOrder,
  GuestStory,
  PackageItem,
  SceneId,
  ThemeKey,
} from '../types/resort';
import { BrowsingHistoryEntry } from '../utils/browsingHistory';
import { triggerHapticFeedback } from '../utils/haptics';
import { APPLE_EASE } from '../utils/motionPrimitives';
import { DailyInspirationCard } from './DailyInspirationCard';
import { SegmentedSlidePill } from './MotionPrimitives';
import { NearbyTrendRadar } from './NearbyTrendRadar';
import { PeerBuddyModule } from './PeerBuddyModule';
import { ThemeArtwork } from './ThemeArtwork';
import { TravelSavingsAssistant } from './TravelSavingsAssistant';
import { VacationHeatMigrationMap } from './VacationHeatMigrationMap';
import {
  VacationPersonalityModule,
  VacationPersonaResult,
} from './VacationPersonalityModule';

type StoryFilter = 'all' | 'video' | 'linked';
type InspirationToolTab = 'none' | 'radar' | 'heatmap' | 'persona' | 'savings';

const RECENT_SEARCH_STORAGE_KEY = 'yunqi_recent_search_keywords_v1';
const DEFAULT_RECENT_KEYWORDS = ['东极岛', '莫干山', '温泉'];
const PERSONA_STORAGE_KEY = 'yunqi_vacation_persona_v1';

function loadInitialPersona(): VacationPersonaResult | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PERSONA_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as VacationPersonaResult;
    return parsed?.personaName ? parsed : null;
  } catch {
    return null;
  }
}

function loadRecentKeywords(): string[] {
  if (typeof window === 'undefined') return DEFAULT_RECENT_KEYWORDS;
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCH_STORAGE_KEY);
    if (!raw) return DEFAULT_RECENT_KEYWORDS;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return DEFAULT_RECENT_KEYWORDS;
    const cleaned = parsed
      .filter(
        (item): item is string =>
          typeof item === 'string' && item.trim().length > 0
      )
      .map((item) => item.trim())
      .slice(0, 6);
    return cleaned.length > 0 ? cleaned : DEFAULT_RECENT_KEYWORDS;
  } catch {
    return DEFAULT_RECENT_KEYWORDS;
  }
}

interface InspirationViewProps {
  stories: GuestStory[];
  bookings: BookingOrder[];
  savedPackageIds: string[];
  browsingHistory: BrowsingHistoryEntry[];
  vacationPersona?: VacationPersonaResult | null;
  onPersonaChange?: (persona: VacationPersonaResult | null) => void;
  isOnline: boolean;
  powerSavingMode?: boolean;
  aiFeaturesEnabled?: boolean;
  clickBoosts: Record<string, number>;
  hideFloatingPlanner?: boolean;
  onSelectPackage: (pkg: PackageItem, preferredDate?: string) => void;
  onToggleSave: (pkgId: string, originRect?: DOMRect) => void;
  onOpenSearch: (preset?: {
    scene?: SceneId;
    destination?: string;
    theme?: ThemeKey;
  }) => void;
  onSelectStory: (story: GuestStory) => void;
  onToggleStoryLike: (storyId: string) => void;
  onOpenStoryComposer: () => void;
  onOpenEnterprise?: () => void;
  onOpenAiPlanner: () => void;
  onShareProductPoster: (pkg: PackageItem) => void;
}

export const InspirationView: React.FC<InspirationViewProps> = ({
  stories,
  bookings,
  savedPackageIds,
  browsingHistory,
  vacationPersona: propVacationPersona,
  onPersonaChange,
  isOnline,
  powerSavingMode = false,
  aiFeaturesEnabled = true,
  clickBoosts,
  onSelectPackage,
  onToggleSave,
  onOpenSearch,
  onSelectStory,
  onToggleStoryLike,
  onOpenStoryComposer,
  onOpenAiPlanner,
  onShareProductPoster,
}) => {
  const [activeTool, setActiveTool] = useState<InspirationToolTab>('none');
  const [storyFilter, setStoryFilter] = useState<StoryFilter>('all');
  const [localPersona, setLocalPersona] =
    useState<VacationPersonaResult | null>(() => loadInitialPersona());
  const vacationPersona =
    propVacationPersona !== undefined ? propVacationPersona : localPersona;
  const [recentKeywords] = useState<string[]>(() => loadRecentKeywords());

  const pkgMap = useMemo(() => new Map(PACKAGES.map((p) => [p.id, p])), []);

  const preferredThemes = useMemo<ThemeKey[]>(() => {
    const score = new Map<ThemeKey, number>();
    savedPackageIds.forEach((id) => {
      const p = pkgMap.get(id);
      if (p) score.set(p.theme, (score.get(p.theme) ?? 0) + 3);
    });
    bookings
      .filter((b) => b.status !== 'cancelled')
      .forEach((b) => score.set(b.theme, (score.get(b.theme) ?? 0) + 2));
    browsingHistory.slice(0, 8).forEach((h) => {
      if (h.theme) score.set(h.theme, (score.get(h.theme) ?? 0) + 1);
    });
    return [...score.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([t]) => t)
      .slice(0, 3);
  }, [savedPackageIds, bookings, browsingHistory, pkgMap]);

  const filteredStories = useMemo(() => {
    if (storyFilter === 'video') return stories.filter((s) => s.hasVideo);
    if (storyFilter === 'linked')
      return stories.filter((s) => Boolean(s.linkedPackageId));
    return stories;
  }, [stories, storyFilter]);

  const { leftStories, rightStories } = useMemo(() => {
    const left: GuestStory[] = [];
    const right: GuestStory[] = [];
    let leftScore = 0;
    let rightScore = 0;
    filteredStories.forEach((story) => {
      const weight =
        (story.aspect === 'tall' ? 3 : story.aspect === 'medium' ? 2 : 1.6) +
        (story.linkedPackageId ? 0.8 : 0);
      if (leftScore <= rightScore) {
        left.push(story);
        leftScore += weight;
      } else {
        right.push(story);
        rightScore += weight;
      }
    });
    return { leftStories: left, rightStories: right };
  }, [filteredStories]);

  const toggleTool = (tab: Exclude<InspirationToolTab, 'none'>) => {
    triggerHapticFeedback('tap', !powerSavingMode);
    setActiveTool((prev) => (prev === tab ? 'none' : tab));
  };

  const renderStoryCard = (story: GuestStory) => {
    const linkedPkg = story.linkedPackageId
      ? pkgMap.get(story.linkedPackageId)
      : undefined;

    return (
      <article
        key={story.id}
        data-theme={story.theme}
        onClick={() => onSelectStory(story)}
        className="group bg-[var(--card)] rounded-2xl overflow-hidden border border-[var(--line)] hover:border-[var(--pri)]/35 hover:shadow-md active:scale-[0.985] cursor-pointer transition-all duration-200"
      >
        <div
          className={`relative overflow-hidden ${
            story.aspect === 'tall'
              ? 'h-40'
              : story.aspect === 'medium'
              ? 'h-32'
              : 'h-28'
          }`}
        >
          {story.mediaPreviewUrl && story.mediaKind === 'video' ? (
            <video src={story.mediaPreviewUrl} muted playsInline preload="metadata" className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]" aria-label={`${story.title}视频预览`} />
          ) : story.mediaPreviewUrl ? (
            <img src={story.mediaPreviewUrl} alt={`${story.title}照片`} className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]" />
          ) : (
            <ThemeArtwork
              theme={story.theme}
              gradient={story.gradient}
              compact
              className="w-full h-full transition-transform duration-500 ease-out group-hover:scale-[1.04]"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
          {story.demoOnly && <span className="absolute top-2 left-2 rounded-full border border-white/35 bg-black/45 px-2 py-0.5 text-[8.5px] font-bold text-white backdrop-blur-sm">本机演示</span>}
          {story.hasVideo && (
            <span
              aria-label="视频游记"
              className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/45 text-white flex items-center justify-center"
            >
              <Play className="w-3 h-3 fill-white" />
            </span>
          )}
          <span className="absolute bottom-2 left-2.5 text-[10px] font-semibold text-white/95">
            {THEME_LIBRARY[story.theme].name} · {story.date}
          </span>
        </div>

        <div className="p-2.5">
          <h3 className="text-xs font-bold text-[var(--tx)] leading-snug line-clamp-2">
            {story.title}
          </h3>

          {linkedPkg && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectPackage(linkedPkg);
              }}
              className="mt-2 w-full flex items-center justify-between gap-1 px-2 py-1.5 rounded-lg bg-[var(--pri-xl)] text-[var(--pri-d)] text-[10px] font-bold cursor-pointer text-left"
            >
              <span className="inline-flex items-center gap-1 truncate">
                <Sparkles className="w-3 h-3 shrink-0" />
                <span className="truncate">同款 · {linkedPkg.title}</span>
              </span>
              <ArrowRight className="w-3 h-3 shrink-0" />
            </button>
          )}

          <div className="mt-2.5 flex items-center justify-between text-[10px] text-[var(--tx3)]">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="w-4 h-4 rounded-full theme-g1 flex items-center justify-center text-[9px] font-bold text-white shrink-0">
                {story.author.slice(0, 1)}
              </span>
              <span className="font-semibold text-[var(--tx2)] truncate">
                {story.author}
              </span>
            </div>

            <button
              type="button"
              aria-label={story.liked ? '取消点赞' : '点赞'}
              onClick={(e) => {
                e.stopPropagation();
                onToggleStoryLike(story.id);
              }}
              className={`inline-flex items-center gap-1 font-bold tabular-nums cursor-pointer px-1 py-0.5 rounded active:scale-110 transition-transform ${
                story.liked ? 'text-[var(--acc)]' : 'text-[var(--tx3)]'
              }`}
            >
              <Heart
                className={`w-3 h-3 transition-transform ${
                  story.liked ? 'fill-current text-[var(--acc)] scale-110' : ''
                }`}
              />
              <span>{story.likes}</span>
            </button>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="w-full min-w-0 space-y-6 pb-8">
      {/* 1. 度假晨间灵感 */}
      <DailyInspirationCard
        preferredThemes={preferredThemes}
        onExploreTheme={(theme, previewPkg) => {
          onOpenSearch({
            destination: previewPkg.destination,
            theme,
          });
        }}
        onSelectPackage={onSelectPackage}
      />

      {/* 2. 整合「灵感工具箱」：按需展开周边雷达、热度迁徙、度假人格与错峰日历 */}
      <section aria-label="灵感探索工具" className="space-y-3">
        <div className="rounded-2xl bg-[var(--card)] border border-[var(--line)] p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-extrabold text-[var(--tx)]">
              灵感工具箱
            </div>

            {aiFeaturesEnabled && (
              <button
                type="button"
                onClick={onOpenAiPlanner}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--pri-xl)] border border-[var(--pri)]/25 text-[11px] font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)] whitespace-nowrap shrink-0 cursor-pointer min-h-[36px]"
              >
                <Sparkles className="w-3.5 h-3.5 text-[var(--acc)] shrink-0" />
                <span>AI 行程规划</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => toggleTool('radar')}
              aria-expanded={activeTool === 'radar'}
              className={`min-w-0 min-h-[42px] px-3 py-2 rounded-xl border text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.97] transition-all ${
                activeTool === 'radar'
                  ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)] shadow-sm'
                  : 'bg-[var(--bg)] text-[var(--tx)] border-[var(--line)] hover:border-[var(--pri)]/45'
              }`}
            >
              <Radar className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">500km 雷达</span>
            </button>

            <button
              type="button"
              onClick={() => toggleTool('heatmap')}
              aria-expanded={activeTool === 'heatmap'}
              className={`min-w-0 min-h-[42px] px-3 py-2 rounded-xl border text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.97] transition-all ${
                activeTool === 'heatmap'
                  ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)] shadow-sm'
                  : 'bg-[var(--bg)] text-[var(--tx)] border-[var(--line)] hover:border-[var(--pri)]/45'
              }`}
            >
              <Flame className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">热度迁徙图</span>
            </button>

            {aiFeaturesEnabled && (
              <>
                <button
                  type="button"
                  onClick={() => toggleTool('persona')}
                  aria-expanded={activeTool === 'persona'}
                  className={`min-w-0 min-h-[42px] px-3 py-2 rounded-xl border text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.97] transition-all ${
                    activeTool === 'persona'
                      ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)] shadow-sm'
                      : 'bg-[var(--bg)] text-[var(--tx)] border-[var(--line)] hover:border-[var(--pri)]/45'
                  }`}
                >
                  <UserCheck className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{vacationPersona ? '我的度假人格' : '测度假人格'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleTool('savings')}
                  aria-expanded={activeTool === 'savings'}
                  className={`min-w-0 min-h-[42px] px-3 py-2 rounded-xl border text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.97] transition-all ${
                    activeTool === 'savings'
                      ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)] shadow-sm'
                      : 'bg-[var(--bg)] text-[var(--tx)] border-[var(--line)] hover:border-[var(--pri)]/45'
                  }`}
                >
                  <PiggyBank className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">14天错峰日历</span>
                </button>
              </>
            )}
          </div>
        </div>

        <AnimatePresence mode="wait">
          {activeTool !== 'none' && (
            <motion.div
              key={activeTool}
              initial={powerSavingMode ? { opacity: 0 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={powerSavingMode ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: powerSavingMode ? 0.1 : 0.22, ease: APPLE_EASE }}
            >
              {activeTool === 'radar' && (
                <NearbyTrendRadar
                  savedPackageIds={savedPackageIds}
                  clickBoosts={clickBoosts}
                  onOpenDestinationTopic={(destName) => {
                    onOpenSearch({ destination: destName });
                  }}
                />
              )}

              {activeTool === 'heatmap' && (
                <VacationHeatMigrationMap
                  savedPackageIds={savedPackageIds}
                  clickBoosts={clickBoosts}
                  activeDestination={null}
                  powerSavingMode={powerSavingMode}
                  onSelectDestination={(destName) => {
                    onOpenSearch({ destination: destName });
                  }}
                />
              )}

              {aiFeaturesEnabled && activeTool === 'persona' && (
                <VacationPersonalityModule
                  savedPackageIds={savedPackageIds}
                  bookings={bookings}
                  browsingHistory={browsingHistory}
                  recentSearches={recentKeywords}
                  clickBoosts={clickBoosts}
                  isOnline={isOnline}
                  onSelectPackage={onSelectPackage}
                  onToggleSave={onToggleSave}
                  onSharePoster={onShareProductPoster}
                  onPersonaChange={(next) => {
                    setLocalPersona(next);
                    onPersonaChange?.(next);
                  }}
                />
              )}

              {aiFeaturesEnabled && activeTool === 'savings' && (
                <TravelSavingsAssistant
                  savedPackageIds={savedPackageIds}
                  bookings={bookings}
                  browsingHistory={browsingHistory}
                  onSelectPackage={onSelectPackage}
                />
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* 3. 同行结伴与社交广场 */}
      <PeerBuddyModule bookings={bookings} stories={stories} />

      {/* 4. 他们去过（真实住客游记瀑布流） */}
      <section
        aria-label="他们去过"
        className="pt-3 border-t border-[var(--line)]"
      >
        <div className="flex items-center justify-between mb-2.5">
          <h2 className="text-[17px] font-extrabold text-[var(--tx)]">
            他们去过
          </h2>
          <button
            type="button"
            onClick={onOpenStoryComposer}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-bold bg-[var(--card)] border border-[var(--line)] hover:border-[var(--pri)]/45 active:scale-95 transition-all text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer min-h-[36px]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>发布我的</span>
          </button>
        </div>

        <div
          role="tablist"
          aria-label="游记筛选"
          className="inline-flex items-center gap-1 p-0.5 rounded-full bg-[var(--card)] border border-[var(--line)] mb-3"
        >
          {(
            [
              { key: 'all', label: '全部游记' },
              { key: 'video', label: '含视频' },
              { key: 'linked', label: '可购同款' },
            ] as { key: StoryFilter; label: string }[]
          ).map((tab) => {
            const active = storyFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  if (!active) triggerHapticFeedback('tap', !powerSavingMode);
                  setStoryFilter(tab.key);
                }}
                className={`relative px-3 py-1 rounded-full text-[10.5px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  active ? 'text-white' : 'text-[var(--tx2)] hover:text-[var(--tx)]'
                }`}
              >
                {active && (
                  <SegmentedSlidePill
                    layoutId="inspiration-story-filter-pill"
                    className="bg-[var(--pri-d)] shadow-2xs"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-2.5 items-start">
          <div className="space-y-2.5">{leftStories.map(renderStoryCard)}</div>
          <div className="space-y-2.5">{rightStories.map(renderStoryCard)}</div>
        </div>
      </section>
    </div>
  );
};
