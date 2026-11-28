import React, { Suspense, lazy } from 'react';
import {
  AlertTriangle,
  Bot,
  Car,
  CheckCircle2,
  ChevronRight,
  Clock,
  Footprints,
  Loader2,
  Luggage,
  Navigation,
  QrCode,
  Route,
  Ship,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookingOrder,
  ButlerServiceCategory,
  ItineraryStep,
  PackageItem,
  ServiceItem,
  StepPersonalMemo,
} from '../types/resort';
import { CommuteEstimate } from '../utils/commuteEstimator';
import { TimeConflict } from '../utils/itineraryHelpers';
import {
  ItineraryLocale,
  translateDayLabel,
  translateLocation,
  translateMerchant,
  translatePackageTitle,
  translateStepTitle,
} from '../utils/itineraryI18n';
import { APPLE_SPRING_SHEET } from '../utils/motionPrimitives';

const LazyStepMemoEditor = lazy(() =>
  import('./StepMemoEditor').then((m) => ({
    default: m.StepMemoEditor,
  }))
);
const LazyStepOutfitAccordion = lazy(() =>
  import('./StepOutfitAccordion').then((m) => ({
    default: m.StepOutfitAccordion,
  }))
);

export type WorkspaceCategory = 'all' | 'route' | 'ai' | 'concierge' | 'memo';

export interface StepWorkspaceContextData {
  order: BookingOrder;
  step: ItineraryStep;
  prevStep: ItineraryStep | null;
  conflict: TimeConflict | undefined;
  commuteEstimate: CommuteEstimate | undefined;
  isCommuteLoading: boolean;
  suggestedDeparture: string | null;
  matchedPkg: PackageItem | null;
  matchedService: ServiceItem | null;
  focusSection?: 'memo' | 'concierge';
}

interface ItineraryStepDrawerProps {
  workspaceContext: StepWorkspaceContextData | null;
  locale: ItineraryLocale;
  isOnline: boolean;
  powerSavingMode: boolean;
  aiFeaturesEnabled: boolean;
  workspaceCategory: WorkspaceCategory;
  onChangeCategory: (category: WorkspaceCategory) => void;
  dispatchedConciergeKey: string | null;
  onSetDispatchedConciergeKey: (key: string | null) => void;
  onClose: () => void;
  onOpenMap: (order: BookingOrder, stepId: string) => void;
  onCalculateCommute: (
    order: BookingOrder,
    prevStep: ItineraryStep,
    step: ItineraryStep
  ) => void;
  onDismissCommute: (orderId: string, stepId: string) => void;
  onOpenReschedule: (order: BookingOrder, step: ItineraryStep) => void;
  onOpenAiOptimize: (order: BookingOrder, step: ItineraryStep) => void;
  onSwitchWorkspaceStep: (
    orderId: string,
    stepId: string,
    focusSection: 'memo' | 'concierge'
  ) => void;
  onSelectPackage?: (
    pkg: PackageItem,
    preferredDate?: string,
    bookedOrder?: BookingOrder
  ) => void;
  onSaveStepMemo?: (
    orderId: string,
    stepId: string,
    memo: StepPersonalMemo | null
  ) => void;
  onToggleStepVerified: (
    orderId: string,
    stepId: string,
    actorName?: string
  ) => void;
  onOpenQrModal: (order: BookingOrder) => void;
  onDispatchButlerRequest?: (payload: {
    order: BookingOrder;
    stepId: string;
    category: ButlerServiceCategory;
    title: string;
    note: string;
    scheduledTime?: string;
  }) => void;
  onOpenButlerModal?: (options: {
    orderId: string;
    stepId: string;
    category?: ButlerServiceCategory;
  }) => void;
  onNotify: (msg: string, tone?: 'default' | 'warning') => void;
}

