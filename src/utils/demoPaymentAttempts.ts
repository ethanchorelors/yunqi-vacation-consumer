import type { PaymentMethod } from '../types/resort';

export const DEMO_PAYMENT_ATTEMPTS_STORAGE_KEY = 'yunqi_demo_payment_attempts_v1';

export type DemoPaymentAttemptStatus = 'unknown' | 'ended_unpaid' | 'demo_confirmed';

export interface DemoPaymentAttempt {
  id: string;
  orderId: string;
  method: PaymentMethod;
  amount: number;
  status: DemoPaymentAttemptStatus;
  createdAt: string;
  updatedAt: string;
  lastCheckedAt?: string;
  checkCount: number;
  /** Always true: this prototype never sends a gateway request. */
  isDemo: true;
}

const PAYMENT_METHODS: PaymentMethod[] = ['wechat', 'alipay', 'unionpay', 'enterprise'];
const ATTEMPT_STATUSES: DemoPaymentAttemptStatus[] = [
  'unknown',
  'ended_unpaid',
  'demo_confirmed',
];

export function parseDemoPaymentAttempts(raw: string | null): DemoPaymentAttempt[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((value): value is DemoPaymentAttempt => {
      if (!value || typeof value !== 'object') return false;
      const item = value as Partial<DemoPaymentAttempt>;
      return (
        typeof item.id === 'string' &&
        typeof item.orderId === 'string' &&
        PAYMENT_METHODS.includes(item.method as PaymentMethod) &&
        typeof item.amount === 'number' &&
        Number.isFinite(item.amount) &&
        item.amount >= 0 &&
        ATTEMPT_STATUSES.includes(item.status as DemoPaymentAttemptStatus) &&
        typeof item.createdAt === 'string' &&
        typeof item.updatedAt === 'string' &&
        typeof item.checkCount === 'number' &&
        item.isDemo === true
      );
    });
  } catch {
    return [];
  }
}

export function getUnresolvedDemoPaymentAttempt(
  attempts: DemoPaymentAttempt[],
  orderId?: string
): DemoPaymentAttempt | undefined {
  return attempts
    .filter((attempt) => attempt.status === 'unknown' && (!orderId || attempt.orderId === orderId))
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))[0];
}

export function appendDemoPaymentAttempt(
  attempts: DemoPaymentAttempt[],
  attempt: DemoPaymentAttempt
): DemoPaymentAttempt[] {
  if (getUnresolvedDemoPaymentAttempt(attempts, attempt.orderId)) return attempts;
  return [...attempts, attempt];
}

export function updateDemoPaymentAttempt(
  attempts: DemoPaymentAttempt[],
  attemptId: string,
  patch: Partial<Pick<DemoPaymentAttempt, 'status' | 'updatedAt' | 'lastCheckedAt' | 'checkCount'>>
): DemoPaymentAttempt[] {
  return attempts.map((attempt) =>
    attempt.id === attemptId ? { ...attempt, ...patch } : attempt
  );
}
