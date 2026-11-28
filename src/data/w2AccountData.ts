import {
  AppNotification,
  BookingOrder,
  InvoiceTitle,
  OrderTravelerSnapshot,
  TravelerProfile,
} from '../types/resort';

const TRAVELERS_STORAGE_KEY = 'yunqi_travelers_v1';
const INVOICE_TITLES_STORAGE_KEY = 'yunqi_invoice_titles_v1';
const NOTIFICATIONS_STORAGE_KEY = 'yunqi_notifications_v1';

export const INITIAL_TRAVELERS: TravelerProfile[] = [
  {
    id: 'trv-self',
    name: '林栖',
    relation: '本人',
    idType: '身份证',
    idNumber: '330106199405182418',
    phone: '13800138219',
    dietaryOrNeed: '静音房型优先 · 靠窗偏好',
    isDefault: true,
  },
  {
    id: 'trv-family-1',
    name: '夏安',
    relation: '伴侣',
    idType: '身份证',
    idNumber: '330106199509221642',
    phone: '13957128836',
    dietaryOrNeed: '低糖少辣 · 温泉体验偏好',
  },
  {
    id: 'trv-kid-1',
    name: '林小溪',
    relation: '家人',
    idType: '身份证',
    idNumber: '330106201804030815',
    phone: '13800138219',
    dietaryOrNeed: '儿童洗漱包 · 加床护栏',
  },
];

export const INITIAL_INVOICE_TITLES: InvoiceTitle[] = [
  {
    id: 'inv-title-personal',
    titleType: 'personal',
    name: '林栖',
    email: 'linqi@yunqi-member.cn',
    isDefault: true,
  },
  {
    id: 'inv-title-company',
    titleType: 'company',
    name: '云栖数字文旅科技有限公司',
    taxId: '91330106MA2K8F7X4B',
    email: 'finance@yunqi-tech.cn',
  },
];

export function buildSeedNotifications(): AppNotification[] {
  const now = Date.now();
  return [
    {
      id: 'ntf-seed-welcome',
      category: 'itinerary',
      title: '出行管家已就位 · 核销一码通生效中',
      message:
        '您的当前有效度假订单均已开启「一码通」核销与同伴协同，点击行程卡即可查看逐项履约进度。',
      createdAt: new Date(now - 45 * 60 * 1000).toISOString(),
      read: false,
      actionType: 'open_itinerary',
      actionLabel: '查看我的行程',
    },
    {
      id: 'ntf-seed-invoice-ready',
      category: 'invoice',
      title: '个人电子发票中心已开放开票',
      message:
        '已支付或已核销完成的度假套餐，可在「我的-个人发票」或订单底部一键开具增值税电子普通发票并直发邮箱。',
      createdAt: new Date(now - 3 * 60 * 60 * 1000).toISOString(),
      read: true,
      actionType: 'open_invoice',
      actionLabel: '前往开票',
    },
  ];
}

export function loadInitialTravelers(): TravelerProfile[] {
  if (typeof window === 'undefined') return INITIAL_TRAVELERS;
  try {
    const raw = window.localStorage.getItem(TRAVELERS_STORAGE_KEY);
    if (!raw) return INITIAL_TRAVELERS;
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) && parsed.length > 0
      ? (parsed as TravelerProfile[])
      : INITIAL_TRAVELERS;
  } catch {
    return INITIAL_TRAVELERS;
  }
}

