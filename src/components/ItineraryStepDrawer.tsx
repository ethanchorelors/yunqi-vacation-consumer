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
  StickyNote,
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
import { isStaticDemo } from '../utils/staticDemo';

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

export type StepSceneKind = 'stay' | 'dining' | 'transit' | 'activity';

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

interface StepConciergeOption {
  id: 'car' | 'luggage' | 'consult';
  category: ButlerServiceCategory;
  label: string;
  desc: string;
  icon: typeof Car;
}

interface StepSceneProfile {
  kind: StepSceneKind;
  kindLabel: string;
  pendingSubtitle: string;
  verifiedSubtitle: string;
  routeActionTitle: string;
  routeActionDesc: string;
  rescheduleTitle: string;
  rescheduleDesc: string;
  showOutfitGuide: boolean;
  aiOptimizeTitle: string;
  aiOptimizeDesc: string;
  conciergeQuickTitle: string;
  conciergeQuickDesc: string;
  memoQuickDesc: string;
  conciergeOptions: StepConciergeOption[];
}

function classifyStepScene(ctx: StepWorkspaceContextData): StepSceneKind {
  const cat = ctx.matchedService?.category?.trim();
  if (cat === '住') return 'stay';
  if (cat === '食') return 'dining';
  if (cat === '行') return 'transit';
  if (cat === '玩') return 'activity';

  const haystack = `${ctx.step.title} ${ctx.step.merchant} ${ctx.step.location}`;
  if (/入住|办理|酒店|民宿|石屋|套房|公馆|帐篷|木屋|山居|别院|露台房/i.test(haystack)) {
    return 'stay';
  }
  if (/晚宴|烧烤|火锅|餐饮|餐酒|酒廊|厨房|私厨|茶叙|餐厅|BBQ|Bistro/i.test(haystack)) {
    return 'dining';
  }
  if (/接驳|专车|高铁|码头|登船|船票|包船|巡游|接送|航行|车队/i.test(haystack)) {
    return 'transit';
  }
  return 'activity';
}

