import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  Check,
  Copy,
  Phone,
  StickyNote,
  Trash2,
  UserRound,
} from 'lucide-react';
import {
  BookingOrder,
  ItineraryStep,
  StepPersonalMemo,
} from '../types/resort';
import { ItineraryLocale } from '../utils/itineraryI18n';

interface StepMemoEditorProps {
  order: BookingOrder;
  step: ItineraryStep;
  locale: ItineraryLocale;
  autoFocus?: boolean;
  onSaveMemo: (
    orderId: string,
    stepId: string,
    memo: StepPersonalMemo | null
  ) => void;
  onNotify: (msg: string, tone?: 'default' | 'warning') => void;
}

const TIP_CHIPS_ZH = [
  '备好身份证/电子核销码',
  '带防风外套与防晒霜',
  '预留靠窗/观景位',
  '备注儿童或饮食忌口',
];

const TIP_CHIPS_EN = [
  'Keep ID & QR pass handy',
  'Bring windbreaker & sunscreen',
  'Request scenic window seat',
  'Note dietary preferences',
];

const REMIND_OPTIONS = [
  { minutes: 0, zh: '仅记录', en: 'Note only' },
  { minutes: 15, zh: '提前15分', en: '15m before' },
  { minutes: 30, zh: '提前30分', en: '30m before' },
  { minutes: 60, zh: '提前1小时', en: '1h before' },
];

function formatMemoTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  const hh = String(dt.getHours()).padStart(2, '0');
  const min = String(dt.getMinutes()).padStart(2, '0');
  return `${mm}-${dd} ${hh}:${min}`;
}

