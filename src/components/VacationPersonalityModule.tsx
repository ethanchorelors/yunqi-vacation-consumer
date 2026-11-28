import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ArrowRight,
  ChevronLeft,
  Compass,
  Loader2,
  RefreshCw,
  RotateCcw,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { PACKAGES, THEME_LIBRARY } from '../data/resortData';
import { BookingOrder, PackageItem, ThemeKey } from '../types/resort';
import { BrowsingHistoryEntry } from '../utils/browsingHistory';
import { getPackageMetrics } from '../utils/productMetrics';
import { buildUserTravelPreferences } from '../utils/userPreferences';
import { MotionSheet } from './MotionPrimitives';
import { PackageCard } from './PackageCard';

interface QuizOption {
  id: string;
  text: string;
  traitHint: string;
  themeAffinity: string;
}

interface QuizQuestion {
  id: string;
  scenarioTag: string;
  prompt: string;
  options: QuizOption[];
}

interface PersonalityRecommendation {
  packageId: string;
  matchScore: number;
  reason: string;
}

export interface VacationPersonaResult {
  personaName: string;
  personaTag: string;
  personaSubTags: string[];
  analysis: string;
  idealTheme: ThemeKey;
  recommendations: PersonalityRecommendation[];
  generatedAt: number;
}

interface VacationPersonalityModuleProps {
  savedPackageIds: string[];
  bookings: BookingOrder[];
  browsingHistory: BrowsingHistoryEntry[];
  recentSearches: string[];
  clickBoosts: Record<string, number>;
  isOnline: boolean;
  onSelectPackage: (pkg: PackageItem) => void;
  onToggleSave: (pkgId: string, originRect?: DOMRect) => void;
  onSharePoster: (pkg: PackageItem) => void;
  onPersonaChange?: (persona: VacationPersonaResult | null) => void;
}

const PERSONA_STORAGE_KEY = 'yunqi_vacation_persona_v1';