export const ItineraryStepDrawer: React.FC<ItineraryStepDrawerProps> = ({
  workspaceContext,
  locale,
  isOnline,
  powerSavingMode,
  aiFeaturesEnabled,
  workspaceCategory,
  onChangeCategory,
  dispatchedConciergeKey,
  onSetDispatchedConciergeKey,
  onClose,
  onOpenMap,
  onCalculateCommute,
  onDismissCommute,
  onOpenReschedule,
  onOpenAiOptimize,
  onSwitchWorkspaceStep,
  onSelectPackage,
  onSaveStepMemo,
  onToggleStepVerified,
  onOpenQrModal,
  onDispatchButlerRequest,
  onOpenButlerModal,
  onNotify,
}) => {
  const isEn = locale === 'en';

  return (
    <AnimatePresence>
      {workspaceContext && (
        <motion.div
          key="step-workspace-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: powerSavingMode ? 0.12 : 0.2 }}
          onClick={onClose}
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex justify-end overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-label={isEn ? 'Step Feature Workspace' : '节点功能工作区'}
        >
          <motion.aside
            data-theme={workspaceContext.order.theme}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={
              powerSavingMode
                ? { duration: 0.14 }
                : APPLE_SPRING_SHEET
            }
            drag={powerSavingMode ? false : 'x'}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={{ left: 0.04, right: 0.35 }}
            onDragEnd={(_, info) => {
              if (info.offset.x > 72 || info.velocity.x > 360) {
                onClose();
              }
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[348px] h-full bg-[var(--card)] border-l border-[var(--line)] shadow-2xl flex flex-col will-change-transform"
          >
            {/* 抽屉顶部信息 */}
            <div className="px-4 pt-3.5 pb-3 border-b border-[var(--line2)] shrink-0">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--pri-d)]">
                    <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {isEn ? 'Node Workspace' : '功能工作区'} ·{' '}
                      {translateDayLabel(workspaceContext.step.day, locale)}{' '}
                      {workspaceContext.step.time}
                    </span>
                  </div>
                  <h2 className="text-base font-extrabold text-[var(--tx)] mt-0.5 leading-snug">
                    {translateStepTitle(workspaceContext.step.title, locale)}
                  </h2>
                  <p className="text-[11px] text-[var(--tx2)] mt-0.5 truncate">
                    {translateMerchant(workspaceContext.step.merchant, locale)} ·{' '}
                    {translateLocation(workspaceContext.step.location, locale)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={isEn ? 'Close workspace' : '关闭功能工作区'}
                  className="w-9 h-9 rounded-full bg-[var(--bg)] flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {workspaceContext.conflict && (
                <div className="mt-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-700/40 px-2.5 py-2 flex items-start gap-1.5 text-[11px] font-semibold text-amber-900 dark:text-amber-200">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-700 dark:text-amber-300" />
                  <span>{workspaceContext.conflict.reason}</span>
                </div>
              )}

              <div
                role="tablist"
                aria-label={isEn ? 'Workspace categories' : '工作区功能分类'}
                className="mt-3 flex items-center gap-1 p-1 rounded-xl bg-[var(--bg)] border border-[var(--line2)] overflow-x-auto"
              >
                {(
                  [
                    { id: 'all', zh: '全部', en: 'All', show: true },
                    { id: 'route', zh: '路径', en: 'Route', show: true },
                    {
                      id: 'ai',
                      zh: 'AI参考',
                      en: 'AI',
                      show: aiFeaturesEnabled,
                    },
                    { id: 'concierge', zh: '礼宾', en: 'Concierge', show: true },
                    {
                      id: 'memo',
                      zh: '备忘',
                      en: 'Notes',
                      show: Boolean(onSaveStepMemo),
                    },
                  ] as const
                )
                  .filter((tab) => tab.show)
                  .map((tab) => {
                    const active = workspaceCategory === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => onChangeCategory(tab.id)}
                        className={`flex-1 min-w-[48px] min-h-[32px] px-2 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                          active
                            ? 'bg-[var(--card)] text-[var(--pri-d)] shadow-xs'
                            : 'text-[var(--tx2)] hover:text-[var(--tx)]'
                        }`}
                      >
                        {isEn ? tab.en : tab.zh}
                      </button>
                    );
                  })}
              </div>
            </div>

            {/* 语义分类主体内容区 */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
              {/* 分类 1：出行与路径规划 */}
              {(workspaceCategory === 'all' || workspaceCategory === 'route') && (
                <section aria-label="出行与路径规划" className="space-y-2">
                  <div className="text-[11px] font-extrabold text-[var(--tx3)] tracking-wide">
                    {isEn ? 'Route & Navigation' : '出行与路径规划'}
                  </div>

                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => {
                        const targetOrder = workspaceContext.order;
                        const targetStepId = workspaceContext.step.id;
                        onClose();
                        onOpenMap(targetOrder, targetStepId);
                      }}
                      className="w-full p-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] hover:bg-[var(--pri-xl)] hover:border-[var(--pri)]/35 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-xl bg-[var(--card)] border border-[var(--line)] flex items-center justify-center text-[var(--pri-d)] shrink-0">
                          <Navigation className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-[var(--tx)]">
                            {isEn ? 'View Map & Route' : '路径查看'}
                          </div>
                          <div className="text-[10.5px] text-[var(--tx2)] truncate mt-0.5">
                            {isEn
                              ? 'Open interactive map, coordinates & walking guide'
                              : '查看点位坐标、行程动线与周边导航'}
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[var(--tx3)] shrink-0" />
                    </button>

                    {workspaceContext.prevStep && (
                      <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-9 h-9 rounded-xl bg-[var(--card)] border border-[var(--line)] flex items-center justify-center text-[var(--pri-d)] shrink-0">
                              {workspaceContext.isCommuteLoading ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Route className="w-4 h-4" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold text-[var(--tx)]">
                                {isEn ? 'Commute Estimation' : '通勤耗时测算'}
                              </div>
                              <div className="text-[10.5px] text-[var(--tx2)] truncate mt-0.5">
                                {isEn
                                  ? `From ${translateLocation(workspaceContext.prevStep.location, locale)}`
                                  : `自上一站「${translateLocation(workspaceContext.prevStep.location, locale)}」出发`}
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={workspaceContext.isCommuteLoading}
                            onClick={() =>
                              onCalculateCommute(
                                workspaceContext.order,
                                workspaceContext.prevStep!,
                                workspaceContext.step
                              )
                            }
                            className="px-2.5 py-1.5 rounded-xl bg-[var(--card)] border border-[var(--line)] hover:border-[var(--pri)]/45 text-[11px] font-bold text-[var(--pri-d)] shrink-0 cursor-pointer disabled:opacity-60"
                          >
                            {workspaceContext.isCommuteLoading
                              ? isEn
                                ? 'Estimating...'
                                : '测算中...'
                              : workspaceContext.commuteEstimate
                              ? isEn
                                ? 'Recalculate'
                                : '重新测算'
                              : isEn
                              ? 'Calculate'
                              : '开始测算'}
                          </button>
                        </div>

                        {workspaceContext.commuteEstimate && (
                          <div className="rounded-xl bg-[var(--pri-xl)]/70 border border-[var(--pri)]/25 p-2.5 space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[var(--pri-d)]">
                                {workspaceContext.commuteEstimate.mode === 'walk' ? (
                                  <Footprints className="w-3.5 h-3.5 shrink-0" />
                                ) : workspaceContext.commuteEstimate.mode === 'ferry' ? (
                                  <Ship className="w-3.5 h-3.5 shrink-0" />
                                ) : (
                                  <Car className="w-3.5 h-3.5 shrink-0" />
                                )}
                                <span>
                                  {isEn
                                    ? `~${workspaceContext.commuteEstimate.durationMinutes} min`
                                    : `预计约 ${workspaceContext.commuteEstimate.durationMinutes} 分钟`}
                                </span>
                                <span className="text-[10px] font-bold text-[var(--tx2)] tabular-nums">
                                  · {workspaceContext.commuteEstimate.distanceLabel}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  onDismissCommute(
                                    workspaceContext.order.id,
                                    workspaceContext.step.id
                                  )
                                }
                                aria-label={isEn ? 'Clear commute estimate' : '清除测算结果'}
                                className="w-5 h-5 rounded-full hover:bg-[var(--card)] flex items-center justify-center text-[var(--tx3)] cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px]">
                              <span className="font-semibold text-[var(--tx2)]">
                                {isEn
                                  ? workspaceContext.commuteEstimate.modeLabelEn
                                  : workspaceContext.commuteEstimate.modeLabelZh}
                              </span>
                              {workspaceContext.suggestedDeparture && (
                                <span className="inline-flex items-center gap-1 font-extrabold text-[var(--pri-d)] tabular-nums">
                                  <Clock className="w-2.5 h-2.5 shrink-0" />
                                  <span>
                                    {isEn
                                      ? `Depart ${workspaceContext.suggestedDeparture}`
                                      : `建议 ${workspaceContext.suggestedDeparture} 出发`}
                                  </span>
                                </span>
                              )}
                            </div>

                            <p className="text-[10px] text-[var(--tx2)] leading-snug">
                              {isEn
                                ? workspaceContext.commuteEstimate.tipEn
                                : workspaceContext.commuteEstimate.tipZh}
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    {!workspaceContext.step.verified && (
                      <button
                        type="button"
                        onClick={() => {
                          const targetOrder = workspaceContext.order;
                          const targetStep = workspaceContext.step;
                          onClose();
                          onOpenReschedule(targetOrder, targetStep);
                        }}
                        className="w-full p-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] hover:bg-[var(--pri-xl)] hover:border-[var(--pri)]/35 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-9 h-9 rounded-xl bg-[var(--card)] border border-[var(--line)] flex items-center justify-center text-[var(--pri-d)] shrink-0">
                            <Clock className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-[var(--tx)]">
                              {isEn ? 'Reschedule Step Time' : '调整节点时间'}
                            </div>
                            <div className="text-[10.5px] text-[var(--tx2)] truncate mt-0.5">
                              {isEn
                                ? 'Shift date or time slot with conflict check'
                                : '改期或微调时段，自动检测跨订单时间冲突'}
                            </div>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[var(--tx3)] shrink-0" />
                      </button>
                    )}
                  </div>
                </section>
              )}

              {/* 分类 2：AI 智能参考 */}
              {aiFeaturesEnabled &&
                (workspaceCategory === 'all' || workspaceCategory === 'ai') && (
                  <section aria-label="AI 智能参考" className="space-y-2">
                    <div className="text-[11px] font-extrabold text-[var(--tx3)] tracking-wide">
                      {isEn ? 'AI Smart Assistant' : 'AI 智能参考'}
                    </div>

                    <Suspense
                      fallback={
                        <div className="h-14 rounded-2xl bg-[var(--bg)] border border-[var(--line)] animate-pulse" />
                      }
                    >
                      <LazyStepOutfitAccordion
                        order={workspaceContext.order}
                        step={workspaceContext.step}
                        isOnline={isOnline}
                        locale={locale}
                        defaultExpanded={workspaceCategory === 'ai'}
                      />
                    </Suspense>

                    <button
                      type="button"
                      onClick={() => {
                        const targetOrder = workspaceContext.order;
                        const targetStep = workspaceContext.step;
                        onClose();
                        onOpenAiOptimize(targetOrder, targetStep);
                      }}
                      className="w-full p-3 rounded-2xl border border-[var(--acc)]/30 bg-[var(--acc-l)]/45 hover:bg-[var(--acc-l)]/70 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-xl bg-[var(--card)] border border-[var(--acc)]/25 flex items-center justify-center text-[var(--acc-d)] shrink-0">
                          <Sparkles className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-[var(--tx)]">
                            {isEn ? 'AI Step Optimization' : 'AI 优化建议'}
                          </div>
                          <div className="text-[10.5px] text-[var(--tx2)] truncate mt-0.5">
                            {isEn
                              ? 'Smart timing & crowd-avoidance adjustments'
                              : '智能错峰建议、替代方案与动线微调'}
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[var(--tx3)] shrink-0" />
                    </button>
                  </section>
                )}

              {/* 分类 3：专属礼宾与权益 */}
              {(workspaceCategory === 'all' ||
                workspaceCategory === 'concierge') && (
                <section aria-label="专属礼宾与权益" className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold text-[var(--tx3)] tracking-wide">
                      {isEn ? 'Concierge & Inclusions' : '专属礼宾与权益'}
                    </span>
                    <span className="text-[10.5px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)]">
                      {isEn ? 'Instant Butler Response' : '礼宾管家即时响应'}
                    </span>
                  </div>

                  {workspaceContext.order.steps.length > 1 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                      {workspaceContext.order.steps.map((st) => {
                        const isActive = st.id === workspaceContext.step.id;
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() =>
                              onSwitchWorkspaceStep(
                                workspaceContext.order.id,
                                st.id,
                                'concierge'
                              )
                            }
                            className={`px-2.5 py-1.5 rounded-full text-[10.5px] font-bold whitespace-nowrap shrink-0 border cursor-pointer transition-colors min-h-[32px] ${
                              isActive
                                ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)]'
                                : 'bg-[var(--bg)] text-[var(--tx2)] border-[var(--line)] hover:border-[var(--pri)]/45'
                            }`}
                          >
                            {translateMerchant(st.merchant, locale)}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className="space-y-2">
                    {[
                      {
                        id: 'car',
                        category: 'shuttle' as ButlerServiceCategory,
                        label: isEn ? 'Book Concierge Car' : '预约礼宾车',
                        desc: isEn
                          ? `Private shuttle pickup to ${translateLocation(workspaceContext.step.location, locale)}`
                          : `安排接驳专车前往 ${workspaceContext.step.location}`,
                        icon: Car,
                      },
                      {
                        id: 'luggage',
                        category: 'luggage' as ButlerServiceCategory,
                        label: isEn ? 'Luggage Delivery' : '行李托运',
                        desc: isEn
                          ? 'Direct baggage transfer to your lodge so you travel light'
                          : '大件行李专人交接直送下榻地点，轻装游玩',
                        icon: Luggage,
                      },
                      {
                        id: 'consult',
                        category: 'consult' as ButlerServiceCategory,
                        label: isEn ? 'Service Inquiry' : '服务咨询',
                        desc: isEn
                          ? `Chat with ${translateMerchant(workspaceContext.step.merchant, locale)} concierge`
                          : `即时沟通「${workspaceContext.step.merchant}」履约细节与需求`,
                        icon: Bot,
                      },
                    ].map((opt) => {
                      const Icon = opt.icon;
                      const dispatchKey = `${workspaceContext.step.id}:${opt.id}`;
                      const isDispatched = dispatchedConciergeKey === dispatchKey;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            const merchant = translateMerchant(
                              workspaceContext.step.merchant,
                              locale
                            );
                            onSetDispatchedConciergeKey(dispatchKey);
                            if (onDispatchButlerRequest) {
                              onDispatchButlerRequest({
                                order: workspaceContext.order,
                                stepId: workspaceContext.step.id,
                                category: opt.category,
                                title: `${opt.label} · ${workspaceContext.step.title}`,
                                note: `${opt.desc}（商家：${workspaceContext.step.merchant}）`,
                                scheduledTime: `${workspaceContext.step.day} ${workspaceContext.step.time}`,
                              });
                            } else {
                              onNotify(
                                isEn
                                  ? `"${opt.label}" request sent to ${merchant} concierge.`
                                  : `已成功发送「${opt.label}」请求至 ${merchant} 礼宾台，管家将尽快联系您`
                              );
                            }
                          }}
                          className={`w-full min-h-[44px] p-3 rounded-2xl border flex items-center justify-between gap-3 text-left cursor-pointer transition-colors ${
                            isDispatched
                              ? 'border-[var(--pri)] bg-[var(--pri-xl)]'
                              : 'border-[var(--line)] bg-[var(--bg)] hover:bg-[var(--pri-xl)] hover:border-[var(--pri)]/35'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-9 h-9 rounded-xl bg-[var(--card)] border border-[var(--line)] flex items-center justify-center text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0">
                              {isDispatched ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                              ) : (
                                <Icon className="w-4 h-4" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold text-[var(--tx)] flex items-center gap-1.5">
                                <span>{opt.label}</span>
                                {isDispatched && (
                                  <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                                    {isEn ? 'Sent' : '已派单'}
                                  </span>
                                )}
                              </div>
                              <div className="text-[10.5px] text-[var(--tx2)] truncate mt-0.5">
                                {opt.desc}
                              </div>
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-[var(--tx3)] shrink-0" />
                        </button>
                      );
                    })}
                  </div>

                  {onOpenButlerModal && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenButlerModal({
                          orderId: workspaceContext.order.id,
                          stepId: workspaceContext.step.id,
                        });
                      }}
                      className="w-full min-h-[42px] px-3 py-2 rounded-2xl bg-[var(--pri-xl)] border border-[var(--pri)]/30 text-[11px] font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)] flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Bot className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {isEn
                            ? 'Open Smart Butler Desk & Tickets'
                            : '打开智能管家对话台 · 查看回复与进度'}
                        </span>
                      </span>
                      <ChevronRight className="w-4 h-4 shrink-0" />
                    </button>
                  )}

                  {(workspaceContext.matchedService ||
                    (workspaceContext.matchedPkg && onSelectPackage)) && (
                    <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] overflow-hidden">
                      {workspaceContext.matchedService && (
                        <div className="p-3 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0 text-xs">
                              <span className="font-extrabold text-[var(--pri-d)] shrink-0">
                                {workspaceContext.matchedService.category}
                              </span>
                              <span
                                className="text-[var(--tx3)]"
                                aria-hidden="true"
                              >
                                ·
                              </span>
                              <span className="font-extrabold text-[var(--tx)] truncate">
                                {workspaceContext.matchedService.title}
                              </span>
                            </div>
                            {workspaceContext.matchedService.timeHint && (
                              <span className="text-[10.5px] font-semibold text-[var(--tx3)] tabular-nums shrink-0">
                                {workspaceContext.matchedService.timeHint}
                              </span>
                            )}
                          </div>
                          <p className="text-[11.5px] text-[var(--tx2)] leading-relaxed">
                            {workspaceContext.matchedService.detail}
                          </p>
                        </div>
                      )}

                      {workspaceContext.matchedPkg && onSelectPackage && (
                        <button
                          type="button"
                          onClick={() => {
                            const targetPkg = workspaceContext.matchedPkg!;
                            const targetOrder = workspaceContext.order;
                            onClose();
                            onSelectPackage(
                              targetPkg,
                              targetOrder.checkInDate,
                              targetOrder
                            );
                          }}
                          className={`w-full min-h-[44px] px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors hover:bg-[var(--pri-xl)] ${
                            workspaceContext.matchedService
                              ? 'border-t border-[var(--line2)] bg-[var(--card)]/70'
                              : ''
                          }`}
                        >
                          <span className="text-[11.5px] font-bold text-[var(--pri-d)] truncate">
                            {isEn
                              ? `View Full Package · ${translatePackageTitle(workspaceContext.matchedPkg.title, locale)}`
                              : `查看原套餐详情 · ${workspaceContext.matchedPkg.title}`}
                          </span>
                          <ChevronRight className="w-4 h-4 text-[var(--pri-d)] shrink-0" />
                        </button>
                      )}
                    </div>
                  )}
                </section>
              )}

              {/* 分类 4：随行备忘与提醒 */}
              {onSaveStepMemo &&
                (workspaceCategory === 'all' ||
                  workspaceCategory === 'memo') && (
                  <section aria-label="随行备忘与提醒" className="space-y-2">
                    <div className="text-[11px] font-extrabold text-[var(--tx3)] tracking-wide">
                      {isEn ? 'Personal Notes & Reminders' : '随行备忘与提醒'}
                    </div>

                    <Suspense
                      fallback={
                        <div className="h-28 rounded-2xl bg-[var(--bg)] border border-[var(--line)] animate-pulse" />
                      }
                    >
                      <LazyStepMemoEditor
                        order={workspaceContext.order}
                        step={workspaceContext.step}
                        locale={locale}
                        autoFocus={workspaceContext.focusSection === 'memo'}
                        onSaveMemo={onSaveStepMemo}
                        onNotify={onNotify}
                      />
                    </Suspense>
                  </section>
                )}
            </div>

            {/* 抽屉底部固定核销操作栏 */}
            {(() => {
              const ordStatus = workspaceContext.order.status;
              const vStatus = workspaceContext.step.voucherStatus;
              const isVoucherLocked =
                vStatus === 'frozen' ||
                vStatus === 'refunded' ||
                ordStatus === 'pending_payment' ||
                ordStatus === 'refunding' ||
                ordStatus === 'refunded' ||
                ordStatus === 'cancelled';

              const lockedLabel =
                ordStatus === 'pending_payment'
                  ? isEn
                    ? workspaceContext.order.isDemoOrder ? 'Demo pending confirmation' : 'Awaiting Payment'
                    : workspaceContext.order.isDemoOrder ? '演示待确认' : '待支付解锁'
                  : vStatus === 'frozen' || ordStatus === 'refunding'
                  ? isEn
                    ? workspaceContext.order.isDemoOrder ? 'Demo after-sales hold' : 'Voucher Frozen'
                    : workspaceContext.order.isDemoOrder ? '演示售后冻结' : '仲裁冻结中'
                  : vStatus === 'refunded' || ordStatus === 'refunded'
                  ? isEn
                    ? workspaceContext.order.isDemoOrder ? 'Demo voucher void' : 'Refunded'
                    : workspaceContext.order.isDemoOrder ? '演示凭证已作废' : '已退款失效'
                  : isEn
                  ? workspaceContext.order.isDemoOrder ? 'Demo ended' : 'Order Closed'
                  : workspaceContext.order.isDemoOrder ? '演示流程已结束' : '订单已关闭';

              return (
                <div className="px-4 py-3 border-t border-[var(--line2)] bg-[var(--card)] grid grid-cols-2 gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isVoucherLocked}
                    onClick={() =>
                      onToggleStepVerified(
                        workspaceContext.order.id,
                        workspaceContext.step.id
                      )
                    }
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors ${
                      isVoucherLocked
                        ? 'bg-[var(--bg)] border-[var(--line)] text-[var(--tx3)] opacity-65 cursor-not-allowed'
                        : workspaceContext.step.verified
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-500/15 dark:border-emerald-500/30 dark:text-emerald-300 cursor-pointer'
                        : 'bg-[var(--pri-d)] border-[var(--pri-d)] text-white cursor-pointer'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {isVoucherLocked
                        ? lockedLabel
                        : workspaceContext.step.verified
                        ? isEn
                          ? workspaceContext.order.isDemoOrder ? 'Demo verified (undo)' : 'Verified'
                          : workspaceContext.order.isDemoOrder ? '演示已核销（撤销演示）' : '已核销（撤销）'
                        : isEn
                        ? 'Mark Verified'
                        : '立即模拟核销'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const targetOrder = workspaceContext.order;
                      onClose();
                      onOpenQrModal(targetOrder);
                    }}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--line)] hover:border-[var(--pri)]/45 text-xs font-bold text-[var(--tx)] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <QrCode className="w-3.5 h-3.5 text-[var(--pri-d)] shrink-0" />
                    <span>{isEn
                      ? workspaceContext.order.isDemoOrder ? 'Demo pass preview' : 'QR Pass'
                      : workspaceContext.order.isDemoOrder ? '演示码样式' : '核销码'}</span>
                  </button>
                </div>
              );
            })()}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
