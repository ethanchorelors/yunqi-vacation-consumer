import React from 'react';
import { Sparkles } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { TabId, ThemeKey } from '../types/resort';
import { APPLE_EASE } from '../utils/motionPrimitives';

export type GlobalSkeletonVariant = 'booking' | 'ai-plan' | 'general';

interface ContentSkeletonProps {
  activeTab: TabId;
}

export const ContentSkeleton: React.FC<ContentSkeletonProps> = ({
  activeTab,
}) => {
  if (activeTab === 'itinerary') {
    return (
      <div className="w-full min-w-0 py-4 space-y-5" aria-busy="true" aria-label="行程加载中">
        <div className="flex items-end justify-between">
          <div className="space-y-1.5">
            <div className="h-5 w-24 rounded-md theme-skeleton-strong" />
            <div className="h-3 w-44 rounded theme-skeleton" />
          </div>
          <div className="h-7 w-20 rounded-full theme-skeleton" />
        </div>

        <div
          data-theme="ocean"
          className="bg-[var(--card)] border border-[var(--line)] rounded-3xl overflow-hidden"
        >
          <div className="p-4 space-y-3 bg-[var(--pri-xl)]">
            <div className="flex justify-between">
              <div className="h-3 w-16 rounded theme-skeleton-strong" />
              <div className="h-3 w-24 rounded theme-skeleton-strong" />
            </div>
            <div className="h-6 w-44 rounded-lg theme-skeleton-strong" />
            <div className="flex gap-3">
              <div className="h-3 w-20 rounded theme-skeleton-strong" />
              <div className="h-3 w-16 rounded theme-skeleton-strong" />
            </div>
            <div className="h-10 w-full rounded-xl theme-skeleton-strong" />
          </div>

          <div className="p-4 space-y-3.5">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="flex items-center justify-between gap-3 py-1">
                <div className="flex items-start gap-2.5 flex-1">
                  <div className="w-5 h-5 rounded-full theme-skeleton shrink-0" />
                  <div className="space-y-1.5 flex-1">
                    <div className="h-2.5 w-32 rounded theme-skeleton" />
                    <div className="h-3.5 w-44 rounded theme-skeleton-strong" />
                    <div className="h-2.5 w-36 rounded theme-skeleton" />
                  </div>
                </div>
                <div className="h-6 w-14 rounded-lg theme-skeleton shrink-0" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === 'inspiration') {
    return (
      <div className="w-full min-w-0 py-4 space-y-5" aria-busy="true" aria-label="灵感加载中">
        <div className="h-44 rounded-3xl border border-[var(--line)] bg-[var(--card)] overflow-hidden">
          <div className="h-28 theme-skeleton-strong" />
          <div className="p-3 flex items-center justify-between">
            <div className="h-3.5 w-44 rounded theme-skeleton" />
            <div className="h-7 w-20 rounded-full theme-skeleton-strong" />
          </div>
        </div>

        <div className="h-11 rounded-full bg-[var(--card)] border border-[var(--line)] px-4 flex items-center justify-between">
          <div className="h-3.5 w-40 rounded theme-skeleton" />
          <div className="h-7 w-16 rounded-full theme-skeleton-strong" />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="bg-[var(--card)] border border-[var(--line)] rounded-2xl overflow-hidden"
            >
              <div className="h-32 theme-skeleton-strong" />
              <div className="p-2.5 space-y-1.5">
                <div className="h-3.5 w-full rounded theme-skeleton" />
                <div className="h-3 w-2/3 rounded theme-skeleton" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (activeTab === 'profile') {
    return (
      <div className="w-full min-w-0 py-4 space-y-5" aria-busy="true" aria-label="个人中心加载中">
        <div className="bg-[var(--card)] border border-[var(--line)] rounded-3xl p-4 space-y-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl theme-skeleton-strong shrink-0" />
            <div className="space-y-1.5 flex-1">
              <div className="h-4 w-32 rounded theme-skeleton-strong" />
              <div className="h-3 w-44 rounded theme-skeleton" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="h-10 rounded-xl theme-skeleton" />
            <div className="h-10 rounded-xl theme-skeleton" />
          </div>
        </div>

        <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-4 space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-1.5">
              <div className="h-3.5 w-32 rounded theme-skeleton-strong" />
              <div className="h-3 w-full rounded theme-skeleton" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 默认：发现首页骨架屏
  return (
    <div className="w-full min-w-0 space-y-6 pb-6 pt-3" aria-busy="true" aria-label="发现首页加载中">
      {/* 聚合搜索与趋势模块骨架 */}
      <div className="rounded-3xl bg-[var(--card)] border border-[var(--line)] p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="h-4 w-32 rounded theme-skeleton-strong" />
          <div className="h-3.5 w-16 rounded theme-skeleton" />
        </div>
        <div className="h-[44px] w-full rounded-2xl bg-[var(--bg)] border border-[var(--line)] px-3 flex items-center justify-between">
          <div className="h-3.5 w-44 rounded theme-skeleton" />
          <div className="w-8 h-8 rounded-xl theme-skeleton-strong" />
        </div>
        <div className="flex gap-1.5 overflow-hidden">
          <div className="h-6 w-20 rounded-xl theme-skeleton shrink-0" />
          <div className="h-6 w-24 rounded-xl theme-skeleton shrink-0" />
          <div className="h-6 w-20 rounded-xl theme-skeleton shrink-0" />
        </div>
      </div>

      {/* 主推轮播骨架 */}
      <div className="space-y-2.5">
        <div className="flex items-end justify-between">
          <div className="space-y-1.5">
            <div className="h-5 w-24 rounded-md theme-skeleton-strong" />
            <div className="h-2.5 w-40 rounded theme-skeleton" />
          </div>
          <div className="flex gap-1">
            <div className="w-8 h-8 rounded-full theme-skeleton" />
            <div className="w-8 h-8 rounded-full theme-skeleton" />
          </div>
        </div>

        <div
          data-theme="ocean"
          className="h-[306px] rounded-3xl border border-[var(--line)] overflow-hidden relative bg-[var(--card)]"
        >
          <div className="w-full h-full theme-skeleton p-4 flex flex-col justify-between">
            <div className="flex justify-between">
              <div className="h-6 w-20 rounded-full theme-skeleton-strong" />
              <div className="h-6 w-24 rounded-full theme-skeleton-strong" />
            </div>
            <div className="space-y-2.5">
              <div className="h-6 w-48 rounded-lg theme-skeleton-strong" />
              <div className="h-6 w-36 rounded-lg theme-skeleton-strong" />
              <div className="h-3 w-56 rounded theme-skeleton-strong" />
              <div className="pt-1 flex items-center justify-between">
                <div className="h-10 w-36 rounded-full theme-skeleton-strong" />
                <div className="h-2 w-12 rounded-full theme-skeleton-strong" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 本期封面骨架 */}
      <div className="space-y-2.5">
        <div className="flex items-end justify-between">
          <div className="space-y-1.5">
            <div className="h-5 w-24 rounded-md theme-skeleton-strong" />
            <div className="h-2.5 w-36 rounded theme-skeleton" />
          </div>
          <div className="h-3.5 w-14 rounded theme-skeleton" />
        </div>

        <div
          data-theme="heritage"
          className="bg-[var(--card)] rounded-3xl overflow-hidden border border-[var(--line)]"
        >
          <div className="h-36 theme-skeleton-strong" />
          <div className="p-4 space-y-2.5">
            <div className="h-3 w-32 rounded theme-skeleton" />
            <div className="h-5 w-44 rounded theme-skeleton-strong" />
            <div className="h-3 w-full rounded theme-skeleton" />
            <div className="h-3 w-4/5 rounded theme-skeleton" />
            <div className="pt-2 flex items-center justify-between">
              <div className="h-7 w-24 rounded theme-skeleton-strong" />
              <div className="h-9 w-24 rounded-full theme-skeleton-strong" />
            </div>
          </div>
        </div>
      </div>

      {/* 专题横滑卡片骨架 */}
      <div className="space-y-3 pt-2 border-t border-[var(--line)]">
        <div className="space-y-1.5">
          <div className="h-4 w-32 rounded theme-skeleton-strong" />
          <div className="h-2.5 w-48 rounded theme-skeleton" />
        </div>
        <div className="w-full min-w-0 flex gap-2.5 overflow-hidden">
          {(['ocean', 'forest', 'city'] as ThemeKey[]).map((th) => (
            <div
              key={th}
              data-theme={th}
              className="w-[216px] shrink-0 bg-[var(--card)] rounded-2xl overflow-hidden border border-[var(--line)]"
            >
              <div className="h-32 theme-skeleton-strong" />
              <div className="p-3.5 space-y-2">
                <div className="h-2.5 w-24 rounded theme-skeleton" />
                <div className="h-4 w-32 rounded theme-skeleton-strong" />
                <div className="h-2.5 w-full rounded theme-skeleton" />
                <div className="pt-2 flex justify-between">
                  <div className="h-4 w-16 rounded theme-skeleton-strong" />
                  <div className="h-3 w-14 rounded theme-skeleton" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const AiPlanSkeleton: React.FC<{ message?: string }> = ({
  message = '正在结合您的浏览足迹与目的地偏好生成规划建议...',
}) => (
  <div className="space-y-3 py-1" aria-busy="true" aria-live="polite">
    <div className="flex items-center gap-2 text-xs font-bold text-[var(--pri-d)] dark:text-[var(--pri)]">
      <Sparkles className="w-3.5 h-3.5 shrink-0 text-[var(--acc)]" />
      <span>{message}</span>
    </div>
    <div className="rounded-2xl border border-[var(--line)] bg-[var(--card)] overflow-hidden">
      <div className="h-24 theme-skeleton-strong" />
      <div className="p-3 space-y-2">
        <div className="h-3.5 w-36 rounded theme-skeleton-strong" />
        <div className="h-3 w-full rounded theme-skeleton" />
      </div>
    </div>
    {[0, 1, 2].map((idx) => (
      <div
        key={idx}
        className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-3.5 space-y-2"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="h-4 w-16 rounded-md theme-skeleton-strong" />
          <div className="h-3 w-28 rounded theme-skeleton" />
        </div>
        <div className="h-3 w-full rounded theme-skeleton" />
        <div className="h-3 w-4/5 rounded theme-skeleton" />
      </div>
    ))}
  </div>
);

interface GlobalSkeletonOverlayProps {
  visible: boolean;
  variant: GlobalSkeletonVariant;
  label?: string;
}

export const GlobalSkeletonOverlay: React.FC<GlobalSkeletonOverlayProps> = ({
  visible,
  variant,
  label,
}) => {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key={`global-skeleton-${variant}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: APPLE_EASE }}
          role="status"
          aria-live="polite"
          aria-busy="true"
          className="fixed inset-y-0 left-1/2 -translate-x-1/2 w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] z-[60] bg-[var(--bg)]/96 backdrop-blur-xs px-4 sm:px-6 lg:px-8 pt-[64px] pb-20 overflow-y-auto"
        >
          {label && (
            <div className="mb-3 flex items-center gap-2 text-xs font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)]">
              <Sparkles className="w-3.5 h-3.5 shrink-0 text-[var(--acc)]" />
              <span>{label}</span>
            </div>
          )}

          {variant === 'ai-plan' ? (
            <AiPlanSkeleton message={label} />
          ) : variant === 'booking' ? (
            <ContentSkeleton activeTab="itinerary" />
          ) : (
            <ContentSkeleton activeTab="discover" />
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
