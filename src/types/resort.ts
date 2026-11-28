export type ThemeKey =
  | 'ocean'
  | 'forest'
  | 'heritage'
  | 'grassland'
  | 'snow'
  | 'city'
  | 'desert'
  | 'blossom'
  | 'autumn';

export type GradientSlot = 'g1' | 'g2' | 'g3' | 'g4';

export type TabId = 'itinerary' | 'discover' | 'inspiration' | 'profile';

export type ViewportMode = 'responsive' | 'mobile';

export type SceneId = 'family' | 'team' | 'welfare' | 'private' | 'couple';

export interface ThemeMeta {
  key: ThemeKey;
  name: string;
  swatch: string;
  description: string;
}

export interface ServiceItem {
  id: string;
  category: '住' | '食' | '玩' | '行' | '管家';
  title: string;
  merchant: string;
  detail: string;
  timeHint?: string;
}

export interface PackageItem {
  id: string;
  title: string;
  subtitle?: string;
  destination: string;
  theme: ThemeKey;
  gradient: GradientSlot;
  sceneTag: string;
  duration: string;
  summary: string;
  price: number;
  originalPrice?: number;
  unit: string;
  rating: number;
  reviewCount: number;
  recommendRate: number;
  soldCount: number;
  merchantCount: number;
  serviceCount: number;
  services: ServiceItem[];
  highlights: string[];
  scenes: SceneId[];
  isFeatured?: boolean;
}

export interface HeroSlide {
  id: string;
  packageId: string;
  theme: ThemeKey;
  gradient: GradientSlot;
  location: string;
  title: string;
  subtitle: string;
  priceLabel: string;
}

export interface DestinationItem {
  id: string;
  name: string;
  region: string;
  packageCount: number;
  theme: ThemeKey;
  gradient: GradientSlot;
  tagline: string;
}

export interface GuestStory {
  id: string;
  theme: ThemeKey;
  gradient: GradientSlot;
  aspect: 'tall' | 'medium' | 'short';
  hasVideo: boolean;
  /** Optional in-session preview data; local demo posts are never uploaded by this prototype. */
  mediaPreviewUrl?: string;
  mediaKind?: 'image' | 'video';
  demoOnly?: boolean;
  title: string;
  excerpt: string;
  linkedPackageId?: string;
  linkedPackageTitle?: string;
  author: string;
  authorTag: string;
  date: string;
  likes: number;
  liked?: boolean;
}

export type SubVoucherStatus = 'unused' | 'used' | 'frozen' | 'refunded';

export type OrderLifecycleCoreState =
  | 'pending_payment'
  | 'active'
  | 'completed'
  | 'cancelled';

export type OrderStatus = OrderLifecycleCoreState | 'refunding' | 'refunded';

export type OrderLifecycleDeadlineKind =
  | 'payment_lock'
  | 'unknown_payment'
  | 'fulfillment_window'
  | 'post_trip_window'
  | 'refund_sla'
  | 'closed';

export interface OrderLifecycleTransitionEntry {
  id: string;
  from: OrderStatus | null;
  to: OrderStatus;
  at: string;
  reason: string;
  actor: string;
}

export interface OrderLifecycleSnapshot {
  currentState: OrderStatus;
  previousState?: OrderStatus;
  enteredAt: string;
  createdAt: string;
  deadlineAt?: number;
  deadlineKind: OrderLifecycleDeadlineKind;
  transitions: OrderLifecycleTransitionEntry[];
}

export type PaymentMethod = 'wechat' | 'alipay' | 'unionpay' | 'enterprise';

export interface OrderPriceSnapshot {
  packageBasePrice: number;
  guestMultiplier: number;
  subtotalBeforeDateFactor: number;
  dateFactorMultiplier: number;
  dateFactorLabel: string;
  dateAdjustedSubtotal: number;
  couponDiscount: number;
  pointsUsed: number;
  pointsDiscount: number;
  finalPayable: number;
  marketBenchmarkPrice: number;
  snapshotAt: string;
}

export type RefundProgressStage =
  | 'submitted'
  | 'reviewing'
  | 'processing'
  | 'credited'
  | 'disputed';

