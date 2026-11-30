import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { PackageReviewItem, ReviewCompanionType } from '../data/packageReviewsData';
import type {
  BookingOrder,
  BookingReview,
  ButlerMessage,
  ButlerServiceRequest,
  InvoiceTitle,
  ItineraryStep,
  OrderInvoiceRecord,
  OrderRefundRecord,
  PaymentMethod,
  ThemeKey,
  TravelerProfile,
} from '../types/resort';
import { BookingOrderLifecycle } from './bookingOrderLifecycle';

const VALID_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;
const VALID_THEMES: ReadonlySet<ThemeKey> = new Set([
  'ocean',
  'forest',
  'heritage',
  'grassland',
  'snow',
  'city',
  'desert',
  'blossom',
  'autumn',
]);
const VALID_PAYMENT_METHODS: ReadonlySet<PaymentMethod> = new Set([
  'wechat',
  'alipay',
  'unionpay',
  'enterprise',
]);

function sanitizeId(raw: string, fallbackPrefix = 'id'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 128);
  if (cleaned.length >= 1 && VALID_ID_REGEX.test(cleaned)) {
    return cleaned;
  }
  return `${fallbackPrefix}-${Date.now()}`.slice(0, 128);
}

function clampStr(value: string | undefined | null, maxLength: number, fallback = ''): string {
  const text = (value ?? fallback).trim();
  if (!text && fallback) return fallback.slice(0, maxLength);
  return text.slice(0, maxLength);
}

function isValidYmd(dateStr: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(dateStr);
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out as T;
}

export interface RemoteUserProfileState {
  uid: string;
  displayName: string;
  photoURL?: string;
  pointsBalance: number;
  savedPackageIds: string[];
  rewardedReviewPackages: string[];
}

export interface RemotePrivateAccountState {
  uid: string;
  email: string;
  vacationPersonaTag?: string;
}

function serializeBookingSteps(steps: ItineraryStep[]): Record<string, unknown>[] {
  return steps.slice(0, 25).map((st) =>
    stripUndefined({
      id: sanitizeId(st.id, 'step'),
      day: clampStr(st.day, 20, '第1天'),
      time: clampStr(st.time, 40, '待预约'),
      title: clampStr(st.title, 100, '度假权益'),
      merchant: clampStr(st.merchant, 80, '云栖合作商户'),
      location: clampStr(st.location, 100, '目的地'),
      verified: Boolean(st.verified),
      voucherStatus: st.voucherStatus ?? (st.verified ? 'used' : 'unused'),
      code: clampStr(st.code, 40, 'VRF-1000'),
      verifiedBy: st.verifiedBy ? clampStr(st.verifiedBy, 40) : undefined,
      verifiedAt: st.verifiedAt ? clampStr(st.verifiedAt, 40) : undefined,
    })
  );
}

function serializeReview(review?: BookingReview): Record<string, unknown> | undefined {
  if (!review) return undefined;
  return stripUndefined({
    rating: Math.max(1, Math.min(5, Number(review.rating) || 5)),
    comment: clampStr(review.comment, 800, '已提交度假评价'),
    tags: Array.isArray(review.tags)
      ? review.tags.slice(0, 10).map((t) => clampStr(t, 40))
      : undefined,
    dimensions: review.dimensions
      ? {
          service: Math.max(1, Math.min(5, Number(review.dimensions.service) || 5)),
          environment: Math.max(1, Math.min(5, Number(review.dimensions.environment) || 5)),
          transport: Math.max(1, Math.min(5, Number(review.dimensions.transport) || 5)),
          facilities: Math.max(1, Math.min(5, Number(review.dimensions.facilities) || 5)),
        }
      : undefined,
    companionType: review.companionType
      ? clampStr(review.companionType, 30)
      : undefined,
    createdAt: clampStr(review.createdAt, 40, new Date().toISOString().slice(0, 10)),
  });
}

function serializeInvoiceRecord(
  record?: OrderInvoiceRecord
): Record<string, unknown> | undefined {
  if (!record) return undefined;
  return stripUndefined({
    invoiceNo: clampStr(record.invoiceNo, 64, 'YQINV0001'),
    titleType: record.titleType === 'company' ? 'company' : 'personal',
    titleName: clampStr(record.titleName, 120, '个人'),
    taxId: record.taxId ? clampStr(record.taxId, 40) : undefined,
    email: clampStr(record.email, 160, 'traveler@example.com'),
    content: clampStr(record.content, 120, '旅游度假服务费'),
    amount: Math.max(0, Number(record.amount) || 0),
    status: record.status === 'voided' ? 'voided' : 'issued',
    issuedAt: clampStr(record.issuedAt, 64, new Date().toISOString()),
  });
}