export function saveTravelers(list: TravelerProfile[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TRAVELERS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

export function loadInitialInvoiceTitles(): InvoiceTitle[] {
  if (typeof window === 'undefined') return INITIAL_INVOICE_TITLES;
  try {
    const raw = window.localStorage.getItem(INVOICE_TITLES_STORAGE_KEY);
    if (!raw) return INITIAL_INVOICE_TITLES;
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) && parsed.length > 0
      ? (parsed as InvoiceTitle[])
      : INITIAL_INVOICE_TITLES;
  } catch {
    return INITIAL_INVOICE_TITLES;
  }
}

export function saveInvoiceTitles(list: InvoiceTitle[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(INVOICE_TITLES_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

export function loadInitialNotifications(): AppNotification[] {
  if (typeof window === 'undefined') return buildSeedNotifications();
  try {
    const raw = window.localStorage.getItem(NOTIFICATIONS_STORAGE_KEY);
    if (!raw) return buildSeedNotifications();
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) && parsed.length > 0
      ? (parsed as AppNotification[]).slice(0, 60)
      : buildSeedNotifications();
  } catch {
    return buildSeedNotifications();
  }
}

export function saveNotifications(list: AppNotification[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      NOTIFICATIONS_STORAGE_KEY,
      JSON.stringify(list.slice(0, 60))
    );
  } catch {
    // ignore storage errors
  }
}

export function maskIdNumber(raw: string): string {
  const clean = raw.trim();
  if (clean.length <= 6) return clean;
  if (clean.length >= 15) {
    return `${clean.slice(0, 4)}${'*'.repeat(clean.length - 8)}${clean.slice(-4)}`;
  }
  return `${clean.slice(0, 2)}${'*'.repeat(Math.max(2, clean.length - 5))}${clean.slice(-3)}`;
}

export function maskPhoneNumber(raw: string): string {
  const clean = raw.trim();
  if (clean.length === 11) {
    return `${clean.slice(0, 3)}****${clean.slice(-4)}`;
  }
  return clean;
}

export function getRequiredTravelerCount(guestsLabel: string): number {
  const familyMatch = /(\d+)\s*大\s*(\d+)\s*小/.exec(guestsLabel);
  if (familyMatch) {
    return Math.min(6, Math.max(1, Number(familyMatch[1]) + Number(familyMatch[2])));
  }
  const match = /(\d+)/.exec(guestsLabel);
  if (match) {
    return Math.min(6, Math.max(1, Number(match[1])));
  }
  if (guestsLabel.includes('双')) return 2;
  if (guestsLabel.includes('家') || guestsLabel.includes('亲子')) return 3;
  return 1;
}

export function buildTravelerSnapshots(
  travelers: TravelerProfile[]
): OrderTravelerSnapshot[] {
  return travelers.map((t) => ({
    id: t.id,
    name: t.name,
    idType: t.idType,
    idMask: maskIdNumber(t.idNumber),
    phone: maskPhoneNumber(t.phone),
  }));
}

export function getOrderInvoiceableInfo(order: BookingOrder): {
  eligible: boolean;
  amount: number;
  reason?: string;
} {
  const basePaid = order.priceSnapshot?.finalPayable ?? order.totalPrice;
  if (order.status === 'pending_payment') {
    return { eligible: false, amount: 0, reason: '待支付订单请先完成支付' };
  }
  if (order.status === 'cancelled') {
    return { eligible: false, amount: 0, reason: '已取消订单不支持开票' };
  }
  if (order.status === 'refunding') {
    return {
      eligible: false,
      amount: 0,
      reason: '订单退款审核中，请等待结果确认后再申请开票',
    };
  }
  if (order.status === 'refunded') {
    const refundedAmt = order.refundRecord?.estimatedRefundAmount ?? basePaid;
    const netAmount = Math.max(0, Math.round(basePaid - refundedAmt));
    if (netAmount <= 0) {
      return {
        eligible: false,
        amount: 0,
        reason: '订单已全额退款，无可开票实付金额',
      };
    }
    return { eligible: true, amount: netAmount };
  }
  return { eligible: basePaid > 0, amount: Math.max(0, Math.round(basePaid)) };
}

export function getPaymentMethodLabel(
  method?: BookingOrder['paymentMethod']
): string {
  switch (method) {
    case 'wechat':
      return '微信支付';
    case 'alipay':
      return '支付宝';
    case 'unionpay':
      return '云闪付 / 银行卡';
    case 'enterprise':
      return '企业月结授信';
    default:
      return '云栖担保支付';
  }
}

export interface OrderSettlementChainInfo {
  orderId: string;
  dateAdjustedSubtotal: number;
  couponDiscount: number;
  couponTitle?: string;
  pointsUsed: number;
  pointsDiscount: number;
  pointsEarned: number;
  finalPayable: number;
  refundDeductedAmount: number;
  invoiceableAmount: number;
  invoiceEligible: boolean;
  invoiceReason?: string;
  paymentMethodLabel: string;
  paidAtDisplay: string;
  verifiedStepsCount: number;
  totalStepsCount: number;
  merchantCount: number;
  isFullyFulfilled: boolean;
  invoiceStatus: 'issued' | 'voided' | 'eligible' | 'unavailable';
}

export function buildOrderSettlementChain(
  order: BookingOrder
): OrderSettlementChainInfo {
  const invoiceInfo = getOrderInvoiceableInfo(order);
  const snap = order.priceSnapshot;
  const couponDiscount = snap?.couponDiscount ?? order.couponDiscount ?? 0;
  const pointsUsed = snap?.pointsUsed ?? order.pointsUsed ?? 0;
  const pointsDiscount = snap?.pointsDiscount ?? order.pointsDiscount ?? 0;
  const finalPayable = snap?.finalPayable ?? order.totalPrice;
  const dateAdjustedSubtotal =
    snap?.dateAdjustedSubtotal ??
    finalPayable + couponDiscount + pointsDiscount;

  const verifiedStepsCount = order.steps.filter((s) => s.verified).length;
  const totalStepsCount = order.steps.length;
  const merchantCount = new Set(order.steps.map((s) => s.merchant)).size;
  const isFullyFulfilled =
    totalStepsCount > 0 && verifiedStepsCount === totalStepsCount;

  const refundDeductedAmount =
    order.status === 'refunded'
      ? Math.max(0, Math.round(finalPayable - invoiceInfo.amount))
      : 0;

  const paidAtDisplay = order.paidAt
    ? order.paidAt.slice(0, 16).replace('T', ' ')
    : `${order.checkInDate} 锁单入账`;

  const invoiceStatus: OrderSettlementChainInfo['invoiceStatus'] =
    order.invoiceRecord && order.status === 'refunded' && !invoiceInfo.eligible
      ? 'voided'
      : order.invoiceRecord
      ? 'issued'
      : invoiceInfo.eligible
      ? 'eligible'
      : 'unavailable';

  return {
    orderId: order.id,
    dateAdjustedSubtotal,
    couponDiscount,
    couponTitle: order.couponTitle,
    pointsUsed,
    pointsDiscount,
    pointsEarned: order.pointsEarned ?? 0,
    finalPayable,
    refundDeductedAmount,
    invoiceableAmount: invoiceInfo.amount,
    invoiceEligible: invoiceInfo.eligible,
    invoiceReason: invoiceInfo.reason,
    paymentMethodLabel: getPaymentMethodLabel(order.paymentMethod),
    paidAtDisplay,
    verifiedStepsCount,
    totalStepsCount,
    merchantCount,
    isFullyFulfilled,
    invoiceStatus,
  };
}
