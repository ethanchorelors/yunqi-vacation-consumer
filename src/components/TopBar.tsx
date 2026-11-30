import React, { useEffect, useRef } from 'react';
import {
  Bell,
  Compass,
  QrCode,
  Route,
  SlidersHorizontal,
  Sparkles,
  User,
} from 'lucide-react';
import { motion } from 'motion/react';
import { TabId } from '../types/resort';
import { TAP_SPRING_PROPS, triggerHapticFeedback } from '../utils/haptics';
import { APPLE_EASE, APPLE_SPRING_SNAPPY } from '../utils/motionPrimitives';

interface TopBarProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  onOpenQr: () => void;
  onQuickOpenItineraryQr?: () => void;
  onOpenSettings: () => void;
  onOpenNotifications?: () => void;
  unreadNotificationCount?: number;
  activeBookingCount: number;
  powerSavingMode: boolean;
  isDarkMode: boolean;
  isTabBarHidden?: boolean;
}

const NAV_ITEMS: {
  id: TabId;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}[] = [
  { id: 'discover', label: '发现', icon: Compass },
  { id: 'inspiration', label: '灵感', icon: Sparkles },
  { id: 'itinerary', label: '行程', icon: Route },
  { id: 'profile', label: '我的', icon: User },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  onOpenQr,
  onQuickOpenItineraryQr,
  onOpenSettings,
  onOpenNotifications,
  unreadNotificationCount = 0,
  activeBookingCount,
  powerSavingMode,
  isDarkMode,
  isTabBarHidden = false,
}) => {
  const itineraryLongPressTimerRef = useRef<number | null>(null);
  const itineraryPointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const suppressItineraryClickRef = useRef(false);

  const clearItineraryLongPress = () => {
    if (itineraryLongPressTimerRef.current !== null) {
      window.clearTimeout(itineraryLongPressTimerRef.current);
      itineraryLongPressTimerRef.current = null;
    }
    itineraryPointerStartRef.current = null;
  };

  useEffect(() => () => clearItineraryLongPress(), []);

  return (
    <>
      {/* 移动端紧凑顶栏（56px） */}
      <header className="sticky top-0 z-40 pt-[env(safe-area-inset-top,0px)] bg-white/95 dark:bg-[#121c1a]/95 backdrop-blur-md shadow-[0_1px_0_var(--line2)]" style={{ top: 'var(--static-demo-banner-height, 0px)' }}>
        <div className="flex items-center justify-between px-4 sm:px-6 lg:px-8 h-14">
          <motion.button
            type="button"
            {...TAP_SPRING_PROPS}
            onClick={() => onSelectTab('discover')}
            className="text-[17px] font-bold tracking-tight text-[var(--tx)] whitespace-nowrap shrink-0 cursor-pointer min-h-[44px] flex items-center"
          >
            云栖度假
          </motion.button>

          <div className="flex items-center gap-2 shrink-0">
            {onOpenNotifications && (
              <motion.button
                type="button"
                {...TAP_SPRING_PROPS}
                onClick={() => {
                  triggerHapticFeedback('tap');
                  onOpenNotifications();
                }}
                aria-label={
                  unreadNotificationCount > 0
                    ? `打开消息通知中心（${unreadNotificationCount} 条未读）`
                    : '打开消息通知中心'
                }
                title="消息通知中心"
                className="relative w-11 min-h-[44px] rounded-full flex items-center justify-center text-[var(--tx2)] hover:text-[var(--tx)] hover:bg-[var(--pri-xl)] transition-colors cursor-pointer"
              >
                <span className="w-6 h-6 flex items-center justify-center">
                  <Bell className="w-[18px] h-[18px]" strokeWidth={1.5} />
                </span>
                {unreadNotificationCount > 0 && (
                  <motion.span
                    key={unreadNotificationCount}
                    initial={{ scale: 0.72, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={
                      powerSavingMode ? { duration: 0.1 } : APPLE_SPRING_SNAPPY
                    }
                    className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-bold text-white flex items-center justify-center tabular-nums leading-none"
                    style={{ backgroundColor: 'var(--acc)' }}
                  >
                    {unreadNotificationCount > 9 ? '9+' : unreadNotificationCount}
                  </motion.span>
                )}
              </motion.button>
            )}

            <motion.button
              type="button"
              {...TAP_SPRING_PROPS}
              onClick={() => {
                triggerHapticFeedback('tap');
                onOpenSettings();
              }}
              aria-label="打开偏好设置"
              title={
                powerSavingMode
                  ? '偏好设置（已开启智能省电与暗黑主题）'
                  : isDarkMode
                  ? '偏好设置（深色主题中）'
                  : '偏好设置'
              }
              className={`relative w-11 min-h-[44px] rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                powerSavingMode || isDarkMode
                  ? 'text-[var(--pri)] bg-[var(--pri-xl)]'
                  : 'text-[var(--tx2)] hover:text-[var(--tx)] hover:bg-[var(--pri-xl)]'
              }`}
            >
              <span className="w-6 h-6 flex items-center justify-center">
                <SlidersHorizontal className="w-[18px] h-[18px]" strokeWidth={1.5} />
              </span>
              {(powerSavingMode || isDarkMode) && (
                <span
                  aria-hidden="true"
                  className={`absolute top-2 right-2 w-1.5 h-1.5 rounded-full ${
                    powerSavingMode ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
              )}
            </motion.button>

            <motion.button
              type="button"
              {...TAP_SPRING_PROPS}
              onClick={onOpenQr}
              aria-label="出示统一核销码"
              className="inline-flex items-center justify-center gap-1 px-3 h-9 rounded-full text-xs font-semibold bg-[var(--pri-d)] text-white dark:bg-[var(--pri)] dark:text-[#0b0c0e] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <QrCode className="w-[18px] h-[18px] shrink-0" strokeWidth={1.5} />
              <span>核销码</span>
            </motion.button>
          </div>
        </div>
      </header>

      {/* 移动端底部拇指导航栏（56px，滚动时保持可见） */}
      <motion.nav
        aria-label="底部导航"
        aria-hidden={isTabBarHidden || undefined}
        initial={false}
        animate={{
          y: isTabBarHidden ? 72 : 0,
          opacity: isTabBarHidden ? 0 : 1,
        }}
        transition={{
          y: {
            duration: powerSavingMode ? 0.14 : isTabBarHidden ? 0.22 : 0.3,
            ease: APPLE_EASE,
          },
          opacity: {
            duration: powerSavingMode ? 0.12 : isTabBarHidden ? 0.18 : 0.24,
            ease: APPLE_EASE,
          },
        }}
        style={{
          pointerEvents: isTabBarHidden ? 'none' : 'auto',
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        }}
        className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[1280px] z-40 bg-white/95 dark:bg-[#121c1a]/95 backdrop-blur-md shadow-[0_-1px_0_var(--line2)] will-change-transform"
      >
        <div className="grid grid-cols-4 h-14">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const isItineraryTab = item.id === 'itinerary';
            return (
              <motion.button
                key={item.id}
                type="button"
                {...TAP_SPRING_PROPS}
                data-bookmark-target={item.id === 'profile' ? 'true' : undefined}
                title={
                  isItineraryTab && onQuickOpenItineraryQr
                    ? '行程（长按快捷出示待出行核销码）'
                    : undefined
                }
                aria-label={
                  isItineraryTab && onQuickOpenItineraryQr
                    ? '行程，长按快捷出示最近待出行核销码'
                    : item.label
                }
                onPointerDown={
                  isItineraryTab && onQuickOpenItineraryQr
                    ? (e) => {
                        if (e.button !== 0 && e.pointerType === 'mouse') return;
                        itineraryPointerStartRef.current = {
                          x: e.clientX,
                          y: e.clientY,
                        };
                        suppressItineraryClickRef.current = false;
                        itineraryLongPressTimerRef.current = window.setTimeout(
                          () => {
                            itineraryLongPressTimerRef.current = null;
                            suppressItineraryClickRef.current = true;
                            triggerHapticFeedback('verify', !powerSavingMode);
                            onQuickOpenItineraryQr();
                          },
                          440
                        );
                      }
                    : undefined
                }
                onPointerMove={
                  isItineraryTab && onQuickOpenItineraryQr
                    ? (e) => {
                        if (!itineraryPointerStartRef.current) return;
                        const dx = Math.abs(
                          e.clientX - itineraryPointerStartRef.current.x
                        );
                        const dy = Math.abs(
                          e.clientY - itineraryPointerStartRef.current.y
                        );
                        if (dx > 10 || dy > 10) {
                          clearItineraryLongPress();
                        }
                      }
                    : undefined
                }
                onPointerUp={
                  isItineraryTab ? clearItineraryLongPress : undefined
                }
                onPointerCancel={
                  isItineraryTab ? clearItineraryLongPress : undefined
                }
                onPointerLeave={
                  isItineraryTab ? clearItineraryLongPress : undefined
                }
                onClick={() => {
                  if (isItineraryTab && suppressItineraryClickRef.current) {
                    suppressItineraryClickRef.current = false;
                    return;
                  }
                  if (!isActive) {
                    triggerHapticFeedback('tap', !powerSavingMode);
                  }
                  onSelectTab(item.id);
                }}
                className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] transition-colors cursor-pointer select-none ${
                  isActive
                    ? 'font-bold text-[var(--pri-d)] dark:text-[var(--pri)]'
                    : 'font-medium text-[var(--tx3)] hover:text-[var(--tx2)]'
                }`}
              >
                {/* 图标微交互容器 + 图标下方细微动态指示线 */}
                <div className="relative flex flex-col items-center">
                  {isActive && !powerSavingMode && (
                    <motion.span
                      layoutId="mobile-tab-icon-halo"
                      transition={APPLE_SPRING_SNAPPY}
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-x-2 -inset-y-0.5 rounded-full bg-[var(--pri)]/12 dark:bg-[var(--pri)]/16"
                    />
                  )}
                  <motion.span
                    aria-hidden="true"
                    animate={
                      powerSavingMode
                        ? { y: 0, scale: 1 }
                        : isActive
                        ? { y: -1, scale: 1.06 }
                        : { y: 0, scale: 1 }
                    }
                    transition={APPLE_SPRING_SNAPPY}
                    className="relative z-10 w-6 h-6 flex items-center justify-center"
                  >
                    <Icon className="w-[18px] h-[18px]" strokeWidth={1.5} />
                  </motion.span>

                  {/* 图标下方细微动态指示线 */}
                  <div className="h-[3px] flex items-center justify-center w-6">
                    {isActive && (
                      <motion.span
                        layoutId="mobile-tab-indicator"
                        transition={
                          powerSavingMode ? { duration: 0.1 } : APPLE_SPRING_SNAPPY
                        }
                        className="relative flex items-center justify-center w-4 h-[2px] rounded-full overflow-visible"
                      >
                        <motion.span
                          key={activeTab}
                          initial={
                            powerSavingMode
                              ? false
                              : { scaleX: 0.45, opacity: 0.5 }
                          }
                          animate={{ scaleX: [0.45, 1.24, 1], opacity: 1 }}
                          transition={
                            powerSavingMode
                              ? { duration: 0.1 }
                              : { duration: 0.34, ease: [0.22, 1, 0.36, 1] }
                          }
                          className="w-full h-full rounded-full bg-[var(--pri-d)] dark:bg-[var(--pri)] shadow-[0_1px_6px_rgba(16,120,108,0.42)]"
                        />
                      </motion.span>
                    )}
                  </div>
                </div>

                <span className="leading-none">{item.label}</span>

                {item.id === 'itinerary' && activeBookingCount > 0 && (
                  <motion.span
                    key={activeBookingCount}
                    initial={{ scale: 0.72, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={
                      powerSavingMode ? { duration: 0.1 } : APPLE_SPRING_SNAPPY
                    }
                    className="absolute top-1 right-1/2 translate-x-4 text-[10px] font-bold tabular-nums px-1.5 rounded-full text-white leading-tight z-20"
                    style={{ backgroundColor: 'var(--acc)' }}
                  >
                    {activeBookingCount}
                  </motion.span>
                )}
              </motion.button>
            );
          })}
        </div>
      </motion.nav>
    </>
  );
};