function serializeRefundRecord(
  record?: OrderRefundRecord
): Record<string, unknown> | undefined {
  if (!record) return undefined;
  return stripUndefined({
    refundId: clampStr(record.refundId, 64, 'RF0001'),
    reason: clampStr(record.reason, 200, '行程变更'),
    stage: record.stage,
    mode: record.mode,
    totalPaid: Math.max(0, Number(record.totalPaid) || 0),
    verifiedStepsCount: Math.max(0, Number(record.verifiedStepsCount) || 0),
    totalStepsCount: Math.max(0, Number(record.totalStepsCount) || 0),
    verifiedDeduction: Math.max(0, Number(record.verifiedDeduction) || 0),
    serviceFee: Math.max(0, Number(record.serviceFee) || 0),
    disputedAmount: Math.max(0, Number(record.disputedAmount) || 0),
    disputedStepIds: Array.isArray(record.disputedStepIds)
      ? record.disputedStepIds.slice(0, 25).map((id) => clampStr(id, 128))
      : [],
    disputedStepTitles: Array.isArray(record.disputedStepTitles)
      ? record.disputedStepTitles.slice(0, 25).map((t) => clampStr(t, 120))
      : [],
    estimatedRefundAmount: Math.max(0, Number(record.estimatedRefundAmount) || 0),
    returnedCouponTitle: record.returnedCouponTitle
      ? clampStr(record.returnedCouponTitle, 100)
      : undefined,
    returnedPoints: Math.max(0, Number(record.returnedPoints) || 0),
    deductedEarnedPoints: Math.max(0, Number(record.deductedEarnedPoints) || 0),
    submittedAt: clampStr(record.submittedAt, 64, new Date().toISOString()),
    updatedAt: clampStr(record.updatedAt, 64, new Date().toISOString()),
    creditedAt: record.creditedAt ? clampStr(record.creditedAt, 64) : undefined,
    arbitrationNote: record.arbitrationNote
      ? clampStr(record.arbitrationNote, 300)
      : undefined,
  });
}

function toFirestoreBookingPayload(order: BookingOrder, uid: string): Record<string, unknown> {
  const safeId = sanitizeId(order.id, 'YQ-ORDER');
  const safeTheme: ThemeKey = VALID_THEMES.has(order.theme) ? order.theme : 'ocean';
  const safeDate = isValidYmd(order.checkInDate)
    ? order.checkInDate
    : new Date().toISOString().slice(0, 10);

  return stripUndefined({
    id: safeId,
    userId: uid,
    packageId: sanitizeId(order.packageId, 'pkg'),
    packageTitle: clampStr(order.packageTitle, 120, '云栖度假套餐'),
    destination: clampStr(order.destination, 80, '精选目的地'),
    theme: safeTheme,
    checkInDate: safeDate,
    guests: clampStr(order.guests, 60, '2位成人'),
    totalPrice: Math.max(0, Math.min(10_000_000, Number(order.totalPrice) || 0)),
    status: order.status,
    qrPassCode: clampStr(order.qrPassCode, 64, `YQ-PASS-${safeId.slice(-4)}`),
    steps: serializeBookingSteps(order.steps ?? []),
    review: serializeReview(order.review),
    invoiceRecord: serializeInvoiceRecord(order.invoiceRecord),
    refundRecord: serializeRefundRecord(order.refundRecord),
    couponId: order.couponId ? clampStr(order.couponId, 80) : undefined,
    couponTitle: order.couponTitle ? clampStr(order.couponTitle, 100) : undefined,
    couponDiscount:
      typeof order.couponDiscount === 'number'
        ? Math.max(0, order.couponDiscount)
        : undefined,
    pointsUsed:
      typeof order.pointsUsed === 'number' ? Math.max(0, order.pointsUsed) : undefined,
    pointsDiscount:
      typeof order.pointsDiscount === 'number'
        ? Math.max(0, order.pointsDiscount)
        : undefined,
    pointsEarned:
      typeof order.pointsEarned === 'number'
        ? Math.max(0, order.pointsEarned)
        : undefined,
    paymentMethod:
      order.paymentMethod && VALID_PAYMENT_METHODS.has(order.paymentMethod)
        ? order.paymentMethod
        : undefined,
    paidAt: order.paidAt ? clampStr(order.paidAt, 64) : undefined,
    contactPhone: order.contactPhone ? clampStr(order.contactPhone, 32) : undefined,
  });
}

function toFirestoreTravelerPayload(
  profile: TravelerProfile,
  uid: string
): Record<string, unknown> {
  return stripUndefined({
    id: sanitizeId(profile.id, 'trv'),
    userId: uid,
    name: clampStr(profile.name, 60, '同行旅客'),
    relation: clampStr(profile.relation, 20, '本人'),
    idType: clampStr(profile.idType, 30, '身份证'),
    idNumber: clampStr(profile.idNumber, 60, '未填写'),
    phone: clampStr(profile.phone, 30, '未填写'),
    dietaryOrNeed: profile.dietaryOrNeed
      ? clampStr(profile.dietaryOrNeed, 120)
      : undefined,
    isDefault: Boolean(profile.isDefault),
  });
}

function toFirestoreInvoiceTitlePayload(
  title: InvoiceTitle,
  uid: string
): Record<string, unknown> {
  return stripUndefined({
    id: sanitizeId(title.id, 'inv'),
    userId: uid,
    titleType: title.titleType === 'company' ? 'company' : 'personal',
    name: clampStr(title.name, 120, '个人'),
    taxId: title.taxId ? clampStr(title.taxId, 40) : undefined,
    email: clampStr(title.email, 160, 'traveler@example.com'),
    isDefault: Boolean(title.isDefault),
  });
}

function serializeButlerMessages(messages: ButlerMessage[]): Record<string, unknown>[] {
  return messages.slice(-50).map((m) =>
    stripUndefined({
      id: sanitizeId(m.id, 'bm'),
      sender: m.sender === 'butler' ? 'butler' : 'user',
      text: clampStr(m.text, 800, '...'),
      createdAt: clampStr(m.createdAt, 64, new Date().toISOString()),
      tag: m.tag ? clampStr(m.tag, 40) : undefined,
      emotion: m.emotion ? clampStr(m.emotion, 30) : undefined,
      emotionLabel: m.emotionLabel ? clampStr(m.emotionLabel, 30) : undefined,
    })
  );
}

