import React, { useMemo, useState } from 'react';
import {
  Bell,
  CheckCheck,
  ChevronRight,
  CreditCard,
  FileText,
  Route,
  Scale,
  TicketPercent,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { APPLE_EASE, APPLE_SPRING_SNAPPY } from '../utils/motionPrimitives';
import { triggerHapticFeedback } from '../utils/haptics';
import { MotionSheet, SegmentedSlidePill } from './MotionPrimitives';
import {
  AppNotification,
  NotificationCategory,
} from '../types/resort';

const EMPTY_NOTIF_ILLUSTRATION =
  '/src/assets/images/empty_notifications_cute_1795686568846.jpg';

interface NotificationCenterModalProps {
  notifications: AppNotification[];
  powerSavingMode?: boolean;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onClearRead: () => void;
  onTriggerAction: (item: AppNotification) => void;
  onClose: () => void;
}

type FilterKey = 'all' | 'trade' | 'itinerary' | 'benefits';

function formatRelativeTime(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return '刚刚';
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 1) return '刚刚';
  if (diffMin < 60) return `${diffMin} 分钟前`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} 小时前`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays} 天前`;
  return iso.slice(5, 10);
}

function getCategoryMeta(cat: NotificationCategory) {
  switch (cat) {
    case 'trade':
      return {
        label: '交易售后',
        icon: CreditCard,
        toneClass:
          'bg-amber-50 text-amber-700 dark:bg-amber-950/45 dark:text-amber-300',
      };
    case 'itinerary':
      return {
        label: '行程动态',
        icon: Route,
        toneClass: 'bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)]',
      };
    case 'coupon':
      return {
        label: '优惠积分',
        icon: TicketPercent,
        toneClass: 'bg-[var(--acc-l)] text-[var(--acc-d)] dark:text-[var(--acc)]',
      };
    case 'invoice':
      return {
        label: '电子发票',
        icon: FileText,
        toneClass:
          'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/45 dark:text-emerald-300',
      };
    default:
      return {
        label: '平台服务',
        icon: Scale,
        toneClass: 'bg-[var(--bg)] text-[var(--tx2)]',
      };
  }
}