export const StepMemoEditor: React.FC<StepMemoEditorProps> = ({
  order,
  step,
  locale,
  autoFocus = false,
  onSaveMemo,
  onNotify,
}) => {
  const isEn = locale === 'en';
  const savedMemo = order.stepMemos?.[step.id];

  const containerRef = useRef<HTMLFormElement | null>(null);
  const tipInputRef = useRef<HTMLTextAreaElement | null>(null);

  const [tip, setTip] = useState(savedMemo?.tip ?? '');
  const [contactName, setContactName] = useState(savedMemo?.contactName ?? '');
  const [contactPhone, setContactPhone] = useState(
    savedMemo?.contactPhone ?? ''
  );
  const [reminderNote, setReminderNote] = useState(
    savedMemo?.reminderNote ?? ''
  );
  const [remindBeforeMinutes, setRemindBeforeMinutes] = useState<number>(
    savedMemo?.remindBeforeMinutes ?? 0
  );

  // Sync draft whenever switching step or external savedMemo updates
  useEffect(() => {
    setTip(savedMemo?.tip ?? '');
    setContactName(savedMemo?.contactName ?? '');
    setContactPhone(savedMemo?.contactPhone ?? '');
    setReminderNote(savedMemo?.reminderNote ?? '');
    setRemindBeforeMinutes(savedMemo?.remindBeforeMinutes ?? 0);
  }, [
    order.id,
    step.id,
    savedMemo?.tip,
    savedMemo?.contactName,
    savedMemo?.contactPhone,
    savedMemo?.reminderNote,
    savedMemo?.remindBeforeMinutes,
    savedMemo?.updatedAt,
  ]);

  useEffect(() => {
    if (!autoFocus) return;
    const timer = window.setTimeout(() => {
      containerRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
      tipInputRef.current?.focus();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [autoFocus, order.id, step.id]);

  const hasContent = useMemo(
    () =>
      Boolean(
        tip.trim() ||
          contactName.trim() ||
          contactPhone.trim() ||
          reminderNote.trim() ||
          remindBeforeMinutes > 0
      ),
    [tip, contactName, contactPhone, reminderNote, remindBeforeMinutes]
  );

  const isDirty = useMemo(() => {
    const prevTip = (savedMemo?.tip ?? '').trim();
    const prevName = (savedMemo?.contactName ?? '').trim();
    const prevPhone = (savedMemo?.contactPhone ?? '').trim();
    const prevRem = (savedMemo?.reminderNote ?? '').trim();
    const prevMins = savedMemo?.remindBeforeMinutes ?? 0;

    return (
      tip.trim() !== prevTip ||
      contactName.trim() !== prevName ||
      contactPhone.trim() !== prevPhone ||
      reminderNote.trim() !== prevRem ||
      remindBeforeMinutes !== prevMins
    );
  }, [
    savedMemo,
    tip,
    contactName,
    contactPhone,
    reminderNote,
    remindBeforeMinutes,
  ]);

  const handleAppendTipChip = (chip: string) => {
    setTip((prev) => {
      const clean = prev.trim();
      if (!clean) return chip;
      if (clean.includes(chip)) return prev;
      const sep = clean.endsWith('；') || clean.endsWith(';') ? ' ' : '；';
      return `${clean}${sep}${chip}`.slice(0, 160);
    });
  };

  const handleCopyPhone = async () => {
    const phone = contactPhone.trim();
    if (!phone) return;
    try {
      await navigator.clipboard?.writeText(phone);
      onNotify(isEn ? 'Contact copied' : '已复制联系方式');
    } catch {
      onNotify(
        isEn ? `Contact: ${phone}` : `联系方式：${phone}`
      );
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasContent) {
      onSaveMemo(order.id, step.id, null);
      return;
    }

    const nextMemo: StepPersonalMemo = {
      tip: tip.trim() || undefined,
      contactName: contactName.trim() || undefined,
      contactPhone: contactPhone.trim() || undefined,
      reminderNote: reminderNote.trim() || undefined,
      remindBeforeMinutes:
        remindBeforeMinutes > 0 ? remindBeforeMinutes : undefined,
      updatedAt: new Date().toISOString(),
    };
    onSaveMemo(order.id, step.id, nextMemo);
  };

  const chips = isEn ? TIP_CHIPS_EN : TIP_CHIPS_ZH;

  return (
    <form
      ref={containerRef}
      onSubmit={handleSubmit}
      className={`rounded-2xl border p-3 space-y-3 transition-colors ${
        autoFocus
          ? 'border-[var(--pri)]/60 bg-[var(--pri-xl)]/40'
          : 'border-[var(--line)] bg-[var(--bg)]'
      }`}
    >
      {/* 头部状态 */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-7 h-7 rounded-lg bg-[var(--card)] border border-[var(--line)] flex items-center justify-center text-[var(--pri-d)] shrink-0">
            <StickyNote className="w-3.5 h-3.5" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-[var(--tx)] truncate">
              {isEn ? 'Personal Step Memo' : '个人备忘录'}
            </div>
            <div className="text-[10px] text-[var(--tx3)] truncate tabular-nums">
              {savedMemo?.updatedAt
                ? isEn
                  ? `Saved ${formatMemoTime(savedMemo.updatedAt)}`
                  : `已存至订单 · ${formatMemoTime(savedMemo.updatedAt)}`
                : isEn
                ? 'Saved to booking order metadata'
                : '随订单持久化存储，出行随时查看'}
            </div>
          </div>
        </div>

        {isDirty && (
          <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-700/40 text-[10px] font-bold text-amber-800 dark:text-amber-300 whitespace-nowrap shrink-0">
            {isEn ? 'Unsaved' : '待保存'}
          </span>
        )}
      </div>

      {/* 小贴士 / 随行备忘 */}
      <div className="space-y-1.5">
        <label
          htmlFor={`memo-tip-${step.id}`}
          className="block text-[11px] font-bold text-[var(--tx2)]"
        >
          {isEn ? 'Tips & Personal Notes' : '小贴士与备忘'}
        </label>
        <textarea
          ref={tipInputRef}
          id={`memo-tip-${step.id}`}
          rows={2}
          maxLength={160}
          value={tip}
          onChange={(e) => setTip(e.target.value)}
          placeholder={
            isEn
              ? 'Jot down packing tips, seating requests, or luggage notes...'
              : '记录穿衣建议、证件携带、靠窗偏好等小贴士...'
          }
          className="w-full px-3 py-2 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs text-[var(--tx)] placeholder:text-[var(--tx3)] resize-none leading-relaxed"
        />
        <div className="flex flex-wrap gap-1.5">
          {chips.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => handleAppendTipChip(chip)}
              className="px-2 py-1 rounded-lg bg-[var(--card)] border border-[var(--line)] hover:border-[var(--pri)]/45 text-[10px] font-semibold text-[var(--tx2)] cursor-pointer transition-colors"
            >
              + {chip}
            </button>
          ))}
        </div>
      </div>

      {/* 联系人备注 */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-bold text-[var(--tx2)]">
          {isEn ? 'Contact Note' : '联系人备注'}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="relative">
            <UserRound className="w-3.5 h-3.5 text-[var(--tx3)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              maxLength={24}
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder={isEn ? 'Name / Role' : '称呼（如：陈船长）'}
              aria-label={isEn ? 'Contact name' : '联系人称呼'}
              className="w-full min-h-[38px] pl-8 pr-2.5 py-1.5 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs text-[var(--tx)] placeholder:text-[var(--tx3)]"
            />
          </div>

          <div className="relative flex items-center">
            <Phone className="w-3.5 h-3.5 text-[var(--tx3)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              maxLength={32}
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              placeholder={isEn ? 'Phone / WeChat' : '电话或微信号'}
              aria-label={isEn ? 'Contact phone or WeChat' : '联系电话或微信号'}
              className={`w-full min-h-[38px] pl-8 ${
                contactPhone.trim() ? 'pr-8' : 'pr-2.5'
              } py-1.5 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs text-[var(--tx)] placeholder:text-[var(--tx3)] tabular-nums`}
            />
            {contactPhone.trim() && (
              <button
                type="button"
                onClick={handleCopyPhone}
                aria-label={isEn ? 'Copy phone' : '复制联系方式'}
                className="w-7 h-7 rounded-lg hover:bg-[var(--bg)] flex items-center justify-center text-[var(--pri-d)] absolute right-1 cursor-pointer"
              >
                <Copy className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 个性化提醒 */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={`memo-reminder-${step.id}`}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--tx2)]"
          >
            <BellRing className="w-3 h-3 text-[var(--pri-d)]" />
            <span>{isEn ? 'Personal Reminder' : '个性化提醒'}</span>
          </label>
        </div>

        <input
          id={`memo-reminder-${step.id}`}
          type="text"
          maxLength={80}
          value={reminderNote}
          onChange={(e) => setReminderNote(e.target.value)}
          placeholder={
            isEn
              ? 'e.g., Arrive at pier 20m early for VIP boarding'
              : '例如：提前20分钟抵达码头兑换登船牌'
          }
          className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs text-[var(--tx)] placeholder:text-[var(--tx3)]"
        />

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {REMIND_OPTIONS.map((opt) => {
            const active = remindBeforeMinutes === opt.minutes;
            return (
              <button
                key={opt.minutes}
                type="button"
                onClick={() => setRemindBeforeMinutes(opt.minutes)}
                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[10.5px] font-bold whitespace-nowrap border cursor-pointer transition-colors shrink-0 ${
                  active
                    ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)]'
                    : 'bg-[var(--card)] text-[var(--tx2)] border-[var(--line)]'
                }`}
              >
                {isEn ? opt.en : opt.zh}
              </button>
            );
          })}
        </div>
      </div>

      {/* 操作栏 */}
      <div className="flex items-center gap-2 pt-0.5">
        {savedMemo && (
          <button
            type="button"
            onClick={() => onSaveMemo(order.id, step.id, null)}
            className="min-h-[40px] px-3 rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5 shrink-0" />
            <span>{isEn ? 'Clear' : '清空'}</span>
          </button>
        )}

        <button
          type="submit"
          disabled={!isDirty && Boolean(savedMemo || !hasContent)}
          className="flex-1 min-h-[40px] px-3 rounded-xl text-[11.5px] font-extrabold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap shadow-2xs"
          style={{ backgroundColor: 'var(--pri-d)' }}
        >
          <Check className="w-3.5 h-3.5 shrink-0" />
          <span>
            {savedMemo && !isDirty
              ? isEn
                ? 'Saved to Order'
                : '已同步至订单'
              : isEn
              ? 'Save Memo'
              : '保存备忘录'}
          </span>
        </button>
      </div>
    </form>
  );
};