function toFirestoreButlerRequestPayload(
  req: ButlerServiceRequest,
  uid: string
): Record<string, unknown> {
  return stripUndefined({
    id: sanitizeId(req.id, 'btl'),
    userId: uid,
    butlerId: clampStr(req.butlerId, 80, 'butler-ocean'),
    butlerName: clampStr(req.butlerName, 60, '云栖管家'),
    orderId: req.orderId ? clampStr(req.orderId, 128) : undefined,
    packageId: req.packageId ? clampStr(req.packageId, 128) : undefined,
    packageTitle: req.packageTitle ? clampStr(req.packageTitle, 120) : undefined,
    destination: clampStr(req.destination, 80, '精选目的地'),
    stepId: req.stepId ? clampStr(req.stepId, 128) : undefined,
    stepTitle: req.stepTitle ? clampStr(req.stepTitle, 120) : undefined,
    category: req.category,
    title: clampStr(req.title, 120, '管家服务调度'),
    note: clampStr(req.note, 600, ''),
    status: req.status,
    scheduledTime: req.scheduledTime ? clampStr(req.scheduledTime, 60) : undefined,
    dispatchSummary: req.dispatchSummary
      ? clampStr(req.dispatchSummary, 300)
      : undefined,
    messages: serializeButlerMessages(req.messages ?? []),
  });
}