function loadSavedPersona(): VacationPersonaResult | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PERSONA_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as VacationPersonaResult;
    if (!parsed?.personaName || !Array.isArray(parsed.recommendations)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export const VacationPersonalityModule: React.FC<
  VacationPersonalityModuleProps
> = ({
  savedPackageIds,
  bookings,
  browsingHistory,
  recentSearches,
  clickBoosts,
  isOnline,
  onSelectPackage,
  onToggleSave,
  onSharePoster,
  onPersonaChange,
}) => {
  const [savedPersona, setSavedPersona] = useState<VacationPersonaResult | null>(
    () => loadSavedPersona()
  );
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    onPersonaChange?.(savedPersona);
  }, [savedPersona, onPersonaChange]);

  const [quizLoading, setQuizLoading] = useState(false);
  const [quizError, setQuizError] = useState<string | null>(null);
  const [introInsight, setIntroInsight] = useState('');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<
    Record<string, QuizOption>
  >({});

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [activeResult, setActiveResult] = useState<VacationPersonaResult | null>(
    null
  );

  const behaviorProfile = useMemo(() => {
    const prefs = buildUserTravelPreferences(bookings, savedPackageIds);
    const savedTitles = PACKAGES.filter((p) => savedPackageIds.includes(p.id)).map(
      (p) => `${p.title}（${p.destination}）`
    );
    const browsingTitles = browsingHistory
      .slice(0, 6)
      .map((b) => (b.destination ? `${b.title}·${b.destination}` : b.title));

    return {
      ...prefs,
      savedTitles,
      browsingTitles,
      recentSearches: recentSearches.slice(0, 3),
    };
  }, [bookings, savedPackageIds, browsingHistory, recentSearches]);

  const catalogMini = useMemo(
    () =>
      PACKAGES.map((p) => ({
        id: p.id,
        title: p.title,
        destination: p.destination,
        theme: p.theme,
        sceneTag: p.sceneTag,
        duration: p.duration,
        price: p.price,
        summary: p.summary,
        highlights: p.highlights,
      })),
    []
  );

  const pkgMap = useMemo(
    () => new Map(PACKAGES.map((p) => [p.id, p])),
    []
  );

  const persistPersona = (res: VacationPersonaResult) => {
    setSavedPersona(res);
    setActiveResult(res);
    try {
      window.localStorage.setItem(PERSONA_STORAGE_KEY, JSON.stringify(res));
    } catch {
      // ignore storage quota errors
    }
  };

  const fetchQuizQuestions = useCallback(async () => {
    if (!isOnline) {
      setQuizError('当前处于离线状态，联网后即可由 Gemini 为您定制 5 道专属测试题。');
      setQuizLoading(false);
      return;
    }

    setQuizLoading(true);
    setQuizError(null);
    setSubmitError(null);
    setActiveResult(null);
    setQuestions([]);
    setCurrentIdx(0);
    setSelectedAnswers({});

    try {
      const res = await fetch('/api/discover/personality-quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ behaviorProfile }),
      });
      const data = (await res.json()) as {
        introInsight?: string;
        questions?: QuizQuestion[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Gemini 测试题生成失败，请稍后重试');
      }
      if (!Array.isArray(data.questions) || data.questions.length < 5) {
        throw new Error('未能获取到完整的 5 道人格测试题');
      }
      setIntroInsight(data.introInsight || '');
      setQuestions(data.questions.slice(0, 5));
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setQuizError(msg);
    } finally {
      setQuizLoading(false);
    }
  }, [isOnline, behaviorProfile]);

  const submitAnswers = useCallback(
    async (answersMap: Record<string, QuizOption>) => {
      if (!isOnline) {
        setSubmitError('当前处于离线状态，联网后即可生成您的专属度假性格。');
        return;
      }

      setSubmitting(true);
      setSubmitError(null);

      try {
        const answerList = questions.map((q) => {
          const opt = answersMap[q.id] ?? q.options[0];
          return {
            questionPrompt: q.prompt,
            selectedOptionText: opt.text,
            traitHint: opt.traitHint,
            themeAffinity: opt.themeAffinity,
          };
        });

        const res = await fetch('/api/discover/personality-result', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            behaviorProfile,
            answers: answerList,
            catalogPackages: catalogMini,
          }),
        });

        const data = (await res.json()) as Partial<VacationPersonaResult> & {
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || '度假性格解析失败，请稍后重试');
        }

        const validTheme: ThemeKey =
          data.idealTheme && data.idealTheme in THEME_LIBRARY
            ? (data.idealTheme as ThemeKey)
            : 'forest';

        const result: VacationPersonaResult = {
          personaName: data.personaName || '山海漫游生活家',
          personaTag: data.personaTag || '#慢旅灵感派',
          personaSubTags: Array.isArray(data.personaSubTags)
            ? data.personaSubTags.slice(0, 3)
            : ['自在节奏', '自然疗愈', '重质感体验'],
          analysis:
            data.analysis ||
            '你偏好舒适而不匆忙的假期体验，倾向于深入体验目的地风貌与特色活动。',
          idealTheme: validTheme,
          recommendations: Array.isArray(data.recommendations)
            ? data.recommendations
            : [],
          generatedAt: Date.now(),
        };

        persistPersona(result);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setSubmitError(msg);
      } finally {
        setSubmitting(false);
      }
    },
    [isOnline, questions, behaviorProfile, catalogMini]
  );

  const handleOpenQuiz = () => {
    setModalOpen(true);
    void fetchQuizQuestions();
  };

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen]);

  const currentQuestion = questions[currentIdx];
  const primaryMatchedRec = savedPersona?.recommendations[0];
  const primaryMatchedPkg = primaryMatchedRec
    ? pkgMap.get(primaryMatchedRec.packageId)
    : undefined;

  return (
    <section
      aria-label="度假人格测评"
      className="rounded-3xl bg-white border border-[var(--line)] p-4 space-y-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--pri-d)]">
            <UserCheck className="w-4 h-4 text-[var(--acc)] shrink-0" />
            <span>度假人格测评</span>
          </div>
          <h2 className="text-[16px] font-extrabold text-[var(--tx)] mt-0.5">
            {savedPersona
              ? `${savedPersona.personaName} ${savedPersona.personaTag}`
              : '测测你的专属度假性格'}
          </h2>
          <p className="text-[11px] text-[var(--tx2)] mt-0.5 leading-relaxed">
            {savedPersona
              ? savedPersona.analysis
              : `结合你的偏好（${behaviorProfile.summary}），由 Gemini 生成 5 道趣味情境题并定制选品`}
          </p>
        </div>

        {savedPersona && (
          <button
            type="button"
            onClick={handleOpenQuiz}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[var(--bg)] border border-[var(--line)] text-[10.5px] font-bold text-[var(--pri-d)] shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>重测</span>
          </button>
        )}
      </div>

      {savedPersona ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-bold text-[var(--pri-d)]">
            <span className="text-[var(--tx3)] font-semibold">性格关键词：</span>
            {savedPersona.personaSubTags.map((tag, i) => (
              <span key={tag}>
                {i > 0 && (
                  <span className="text-[var(--tx3)] mr-2" aria-hidden="true">
                    ·
                  </span>
                )}
                {tag}
              </span>
            ))}
          </div>

          {primaryMatchedPkg && primaryMatchedRec && (
            <div className="pt-2.5 border-t border-[var(--line2)] space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1 font-extrabold text-[var(--tx)]">
                  <Compass className="w-3.5 h-3.5 text-[var(--acc)] shrink-0" />
                  <span>灵魂契合度推荐</span>
                </span>
                <span className="font-extrabold text-[var(--acc)] tabular-nums">
                  {primaryMatchedRec.matchScore}% 契合
                </span>
              </div>

              <p className="text-[11px] text-[var(--tx2)] leading-snug">
                {primaryMatchedRec.reason}
              </p>

              <PackageCard
                pkg={primaryMatchedPkg}
                appliedTheme={primaryMatchedPkg.theme}
                isSaved={savedPackageIds.includes(primaryMatchedPkg.id)}
                favoriteCount={
                  getPackageMetrics(
                    primaryMatchedPkg.id,
                    savedPackageIds,
                    clickBoosts
                  ).favoriteCount
                }
                onToggleSave={onToggleSave}
                onSelect={onSelectPackage}
                onSharePoster={onSharePoster}
              />
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10.5px] text-[var(--tx3)]">
            <span>行为洞察参考：</span>
            <span>已收藏 {savedPackageIds.length} 项</span>
            <span aria-hidden="true">·</span>
            <span>足迹 {browsingHistory.length} 条</span>
            {recentSearches.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>近搜「{recentSearches[0]}」</span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={handleOpenQuiz}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-full text-xs font-extrabold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.99] transition-transform"
            style={{
              background: 'linear-gradient(135deg, var(--pri-d), var(--acc))',
            }}
          >
            <Sparkles className="w-4 h-4 text-amber-200 shrink-0" />
            <span>开始 5 题度假人格测评</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </button>
        </div>
      )}

      {/* 度假人格测评交互抽屉弹窗 */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {modalOpen && (
              <MotionSheet
                key="personality-quiz-sheet"
                onClose={() => setModalOpen(false)}
                dataTheme={activeResult ? activeResult.idealTheme : 'neutral'}
                ariaLabel="Gemini 度假人格测评"
                backdropClassName="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end justify-center"
                sheetClassName="bg-[var(--card)] text-[var(--tx)] w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] rounded-t-3xl px-4 sm:px-6 pt-2.5 pb-6 space-y-4 shadow-2xl border-t border-[var(--line)] max-h-[90vh] overflow-y-auto"
              >

                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[var(--pri-d)]">
                        <Sparkles className="w-3.5 h-3.5 text-[var(--acc)] shrink-0" />
                        <span>Gemini 度假人格测评</span>
                      </div>
                      <h3 className="text-base font-extrabold text-[var(--tx)] mt-0.5">
                        {activeResult
                          ? '你的专属度假人格报告'
                          : '5 道情境题发现理想目的地'}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => setModalOpen(false)}
                      aria-label="关闭测评弹窗"
                      className="w-9 h-9 rounded-full bg-[var(--bg)] flex items-center justify-center text-[var(--tx2)] cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {quizLoading ? (
                    <div className="py-10 flex flex-col items-center justify-center gap-3 text-center">
                      <Loader2 className="w-6 h-6 animate-spin text-[var(--pri-d)]" />
                      <div className="text-xs font-extrabold text-[var(--tx)]">
                        Gemini 正在读取你的浏览与收藏偏好...
                      </div>
                      <p className="text-[11px] text-[var(--tx2)] max-w-[260px] leading-relaxed">
                        正在为你定制 5 道有趣的度假人格情境题
                      </p>
                    </div>
                  ) : quizError ? (
                    <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 space-y-3">
                      <div className="flex items-start gap-2 text-xs text-amber-950">
                        <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                        <div className="space-y-1">
                          <div className="font-extrabold">测评题生成未成功</div>
                          <p className="text-[11px] text-amber-900 leading-relaxed">
                            {quizError}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void fetchQuizQuestions()}
                        className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-full text-xs font-extrabold text-white cursor-pointer"
                        style={{ backgroundColor: 'var(--pri-d)' }}
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>重新生成 5 道测试题</span>
                      </button>
                    </div>
                  ) : submitting ? (
                    <div className="py-10 flex flex-col items-center justify-center gap-3 text-center">
                      <Loader2 className="w-6 h-6 animate-spin text-[var(--acc)]" />
                      <div className="text-xs font-extrabold text-[var(--tx)]">
                        正在生成你的专属「度假性格」与契合产品...
                      </div>
                      <p className="text-[11px] text-[var(--tx2)]">
                        综合 5 题灵感选择与历史行为轨迹计算匹配度
                      </p>
                    </div>
                  ) : submitError ? (
                    <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 space-y-3">
                      <div className="flex items-start gap-2 text-xs text-amber-950">
                        <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                        <p className="text-[11px] leading-relaxed">{submitError}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void submitAnswers(selectedAnswers)}
                        className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-full text-xs font-extrabold text-white cursor-pointer"
                        style={{ backgroundColor: 'var(--pri-d)' }}
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>重新解析度假人格</span>
                      </button>
                    </div>
                  ) : activeResult ? (
                    <div className="space-y-4">
                      {/* 专属度假性格铭牌 */}
                      <div className="rounded-2xl bg-[var(--pri-xl)] border border-[var(--pri)]/30 p-4 space-y-2">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[var(--pri-d)]">
                          <span>专属度假性格</span>
                          <span>{activeResult.personaTag}</span>
                        </div>
                        <div className="font-editorial text-xl font-bold text-[var(--tx)]">
                          {activeResult.personaName}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-bold text-[var(--pri-d)]">
                          {activeResult.personaSubTags.map((t, i) => (
                            <span key={t}>
                              {i > 0 && (
                                <span
                                  className="text-[var(--tx3)] mr-2"
                                  aria-hidden="true"
                                >
                                  ·
                                </span>
                              )}
                              {t}
                            </span>
                          ))}
                        </div>
                        <p className="text-xs text-[var(--tx2)] leading-relaxed pt-1 border-t border-[var(--pri)]/15">
                          {activeResult.analysis}
                        </p>
                      </div>

                      {/* 智能匹配推荐产品列表 */}
                      <div className="space-y-3">
                        <div className="text-xs font-extrabold text-[var(--tx)]">
                          为你精准匹配的度假方案
                        </div>
                        {activeResult.recommendations.map((rec) => {
                          const pkg = pkgMap.get(rec.packageId);
                          if (!pkg) return null;
                          return (
                            <div key={pkg.id} className="space-y-1.5">
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="font-semibold text-[var(--tx2)] truncate">
                                  {rec.reason}
                                </span>
                                <span className="font-extrabold text-[var(--acc)] tabular-nums shrink-0">
                                  {rec.matchScore}% 契合
                                </span>
                              </div>
                              <PackageCard
                                pkg={pkg}
                                appliedTheme={pkg.theme}
                                isSaved={savedPackageIds.includes(pkg.id)}
                                favoriteCount={
                                  getPackageMetrics(
                                    pkg.id,
                                    savedPackageIds,
                                    clickBoosts
                                  ).favoriteCount
                                }
                                onToggleSave={onToggleSave}
                                onSelect={(item) => {
                                  setModalOpen(false);
                                  onSelectPackage(item);
                                }}
                                onSharePoster={(item) => {
                                  setModalOpen(false);
                                  onSharePoster(item);
                                }}
                              />
                            </div>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() => void fetchQuizQuestions()}
                        className="w-full min-h-[42px] py-2 px-4 rounded-full bg-[var(--bg)] border border-[var(--line)] text-xs font-bold text-[var(--pri-d)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>再测一次</span>
                      </button>
                    </div>
                  ) : currentQuestion ? (
                    <div className="space-y-4">
                      {introInsight && currentIdx === 0 && (
                        <div className="rounded-xl bg-[var(--pri-xl)]/70 border border-[var(--pri)]/20 px-3 py-2 text-[11px] font-semibold text-[var(--pri-d)]">
                          {introInsight}
                        </div>
                      )}

                      {/* 进度指示 */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-bold">
                          <span className="text-[var(--pri-d)]">
                            {currentQuestion.scenarioTag}
                          </span>
                          <span className="text-[var(--tx3)] tabular-nums">
                            0{currentIdx + 1} / 0{questions.length}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[var(--bg)] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[var(--pri-d)] transition-all duration-200"
                            style={{
                              width: `${((currentIdx + 1) / questions.length) * 100}%`,
                            }}
                          />
                        </div>
                      </div>

                      {/* 题目正文与选项 */}
                      <motion.div
                        key={currentQuestion.id}
                        initial={{ opacity: 0, x: 10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.16 }}
                        className="space-y-2.5"
                      >
                        <h4 className="text-[15px] font-extrabold text-[var(--tx)] leading-snug">
                          {currentQuestion.prompt}
                        </h4>

                        <div className="space-y-2">
                          {currentQuestion.options.map((opt) => {
                            const selected =
                              selectedAnswers[currentQuestion.id]?.id === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => {
                                  const nextAnswers = {
                                    ...selectedAnswers,
                                    [currentQuestion.id]: opt,
                                  };
                                  setSelectedAnswers(nextAnswers);
                                  if (currentIdx < questions.length - 1) {
                                    window.setTimeout(() => {
                                      setCurrentIdx((idx) =>
                                        Math.min(questions.length - 1, idx + 1)
                                      );
                                    }, 140);
                                  } else {
                                    void submitAnswers(nextAnswers);
                                  }
                                }}
                                className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-2xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                                  selected
                                    ? 'bg-[var(--pri-xl)] border-[var(--pri-d)] text-[var(--pri-d)]'
                                    : 'bg-white border-[var(--line)] text-[var(--tx)] hover:border-[var(--pri)]/50'
                                }`}
                              >
                                <span className="text-xs font-bold leading-snug">
                                  {opt.text}
                                </span>
                                <span className="text-[10px] font-semibold text-[var(--tx3)] whitespace-nowrap shrink-0">
                                  {opt.traitHint}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </motion.div>

                      {currentIdx > 0 && (
                        <div className="flex items-center justify-between pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              setCurrentIdx((idx) => Math.max(0, idx - 1))
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-bold text-[var(--tx2)] hover:bg-[var(--bg)] cursor-pointer"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                            <span>上一题</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ) : null}
              </MotionSheet>
            )}
          </AnimatePresence>,
          document.body
        )}
    </section>
  );
};
