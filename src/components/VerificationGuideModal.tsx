import React from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  QrCode,
  ScanLine,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { BookingOrder } from '../types/resort';
import { ItineraryLocale, translateMerchant } from '../utils/itineraryI18n';
import { MotionSheet } from './MotionPrimitives';

export interface VerificationGuideModalProps {
  order: BookingOrder;
  locale: ItineraryLocale;
  powerSavingMode?: boolean;
  onOpenQrModal?: (order: BookingOrder) => void;
  onClose: () => void;
}

export const VerificationGuideModal: React.FC<VerificationGuideModalProps> = ({
  order,
  locale,
  powerSavingMode = false,
  onOpenQrModal,
  onClose,
}) => {
  const isEn = locale === 'en';
  const sampleStep = order.steps.find((s) => !s.verified) ?? order.steps[0];
  const sampleCode = sampleStep?.code ?? 'YQ-8021';
  const sampleMerchant = sampleStep
    ? translateMerchant(sampleStep.merchant, locale)
    : isEn
    ? 'Resort Concierge'
    : '合作商户礼宾台';
  const canShowQrPass =
    (order.status === 'active' || order.status === 'completed') &&
    Boolean(onOpenQrModal);

  return (
    <MotionSheet
      onClose={onClose}
      dataTheme={order.theme}
      powerSavingMode={powerSavingMode}
      ariaLabel={isEn ? 'Verification Guide' : '行程核销图文指南'}
      backdropClassName="fixed inset-0 z-[70] bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center"
      sheetClassName="bg-[var(--card)] text-[var(--tx)] w-full max-w-[390px] sm:max-w-[500px] lg:max-w-[540px] rounded-t-3xl sm:rounded-3xl border-t sm:border border-[var(--line)] shadow-2xl max-h-[90dvh] flex flex-col overflow-hidden"
    >
      {/* 顶部标题栏 */}
      <div className="px-4 sm:px-6 pt-2 pb-3 border-b border-[var(--line2)] flex items-start justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)]">
            <BookOpen className="w-3.5 h-3.5 text-[var(--acc)] shrink-0" />
            <span>{isEn ? 'Step-by-Step Guide' : '一价全包 · 核销图文指南'}</span>
          </div>
          <h2 className="text-base sm:text-lg font-extrabold text-[var(--tx)] mt-0.5 leading-snug">
            {isEn
              ? 'How QR Pass & Step Verification Work'
              : '从出示核销码到商家扫码全流程'}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={isEn ? 'Close verification guide' : '关闭核销指南'}
          className="w-10 h-10 -mr-1 rounded-full bg-[var(--bg)] flex items-center justify-center text-[var(--tx2)] hover:text-[var(--tx)] cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* 主体图文流程区 */}
      <div className="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6 py-4 space-y-4">
        {/* 顶部 3 步流程总览条 */}
        <div className="rounded-2xl bg-[var(--pri-xl)]/75 dark:bg-white/5 border border-[var(--pri)]/20 p-3">
          <div className="grid grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-1.5 text-center">
            <div className="space-y-1">
              <div className="w-8 h-8 mx-auto rounded-xl bg-[var(--card)] border border-[var(--line)] flex items-center justify-center text-[var(--pri-d)] dark:text-[var(--pri)] shadow-2xs">
                <QrCode className="w-4 h-4" />
              </div>
              <div className="text-[11px] font-extrabold text-[var(--tx)] leading-tight">
                {isEn ? '1. Show Pass' : '1. 出示通码'}
              </div>
            </div>

            <ArrowRight className="w-3.5 h-3.5 text-[var(--pri)] shrink-0" />

            <div className="space-y-1">
              <div className="w-8 h-8 mx-auto rounded-xl bg-[var(--card)] border border-[var(--line)] flex items-center justify-center text-[var(--acc-d)] dark:text-[var(--acc)] shadow-2xs">
                <ScanLine className="w-4 h-4" />
              </div>
              <div className="text-[11px] font-extrabold text-[var(--tx)] leading-tight">
                {isEn ? '2. Merchant Scan' : '2. 商家扫码'}
              </div>
            </div>

            <ArrowRight className="w-3.5 h-3.5 text-[var(--pri)] shrink-0" />

            <div className="space-y-1">
              <div className="w-8 h-8 mx-auto rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-700/40 flex items-center justify-center text-emerald-700 dark:text-emerald-300 shadow-2xs">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <div className="text-[11px] font-extrabold text-[var(--tx)] leading-tight">
                {isEn ? '3. Step Verified' : '3. 单项核销'}
              </div>
            </div>
          </div>
        </div>

        {/* 图文步骤 01：出示统一核销码 */}
        <article className="rounded-2xl border border-[var(--line)] bg-[var(--bg)]/70 overflow-hidden">
          <div className="p-3.5 sm:p-4 flex flex-col sm:flex-row gap-3.5 items-stretch sm:items-center">
            {/* 配图示意图 1：手机亮码 */}
            <div className="sm:w-[152px] shrink-0 rounded-xl bg-gradient-to-br from-[var(--pri-xl)] via-[var(--card)] to-[var(--pri-l)]/70 dark:from-slate-900 dark:via-slate-800 dark:to-teal-950/60 border border-[var(--line)] p-2.5 flex items-center justify-center">
              <svg
                viewBox="0 0 156 108"
                className="w-full h-[96px]"
                role="img"
                aria-label={isEn ? 'Illustration of showing unified QR pass' : '出示统一核销码示意图'}
              >
                {/* 手机外框 */}
                <rect
                  x="32"
                  y="6"
                  width="92"
                  height="96"
                  rx="14"
                  fill="var(--card)"
                  stroke="var(--pri)"
                  strokeWidth="2"
                />
                <rect x="64" y="12" width="28" height="3" rx="1.5" fill="var(--line)" />
                {/* 二维码卡片区 */}
                <rect x="46" y="22" width="64" height="54" rx="8" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1" />
                {/* 简化二维码矩阵 */}
                <rect x="54" y="29" width="14" height="14" rx="2.5" fill="none" stroke="#0F172A" strokeWidth="2.5" />
                <rect x="58.5" y="33.5" width="5" height="5" rx="1" fill="#0F172A" />
                <rect x="88" y="29" width="14" height="14" rx="2.5" fill="none" stroke="#0F172A" strokeWidth="2.5" />
                <rect x="92.5" y="33.5" width="5" height="5" rx="1" fill="#0F172A" />
                <rect x="54" y="55" width="14" height="14" rx="2.5" fill="none" stroke="#0F172A" strokeWidth="2.5" />
                <rect x="58.5" y="59.5" width="5" height="5" rx="1" fill="#0F172A" />
                <rect x="74" y="32" width="6" height="6" rx="1" fill="#0F172A" />
                <rect x="74" y="44" width="10" height="6" rx="1" fill="#0F172A" />
                <rect x="89" y="50" width="11" height="5" rx="1" fill="#0F172A" />
                <rect x="74" y="58" width="6" height="11" rx="1" fill="#0F172A" />
                <rect x="86" y="61" width="14" height="8" rx="1.5" fill="var(--pri)" />
                {/* 底部通码编号条 */}
                <rect x="44" y="82" width="68" height="12" rx="6" fill="var(--pri-xl)" />
                <circle cx="52" cy="88" r="2.5" fill="var(--pri)" />
                <rect x="58" y="86.5" width="46" height="3" rx="1.5" fill="var(--pri-d)" />
              </svg>
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)] tabular-nums">
                  STEP 01
                </span>
                <h3 className="text-sm font-extrabold text-[var(--tx)]">
                  {isEn ? 'Open Unified QR Pass' : '到店出示「统一核销通行证」'}
                </h3>
              </div>
              <p className="text-xs text-[var(--tx2)] leading-relaxed">
                {isEn
                  ? `Tap "Unified QR" to show ${order.qrPassCode}. One pass covers lodging, dining, ferry & activities—no switching between codes.`
                  : `点击订单上的「出示核销码」即可亮出通码（当前订单：${order.qrPassCode}）。住宿、餐饮、接驳与玩乐全包项目共用这一枚通行证，也可点击各行右侧子券码备查。`}
              </p>
            </div>
          </div>
        </article>

        {/* 图文步骤 02：商家扫码核销单项 */}
        <article className="rounded-2xl border border-[var(--line)] bg-[var(--bg)]/70 overflow-hidden">
          <div className="p-3.5 sm:p-4 flex flex-col sm:flex-row gap-3.5 items-stretch sm:items-center">
            {/* 配图示意图 2：扫码枪扫描 + 子券独立核验 */}
            <div className="sm:w-[152px] shrink-0 rounded-xl bg-gradient-to-br from-amber-50/90 via-[var(--card)] to-orange-50/70 dark:from-slate-900 dark:via-slate-800 dark:to-amber-950/35 border border-[var(--line)] p-2.5 flex items-center justify-center">
              <svg
                viewBox="0 0 156 108"
                className="w-full h-[96px]"
                role="img"
                aria-label={isEn ? 'Illustration of merchant scanning single voucher' : '商家扫码核销单项子券示意图'}
              >
                {/* 左侧扫码设备光束 */}
                <rect x="10" y="34" width="22" height="38" rx="6" fill="var(--tx)" opacity="0.88" />
                <rect x="26" y="42" width="6" height="10" rx="2" fill="var(--acc)" />
                <path
                  d="M34 45 L62 31 L62 63 L34 49 Z"
                  fill="var(--acc)"
                  opacity="0.18"
                />
                <line
                  x1="34"
                  y1="47"
                  x2="64"
                  y2="47"
                  stroke="var(--acc)"
                  strokeWidth="2"
                  strokeDasharray="3 2"
                />

                {/* 右侧 3 张子券分层卡片：仅第 1 张被核销，其余保持待使用 */}
                <g>
                  <rect
                    x="62"
                    y="14"
                    width="82"
                    height="24"
                    rx="7"
                    fill="var(--card)"
                    stroke="#10B981"
                    strokeWidth="1.8"
                  />
                  <circle cx="74" cy="26" r="5.5" fill="#10B981" />
                  <path
                    d="M71.5 26 L73.3 27.8 L76.8 24.3"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <rect x="84" y="21" width="32" height="4" rx="2" fill="var(--tx)" opacity="0.82" />
                  <rect x="84" y="28" width="20" height="3" rx="1.5" fill="#059669" />
                  <rect x="121" y="20" width="18" height="12" rx="4" fill="#D1FAE5" />
                </g>

                <g opacity="0.85">
                  <rect
                    x="62"
                    y="44"
                    width="82"
                    height="22"
                    rx="7"
                    fill="var(--card)"
                    stroke="var(--line)"
                    strokeWidth="1.4"
                  />
                  <circle cx="74" cy="55" r="4.5" fill="none" stroke="var(--tx3)" strokeWidth="1.5" />
                  <rect x="84" y="51" width="36" height="3.5" rx="1.5" fill="var(--tx2)" opacity="0.65" />
                  <rect x="84" y="57" width="22" height="2.5" rx="1.2" fill="var(--tx3)" opacity="0.5" />
                </g>

                <g opacity="0.65">
                  <rect
                    x="62"
                    y="72"
                    width="82"
                    height="22"
                    rx="7"
                    fill="var(--card)"
                    stroke="var(--line)"
                    strokeWidth="1.4"
                  />
                  <circle cx="74" cy="83" r="4.5" fill="none" stroke="var(--tx3)" strokeWidth="1.5" />
                  <rect x="84" y="79" width="30" height="3.5" rx="1.5" fill="var(--tx2)" opacity="0.6" />
                  <rect x="84" y="85" width="24" height="2.5" rx="1.2" fill="var(--tx3)" opacity="0.45" />
                </g>
              </svg>
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-extrabold text-[var(--acc-d)] dark:text-[var(--acc)] tabular-nums">
                  STEP 02
                </span>
                <h3 className="text-sm font-extrabold text-[var(--tx)]">
                  {isEn ? 'Merchant Scans Current Item Only' : '商家扫码核验，单项扣减互不干扰'}
                </h3>
              </div>
              <p className="text-xs text-[var(--tx2)] leading-relaxed">
                {isEn
                  ? `Staff at ${sampleMerchant} verify only that service (${sampleCode}). Unused vouchers stay intact and unaffected.`
                  : `例如在「${sampleMerchant}」现场扫码或核对券码 ${sampleCode}，系统只会核销这 1 项权益，其余未体验的子项目依然完整保留、互不影响。`}
              </p>
            </div>
          </div>
        </article>

        {/* 图文步骤 03：节点实时点亮 & 模拟体验 */}
        <article className="rounded-2xl border border-[var(--line)] bg-[var(--bg)]/70 overflow-hidden">
          <div className="p-3.5 sm:p-4 flex flex-col sm:flex-row gap-3.5 items-stretch sm:items-center">
            {/* 配图示意图 3：时间轴同步变绿 */}
            <div className="sm:w-[152px] shrink-0 rounded-xl bg-gradient-to-br from-emerald-50/90 via-[var(--card)] to-teal-50/70 dark:from-slate-900 dark:via-slate-800 dark:to-emerald-950/35 border border-[var(--line)] p-2.5 flex items-center justify-center">
              <svg
                viewBox="0 0 156 108"
                className="w-full h-[96px]"
                role="img"
                aria-label={isEn ? 'Illustration of verified itinerary timeline' : '核销节点实时点亮与同伴同步示意图'}
              >
                {/* 节点卡片 */}
                <rect
                  x="14"
                  y="14"
                  width="128"
                  height="50"
                  rx="11"
                  fill="var(--card)"
                  stroke="#10B981"
                  strokeWidth="1.6"
                />
                {/* 左侧打勾圆圈 */}
                <circle cx="32" cy="34" r="9" fill="#10B981" />
                <path
                  d="M28 34 L31 37 L36.5 31.2"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* 文字骨架 */}
                <rect x="48" y="26" width="50" height="5" rx="2.5" fill="var(--tx)" opacity="0.82" />
                <rect x="48" y="36" width="34" height="3.5" rx="1.7" fill="var(--tx3)" />
                {/* 右侧已核销徽章 */}
                <rect x="104" y="25" width="30" height="16" rx="5" fill="#D1FAE5" />
                <rect x="110" y="31.5" width="18" height="3" rx="1.5" fill="#047857" />

                {/* 底部同步人员条 */}
                <rect x="24" y="72" width="108" height="22" rx="11" fill="#ECFDF5" />
                <circle cx="36" cy="83" r="4.5" fill="#059669" />
                <rect x="45" y="81" width="76" height="4" rx="2" fill="#047857" opacity="0.78" />
              </svg>
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  STEP 03
                </span>
                <h3 className="text-sm font-extrabold text-[var(--tx)]">
                  {isEn ? 'Instant Sync & Tap-to-Simulate' : '节点实时变绿同步 · 支持点击模拟'}
                </h3>
              </div>
              <p className="text-xs text-[var(--tx2)] leading-relaxed">
                {isEn
                  ? 'Verified nodes update live for all companions. In this preview, tap any step circle or voucher badge to simulate scanning.'
                  : '核销完成后节点会立即打勾变绿并同步记录核销时间与操作人。在当前体验版中，直接点击任意节点左侧圆圈或右侧券码（如 ' +
                    sampleCode +
                    '）即可模拟商家扫码效果。'}
              </p>
            </div>
          </div>
        </article>

        {/* 常见困惑快答 */}
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-3.5 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--tx)]">
            <ShieldCheck className="w-4 h-4 text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0" />
            <span>{isEn ? 'Quick Answers' : '行前常见疑问'}</span>
          </div>
          <div className="space-y-2 text-[11.5px] leading-relaxed text-[var(--tx2)]">
            <div className="flex items-start gap-2">
              <Sparkles className="w-3.5 h-3.5 text-[var(--acc)] shrink-0 mt-0.5" />
              <p>
                <strong className="text-[var(--tx)] font-bold">
                  {isEn ? 'Need to adjust time or call shuttle? ' : '想改时间、看路线或叫接驳车？'}
                </strong>
                {isEn
                  ? 'Tap "Arrange" on any step card to check routes, shift timing, or contact the butler.'
                  : '点击节点右下角的「安排与服务」，即可查定位、改预约时段、联系礼宾管家或写随行备忘。'}
              </p>
            </div>
            <div className="flex items-start gap-2">
              <Sparkles className="w-3.5 h-3.5 text-[var(--acc)] shrink-0 mt-0.5" />
              <p>
                <strong className="text-[var(--tx)] font-bold">
                  {isEn ? 'Traveling with companions? ' : '多人同行由谁来核销？'}
                </strong>
                {isEn
                  ? 'Share the trip via "Invite" so everyone sees live verification updates.'
                  : '通过顶部「邀同伴」分享协同行程后，任一旅伴到店扫码，所有人的节点状态都会实时同步。'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 底部固定操作栏 */}
      <div className="px-4 sm:px-6 py-3 border-t border-[var(--line2)] bg-[var(--card)] flex items-center gap-2.5 shrink-0 pb-[max(12px,env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={onClose}
          className={`${
            canShowQrPass ? 'flex-1' : 'w-full'
          } min-h-[44px] py-2.5 px-4 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs font-bold text-[var(--tx)] cursor-pointer hover:bg-[var(--line2)] transition-colors`}
        >
          {isEn ? 'Got It' : '我明白了'}
        </button>

        {canShowQrPass && onOpenQrModal && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenQrModal(order);
            }}
            className="flex-[1.4] min-h-[44px] py-2.5 px-4 rounded-xl bg-[var(--pri-d)] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:brightness-105 transition-all shadow-sm"
          >
            <QrCode className="w-4 h-4 shrink-0" />
            <span>{isEn ? 'Show Unified QR Pass' : '立即出示核销码'}</span>
          </button>
        )}
      </div>
    </MotionSheet>
  );
};
