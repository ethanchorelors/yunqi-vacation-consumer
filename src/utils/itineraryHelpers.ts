import { BookingOrder, ItineraryStep } from '../types/resort';

export interface DateRange {
  start: string;
  end: string;
}

export interface TimeConflict {
  orderId: string;
  orderTitle: string;
  stepId: string;
  stepTitle: string;
  scheduledDateYmd: string;
  scheduledTime: string;
  scheduledAt: Date;
  kind: 'overdue' | 'overlap';
  reason: string;
}

export function isOrderClosedOrInactive(order: BookingOrder): boolean {
  return order.status === 'cancelled' || order.status === 'refunded';
}

export function isOrderPendingPayment(order: BookingOrder): boolean {
  return order.status === 'pending_payment';
}

export function isOrderRefunding(order: BookingOrder): boolean {
  return order.status === 'refunding';
}

export function isOrderTravelActive(order: BookingOrder): boolean {
  return order.status === 'active' || order.status === 'completed';
}

export function isOrderCompleted(order: BookingOrder): boolean {
  if (
    order.status === 'cancelled' ||
    order.status === 'refunded' ||
    order.status === 'refunding' ||
    order.status === 'pending_payment'
  ) {
    return false;
  }
  if (order.status === 'completed') return true;
  return order.steps.length > 0 && order.steps.every((s) => s.verified);
}

export function parseDateParts(
  dateStr: string
): { year: number; month: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!m) return null;
  return {
    year: Number(m[1]),
    month: Number(m[2]) - 1,
    day: Number(m[3]),
  };
}

export function formatYmd(
  year: number,
  monthIndex: number,
  day: number
): string {
  const mm = String(monthIndex + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

export function getStepDayOffset(dayLabel: string): number {
  const match = /(\d+)/.exec(dayLabel);
  if (!match) return 0;
  return Math.max(0, Number(match[1]) - 1);
}

export function getStepSchedule(
  order: BookingOrder,
  step: ItineraryStep
): { dateYmd: string; timeStr: string; dateObj: Date } | null {
  const base = parseDateParts(order.checkInDate);
  if (!base) return null;

  const dayOffset = getStepDayOffset(step.day);
  const timeMatch = /(\d{1,2}):(\d{2})/.exec(step.time);
  const hour = timeMatch ? Number(timeMatch[1]) : 23;
  const minute = timeMatch ? Number(timeMatch[2]) : 59;

  const scheduled = new Date(
    base.year,
    base.month,
    base.day + dayOffset,
    hour,
    minute,
    0,
    0
  );

  return {
    dateYmd: formatYmd(
      scheduled.getFullYear(),
      scheduled.getMonth(),
      scheduled.getDate()
    ),
    timeStr: timeMatch
      ? `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
      : '10:00',
    dateObj: scheduled,
  };
}

export function formatVerifiedClock(iso?: string): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}