export const NotificationCenterModal: React.FC<NotificationCenterModalProps> = ({
  notifications,
  powerSavingMode = false,
  onMarkRead,
  onMarkAllRead,
  onClearRead,
  onTriggerAction,
  onClose,
}) => {
  const [filter, setFilter] = useState<FilterKey>('all');
  const [imgFailed, setImgFailed] = useState(false);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const readCount = useMemo(
    () => notifications.filter((n) => n.read).length,
    [notifications]
  );

  const filteredList = useMemo(() => {
    if (filter === 'all') return notifications;
    if (filter === 'trade') {
      return notifications.filter((n) => n.category === 'trade');
    }
    if (filter === 'itinerary') {
      return notifications.filter(
        (n) => n.category === 'itinerary' || n.category === 'system'
      );
    }
    return notifications.filter(
      (n) => n.category === 'coupon' || n.category === 'invoice'
    );
  }, [notifications, filter]);

  return (
    <MotionSheet
      onClose={onClose}
      ariaLabel="消息通知中心"
      powerSavingMode={powerSavingMode}
      sheetClassName="bg-[var(--bg)] text-[var(--tx)] w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] max-h-[86vh] rounded-t-3xl overflow-hidden flex flex-col shadow-2xl border-t border-[var(--line)]"
    >

        <div className="px-4 py-3 bg-[var(--card)] border-b border-[var(--line)] flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Bell className="w-4 h-4 text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0" />
              <h2 className="text-base font-extrabold text-[var(--tx)] truncate">
                消息通知中心
              </h2>
              {unreadCount > 0 && (
                <span className="text-[11px] font-extrabold text-[var(--acc)] tabular-nums shrink-0">
                  · {unreadCount} 条未读
                </span>
              )}
            </div>
            <p className="text-[11px] text-[var(--tx2)] mt-0.5 truncate">
              支付锁定、退款仲裁、行程改期、券到期与开票动态
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭消息通知中心"
            className="w-9 h-9 rounded-full bg-[var(--bg)] border border-[var(--line)] flex items-center justify-center text-[var(--tx2)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 分类筛选与批量操作 */}
        <div className="px-4 pt-3 pb-2 space-y-2 shrink-0">
          <div
            role="tablist"
            aria-label="消息分类"
            className="flex items-center gap-1 p-1 rounded-2xl bg-[var(--card)] border border-[var(--line)]"
          >
            {(
              [
                { key: 'all', label: '全部' },
                { key: 'trade', label: '交易售后' },
                { key: 'itinerary', label: '行程动态' },
                { key: 'benefits', label: '券与开票' },
              ] as Array<{ key: FilterKey; label: string }>
            ).map((tab) => {
              const active = filter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(tab.key)}
                  className={`relative flex-1 min-h-[34px] px-2 py-1 rounded-xl text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'text-white'
                      : 'text-[var(--tx2)] hover:text-[var(--tx)]'
                  }`}
                >
                  {active && (
                    <SegmentedSlidePill layoutId="notif-center-filter" />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {notifications.length > 0 && (
            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => {
                  triggerHapticFeedback('tap', !powerSavingMode);
                  onMarkAllRead();
                }}
                disabled={unreadCount === 0}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                  unreadCount > 0
                    ? 'bg-[var(--card)] border-[var(--pri)]/35 text-[var(--pri-d)] dark:text-[var(--pri)] hover:bg-[var(--pri-xl)]/55 cursor-pointer'
                    : 'bg-[var(--bg)] border-[var(--line2)] text-[var(--tx3)] opacity-60 cursor-not-allowed'
                }`}
              >
                <CheckCheck className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {unreadCount > 0 ? `全部标为已读 (${unreadCount})` : '已全部阅读'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  triggerHapticFeedback('save', !powerSavingMode);
                  onClearRead();
                }}
                disabled={readCount === 0}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                  readCount > 0
                    ? 'bg-rose-50/90 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 hover:bg-rose-100/80 dark:hover:bg-rose-950/65 cursor-pointer'
                    : 'bg-[var(--bg)] border-[var(--line2)] text-[var(--tx3)] opacity-60 cursor-not-allowed'
                }`}
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {readCount > 0
                    ? `一键清理已读消息 (${readCount})`
                    : '一键清理已读消息'}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* 消息列表 */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-5 space-y-2.5">
          {filteredList.length === 0 ? (
            <motion.div
              initial={powerSavingMode ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: APPLE_EASE }}
              className="bg-[var(--card)] border border-[var(--line)] rounded-2xl px-6 py-7 text-center space-y-3"
            >
              <div className="w-40 h-40 mx-auto rounded-2xl overflow-hidden bg-[#FAF8F4] dark:bg-slate-800/60 border border-[var(--line2)] flex items-center justify-center">
                {!imgFailed ? (
                  <img
                    src={EMPTY_NOTIF_ILLUSTRATION}
                    alt="小云朵戴草帽悠闲休息的可爱占位插画，当前暂无待办通知"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <svg
                    viewBox="0 0 120 120"
                    className="w-28 h-28"
                    aria-hidden="true"
                  >
                    <circle cx="60" cy="60" r="46" fill="#E6F4F1" />
                    <path
                      d="M36 73c-6 0-11-4.5-11-10.2 0-5.2 3.9-9.5 9-10.1C36.1 44.3 43.7 38 53 38c9.8 0 18 6.9 19.7 16.1 5.2.8 9.3 5.3 9.3 10.7 0 4.6-3.7 8.2-8.4 8.2H36Z"
                      fill="#FFFFFF"
                      stroke="#2A6F68"
                      strokeWidth="2.5"
                      strokeLinejoin="round"
                    />
                    <circle cx="48" cy="58" r="2.2" fill="#2A6F68" />
                    <circle cx="62" cy="58" r="2.2" fill="#2A6F68" />
                    <path
                      d="M52 62.5c1.8 1.8 4.2 1.8 6 0"
                      fill="none"
                      stroke="#2A6F68"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                    <circle cx="43.5" cy="61" r="2.6" fill="#F4A28C" opacity="0.7" />
                    <circle cx="66.5" cy="61" r="2.6" fill="#F4A28C" opacity="0.7" />
                    <path
                      d="M78 36l14 4-9 10-5-14Z"
                      fill="#F4A28C"
                      stroke="#2A6F68"
                      strokeWidth="2"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </div>

              <div className="space-y-1">
                <div className="text-sm font-extrabold text-[var(--tx)]">
                  暂无待办通知
                </div>
                <p className="text-[11.5px] text-[var(--tx2)] leading-relaxed max-w-[260px] mx-auto">
                  {notifications.length === 0
                    ? '所有消息都已打理妥当，订单支付、改期核销与开票动态会第一时间送达这里'
                    : '当前分类下没有需要处理的通知，可以安心去享受度假时光'}
                </p>
              </div>

              {notifications.length > 0 && filter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setFilter('all')}
                  className="min-h-[38px] px-4 py-1.5 rounded-full bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)] text-[11px] font-extrabold cursor-pointer hover:brightness-95 transition-all"
                >
                  查看全部通知
                </button>
              )}
            </motion.div>
          ) : (
            <AnimatePresence initial={false}>
              {filteredList.map((item) => {
                const meta = getCategoryMeta(item.category);
                const Icon = meta.icon;
                return (
                  <motion.article
                    key={item.id}
                    layout={!powerSavingMode ? 'position' : false}
                    initial={powerSavingMode ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={
                      powerSavingMode
                        ? { opacity: 0, transition: { duration: 0.1 } }
                        : {
                            opacity: 0,
                            scale: 0.97,
                            transition: { duration: 0.16, ease: APPLE_EASE },
                          }
                    }
                    transition={APPLE_SPRING_SNAPPY}
                    onClick={() => {
                      if (!item.read) onMarkRead(item.id);
                    }}
                    className={`rounded-2xl border p-3.5 space-y-2 transition-colors cursor-pointer ${
                      item.read
                        ? 'bg-[var(--card)] border-[var(--line)] opacity-85'
                        : 'bg-[var(--card)] border-[var(--pri)]/45 shadow-2xs'
                    }`}
                  >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${meta.toneClass}`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5 text-[10.5px] text-[var(--tx3)] tabular-nums">
                          <span className="font-bold text-[var(--tx2)]">
                            {meta.label}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{formatRelativeTime(item.createdAt)}</span>
                          {!item.read && (
                            <span className="text-[var(--acc)] font-extrabold">
                              · 未读
                            </span>
                          )}
                        </div>
                        <h3 className="text-xs font-extrabold text-[var(--tx)] leading-snug">
                          {item.title}
                        </h3>
                      </div>
                    </div>
                  </div>

                  <p className="text-[11px] text-[var(--tx2)] leading-relaxed pl-[42px]">
                    {item.message}
                  </p>

                  {item.actionType && item.actionLabel && (
                    <div className="pl-[42px] pt-0.5 flex items-center justify-end">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!item.read) onMarkRead(item.id);
                          onTriggerAction(item);
                        }}
                        className="inline-flex items-center gap-0.5 text-[11px] font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)] hover:underline cursor-pointer min-h-[32px]"
                      >
                        <span>{item.actionLabel}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                  </motion.article>
                );
              })}
            </AnimatePresence>
          )}
        </div>
    </MotionSheet>
  );
};
