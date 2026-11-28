import React from 'react';
import { motion } from 'motion/react';
import type { ButlerReactionKind } from '../data/butlerReactionConfig';
import { APPLE_EASE } from '../utils/motionPrimitives';

export interface ButlerReactionFaceSvgProps {
  reactionId: ButlerReactionKind;
  accentColor: string;
  breathDuration?: number;
  powerSavingMode?: boolean;
  className?: string;
  showAntenna?: boolean;
  /** 可选头部轮廓底色模式：bubble 用于气泡内小头像，header 用于顶栏白底机器人 */
  variant?: 'bubble' | 'header';
}

/**
 * ButlerReactionConfig 统一 SVG 表情动效库：
 * 覆盖 7 组高表现力拟人情绪动态：
 * - pouty (小脾气)
 * - singing (欢乐轻哼)
 * - dizzy (晕头转向)
 * - tickle (咯咯直笑)
 * - supercharge (满电超能)
 * - surprise (惊喜发现 — 闪烁星芒圆眼 + 惊叹礼花 + 惊喜圆嘴)
 * - playful (调皮眨眼 — 单眼 Wink + 俏皮吐舌 + 灵动歪头)
 */
export const ButlerReactionFaceSvg: React.FC<ButlerReactionFaceSvgProps> = ({
  reactionId,
  accentColor,
  breathDuration = 2.6,
  powerSavingMode = false,
  className = 'w-5 h-5',
  showAntenna = true,
  variant = 'bubble',
}) => {
  const isHeader = variant === 'header';

  const groupAnimate =
    powerSavingMode || isHeader
      ? undefined
      : reactionId === 'playful'
      ? { rotate: [-3.5, 4, -2, 0] }
      : reactionId === 'surprise'
      ? { y: [0, -0.75, 0], scale: [1, 1.05, 1] }
      : reactionId === 'pouty'
      ? { x: [-0.45, 0.45, -0.35, 0.35, 0] }
      : undefined;

  return (
    <motion.svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
      animate={groupAnimate}
      transition={{
        duration: reactionId === 'pouty' ? 1.4 : 2.1,
        repeat: Infinity,
        ease: 'easeInOut',
      }}
      style={{ transformOrigin: '12px 13px' }}
    >
      {/* 顶部天线感知点 */}
      {showAntenna && (
        <>
          <line
            x1="12"
            y1="2.2"
            x2="12"
            y2="4.9"
            stroke="currentColor"
            strokeWidth="1.45"
            strokeLinecap="round"
          />
          <motion.circle
            cx="12"
            cy="2.0"
            r="1.3"
            fill={isHeader ? '#ffffff' : accentColor}
            animate={
              powerSavingMode
                ? undefined
                : { scale: [0.9, 1.28, 0.9], opacity: [0.78, 1, 0.78] }
            }
            transition={{
              duration: breathDuration,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          />
        </>
      )}

      {/* 圆润 AI 头部外框 */}
      <rect
        x="3.5"
        y="5.2"
        width="17"
        height="14.6"
        rx="5.2"
        stroke="currentColor"
        strokeWidth="1.55"
        fill="currentColor"
        fillOpacity={isHeader ? '0.14' : '0.06'}
      />

      {/* 1. 惊喜 (surprise)：闪耀星芒扩瞳大眼 + 高扬惊叹眉 + 欢欣圆口 + 四角惊喜礼花 */}
      {reactionId === 'surprise' && (
        <>
          {/* 高扬眉毛 */}
          <motion.path
            d="M6.7 8.4c.8-.7 2.2-.7 3 0"
            stroke="currentColor"
            strokeWidth="1.25"
            strokeLinecap="round"
            animate={powerSavingMode ? undefined : { y: [0, -0.7, 0] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.path
            d="M14.3 8.4c.8-.7 2.2-.7 3 0"
            stroke="currentColor"
            strokeWidth="1.25"
            strokeLinecap="round"
            animate={powerSavingMode ? undefined : { y: [0, -0.7, 0] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
          />
          {/* 左眼星芒大眼 */}
          <motion.g
            animate={
              powerSavingMode ? undefined : { scale: [0.92, 1.15, 0.95, 1.12, 0.92] }
            }
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '8.4px 11.2px' }}
          >
            <circle cx="8.4" cy="11.2" r="1.7" fill="currentColor" />
            <path
              d="M8.4 9.9l.35.95.95.35-.95.35-.35.95-.35-.95-.95-.35.95-.35z"
              fill={isHeader ? '#fef08a' : '#ffffff'}
            />
          </motion.g>
          {/* 右眼星芒大眼 */}
          <motion.g
            animate={
              powerSavingMode ? undefined : { scale: [1.05, 0.9, 1.16, 0.94, 1.05] }
            }
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '15.6px 11.2px' }}
          >
            <circle cx="15.6" cy="11.2" r="1.7" fill="currentColor" />
            <path
              d="M15.6 9.9l.35.95.95.35-.95.35-.35.95-.35-.95-.95-.35.95-.35z"
              fill={isHeader ? '#fef08a' : '#ffffff'}
            />
          </motion.g>
          {/* 惊喜微张笑口 */}
          <motion.ellipse
            cx="12"
            cy="15.3"
            rx="1.65"
            ry="1.35"
            stroke="currentColor"
            strokeWidth="1.45"
            fill={isHeader ? '#fde047' : accentColor}
            fillOpacity="0.28"
            animate={powerSavingMode ? undefined : { scaleY: [0.9, 1.18, 0.9] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '12px 15.3px' }}
          />
          {/* 外圈惊喜放射闪烁星点 */}
          <motion.path
            d="M19.3 3.2l.4.95.95.4-.95.4-.4.95-.4-.95-.95-.4.95-.4z"
            fill={isHeader ? '#fef08a' : accentColor}
            animate={
              powerSavingMode
                ? undefined
                : { scale: [0.75, 1.3, 0.75], opacity: [0.55, 1, 0.55] }
            }
            transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '19.3px 4.55px' }}
          />
          <motion.circle
            cx="4.3"
            cy="3.9"
            r="0.95"
            fill={isHeader ? '#fbcfe8' : '#ec4899'}
            animate={
              powerSavingMode
                ? undefined
                : { scale: [0.7, 1.25, 0.7], opacity: [0.5, 1, 0.5] }
            }
            transition={{ duration: 1.6, delay: 0.28, repeat: Infinity, ease: 'easeInOut' }}
          />
        </>
      )}

      {/* 2. 调皮 (playful)：单眼 Wink + 俏皮弧笑 + 吐舌头 + 歪头星芒 */}
      {reactionId === 'playful' && (
        <>
          {/* 左眼：挑眉亮眸 */}
          <path
            d="M6.9 9.0c.65-.45 1.7-.45 2.4 0"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.85"
          />
          <circle cx="8.3" cy="11.3" r="1.4" fill="currentColor" />
          <circle cx="8.75" cy="10.85" r="0.45" fill="#ffffff" />

          {/* 右眼：俏皮 Wink 挤眼 */}
          <motion.path
            d="M14.1 10.3l2.3 1.05-2.3 1.05"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
            animate={powerSavingMode ? undefined : { scaleY: [1, 0.78, 1] }}
            transition={{ duration: 2.0, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '15.2px 11.35px' }}
          />

          {/* 腮红 */}
          <circle
            cx="6.3"
            cy="13.5"
            r="0.85"
            fill={isHeader ? '#fbcfe8' : accentColor}
            opacity="0.6"
          />
          <circle
            cx="17.6"
            cy="13.5"
            r="0.85"
            fill={isHeader ? '#fbcfe8' : accentColor}
            opacity="0.6"
          />

          {/* 调皮弧笑 + 吐出的粉色小舌头 */}
          <path
            d="M9.0 14.1c1.1 1.35 4.9 1.35 6.0 0"
            stroke="currentColor"
            strokeWidth="1.55"
            strokeLinecap="round"
          />
          <motion.path
            d="M12.6 15.05c.1 1.45 1.85 1.55 2.05.05"
            fill="#fb7185"
            stroke="currentColor"
            strokeWidth="0.85"
            strokeLinecap="round"
            animate={powerSavingMode ? undefined : { y: [0, 0.45, 0], rotate: [0, 5, 0] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '13.6px 15px' }}
          />

          {/* 灵动星芒 */}
          <motion.path
            d="M19.4 4.1l.35.85.85.35-.85.35-.35.85-.35-.85-.85-.35.85-.35z"
            fill={isHeader ? '#f5d0fe' : accentColor}
            animate={
              powerSavingMode
                ? undefined
                : { rotate: [0, 25, 0], opacity: [0.55, 1, 0.55] }
            }
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '19.4px 5.3px' }}
          />
        </>
      )}

      {/* 3. 小脾气 (pouty)：皱眉 > < 眼 + 鼓腮红晕 + 嘟嘴波浪 */}
      {reactionId === 'pouty' && (
        <>
          <path
            d="M7.2 10.2l2.3 1.15-2.3 1.15"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M16.8 10.2l-2.3 1.15 2.3 1.15"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <motion.circle
            cx="6.4"
            cy="13.8"
            r="1.15"
            fill={isHeader ? '#fecdd3' : accentColor}
            animate={powerSavingMode ? undefined : { opacity: [0.45, 0.85, 0.45] }}
            transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.circle
            cx="17.6"
            cy="13.8"
            r="1.15"
            fill={isHeader ? '#fecdd3' : accentColor}
            animate={powerSavingMode ? undefined : { opacity: [0.45, 0.85, 0.45] }}
            transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
          />
          <path
            d="M9.6 15.6c.75-.7 1.65-.7 2.4 0 .75-.7 1.65-.7 2.4 0"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          {/* 气鼓鼓小蒸汽标 */}
          <motion.path
            d="M18.1 3.7c.9.35 1.55 1.05 1.9 1.95"
            stroke={isHeader ? '#fecdd3' : accentColor}
            strokeWidth="1.35"
            strokeLinecap="round"
            animate={powerSavingMode ? undefined : { opacity: [0.25, 0.95, 0.25] }}
            transition={{ duration: 1.3, repeat: Infinity, ease: 'easeInOut' }}
          />
        </>
      )}

      {/* 4. 欢乐轻哼 (singing)：柔和笑眼 + 律动哼唱圆口 + 音符 */}
      {reactionId === 'singing' && (
        <>
          <path
            d="M7.2 11.5c.5-.9 1.7-.9 2.2 0"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
          />
          <path
            d="M14.6 11.5c.5-.9 1.7-.9 2.2 0"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
          />
          <circle
            cx="6.7"
            cy="13.5"
            r="0.85"
            fill={isHeader ? '#99f6e4' : accentColor}
            opacity="0.58"
          />
          <circle
            cx="17.3"
            cy="13.5"
            r="0.85"
            fill={isHeader ? '#99f6e4' : accentColor}
            opacity="0.58"
          />
          <motion.ellipse
            cx="12"
            cy="15.0"
            rx="1.35"
            ry="1.05"
            stroke="currentColor"
            strokeWidth="1.45"
            animate={powerSavingMode ? undefined : { scaleY: [0.75, 1.25, 0.75] }}
            transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '12px 15px' }}
          />
          <motion.path
            d="M19.3 6.2V3.3l1.7-.4v2.1"
            stroke={isHeader ? '#ccfbf1' : accentColor}
            strokeWidth="1.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            animate={powerSavingMode ? undefined : { y: [0.5, -0.7, 0.5], opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 1.7, repeat: Infinity, ease: 'easeInOut' }}
          />
        </>
      )}

      {/* 5. 晕头转向 / 深度推演 (dizzy)：回旋星圈眼 + 波浪思考嘴 + 思考点 */}
      {reactionId === 'dizzy' && (
        <>
          <motion.g
            animate={powerSavingMode ? undefined : { rotate: 360 }}
            transition={{ duration: 2.8, repeat: Infinity, ease: 'linear' }}
            style={{ transformOrigin: '8.5px 11.1px' }}
          >
            <circle cx="8.5" cy="11.1" r="1.65" stroke="currentColor" strokeWidth="1.3" strokeDasharray="6 2.5" />
            <circle cx="8.5" cy="11.1" r="0.55" fill="currentColor" />
          </motion.g>
          <motion.g
            animate={powerSavingMode ? undefined : { rotate: -360 }}
            transition={{ duration: 2.8, repeat: Infinity, ease: 'linear' }}
            style={{ transformOrigin: '15.5px 11.1px' }}
          >
            <circle cx="15.5" cy="11.1" r="1.65" stroke="currentColor" strokeWidth="1.3" strokeDasharray="6 2.5" />
            <circle cx="15.5" cy="11.1" r="0.55" fill="currentColor" />
          </motion.g>
          <path
            d="M9.4 15.2c.8-.5 1.8.5 2.6 0 .8-.5 1.8.5 2.6 0"
            stroke="currentColor"
            strokeWidth="1.45"
            strokeLinecap="round"
          />
          <motion.circle
            cx="19.6"
            cy="3.4"
            r="0.95"
            fill={isHeader ? '#ddd6fe' : accentColor}
            animate={powerSavingMode ? undefined : { opacity: [0.35, 1, 0.35], y: [0.3, -0.5, 0.3] }}
            transition={{ duration: 1.9, repeat: Infinity, ease: 'easeInOut' }}
          />
        </>
      )}

      {/* 6. 咯咯直笑 (tickle)：弯月欢笑眼 + 灿烂大笑 + 红晕 */}
      {reactionId === 'tickle' && (
        <motion.g
          animate={powerSavingMode ? undefined : { y: [0, -0.5, 0] }}
          transition={{ duration: 1.7, repeat: Infinity, ease: 'easeInOut' }}
        >
          <path
            d="M7.0 11.6c.55-1.15 1.95-1.15 2.5 0"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <path
            d="M14.5 11.6c.55-1.15 1.95-1.15 2.5 0"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <motion.circle
            cx="6.5"
            cy="13.6"
            r="1.0"
            fill={isHeader ? '#fbcfe8' : accentColor}
            animate={powerSavingMode ? undefined : { opacity: [0.45, 0.85, 0.45] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.circle
            cx="17.5"
            cy="13.6"
            r="1.0"
            fill={isHeader ? '#fbcfe8' : accentColor}
            animate={powerSavingMode ? undefined : { opacity: [0.45, 0.85, 0.45] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
          />
          <path
            d="M8.8 14.1c.9 1.65 5.5 1.65 6.4 0Z"
            stroke="currentColor"
            strokeWidth="1.45"
            fill={isHeader ? '#fbcfe8' : accentColor}
            fillOpacity="0.24"
            strokeLinejoin="round"
          />
        </motion.g>
      )}

      {/* 7. 满电超能 (supercharge)：智控护目镜框 + 笃定能量眼 + 闪电微标 */}
      {reactionId === 'supercharge' && (
        <>
          <rect
            x="6.1"
            y="9.3"
            width="4.9"
            height="3.8"
            rx="1.5"
            stroke={isHeader ? '#a7f3d0' : accentColor}
            strokeWidth="1.15"
            fill={isHeader ? '#a7f3d0' : accentColor}
            fillOpacity="0.16"
          />
          <rect
            x="13.0"
            y="9.3"
            width="4.9"
            height="3.8"
            rx="1.5"
            stroke={isHeader ? '#a7f3d0' : accentColor}
            strokeWidth="1.15"
            fill={isHeader ? '#a7f3d0' : accentColor}
            fillOpacity="0.16"
          />
          <line
            x1="11.0"
            y1="11.0"
            x2="13.0"
            y2="11.0"
            stroke={isHeader ? '#a7f3d0' : accentColor}
            strokeWidth="1.15"
          />
          <rect x="7.8" y="10.2" width="1.6" height="2.0" rx="0.8" fill="currentColor" />
          <rect x="14.6" y="10.2" width="1.6" height="2.0" rx="0.8" fill="currentColor" />
          <path
            d="M9.6 15.1c.7.65 4.1.65 4.8 0"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <motion.path
            d="M19.5 2.4l-1.1 1.8h1.1l-.9 1.7"
            stroke={isHeader ? '#6ee7b7' : accentColor}
            strokeWidth="1.25"
            strokeLinecap="round"
            strokeLinejoin="round"
            animate={powerSavingMode ? undefined : { opacity: [0.45, 1, 0.45] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
          />
        </>
      )}
    </motion.svg>
  );
};

/**
 * 头像/悬浮按钮周边的 SVG 动效粒子群（与 ButlerReactionConfig.id 1:1 映射）
 */
export const ButlerReactionOverlayParticles: React.FC<{
  reactionId: ButlerReactionKind;
  powerSavingMode?: boolean;
  compact?: boolean;
}> = ({ reactionId, powerSavingMode = false, compact = false }) => {
  if (powerSavingMode) return null;

  if (reactionId === 'surprise') {
    const bursts = compact
      ? [
          { x: -12, y: -15, delay: 0, color: '#f59e0b', scale: 0.9 },
          { x: 13, y: -17, delay: 0.14, color: '#ec4899', scale: 1.0 },
          { x: 0, y: -21, delay: 0.28, color: '#fde047', scale: 0.85 },
        ]
      : [
          { x: -18, y: -28, delay: 0, color: '#f59e0b', scale: 1.05 },
          { x: 18, y: -34, delay: 0.14, color: '#ec4899', scale: 1.15 },
          { x: 0, y: -42, delay: 0.28, color: '#fde047', scale: 0.95 },
        ];
    return (
      <>
        {bursts.map((b, idx) => (
          <motion.svg
            key={`surprise-svg-${idx}`}
            viewBox="0 0 16 16"
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.35, x: 0, y: 0, rotate: -15 }}
            animate={{
              opacity: [0, 1, 1, 0],
              scale: [0.4, b.scale, 0.7],
              x: b.x,
              y: b.y,
              rotate: [0, 35, 65],
            }}
            transition={{
              duration: 1.35,
              delay: b.delay,
              repeat: 2,
              ease: APPLE_EASE,
            }}
            className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-3.5 h-3.5 z-30 drop-shadow-xs"
          >
            <path
              d="M8 0.5L9.8 6.2L15.5 8L9.8 9.8L8 15.5L6.2 9.8L0.5 8L6.2 6.2Z"
              fill={b.color}
            />
          </motion.svg>
        ))}
      </>
    );
  }

  if (reactionId === 'playful') {
    const items = compact
      ? [
          { x: -10, y: -15, delay: 0, rot: -16 },
          { x: 11, y: -17, delay: 0.18, rot: 18 },
        ]
      : [
          { x: -16, y: -30, delay: 0, rot: -18 },
          { x: 15, y: -36, delay: 0.16, rot: 16 },
          { x: -2, y: -42, delay: 0.32, rot: 8 },
        ];
    return (
      <>
        {items.map((item, idx) => (
          <motion.svg
            key={`playful-svg-${idx}`}
            viewBox="0 0 16 16"
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.4, x: 0, y: 0 }}
            animate={{
              opacity: [0, 1, 1, 0],
              scale: [0.45, 1.12, 0.85],
              x: item.x,
              y: item.y,
              rotate: item.rot,
            }}
            transition={{
              duration: 1.3,
              delay: item.delay,
              repeat: 2,
              ease: 'easeOut',
            }}
            className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-3.5 h-3.5 z-30 drop-shadow-xs"
          >
            {idx % 2 === 0 ? (
              <path
                d="M8 13.7s-4.8-2.9-5.7-6.1C1.7 5.2 3.4 3.2 5.5 3.4c1.1.1 2 .8 2.5 1.7.5-.9 1.4-1.6 2.5-1.7 2.1-.2 3.8 1.8 3.2 4.2-.9 3.2-5.7 6.1-5.7 6.1z"
                fill="#e879f9"
              />
            ) : (
              <path
                d="M8 1l1.7 4.7L14.5 6l-3.7 3 1.3 4.8L8 11.1l-4.1 2.7L5.2 9 1.5 6l4.8-.3z"
                fill="#818cf8"
              />
            )}
          </motion.svg>
        ))}
      </>
    );
  }

  return null;
};