export async function ensureCloudUserDocuments(params: {
  user: User;
  localPointsBalance: number;
  localSavedPackageIds: string[];
  localRewardedPackages: string[];
  localBookings: BookingOrder[];
  localTravelers: TravelerProfile[];
  localInvoiceTitles: InvoiceTitle[];
  localButlerRequests: ButlerServiceRequest[];
  vacationPersonaTag?: string;
}): Promise<{
  isNewCloudUser: boolean;
  profile: RemoteUserProfileState;
  privateAccount: RemotePrivateAccountState;
  bookings: BookingOrder[];
  travelers: TravelerProfile[];
  invoiceTitles: InvoiceTitle[];
  butlerRequests: ButlerServiceRequest[];
  remoteBookingStatusMap: Map<string, BookingOrder['status']>;
  remoteBookingSigMap: Map<string, string>;
  remoteTravelerIds: Set<string>;
  remoteTravelerSigMap: Map<string, string>;
  remoteTitleIds: Set<string>;
  remoteTitleSigMap: Map<string, string>;
  remoteButlerStatusMap: Map<string, ButlerServiceRequest['status']>;
  remoteButlerSigMap: Map<string, string>;
}> {
  const { user } = params;
  const uid = sanitizeId(user.uid, 'user');
  const profilePath = `users/${uid}`;
  const privatePath = `users/${uid}/private/account`;
  const profileRef = doc(db, 'users', uid);
  const privateRef = doc(db, 'users', uid, 'private', 'account');

  let profileSnap;
  try {
    profileSnap = await getDoc(profileRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, profilePath);
  }

  let privateSnap;
  try {
    privateSnap = await getDoc(privateRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, privatePath);
  }

  const safeDisplayName = clampStr(user.displayName, 80, '云栖旅人');
  const safePhoto =
    user.photoURL && user.photoURL.length <= 500 ? user.photoURL : undefined;
  const safeEmail = clampStr(user.email, 160, '');

  const isNewCloudUser = !profileSnap.exists();

  if (isNewCloudUser) {
    const newProfilePayload = stripUndefined({
      uid,
      displayName: safeDisplayName,
      photoURL: safePhoto,
      pointsBalance: Math.max(
        0,
        Math.min(10_000_000, Math.round(params.localPointsBalance))
      ),
      savedPackageIds: params.localSavedPackageIds
        .slice(0, 100)
        .map((id) => clampStr(id, 128)),
      rewardedReviewPackages: params.localRewardedPackages
        .slice(0, 100)
        .map((id) => clampStr(id, 128)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    try {
      await setDoc(profileRef, newProfilePayload);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, profilePath);
    }
  } else {
    const remoteData = profileSnap.data() as Record<string, unknown>;
    const mergedRewarded = Array.from(
      new Set([
        ...(Array.isArray(remoteData.rewardedReviewPackages)
          ? (remoteData.rewardedReviewPackages as string[])
          : []),
        ...params.localRewardedPackages,
      ])
    ).slice(0, 100);
    const updateProfilePayload = stripUndefined({
      displayName: safeDisplayName,
      photoURL: safePhoto,
      rewardedReviewPackages: mergedRewarded,
      updatedAt: serverTimestamp(),
    });
    try {
      await updateDoc(profileRef, updateProfilePayload);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, profilePath);
    }
  }

  if (!privateSnap.exists()) {
    const privatePayload = stripUndefined({
      uid,
      email: safeEmail,
      vacationPersonaTag: params.vacationPersonaTag
        ? clampStr(params.vacationPersonaTag, 80)
        : undefined,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    try {
      await setDoc(privateRef, privatePayload);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, privatePath);
    }
  } else if (params.vacationPersonaTag || safeEmail) {
    try {
      await updateDoc(
        privateRef,
        stripUndefined({
          email: safeEmail,
          vacationPersonaTag: params.vacationPersonaTag
            ? clampStr(params.vacationPersonaTag, 80)
            : undefined,
          updatedAt: serverTimestamp(),
        })
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, privatePath);
    }
  }

  // Seed subcollections on first cloud login or hydrate existing cloud records
  const bookingsColPath = `users/${uid}/bookings`;
  const travelersColPath = `users/${uid}/travelers`;
  const titlesColPath = `users/${uid}/invoiceTitles`;
  const butlerColPath = `users/${uid}/butlerRequests`;

  let remoteBookingsSnap;
  let remoteTravelersSnap;
  let remoteTitlesSnap;
  let remoteButlerSnap;

  try {
    remoteBookingsSnap = await getDocs(
      query(collection(db, 'users', uid, 'bookings'), where('userId', '==', uid))
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, bookingsColPath);
  }
  try {
    remoteTravelersSnap = await getDocs(
      query(collection(db, 'users', uid, 'travelers'), where('userId', '==', uid))
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, travelersColPath);
  }
  try {
    remoteTitlesSnap = await getDocs(
      query(collection(db, 'users', uid, 'invoiceTitles'), where('userId', '==', uid))
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, titlesColPath);
  }
  try {
    remoteButlerSnap = await getDocs(
      query(collection(db, 'users', uid, 'butlerRequests'), where('userId', '==', uid))
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, butlerColPath);
  }

  if (remoteBookingsSnap.empty && params.localBookings.length > 0) {
    await Promise.all(
      params.localBookings.slice(0, 30).map(async (order) => {
        const payload = toFirestoreBookingPayload(order, uid);
        const orderId = String(payload.id);
        try {
          await setDoc(doc(db, 'users', uid, 'bookings', orderId), {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `${bookingsColPath}/${orderId}`);
        }
      })
    );
  }

  if (remoteTravelersSnap.empty && params.localTravelers.length > 0) {
    await Promise.all(
      params.localTravelers.slice(0, 20).map(async (trv) => {
        const payload = toFirestoreTravelerPayload(trv, uid);
        const id = String(payload.id);
        try {
          await setDoc(doc(db, 'users', uid, 'travelers', id), {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `${travelersColPath}/${id}`);
        }
      })
    );
  }

  if (remoteTitlesSnap.empty && params.localInvoiceTitles.length > 0) {
    await Promise.all(
      params.localInvoiceTitles.slice(0, 20).map(async (title) => {
        const payload = toFirestoreInvoiceTitlePayload(title, uid);
        const id = String(payload.id);
        try {
          await setDoc(doc(db, 'users', uid, 'invoiceTitles', id), {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `${titlesColPath}/${id}`);
        }
      })
    );
  }

  if (remoteButlerSnap.empty && params.localButlerRequests.length > 0) {
    await Promise.all(
      params.localButlerRequests.slice(0, 25).map(async (req) => {
        const payload = toFirestoreButlerRequestPayload(req, uid);
        const id = String(payload.id);
        try {
          await setDoc(doc(db, 'users', uid, 'butlerRequests', id), {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `${butlerColPath}/${id}`);
        }
      })
    );
  }

  const freshProfileSnap = await getDoc(profileRef).catch((err) =>
    handleFirestoreError(err, OperationType.GET, profilePath)
  );
  const freshProfileData = (freshProfileSnap.data() ?? {}) as Record<string, unknown>;

  const hydratedProfile: RemoteUserProfileState = {
    uid,
    displayName: clampStr(String(freshProfileData.displayName ?? safeDisplayName), 80),
    photoURL:
      typeof freshProfileData.photoURL === 'string'
        ? freshProfileData.photoURL
        : safePhoto,
    pointsBalance:
      typeof freshProfileData.pointsBalance === 'number'
        ? freshProfileData.pointsBalance
        : params.localPointsBalance,
    savedPackageIds: Array.isArray(freshProfileData.savedPackageIds)
      ? (freshProfileData.savedPackageIds as string[])
      : params.localSavedPackageIds,
    rewardedReviewPackages: Array.isArray(freshProfileData.rewardedReviewPackages)
      ? (freshProfileData.rewardedReviewPackages as string[])
      : params.localRewardedPackages,
  };

  const hydratedBookings = remoteBookingsSnap.empty
    ? params.localBookings
    : remoteBookingsSnap.docs.map((d) =>
        hydrateRemoteBooking(d.data(), params.localBookings)
      );

  const hydratedTravelers = remoteTravelersSnap.empty
    ? params.localTravelers
    : remoteTravelersSnap.docs.map((d) => d.data() as unknown as TravelerProfile);

  const hydratedTitles = remoteTitlesSnap.empty
    ? params.localInvoiceTitles
    : remoteTitlesSnap.docs.map((d) => d.data() as unknown as InvoiceTitle);

  const hydratedButler = remoteButlerSnap.empty
    ? params.localButlerRequests
    : remoteButlerSnap.docs.map((d) => d.data() as unknown as ButlerServiceRequest);

  const remoteBookingStatusMap = new Map<string, BookingOrder['status']>();
  const remoteBookingSigMap = new Map<string, string>();
  hydratedBookings.forEach((order) => {
    const payload = toFirestoreBookingPayload(order, uid);
    const id = String(payload.id);
    remoteBookingStatusMap.set(id, order.status);
    remoteBookingSigMap.set(id, JSON.stringify(payload));
  });

  const remoteTravelerIds = new Set<string>();
  const remoteTravelerSigMap = new Map<string, string>();
  hydratedTravelers.forEach((trv) => {
    const payload = toFirestoreTravelerPayload(trv, uid);
    const id = String(payload.id);
    remoteTravelerIds.add(id);
    remoteTravelerSigMap.set(id, JSON.stringify(payload));
  });

  const remoteTitleIds = new Set<string>();
  const remoteTitleSigMap = new Map<string, string>();
  hydratedTitles.forEach((title) => {
    const payload = toFirestoreInvoiceTitlePayload(title, uid);
    const id = String(payload.id);
    remoteTitleIds.add(id);
    remoteTitleSigMap.set(id, JSON.stringify(payload));
  });

  const remoteButlerStatusMap = new Map<string, ButlerServiceRequest['status']>();
  const remoteButlerSigMap = new Map<string, string>();
  hydratedButler.forEach((req) => {
    const payload = toFirestoreButlerRequestPayload(req, uid);
    const id = String(payload.id);
    remoteButlerStatusMap.set(id, req.status);
    remoteButlerSigMap.set(id, JSON.stringify(payload));
  });

  return {
    isNewCloudUser,
    profile: hydratedProfile,
    privateAccount: {
      uid,
      email: safeEmail,
      vacationPersonaTag: params.vacationPersonaTag,
    },
    bookings: hydratedBookings,
    travelers: hydratedTravelers,
    invoiceTitles: hydratedTitles,
    butlerRequests: hydratedButler,
    remoteBookingStatusMap,
    remoteBookingSigMap,
    remoteTravelerIds,
    remoteTravelerSigMap,
    remoteTitleIds,
    remoteTitleSigMap,
    remoteButlerStatusMap,
    remoteButlerSigMap,
  };
}

function hydrateRemoteBooking(
  data: Record<string, unknown>,
  localBookings: BookingOrder[]
): BookingOrder {
  const orderId = String(data.id ?? '');
  const localMatch = localBookings.find((b) => b.id === orderId);
  const rawOrder: BookingOrder = {
    id: orderId,
    packageId: String(data.packageId ?? ''),
    packageTitle: String(data.packageTitle ?? ''),
    destination: String(data.destination ?? ''),
    theme: (VALID_THEMES.has(data.theme as ThemeKey)
      ? data.theme
      : 'ocean') as ThemeKey,
    checkInDate: String(data.checkInDate ?? ''),
    guests: String(data.guests ?? '2位成人'),
    totalPrice: Number(data.totalPrice ?? 0),
    status: data.status as BookingOrder['status'],
    qrPassCode: String(data.qrPassCode ?? ''),
    steps: Array.isArray(data.steps) ? (data.steps as ItineraryStep[]) : [],
    review: data.review as BookingReview | undefined,
    invoiceRecord: data.invoiceRecord as OrderInvoiceRecord | undefined,
    refundRecord: data.refundRecord as OrderRefundRecord | undefined,
    couponId: typeof data.couponId === 'string' ? data.couponId : undefined,
    couponTitle: typeof data.couponTitle === 'string' ? data.couponTitle : undefined,
    couponDiscount:
      typeof data.couponDiscount === 'number' ? data.couponDiscount : undefined,
    pointsUsed: typeof data.pointsUsed === 'number' ? data.pointsUsed : undefined,
    pointsDiscount:
      typeof data.pointsDiscount === 'number' ? data.pointsDiscount : undefined,
    pointsEarned:
      typeof data.pointsEarned === 'number' ? data.pointsEarned : undefined,
    paymentMethod: data.paymentMethod as PaymentMethod | undefined,
    paidAt: typeof data.paidAt === 'string' ? data.paidAt : undefined,
    contactPhone:
      typeof data.contactPhone === 'string' ? data.contactPhone : undefined,
    // Keep rich client-only fields from local session when available
    photos: localMatch?.photos,
    stepMemos: localMatch?.stepMemos,
    travelers: localMatch?.travelers,
    priceSnapshot: localMatch?.priceSnapshot,
    paymentExpiresAt: localMatch?.paymentExpiresAt,
  };
  return BookingOrderLifecycle.normalize(rawOrder);
}

export async function syncUserProfileToCloud(
  uid: string,
  patch: {
    displayName: string;
    photoURL?: string;
    pointsBalance: number;
    savedPackageIds: string[];
    rewardedReviewPackages: string[];
  }
): Promise<void> {
  const safeUid = sanitizeId(uid, 'user');
  const path = `users/${safeUid}`;
  const payload = stripUndefined({
    displayName: clampStr(patch.displayName, 80, '云栖旅人'),
    photoURL:
      patch.photoURL && patch.photoURL.length <= 500 ? patch.photoURL : undefined,
    pointsBalance: Math.max(0, Math.min(10_000_000, Math.round(patch.pointsBalance))),
    savedPackageIds: patch.savedPackageIds.slice(0, 100).map((id) => clampStr(id, 128)),
    rewardedReviewPackages: patch.rewardedReviewPackages
      .slice(0, 100)
      .map((id) => clampStr(id, 128)),
    updatedAt: serverTimestamp(),
  });
  try {
    await updateDoc(doc(db, 'users', safeUid), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function syncPrivatePersonaToCloud(
  uid: string,
  email: string,
  vacationPersonaTag?: string
): Promise<void> {
  const safeUid = sanitizeId(uid, 'user');
  const path = `users/${safeUid}/private/account`;
  try {
    await updateDoc(
      doc(db, 'users', safeUid, 'private', 'account'),
      stripUndefined({
        email: clampStr(email, 160, ''),
        vacationPersonaTag: vacationPersonaTag
          ? clampStr(vacationPersonaTag, 80)
          : undefined,
        updatedAt: serverTimestamp(),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function syncBookingsDeltaToCloud(
  uid: string,
  bookings: BookingOrder[],
  remoteStatusById: Map<string, BookingOrder['status']>,
  remoteSignaturesById: Map<string, string>
): Promise<void> {
  const safeUid = sanitizeId(uid, 'user');
  const localIds = new Set<string>();

  for (const order of bookings.slice(0, 30)) {
    const payload = toFirestoreBookingPayload(order, safeUid);
    const orderId = String(payload.id);
    localIds.add(orderId);

    const signature = JSON.stringify(payload);
    if (remoteSignaturesById.get(orderId) === signature) {
      continue;
    }

    const remoteStatus = remoteStatusById.get(orderId);
    const docPath = `users/${safeUid}/bookings/${orderId}`;
    const docRef = doc(db, 'users', safeUid, 'bookings', orderId);

    if (!remoteStatus) {
      try {
        await setDoc(docRef, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        remoteStatusById.set(orderId, order.status);
        remoteSignaturesById.set(orderId, signature);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, docPath);
      }
      continue;
    }

    // Terminal state lock: cancelled or refunded documents cannot be updated
    if (remoteStatus === 'cancelled' || remoteStatus === 'refunded') {
      continue;
    }

    if (remoteStatus === 'completed') {
      if (order.status === 'cancelled') {
        try {
          await updateDoc(docRef, {
            status: 'cancelled',
            updatedAt: serverTimestamp(),
          });
          remoteStatusById.set(orderId, 'cancelled');
          remoteSignaturesById.set(orderId, signature);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, docPath);
        }
        continue;
      }

      const postCompletionPatch = stripUndefined({
        review: payload.review,
        invoiceRecord: payload.invoiceRecord,
        updatedAt: serverTimestamp(),
      });
      if (postCompletionPatch.review !== undefined || postCompletionPatch.invoiceRecord !== undefined) {
        try {
          await updateDoc(docRef, postCompletionPatch);
          remoteSignaturesById.set(orderId, signature);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, docPath);
        }
      }
      continue;
    }

    // Active / pending_payment / refunding update
    const action1Patch = stripUndefined({
      checkInDate: payload.checkInDate,
      guests: payload.guests,
      totalPrice: payload.totalPrice,
      status: payload.status,
      qrPassCode: payload.qrPassCode,
      steps: payload.steps,
      review: payload.review,
      invoiceRecord: payload.invoiceRecord,
      refundRecord: payload.refundRecord,
      pointsEarned: payload.pointsEarned,
      paymentMethod: payload.paymentMethod,
      paidAt: payload.paidAt,
      updatedAt: serverTimestamp(),
    });
    try {
      await updateDoc(docRef, action1Patch);
      remoteStatusById.set(orderId, order.status);
      remoteSignaturesById.set(orderId, signature);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, docPath);
    }
  }

  // Delete remotely if locally deleted and in deletable terminal state
  for (const [remoteId, remoteStatus] of remoteStatusById.entries()) {
    if (
      !localIds.has(remoteId) &&
      (remoteStatus === 'cancelled' || remoteStatus === 'refunded')
    ) {
      const docPath = `users/${safeUid}/bookings/${remoteId}`;
      try {
        await deleteDoc(doc(db, 'users', safeUid, 'bookings', remoteId));
        remoteStatusById.delete(remoteId);
        remoteSignaturesById.delete(remoteId);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, docPath);
      }
    }
  }
}

export async function syncTravelersDeltaToCloud(
  uid: string,
  travelers: TravelerProfile[],
  remoteIds: Set<string>,
  remoteSignatures: Map<string, string>
): Promise<void> {
  const safeUid = sanitizeId(uid, 'user');
  const localIds = new Set<string>();

  for (const trv of travelers.slice(0, 20)) {
    const payload = toFirestoreTravelerPayload(trv, safeUid);
    const id = String(payload.id);
    localIds.add(id);
    const sig = JSON.stringify(payload);
    if (remoteSignatures.get(id) === sig) continue;

    const docPath = `users/${safeUid}/travelers/${id}`;
    const docRef = doc(db, 'users', safeUid, 'travelers', id);
    if (!remoteIds.has(id)) {
      try {
        await setDoc(docRef, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        remoteIds.add(id);
        remoteSignatures.set(id, sig);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, docPath);
      }
    } else {
      try {
        await updateDoc(
          docRef,
          stripUndefined({
            name: payload.name,
            relation: payload.relation,
            idType: payload.idType,
            idNumber: payload.idNumber,
            phone: payload.phone,
            dietaryOrNeed: payload.dietaryOrNeed,
            isDefault: payload.isDefault,
            updatedAt: serverTimestamp(),
          })
        );
        remoteSignatures.set(id, sig);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, docPath);
      }
    }
  }

  for (const existingId of Array.from(remoteIds)) {
    if (!localIds.has(existingId)) {
      try {
        await deleteDoc(doc(db, 'users', safeUid, 'travelers', existingId));
        remoteIds.delete(existingId);
        remoteSignatures.delete(existingId);
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.DELETE,
          `users/${safeUid}/travelers/${existingId}`
        );
      }
    }
  }
}

export async function syncInvoiceTitlesDeltaToCloud(
  uid: string,
  titles: InvoiceTitle[],
  remoteIds: Set<string>,
  remoteSignatures: Map<string, string>
): Promise<void> {
  const safeUid = sanitizeId(uid, 'user');
  const localIds = new Set<string>();

  for (const title of titles.slice(0, 20)) {
    const payload = toFirestoreInvoiceTitlePayload(title, safeUid);
    const id = String(payload.id);
    localIds.add(id);
    const sig = JSON.stringify(payload);
    if (remoteSignatures.get(id) === sig) continue;

    const docPath = `users/${safeUid}/invoiceTitles/${id}`;
    const docRef = doc(db, 'users', safeUid, 'invoiceTitles', id);
    if (!remoteIds.has(id)) {
      try {
        await setDoc(docRef, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        remoteIds.add(id);
        remoteSignatures.set(id, sig);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, docPath);
      }
    } else {
      try {
        await updateDoc(
          docRef,
          stripUndefined({
            titleType: payload.titleType,
            name: payload.name,
            taxId: payload.taxId,
            email: payload.email,
            isDefault: payload.isDefault,
            updatedAt: serverTimestamp(),
          })
        );
        remoteSignatures.set(id, sig);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, docPath);
      }
    }
  }

  for (const existingId of Array.from(remoteIds)) {
    if (!localIds.has(existingId)) {
      try {
        await deleteDoc(doc(db, 'users', safeUid, 'invoiceTitles', existingId));
        remoteIds.delete(existingId);
        remoteSignatures.delete(existingId);
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.DELETE,
          `users/${safeUid}/invoiceTitles/${existingId}`
        );
      }
    }
  }
}

export async function syncButlerRequestsDeltaToCloud(
  uid: string,
  requests: ButlerServiceRequest[],
  remoteStatusById: Map<string, ButlerServiceRequest['status']>,
  remoteSignatures: Map<string, string>
): Promise<void> {
  const safeUid = sanitizeId(uid, 'user');
  const localIds = new Set<string>();

  for (const req of requests.slice(0, 25)) {
    const payload = toFirestoreButlerRequestPayload(req, safeUid);
    const id = String(payload.id);
    localIds.add(id);
    const sig = JSON.stringify(payload);
    if (remoteSignatures.get(id) === sig) continue;

    const docPath = `users/${safeUid}/butlerRequests/${id}`;
    const docRef = doc(db, 'users', safeUid, 'butlerRequests', id);
    const remoteStatus = remoteStatusById.get(id);

    if (!remoteStatus) {
      try {
        await setDoc(docRef, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        remoteStatusById.set(id, req.status);
        remoteSignatures.set(id, sig);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, docPath);
      }
      continue;
    }

    if (remoteStatus === 'completed' || remoteStatus === 'cancelled') {
      continue;
    }

    try {
      await updateDoc(
        docRef,
        stripUndefined({
          status: payload.status,
          dispatchSummary: payload.dispatchSummary,
          messages: payload.messages,
          updatedAt: serverTimestamp(),
        })
      );
      remoteStatusById.set(id, req.status);
      remoteSignatures.set(id, sig);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, docPath);
    }
  }

  for (const [remoteId, remoteStatus] of remoteStatusById.entries()) {
    if (
      !localIds.has(remoteId) &&
      (remoteStatus === 'completed' || remoteStatus === 'cancelled')
    ) {
      try {
        await deleteDoc(doc(db, 'users', safeUid, 'butlerRequests', remoteId));
        remoteStatusById.delete(remoteId);
        remoteSignatures.delete(remoteId);
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.DELETE,
          `users/${safeUid}/butlerRequests/${remoteId}`
        );
      }
    }
  }
}

export async function publishPublicPackageReviewToCloud(
  uid: string,
  review: PackageReviewItem
): Promise<void> {
  const safeUid = sanitizeId(uid, 'user');
  const safeId = sanitizeId(review.id, 'rev');
  const path = `packageReviews/${safeId}`;
  const docPayload = stripUndefined({
    id: safeId,
    userId: safeUid,
    isPublic: true,
    packageId: sanitizeId(review.packageId, 'pkg'),
    authorName: clampStr(review.authorName, 60, '实住旅人'),
    authorInitials: clampStr(review.authorInitials, 8, '旅'),
    companionType: clampStr(review.companionType, 30, '情侣同行'),
    stayDateLabel: clampStr(review.stayDateLabel, 40, '近期入住'),
    guestSpec: clampStr(review.guestSpec, 60, '2位成人'),
    rating: Math.max(1, Math.min(5, Number(review.rating) || 5)),
    dimensions: {
      service: Math.max(1, Math.min(5, Number(review.dimensions.service) || 5)),
      environment: Math.max(1, Math.min(5, Number(review.dimensions.environment) || 5)),
      transport: Math.max(
        1,
        Math.min(5, Number(review.dimensions.transport ?? review.dimensions.service) || 5)
      ),
      facilities: Math.max(1, Math.min(5, Number(review.dimensions.facilities) || 5)),
    },
    verifiedStay: Boolean(review.verifiedStay),
    helpfulCount: Math.max(0, Math.min(100000, Number(review.helpfulCount) || 0)),
    aspectTags: (review.aspectTags ?? []).slice(0, 10).map((t) => clampStr(t, 40)),
    comment: clampStr(review.comment, 800, '体验很棒'),
    isUserSubmitted: true,
    timelineTimestamp:
      typeof review.timelineTimestamp === 'number' && review.timelineTimestamp > 0
        ? review.timelineTimestamp
        : Date.now(),
    linkedOrderId: review.linkedOrderId
      ? clampStr(review.linkedOrderId, 128)
      : undefined,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await setDoc(doc(db, 'packageReviews', safeId), docPayload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export function subscribePublicPackageReviews(
  onReviews: (reviews: PackageReviewItem[]) => void
): Unsubscribe {
  const path = 'packageReviews';
  const q = query(collection(db, path), where('isPublic', '==', true));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: PackageReviewItem[] = snapshot.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        const dims = (data.dimensions ?? {}) as Record<string, unknown>;
        return {
          id: String(data.id ?? d.id),
          packageId: String(data.packageId ?? ''),
          authorName: String(data.authorName ?? '实住旅人'),
          authorInitials: String(data.authorInitials ?? '旅'),
          companionType: (data.companionType ?? '情侣同行') as ReviewCompanionType,
          stayDateLabel: String(data.stayDateLabel ?? '近期入住'),
          guestSpec: String(data.guestSpec ?? '2位成人'),
          rating: Number(data.rating ?? 5),
          dimensions: {
            service: Number(dims.service ?? 5),
            environment: Number(dims.environment ?? 5),
            transport: Number(dims.transport ?? dims.service ?? 5),
            facilities: Number(dims.facilities ?? 5),
          },
          verifiedStay: Boolean(data.verifiedStay),
          helpfulCount: Number(data.helpfulCount ?? 0),
          aspectTags: Array.isArray(data.aspectTags)
            ? (data.aspectTags as string[])
            : [],
          comment: String(data.comment ?? ''),
          isUserSubmitted: Boolean(data.isUserSubmitted ?? true),
          timelineTimestamp:
            typeof data.timelineTimestamp === 'number'
              ? data.timelineTimestamp
              : undefined,
          linkedOrderId:
            typeof data.linkedOrderId === 'string' ? data.linkedOrderId : undefined,
        };
      });
      onReviews(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeUserAccountSnapshots(
  uid: string,
  callbacks: {
    getLocalBookings: () => BookingOrder[];
    onProfile: (profile: RemoteUserProfileState) => void;
    onBookings: (
      bookings: BookingOrder[],
      statusMap: Map<string, BookingOrder['status']>,
      sigMap: Map<string, string>
    ) => void;
    onTravelers: (
      travelers: TravelerProfile[],
      ids: Set<string>,
      sigMap: Map<string, string>
    ) => void;
    onInvoiceTitles: (
      titles: InvoiceTitle[],
      ids: Set<string>,
      sigMap: Map<string, string>
    ) => void;
    onButlerRequests: (
      requests: ButlerServiceRequest[],
      statusMap: Map<string, ButlerServiceRequest['status']>,
      sigMap: Map<string, string>
    ) => void;
  }
): () => void {
  const safeUid = sanitizeId(uid, 'user');
  const unsubs: Unsubscribe[] = [];

  unsubs.push(
    onSnapshot(
      doc(db, 'users', safeUid),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data() as Record<string, unknown>;
        callbacks.onProfile({
          uid: safeUid,
          displayName: String(d.displayName ?? '云栖旅人'),
          photoURL: typeof d.photoURL === 'string' ? d.photoURL : undefined,
          pointsBalance: Number(d.pointsBalance ?? 0),
          savedPackageIds: Array.isArray(d.savedPackageIds)
            ? (d.savedPackageIds as string[])
            : [],
          rewardedReviewPackages: Array.isArray(d.rewardedReviewPackages)
            ? (d.rewardedReviewPackages as string[])
            : [],
        });
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${safeUid}`);
      }
    )
  );

  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'users', safeUid, 'bookings'),
        where('userId', '==', safeUid)
      ),
      (snap) => {
        const localBookings = callbacks.getLocalBookings();
        const statusMap = new Map<string, BookingOrder['status']>();
        const sigMap = new Map<string, string>();
        const list = snap.docs.map((d) => {
          const order = hydrateRemoteBooking(d.data(), localBookings);
          statusMap.set(order.id, order.status);
          sigMap.set(order.id, JSON.stringify(toFirestoreBookingPayload(order, safeUid)));
          return order;
        });
        callbacks.onBookings(list, statusMap, sigMap);
      },
      (error) => {
        handleFirestoreError(
          error,
          OperationType.LIST,
          `users/${safeUid}/bookings`
        );
      }
    )
  );

  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'users', safeUid, 'travelers'),
        where('userId', '==', safeUid)
      ),
      (snap) => {
        const ids = new Set<string>();
        const sigMap = new Map<string, string>();
        const list = snap.docs.map((d) => {
          const t = d.data() as unknown as TravelerProfile;
          ids.add(t.id);
          sigMap.set(t.id, JSON.stringify(toFirestoreTravelerPayload(t, safeUid)));
          return t;
        });
        callbacks.onTravelers(list, ids, sigMap);
      },
      (error) => {
        handleFirestoreError(
          error,
          OperationType.LIST,
          `users/${safeUid}/travelers`
        );
      }
    )
  );

  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'users', safeUid, 'invoiceTitles'),
        where('userId', '==', safeUid)
      ),
      (snap) => {
        const ids = new Set<string>();
        const sigMap = new Map<string, string>();
        const list = snap.docs.map((d) => {
          const title = d.data() as unknown as InvoiceTitle;
          ids.add(title.id);
          sigMap.set(
            title.id,
            JSON.stringify(toFirestoreInvoiceTitlePayload(title, safeUid))
          );
          return title;
        });
        callbacks.onInvoiceTitles(list, ids, sigMap);
      },
      (error) => {
        handleFirestoreError(
          error,
          OperationType.LIST,
          `users/${safeUid}/invoiceTitles`
        );
      }
    )
  );

  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'users', safeUid, 'butlerRequests'),
        where('userId', '==', safeUid)
      ),
      (snap) => {
        const statusMap = new Map<string, ButlerServiceRequest['status']>();
        const sigMap = new Map<string, string>();
        const list = snap.docs.map((d) => {
          const req = d.data() as unknown as ButlerServiceRequest;
          statusMap.set(req.id, req.status);
          sigMap.set(
            req.id,
            JSON.stringify(toFirestoreButlerRequestPayload(req, safeUid))
          );
          return req;
        });
        callbacks.onButlerRequests(list, statusMap, sigMap);
      },
      (error) => {
        handleFirestoreError(
          error,
          OperationType.LIST,
          `users/${safeUid}/butlerRequests`
        );
      }
    )
  );

  return () => {
    unsubs.forEach((u) => u());
  };
}