export interface OrderRefundRecord {
  refundId: string;
  reason: string;
  stage: RefundProgressStage;
  mode: 'full' | 'partial' | 'disputed';
  totalPaid: number;
  verifiedStepsCount: number;
  totalStepsCount: number;
  verifiedDeduction: number;
  serviceFee: number;
  disputedAmount: number;
  disputedStepIds: string[];
  disputedStepTitles: string[];
  estimatedRefundAmount: number;
  returnedCouponTitle?: string;
  returnedPoints: number;
  deductedEarnedPoints: number;
  submittedAt: string;
  updatedAt: string;
  creditedAt?: string;
  arbitrationNote?: string;
}

export interface ItineraryStep {
  id: string;
  day: string;
  time: string;
  title: string;
  merchant: string;
  location: string;
  verified: boolean;
  voucherStatus?: SubVoucherStatus;
  code: string;
  verifiedBy?: string;
  verifiedAt?: string;
}

export interface ReviewAttachmentMeta {
  id: string;
  name: string;
  mimeType: string;
  size: number;
}

export interface BookingReview {
  rating: number;
  comment: string;
  tags?: string[];
  attachments?: ReviewAttachmentMeta[];
  createdAt: string;
}

export type PhotoWatermarkStyle =
  | 'none'
  | 'editorial'
  | 'polaroid'
  | 'stamp'
  | 'glass';

export interface OrderPhotoWatermarkMeta {
  style: PhotoWatermarkStyle;
  destination?: string;
  dateLabel?: string;
  moodTag?: string;
}

export interface OrderMemoryPhoto {
  id: string;
  dataUrl: string;
  day: string;
  caption?: string;
  aspectRatio: number;
  capturedAt: string;
  watermark?: OrderPhotoWatermarkMeta;
}

export interface StepPersonalMemo {
  tip?: string;
  contactName?: string;
  contactPhone?: string;
  reminderNote?: string;
  remindBeforeMinutes?: number;
  updatedAt: string;
}

export interface OrderTravelerSnapshot {
  id: string;
  name: string;
  idType: TravelerIdType;
  idMask: string;
  phone: string;
}

export type InvoiceTitleType = 'personal' | 'company';

export interface InvoiceTitle {
  id: string;
  titleType: InvoiceTitleType;
  name: string;
  taxId?: string;
  email: string;
  isDefault?: boolean;
}

export interface OrderInvoiceRecord {
  invoiceNo: string;
  titleType: InvoiceTitleType;
  titleName: string;
  taxId?: string;
  email: string;
  content: string;
  amount: number;
  status: 'issued' | 'voided';
  issuedAt: string;
}

export interface BookingOrder {
  id: string;
  packageId: string;
  packageTitle: string;
  /** 本地演示订单：不代表真实库存、支付、商家确认或可用凭证。 */
  isDemoOrder?: boolean;
  destination: string;
  theme: ThemeKey;
  checkInDate: string;
  guests: string;
  totalPrice: number;
  status: OrderStatus;
  qrPassCode: string;
  steps: ItineraryStep[];
  review?: BookingReview;
  photos?: OrderMemoryPhoto[];
  stepMemos?: Record<string, StepPersonalMemo>;
  couponId?: string;
  couponTitle?: string;
  couponDiscount?: number;
  priceSnapshot?: OrderPriceSnapshot;
  paymentExpiresAt?: number;
  /** Local demo recovery marker only; never evidence of a real payment state. */
  paymentStatusUnknown?: boolean;
  paidAt?: string;
  paymentMethod?: PaymentMethod;
  pointsUsed?: number;
  pointsDiscount?: number;
  pointsEarned?: number;
  refundRecord?: OrderRefundRecord;
  travelers?: OrderTravelerSnapshot[];
  contactPhone?: string;
  invoiceRecord?: OrderInvoiceRecord;
  lifecycle?: OrderLifecycleSnapshot;
}

export type TravelerRelation = '本人' | '家人' | '伴侣' | '朋友' | '同事';
export type TravelerIdType = '身份证' | '护照' | '港澳台通行证';

export interface TravelerProfile {
  id: string;
  name: string;
  relation: TravelerRelation;
  idType: TravelerIdType;
  idNumber: string;
  phone: string;
  dietaryOrNeed?: string;
  isDefault?: boolean;
}

