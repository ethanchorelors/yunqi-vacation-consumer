import type { BookingReview, ReviewAttachmentMeta } from '../types/resort';

const LOCAL_ORDER_REVIEW_DRAFTS_KEY = 'yunqi_completed_order_review_drafts_v1';
const DB_NAME = 'yunqi-local-order-review-media';
const STORE_NAME = 'attachments';

type ReviewDraftMap = Record<string, BookingReview>;

function readDraftMap(): ReviewDraftMap {
  if (typeof window === 'undefined') return {};
  try {
    const parsed = JSON.parse(window.localStorage.getItem(LOCAL_ORDER_REVIEW_DRAFTS_KEY) || '{}') as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as ReviewDraftMap;
  } catch { return {}; }
}

function openMediaDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error('此浏览器不支持本机附件存储（IndexedDB）。'));
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('无法打开本机附件存储。'));
    request.onblocked = () => reject(new Error('本机附件存储被其他页面占用，请关闭重复页面后重试。'));
  });
}

export interface StoredReviewAttachment { id: string; blob: Blob }
export async function putLocalReviewAttachment(id: string, blob: Blob): Promise<void> {
  const db = await openMediaDb();
  try { await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put({ id, blob } satisfies StoredReviewAttachment);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('附件未能保存到本机，可能是空间不足或存储权限受限。'));
    tx.onabort = () => reject(tx.error || new Error('附件保存失败，可能是空间不足或存储权限受限。'));
  }); } finally { db.close(); }
}
export async function getLocalReviewAttachment(id: string): Promise<Blob | null> {
  const db = await openMediaDb();
  try { return await new Promise((resolve, reject) => {
    const request = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get(id);
    request.onsuccess = () => resolve((request.result as StoredReviewAttachment | undefined)?.blob ?? null);
    request.onerror = () => reject(request.error);
  }); } finally { db.close(); }
}
export async function deleteLocalReviewAttachments(ids: string[]): Promise<void> {
  if (!ids.length || typeof indexedDB === 'undefined') return;
  const db = await openMediaDb();
  try { await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    ids.forEach((id) => tx.objectStore(STORE_NAME).delete(id));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('旧附件清理失败。'));
    tx.onabort = () => reject(tx.error || new Error('旧附件清理失败。'));
  }); } finally { db.close(); }
}

export function readLocalOrderReviewDraft(orderId: string): BookingReview | null {
  const draft = readDraftMap()[orderId];
  if (!draft || typeof draft !== 'object' || typeof draft.comment !== 'string' || !Number.isFinite(Number(draft.rating))) return null;
  return {
    rating: Math.max(1, Math.min(5, Number(draft.rating))), comment: draft.comment,
    tags: Array.isArray(draft.tags) ? draft.tags.filter((tag): tag is string => typeof tag === 'string') : [],
    createdAt: typeof draft.createdAt === 'string' ? draft.createdAt : '',
    attachments: Array.isArray(draft.attachments) ? draft.attachments.filter((item): item is ReviewAttachmentMeta => !!item && typeof item.id === 'string' && typeof item.name === 'string' && typeof item.mimeType === 'string' && Number.isFinite(item.size)) : [],
  };
}

export function saveLocalOrderReviewDraft(orderId: string, draft: BookingReview): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const drafts = readDraftMap();
    const oldIds = (drafts[orderId]?.attachments || []).map((item) => item.id);
    drafts[orderId] = {
      rating: Math.max(1, Math.min(5, Number(draft.rating) || 5)), comment: draft.comment.slice(0, 200),
      tags: (draft.tags || []).filter((tag): tag is string => typeof tag === 'string'), createdAt: draft.createdAt,
      attachments: (draft.attachments || []).map(({ id, name, mimeType, size }) => ({ id, name, mimeType, size })),
    };
    window.localStorage.setItem(LOCAL_ORDER_REVIEW_DRAFTS_KEY, JSON.stringify(drafts));
    const keep = new Set((draft.attachments || []).map((item) => item.id));
    void deleteLocalReviewAttachments(oldIds.filter((id) => !keep.has(id))).catch(() => undefined);
    return true;
  } catch { return false; }
}