function getStepSceneProfile(
  ctx: StepWorkspaceContextData,
  locale: ItineraryLocale
): StepSceneProfile {
  const isEn = locale === 'en';
  const kind = classifyStepScene(ctx);
  const loc = translateLocation(ctx.step.location, locale);
  const merchant = translateMerchant(ctx.step.merchant, locale);

  if (kind === 'stay') {
    return {
      kind,
      kindLabel: isEn ? 'Lodging' : '住宿节点',
      pendingSubtitle: isEn
        ? 'Manage your check-in: locate lodge, arrange shuttle, deliver bags, or note preferences.'
        : '本晚住宿安排：查位置怎么去、约到店专车、行李先托运或备注入住偏好。',
      verifiedSubtitle: isEn
        ? 'Checked in · Still view lodge map, call butler, or keep room notes.'
        : '已办理入住核销，仍可查定位、呼叫客房礼宾或记录房号叮嘱。',
      routeActionTitle: isEn ? 'Lodge Map & Arrival Guide' : '查看下榻位置与到店路线',
      routeActionDesc: isEn
        ? 'Pinpoint front desk entrance & nearby spots'
        : '定位前台入口位置与周边步行指引',
      rescheduleTitle: isEn ? 'Adjust Check-in Time' : '调整办理入住时间',
      rescheduleDesc: isEn
        ? 'Shift check-in window & avoid schedule overlap'
        : '预估晚到或早到可微调时段，防行程冲突',
      showOutfitGuide: false,
      aiOptimizeTitle: isEn ? 'AI Stay & Arrival Tips' : 'AI 入住与当日动线建议',
      aiOptimizeDesc: isEn
        ? 'Best arrival timing & nearby activity pairing'
        : '智能建议错峰办理时间与前后行程衔接',
      conciergeQuickTitle: isEn ? 'Shuttle & Luggage' : '专车·行李·前台',
      conciergeQuickDesc: isEn ? 'Car, bags & room requests' : '约接驳送行李与房态沟通',
      memoQuickDesc: isEn ? 'Room code & stay notes' : '存房号门锁密码与偏好',
      conciergeOptions: [
        {
          id: 'car',
          category: 'shuttle',
          label: isEn ? 'Arrange Arrival Shuttle' : '预约到店接驳车',
          desc: isEn
            ? `Private shuttle pickup directly to ${loc}`
            : `安排专属接驳车前往 ${ctx.step.location} 办理入住`,
          icon: Car,
        },
        {
          id: 'luggage',
          category: 'luggage',
          label: isEn ? 'Deliver Luggage Ahead' : '大件行李先行托运',
          desc: isEn
            ? 'Direct baggage transfer to front desk so you play light'
            : `大件行李专人直送「${ctx.step.merchant}」前台，轻装先游玩`,
          icon: Luggage,
        },
        {
          id: 'consult',
          category: 'consult',
          label: isEn ? 'Room & Check-in Inquiry' : '入住偏好与房态确认',
          desc: isEn
            ? `Message ${merchant} on late check-in, extra bed or crib`
            : `向「${ctx.step.merchant}」确认留房、加床或儿童备品需求`,
          icon: Bot,
        },
      ],
    };
  }

  if (kind === 'dining') {
    return {
      kind,
      kindLabel: isEn ? 'Dining' : '餐饮节点',
      pendingSubtitle: isEn
        ? 'Manage dining: find venue, book return ride, note dietary needs or table notes.'
        : '本场用餐安排：查餐厅入口定位、约往返专车、提前沟通忌口或留位。',
      verifiedSubtitle: isEn
        ? 'Dining verified · Still book return shuttle or save favorite dishes.'
        : '本场用餐已核销，仍可约车返程或记录喜欢的菜品与席位备忘。',
      routeActionTitle: isEn ? 'Restaurant Location & Entry' : '查看餐厅定位与入口路线',
      routeActionDesc: isEn
        ? 'Find dining hall, terrace or seating entrance'
        : '查看餐厅所在楼层、露台位置与周边路线',
      rescheduleTitle: isEn ? 'Shift Dining Time' : '调整用餐时段',
      rescheduleDesc: isEn
        ? 'Adjust seating slot & avoid clash with activities'
        : '改期或微调用餐时间，自动检测前后活动冲突',
      showOutfitGuide: false,
      aiOptimizeTitle: isEn ? 'AI Dining Timing Advice' : 'AI 餐位错峰与衔接建议',
      aiOptimizeDesc: isEn
        ? 'Sunset viewing window & post-dinner route tips'
        : '结合日落时段与前后动线推荐最佳到店时间',
      conciergeQuickTitle: isEn ? 'Ride & Dietary Note' : '约专车·注忌口',
      conciergeQuickDesc: isEn ? 'Return car & allergies' : '往返接驳与餐厅留位沟通',
      memoQuickDesc: isEn ? 'Table no. & dietary notes' : '存桌号、忌口或庆生备注',
      conciergeOptions: [
        {
          id: 'car',
          category: 'shuttle',
          label: isEn ? 'Book Dining Shuttle' : '预约用餐往返专车',
          desc: isEn
            ? `Round-trip concierge ride to ${loc}`
            : `用餐前后安排专车接送往返 ${ctx.step.location}`,
          icon: Car,
        },
        {
          id: 'consult',
          category: 'consult',
          label: isEn ? 'Dietary & Table Request' : '忌口过敏与留位沟通',
          desc: isEn
            ? `Notify ${merchant} of allergies, high-chair or window seat`
            : `提前告知「${ctx.step.merchant}」忌口、儿童椅或靠窗席位需求`,
          icon: Bot,
        },
      ],
    };
  }

  if (kind === 'transit') {
    return {
      kind,
      kindLabel: isEn ? 'Transit' : '接驳节点',
      pendingSubtitle: isEn
        ? 'Manage transfer: confirm pickup point, check travel time, report bags, or message team.'
        : '本段接驳安排：核对上车/登船位置、算出发时间、报备大件行李或联系船务车队。',
      verifiedSubtitle: isEn
        ? 'Boarding/pickup verified · Still view route or check next stop.'
        : '已完成登乘核销，仍可查看路线衔接或记录司导联系方式。',
      routeActionTitle: isEn ? 'Pickup / Pier Map' : '查看上车点 / 码头泊位定位',
      routeActionDesc: isEn
        ? 'Exact gate, exit or pier boarding point'
        : '确认出站口、专属车位或码头窗口精确位置',
      rescheduleTitle: isEn ? 'Shift Pickup / Sailing Slot' : '调整接驳发班时间',
      rescheduleDesc: isEn
        ? 'Update transfer timing with conflict check'
        : '改期或微调接驳时段，自动检查后序行程衔接',
      showOutfitGuide: false,
      aiOptimizeTitle: isEn ? 'AI Transfer & Buffer Tips' : 'AI 准点候乘与衔接建议',
      aiOptimizeDesc: isEn
        ? 'Smart buffer time for pier check-in & baggage'
        : '智能评估候乘提前量、路况避峰与后续衔接',
      conciergeQuickTitle: isEn ? 'Driver, Pier & Bags' : '联系车队/船方',
      conciergeQuickDesc: isEn ? 'Verify plate, berth & bags' : '核对车牌泊位与报备行李',
      memoQuickDesc: isEn ? 'Plate, berth & alerts' : '存车牌、窗口号与集合提醒',
      conciergeOptions: [
        {
          id: 'car',
          category: 'shuttle',
          label: isEn ? 'Confirm Driver / Berth' : '对接接驳司导 / 船务',
          desc: isEn
            ? `Confirm vehicle plate or berth at ${loc}`
            : `核实 ${ctx.step.location} 具体汇合车牌、泊位与等候点`,
          icon: Car,
        },
        {
          id: 'luggage',
          category: 'luggage',
          label: isEn ? 'Report Oversized Luggage' : '大件行李随行报备',
          desc: isEn
            ? 'Notify crew in advance for trunk space or pier porter'
            : '提前报备行李件数与婴儿车，预留后备箱或安排搬运',
          icon: Luggage,
        },
        {
          id: 'consult',
          category: 'consult',
          label: isEn ? 'Schedule & Boarding Inquiry' : '发班时刻与候乘咨询',
          desc: isEn
            ? `Contact ${merchant} for boarding notice or delay help`
            : `咨询「${ctx.step.merchant}」实时发班、改签或晚点等候方案`,
          icon: Bot,
        },
      ],
    };
  }

  // Default: 'activity'
  return {
    kind: 'activity',
    kindLabel: isEn ? 'Activity' : '体验节点',
    pendingSubtitle: isEn
      ? 'Manage this activity: view meeting point, check outfit tips, book shuttle, or save notes.'
      : '本项体验安排：查集合点定位、看天气穿搭与错峰建议、约接驳车或咨询向导。',
    verifiedSubtitle: isEn
      ? 'Activity verified · Still view route, contact guide, or save trip memories.'
      : '此体验已完成核销，仍可查看周边路线、联系向导或补充旅途备忘。',
    routeActionTitle: isEn ? 'Meeting Point & Trail Map' : '查看集合点与体验动线',
    routeActionDesc: isEn
      ? 'Coordinates, trail path & nearby landmarks'
      : '查看集合点位置、游玩路线及周边衔接指引',
    rescheduleTitle: isEn ? 'Shift Activity Time' : '调整体验时段',
    rescheduleDesc: isEn
      ? 'Move date or slot with automatic conflict check'
      : '改期或微调时段，自动避开其它活动冲突',
    showOutfitGuide: true,
    aiOptimizeTitle: isEn ? 'AI Crowd & Weather Advice' : 'AI 错峰与天气备选建议',
    aiOptimizeDesc: isEn
      ? 'Best time window, crowd avoidance & backup plans'
      : '结合实时天气与客流推荐更佳体验时段与备选方案',
    conciergeQuickTitle: isEn ? 'Shuttle & Guide' : '约专车·问向导',
    conciergeQuickDesc: isEn ? 'Ride to start & safety info' : '集合点接驳与装备安全咨询',
    memoQuickDesc: isEn ? 'Guide contact & gear list' : '存向导电话与随身装备提醒',
    conciergeOptions: [
      {
        id: 'car',
        category: 'shuttle',
        label: isEn ? 'Shuttle to Meeting Point' : '预约前往集合点专车',
        desc: isEn
          ? `Direct concierge ride to ${loc}`
          : `安排接驳专车准时送达 ${ctx.step.location} 集合`,
        icon: Car,
      },
      {
        id: 'consult',
        category: 'consult',
        label: isEn ? 'Gear, Safety & Guide Inquiry' : '装备安全与行前咨询',
        desc: isEn
          ? `Ask ${merchant} about gear rental, age limits or weather backup`
          : `向「${ctx.step.merchant}」咨询体能要求、装备提供及天气预案`,
        icon: Bot,
      },
    ],
  };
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
  const sceneProfile = workspaceContext
    ? getStepSceneProfile(workspaceContext, locale)
    : null;

  return (
    <AnimatePresence>
      {workspaceContext && sceneProfile && (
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
          aria-label={isEn ? 'Stop Service Desk' : '单站行程服务台'}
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
                      {sceneProfile.kindLabel} ·{' '}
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
                  aria-label={isEn ? 'Close service desk' : '关闭服务台'}
                  className="w-10 h-10 -mr-1 rounded-full bg-[var(--bg)] flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* 针对当前节点内容的直白用途说明 */}
              <p className="mt-2 text-[11px] text-[var(--tx2)] leading-relaxed">
                {workspaceContext.step.verified
                  ? sceneProfile.verifiedSubtitle
                  : sceneProfile.pendingSubtitle}
              </p>

              {workspaceContext.conflict && (
                <div className="mt-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-700/40 px-2.5 py-2 flex items-center justify-between gap-2 text-[11px] font-semibold text-amber-900 dark:text-amber-200">
                  <div className="flex items-start gap-1.5 min-w-0">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-700 dark:text-amber-300" />
                    <span className="leading-snug">{workspaceContext.conflict.reason}</span>
                  </div>
                  {!workspaceContext.step.verified && (
                    <button
                      type="button"
                      onClick={() => {
                        const targetOrder = workspaceContext.order;
                        const targetStep = workspaceContext.step;
                        onClose();
                        onOpenReschedule(targetOrder, targetStep);
                      }}
                      className="shrink-0 px-2.5 py-1 rounded-lg bg-amber-600 text-white text-[10.5px] font-bold whitespace-nowrap cursor-pointer"
                    >
                      {isEn ? 'Reschedule' : '去调期'}
                    </button>
                  )}
                </div>
              )}

              <div
                role="tablist"
                aria-label={isEn ? 'Service categories' : '服务功能分类'}
                className="mt-3 flex items-center gap-1 p-1 rounded-xl bg-[var(--bg)] border border-[var(--line2)] overflow-x-auto no-scrollbar"
              >
                {(
                  [
                    { id: 'all', zh: '全部', en: 'All', show: true },
                    { id: 'route', zh: '路线', en: 'Route', show: true },
                    {
                      id: 'ai',
                      zh: 'AI建议',
                      en: 'AI Tips',
                      show: aiFeaturesEnabled,
                    },
                    { id: 'concierge', zh: '礼宾', en: 'Butler', show: true },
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
                        className={`flex-1 min-w-[48px] min-h-[34px] px-2 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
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
              {/* 全部视图顶部：4 项核心能力一目了然速览 */}
              {workspaceCategory === 'all' && (
                <section aria-label={isEn ? 'Quick overview' : '常用功能速览'} className="space-y-2">
                  <div className="text-[11px] font-extrabold text-[var(--tx3)] tracking-wide">
                    {isEn ? 'What You Can Do Here' : '这一站可以做什么'}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onChangeCategory('route')}
                      className="min-h-[48px] p-2.5 rounded-xl bg-[var(--bg)] hover:bg-[var(--pri-xl)]/75 text-left transition-colors cursor-pointer flex items-start gap-2"
                    >
                      <Navigation className="w-4 h-4 text-[var(--pri-d)] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="text-[11.5px] font-extrabold text-[var(--tx)] truncate">
                          {isEn ? 'Route & Transit' : '查路线·算通勤'}
                        </div>
                        <div className="text-[10px] text-[var(--tx2)] truncate">
                          {isEn ? 'Map & travel time' : '看定位与出发时间'}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (!workspaceContext.step.verified) {
                          const targetOrder = workspaceContext.order;
                          const targetStep = workspaceContext.step;
                          onClose();
                          onOpenReschedule(targetOrder, targetStep);
                        } else if (aiFeaturesEnabled) {
                          onChangeCategory('ai');
                        } else {
                          onChangeCategory('route');
                        }
                      }}
                      className="min-h-[48px] p-2.5 rounded-xl bg-[var(--bg)] hover:bg-[var(--pri-xl)]/75 text-left transition-colors cursor-pointer flex items-start gap-2"
                    >
                      <Clock className="w-4 h-4 text-[var(--pri-d)] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="text-[11.5px] font-extrabold text-[var(--tx)] truncate">
                          {!workspaceContext.step.verified
                            ? sceneProfile.rescheduleTitle
                            : sceneProfile.showOutfitGuide
                            ? isEn
                              ? 'Outfit & Gear'
                              : '看穿搭与装备'
                            : isEn
                            ? 'AI Timing Tips'
                            : '看错峰与衔接'}
                        </div>
                        <div className="text-[10px] text-[var(--tx2)] truncate">
                          {!workspaceContext.step.verified
                            ? isEn
                              ? 'Reschedule & avoid clash'
                              : '微调时段防冲突'
                            : sceneProfile.showOutfitGuide
                            ? isEn
                              ? 'Weather & pack guide'
                              : '结合天气穿衣携物'
                            : isEn
                            ? 'Best arrival window'
                            : '避峰时段与动线参考'}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onChangeCategory('concierge')}
                      className="min-h-[48px] p-2.5 rounded-xl bg-[var(--bg)] hover:bg-[var(--pri-xl)]/75 text-left transition-colors cursor-pointer flex items-start gap-2"
                    >
                      <Bot className="w-4 h-4 text-[var(--pri-d)] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="text-[11.5px] font-extrabold text-[var(--tx)] truncate">
                          {sceneProfile.conciergeQuickTitle}
                        </div>
                        <div className="text-[10px] text-[var(--tx2)] truncate">
                          {sceneProfile.conciergeQuickDesc}
                        </div>
                      </div>
                    </button>

                    {onSaveStepMemo && (
                      <button
                        type="button"
                        onClick={() => onChangeCategory('memo')}
                        className="min-h-[48px] p-2.5 rounded-xl bg-[var(--bg)] hover:bg-[var(--pri-xl)]/75 text-left transition-colors cursor-pointer flex items-start gap-2"
                      >
                        <StickyNote className="w-4 h-4 text-[var(--pri-d)] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <div className="text-[11.5px] font-extrabold text-[var(--tx)] truncate">
                            {isEn ? 'Notes & Alerts' : '记备忘·设提醒'}
                          </div>
                          <div className="text-[10px] text-[var(--tx2)] truncate">
                            {sceneProfile.memoQuickDesc}
                          </div>
                        </div>
                      </button>
                    )}
                  </div>
                </section>
              )}

              {/* 分类 1：出行与路径规划 */}
              {(workspaceCategory === 'all' || workspaceCategory === 'route') && (
                <section aria-label="出行与路径规划" className="space-y-2">
                  <div className="text-[11px] font-extrabold text-[var(--tx3)] tracking-wide">
                    {isEn ? 'Route & Timing' : '路线与时间安排'}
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
                            {sceneProfile.routeActionTitle}
                          </div>
                          <div className="text-[10.5px] text-[var(--tx2)] truncate mt-0.5">
                            {sceneProfile.routeActionDesc}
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
                              {sceneProfile.rescheduleTitle}
                            </div>
                            <div className="text-[10.5px] text-[var(--tx2)] truncate mt-0.5">
                              {sceneProfile.rescheduleDesc}
                            </div>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[var(--tx3)] shrink-0" />
                      </button>
                    )}
                  </div>
                </section>
              )}

              {/* 分类 2：AI 智能参考（仅展示与当前节点场景匹配的内容） */}
              {aiFeaturesEnabled &&
                (workspaceCategory === 'all' || workspaceCategory === 'ai') && (
                  <section aria-label="AI 智能参考" className="space-y-2">
                    <div className="text-[11px] font-extrabold text-[var(--tx3)] tracking-wide">
                      {isEn ? 'AI Smart Assistant' : 'AI 场景化建议'}
                    </div>

                    {sceneProfile.showOutfitGuide && (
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
                    )}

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
                            {sceneProfile.aiOptimizeTitle}
                          </div>
                          <div className="text-[10.5px] text-[var(--tx2)] truncate mt-0.5">
                            {sceneProfile.aiOptimizeDesc}
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[var(--tx3)] shrink-0" />
                    </button>
                  </section>
                )}

              {/* 分类 3：专属礼宾与权益（仅保留贴合当前节点类型的礼宾项） */}
              {(workspaceCategory === 'all' ||
                workspaceCategory === 'concierge') && (
                <section aria-label="专属礼宾与权益" className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold text-[var(--tx3)] tracking-wide">
                      {isEn
                        ? `${sceneProfile.kindLabel} Concierge`
                        : `${sceneProfile.kindLabel}专属礼宾`}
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
                    {sceneProfile.conciergeOptions.map((opt) => {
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
                  ? isStaticDemo
                    ? isEn
                      ? 'Demo only · verification unavailable'
                      : '本机演示 · 不支持核销'
                    : isEn
                      ? 'Awaiting Payment'
                      : '待支付解锁'
                  : vStatus === 'frozen' || ordStatus === 'refunding'
                  ? isEn
                    ? 'Voucher Frozen'
                    : '仲裁冻结中'
                  : vStatus === 'refunded' || ordStatus === 'refunded'
                  ? isEn
                    ? 'Refunded'
                    : '已退款失效'
                  : isEn
                  ? 'Order Closed'
                  : '订单已关闭';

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
                          ? 'Verified (Undo)'
                          : '已核销（点此撤销）'
                        : isEn
                        ? 'Mark Verified'
                        : '模拟核销此项'}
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
                    <span>{isEn ? 'Show QR Pass' : '出示核销码'}</span>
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