export type NotificationCategory =
  | 'trade'
  | 'itinerary'
  | 'coupon'
  | 'invoice'
  | 'system';

export type NotificationActionType =
  | 'open_pay'
  | 'open_refund'
  | 'open_itinerary'
  | 'open_invoice'
  | 'open_coupons'
  | 'open_butler';

export interface AppNotification {
  id: string;
  category: NotificationCategory;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  orderId?: string;
  actionType?: NotificationActionType;
  actionLabel?: string;
}

export interface CollabInviteSession {
  token: string;
  orderId: string;
  inviterName: string;
  expiresAt: number;
}

export interface CollabVerifyToast {
  id: string;
  orderId: string;
  stepId: string;
  stepTitle: string;
  actorName: string;
  timestamp: number;
}

export type EnterpriseCompanyType =
  | 'tech'
  | 'finance'
  | 'creative'
  | 'manufacturing'
  | 'education'
  | 'startup';

export type TeamBuildingStyleKey =
  | 'forest'
  | 'ocean'
  | 'heritage'
  | 'grassland'
  | 'snow'
  | 'city';

export interface TeamBuildingQuoteBreakdownItem {
  item: string;
  amount: number;
  ratioPct: number;
  note: string;
}

export interface TeamBuildingDayOutline {
  dayLabel: string;
  focus: string;
  schedule: string;
}

export interface TeamBuildingAiQuote {
  proposalTitle: string;
  recommendedDestination: string;
  matchedPackageId?: string;
  estimatedPerCapita: number;
  estimatedTotalMin: number;
  estimatedTotalMax: number;
  budgetBreakdown: TeamBuildingQuoteBreakdownItem[];
  dayOutline: TeamBuildingDayOutline[];
  aiRationale: string;
  vipPerks: string[];
}

export interface TeamBuildingProposal {
  id: string;
  companyName: string;
  contactName: string;
  contactPhone?: string;
  companyType: EnterpriseCompanyType;
  companyTypeLabel: string;
  participants: number;
  days: number;
  preferredStyle: TeamBuildingStyleKey;
  preferredStyleLabel: string;
  specialNotes?: string;
  aiQuote: TeamBuildingAiQuote;
  submittedAt: string;
  status: 'submitted' | 'reviewing';
}

export type CouponStatus = 'available' | 'used' | 'expired';

export interface CouponItem {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  discountType: 'amount' | 'percent';
  discountValue: number;
  minSpend: number;
  maxDiscount?: number;
  validUntil: string;
  status: CouponStatus;
  scopeLabel: string;
  applicableScenes?: SceneId[];
  usedOrderId?: string;
  usedAt?: string;
}

export type ButlerServiceCategory =
  | 'shuttle'
  | 'luggage'
  | 'dining'
  | 'photo'
  | 'special'
  | 'consult';

export type ButlerRequestStatus =
  | 'accepted'
  | 'in_progress'
  | 'ready'
  | 'completed'
  | 'cancelled';

export interface ButlerProfile {
  id: string;
  name: string;
  title: string;
  station: string;
  theme: ThemeKey;
  destinations: string[];
  avatarInitials: string;
  responseMinutes: number;
  specialty: string;
  greeting: string;
  serviceYears: number;
}

export type ButlerReplyEmotion =
  | 'happy'
  | 'warm'
  | 'enthusiastic'
  | 'thoughtful'
  | 'attentive'
  | 'reassuring'
  | 'festive'
  | 'surprised'
  | 'playful';

export interface ButlerMessage {
  id: string;
  sender: 'user' | 'butler';
  text: string;
  createdAt: string;
  tag?: string;
  emotion?: ButlerReplyEmotion;
  emotionLabel?: string;
}

export interface ButlerServiceRequest {
  id: string;
  butlerId: string;
  butlerName: string;
  orderId?: string;
  packageId?: string;
  packageTitle?: string;
  destination: string;
  stepId?: string;
  stepTitle?: string;
  category: ButlerServiceCategory;
  title: string;
  note: string;
  status: ButlerRequestStatus;
  scheduledTime?: string;
  dispatchSummary?: string;
  createdAt: string;
  updatedAt: string;
  messages: ButlerMessage[];
}
