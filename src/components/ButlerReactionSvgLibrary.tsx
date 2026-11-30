import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import type { ButlerReactionKind } from '../data/butlerReactionConfig';
import { APPLE_EASE } from '../utils/motionPrimitives';

export type ButlerSemanticCategory =
  | 'anger'
  | 'joy'
  | 'melody'
  | 'wonder'
  | 'mischief'
  | 'daze'
  | 'charge';

export interface ButlerSemanticFeedbackSpec {
  category: ButlerSemanticCategory;
  semanticLabel: string;
  cueBadge: string;
  haloColor: string;
  haloScalePeak: number;
  eyeAccentBoost: number;
}

export const BUTLER_SEMANTIC_FEEDBACK: Record<
  ButlerReactionKind,
  ButlerSemanticFeedbackSpec
> = {
  pouty: {
    category: 'anger',
    semanticLabel: '鼓腮嗔怒 · 眉眼紧蹙',
    cueBadge: '😤 嗔怒蓄势 · 眉眼紧蹙',
    haloColor: 'rgba(251, 113, 133, 0.56)',
    haloScalePeak: 1.26,
    eyeAccentBoost: 0.96,
  },
  tickle: {
    category: 'joy',
    semanticLabel: '眉眼弯月 · 欣喜舒展',
    cueBadge: '😄 欣喜舒展 · 弯月笑眼',
    haloColor: 'rgba(244, 114, 182, 0.56)',
    haloScalePeak: 1.36,
    eyeAccentBoost: 1,
  },
  singing: {
    category: 'melody',
    semanticLabel: '轻哼韵律 · 惬意微扬',
    cueBadge: '🎵 轻哼惬意 · 音韵上扬',
    haloColor: 'rgba(45, 212, 191, 0.54)',
    haloScalePeak: 1.32,
    eyeAccentBoost: 0.94,
  },
  surprise: {
    category: 'wonder',
    semanticLabel: '星眸惊叹 · 灵感迸发',
    cueBadge: '✨ 惊喜迸发 · 星眸圆睁',
    haloColor: 'rgba(251, 191, 36, 0.58)',
    haloScalePeak: 1.38,
    eyeAccentBoost: 1,
  },
  playful: {
    category: 'mischief',
    semanticLabel: '狡黠挑眉 · 暗号眨眼',
    cueBadge: '😜 俏皮眨眼 · 猫嘴微扬',
    haloColor: 'rgba(232, 121, 249, 0.55)',
    haloScalePeak: 1.33,
    eyeAccentBoost: 0.98,
  },
  dizzy: {
    category: 'daze',
    semanticLabel: '眩晕迷离 · 螺旋聚焦',
    cueBadge: '💫 迷离回旋 · 波浪微颤',
    haloColor: 'rgba(167, 139, 250, 0.54)',
    haloScalePeak: 1.29,
    eyeAccentBoost: 0.9,
  },
  supercharge: {
    category: 'charge',
    semanticLabel: '充能护盾 · 锐意锁定',
    cueBadge: '⚡ 满电锁定 · 锐意舒展',
    haloColor: 'rgba(52, 211, 153, 0.58)',
    haloScalePeak: 1.35,
    eyeAccentBoost: 1,
  },
};

export interface ButlerReactionFaceSvgProps {
  reactionId: ButlerReactionKind;
  accentColor: string;
  breathDuration?: number;
  powerSavingMode?: boolean;
  className?: string;
  showAntenna?: boolean;
  /** 可选头部轮廓底色模式：bubble 用于气泡内小头像，header 用于顶栏白底机器人 */
  variant?: 'bubble' | 'header';
  /** CSS d: path(...) 插值速率：hold 用于长按蓄力（进入愤怒挤眼），normal 用于切换舒展（愤怒→开心平滑过渡） */
  morphSpeed?: 'normal' | 'hold' | 'none';
  /** 是否启用语义反馈层两段式过冲插值（先走语义张力峰值路径再落定目标五官） */
  semanticMorphEnabled?: boolean;
  /** 表情路径插值动画完全落定时的回调，用于触发背景光晕缩放反馈 */
  onMorphComplete?: (
    reactionId: ButlerReactionKind,
    semantic: ButlerSemanticFeedbackSpec
  ) => void;
}

interface MorphFaceGeometry {
  leftBrow: string;
  rightBrow: string;
  browOpacity: number;
  leftEye: string;
  rightEye: string;
  leftEyeFillOpacity: number;
  rightEyeFillOpacity: number;
  mouth: string;
  mouthFillOpacity: number;
  blushOpacity: number;
  blushRadius: number;
}

/**
 * 语义反馈层高阶五官拓扑（全 7 种情绪严格对齐同一 SVG 指令序列）：
 * - Brow:  M + 1×C
 * - Eye:   M + 4×C（支持愤怒挤眼双折线、弯月笑眼眼尾上挑、星眸圆睁、俏皮眨眼等精细插值）
 * - Mouth: M + 6×C（支持鼓腮撇嘴波浪、D 型大笑丘比特弓上唇、圆润轻哼音符口型、猫嘴翘角等精细插值）
 * 保证任意情绪之间执行浏览器原生 CSS d: path(...) 平滑形状插值不断裂
 */
const MORPH_FACE_RIG: Record<ButlerReactionKind, MorphFaceGeometry> = {
  pouty: {
    leftBrow: 'M 6.5 8.05 C 7.6 8.65 8.6 9.2 9.85 9.85',
    rightBrow: 'M 17.5 8.05 C 16.4 8.65 15.4 9.2 14.15 9.85',
    browOpacity: 0.98,
    leftEye:
      'M 6.8 9.65 C 7.45 10.1 8.1 10.4 8.75 10.75 C 9.2 10.95 9.55 11.1 9.85 11.2 C 9.4 11.45 8.85 11.7 8.2 12.0 C 7.65 12.25 7.15 12.45 6.75 12.7',
    rightEye:
      'M 17.2 9.65 C 16.55 10.1 15.9 10.4 15.25 10.75 C 14.8 10.95 14.45 11.1 14.15 11.2 C 14.6 11.45 15.15 11.7 15.8 12.0 C 16.35 12.25 16.85 12.45 17.25 12.7',
    leftEyeFillOpacity: 0,
    rightEyeFillOpacity: 0,
    mouth:
      'M 8.8 16.1 C 9.45 15.3 10.2 14.7 10.95 14.75 C 11.45 14.8 11.75 15.25 12.0 15.45 C 12.25 15.25 12.55 14.8 13.05 14.75 C 13.8 14.7 14.55 15.3 15.2 16.1 C 13.9 15.1 12.8 15.45 12.0 15.65 C 11.2 15.45 10.1 15.1 8.8 16.1',
    mouthFillOpacity: 0,
    blushOpacity: 0.82,
    blushRadius: 1.2,
  },
  tickle: {
    leftBrow: 'M 6.65 9.05 C 7.6 8.08 8.7 8.08 9.65 9.0',
    rightBrow: 'M 17.35 9.05 C 16.4 8.08 15.3 8.08 14.35 9.0',
    browOpacity: 0.82,
    leftEye:
      'M 6.65 11.95 C 7.05 11.15 7.45 10.45 7.95 10.1 C 8.25 9.88 8.6 9.88 8.9 10.1 C 9.3 10.42 9.55 11.0 9.85 11.75 C 9.95 11.6 10.1 11.35 10.22 11.15',
    rightEye:
      'M 17.35 11.95 C 16.95 11.15 16.55 10.45 16.05 10.1 C 15.75 9.88 15.4 9.88 15.1 10.1 C 14.7 10.42 14.45 11.0 14.15 11.75 C 14.05 11.6 13.9 11.35 13.78 11.15',
    leftEyeFillOpacity: 0,
    rightEyeFillOpacity: 0,
    mouth:
      'M 8.35 13.95 C 9.45 14.2 10.7 14.25 12.0 14.25 C 13.3 14.25 14.55 14.2 15.65 13.95 C 15.45 15.35 14.7 16.55 13.5 17.05 C 12.95 17.28 12.45 17.35 12.0 17.35 C 11.55 17.35 11.05 17.28 10.5 17.05 C 9.3 16.55 8.55 15.35 8.35 13.95',
    mouthFillOpacity: 0.34,
    blushOpacity: 0.76,
    blushRadius: 1.08,
  },
  singing: {
    leftBrow: 'M 6.75 8.95 C 7.65 8.15 8.7 8.15 9.65 8.9',
    rightBrow: 'M 17.25 8.95 C 16.35 8.15 15.3 8.15 14.35 8.9',
    browOpacity: 0.78,
    leftEye:
      'M 6.85 11.7 C 7.25 10.9 7.6 10.4 8.05 10.25 C 8.35 10.15 8.65 10.15 8.95 10.25 C 9.35 10.42 9.6 10.9 9.85 11.65 C 9.95 11.55 10.05 11.42 10.12 11.32',
    rightEye:
      'M 17.15 11.7 C 16.75 10.9 16.4 10.4 15.95 10.25 C 15.65 10.15 15.35 10.15 15.05 10.25 C 14.65 10.42 14.4 10.9 14.15 11.65 C 14.05 11.55 13.95 11.42 13.88 11.32',
    leftEyeFillOpacity: 0,
    rightEyeFillOpacity: 0,
    mouth:
      'M 10.25 15.05 C 10.25 14.3 10.65 13.85 11.2 13.75 C 11.6 13.68 12.4 13.68 12.8 13.75 C 13.35 13.85 13.75 14.3 13.75 15.05 C 13.75 15.8 13.25 16.35 12.65 16.48 C 12.25 16.56 11.75 16.56 11.35 16.48 C 10.75 16.35 10.25 15.8 10.25 15.05',
    mouthFillOpacity: 0.24,
    blushOpacity: 0.62,
    blushRadius: 0.9,
  },
  surprise: {
    leftBrow: 'M 6.45 8.45 C 7.5 7.15 8.9 7.15 9.95 8.45',
    rightBrow: 'M 17.55 8.45 C 16.5 7.15 15.1 7.15 14.05 8.45',
    browOpacity: 0.96,
    leftEye:
      'M 6.65 11.2 C 6.65 10.15 7.45 9.45 8.4 9.45 C 9.35 9.45 10.15 10.15 10.15 11.2 C 10.15 12.25 9.35 12.95 8.4 12.95 C 7.45 12.95 6.65 12.25 6.65 11.2',
    rightEye:
      'M 17.35 11.2 C 17.35 10.15 16.55 9.45 15.6 9.45 C 14.65 9.45 13.85 10.15 13.85 11.2 C 13.85 12.25 14.65 12.95 15.6 12.95 C 16.55 12.95 17.35 12.25 17.35 11.2',
    leftEyeFillOpacity: 1,
    rightEyeFillOpacity: 1,
    mouth:
      'M 10.0 15.25 C 10.0 14.4 10.5 13.85 11.15 13.75 C 11.6 13.68 12.4 13.68 12.85 13.75 C 13.5 13.85 14.0 14.4 14.0 15.25 C 14.0 16.1 13.45 16.75 12.75 16.85 C 12.3 16.92 11.7 16.92 11.25 16.85 C 10.55 16.75 10.0 16.1 10.0 15.25',
    mouthFillOpacity: 0.3,
    blushOpacity: 0.48,
    blushRadius: 0.88,
  },
  playful: {
    leftBrow: 'M 6.65 8.85 C 7.6 7.98 8.7 7.98 9.65 8.8',
    rightBrow: 'M 17.25 8.95 C 16.35 8.55 15.3 8.55 14.35 8.95',
    browOpacity: 0.88,
    leftEye:
      'M 6.9 11.25 C 6.9 10.35 7.55 9.75 8.35 9.75 C 9.15 9.75 9.8 10.35 9.8 11.25 C 9.8 12.15 9.15 12.75 8.35 12.75 C 7.55 12.75 6.9 12.15 6.9 11.25',
    rightEye:
      'M 16.95 10.15 C 16.25 10.5 15.55 10.8 14.8 11.1 C 14.4 11.25 14.15 11.3 14.15 11.35 C 14.7 11.65 15.35 11.9 16.05 12.15 C 16.45 12.28 16.78 12.42 17.05 12.55',
    leftEyeFillOpacity: 1,
    rightEyeFillOpacity: 0,
    mouth:
      'M 8.7 14.2 C 9.35 15.1 10.15 15.65 10.95 15.65 C 11.45 15.65 11.75 15.25 12.0 14.95 C 12.25 15.25 12.6 15.75 13.25 15.75 C 14.05 15.75 14.8 15.15 15.35 14.15 C 14.4 15.6 13.2 16.05 12.0 15.85 C 10.8 16.05 9.65 15.55 8.7 14.2',
    mouthFillOpacity: 0,
    blushOpacity: 0.65,
    blushRadius: 0.88,
  },
  dizzy: {
    leftBrow: 'M 6.6 9.2 C 7.6 8.85 8.6 8.45 9.6 8.25',
    rightBrow: 'M 17.4 9.2 C 16.4 8.85 15.4 8.45 14.4 8.25',
    browOpacity: 0.74,
    leftEye:
      'M 6.8 11.1 C 6.8 10.05 7.55 9.35 8.5 9.35 C 9.45 9.35 10.2 10.05 10.2 11.1 C 10.2 12.15 9.45 12.85 8.5 12.85 C 7.55 12.85 6.8 12.15 6.8 11.1',
    rightEye:
      'M 17.2 11.1 C 17.2 10.05 16.45 9.35 15.5 9.35 C 14.55 9.35 13.8 10.05 13.8 11.1 C 13.8 12.15 14.55 12.85 15.5 12.85 C 16.45 12.85 17.2 12.15 17.2 11.1',
    leftEyeFillOpacity: 0,
    rightEyeFillOpacity: 0,
    mouth:
      'M 9.0 15.35 C 9.6 14.65 10.25 14.65 10.8 15.35 C 11.25 15.9 11.65 15.9 12.0 15.35 C 12.35 14.8 12.75 14.8 13.2 15.35 C 13.75 16.05 14.4 16.05 15.0 15.35 C 13.95 16.05 12.85 15.2 12.0 15.45 C 11.15 15.2 10.05 16.05 9.0 15.35',
    mouthFillOpacity: 0,
    blushOpacity: 0.22,
    blushRadius: 0.75,
  },
  supercharge: {
    leftBrow: 'M 6.6 8.55 C 7.6 8.45 8.6 8.45 9.6 8.55',
    rightBrow: 'M 17.4 8.55 C 16.4 8.45 15.4 8.45 14.4 8.55',
    browOpacity: 0.68,
    leftEye:
      'M 7.65 11.2 C 7.65 10.45 8.05 9.9 8.6 9.9 C 9.15 9.9 9.55 10.45 9.55 11.2 C 9.55 11.95 9.15 12.5 8.6 12.5 C 8.05 12.5 7.65 11.95 7.65 11.2',
    rightEye:
      'M 16.35 11.2 C 16.35 10.45 15.95 9.9 15.4 9.9 C 14.85 9.9 14.45 10.45 14.45 11.2 C 14.45 11.95 14.85 12.5 15.4 12.5 C 15.95 12.5 16.35 11.95 16.35 11.2',
    leftEyeFillOpacity: 1,
    rightEyeFillOpacity: 1,
    mouth:
      'M 9.35 14.85 C 10.1 15.55 10.95 15.9 12.0 15.9 C 13.05 15.9 13.9 15.55 14.65 14.85 C 14.25 15.55 13.6 16.05 12.85 16.15 C 12.3 16.22 11.7 16.22 11.15 16.15 C 10.4 16.05 9.75 15.55 9.35 14.85',
    mouthFillOpacity: 0,
    blushOpacity: 0.18,
    blushRadius: 0.78,
  },
};

/**
 * 语义过冲关键帧（Stage 1 Overshoot）：
 * 长按后切换情绪时，眼睛与嘴部先滑过具有语义张力的中间曲线（如大笑极度舒张、惊叹圆睁峰值、挑眉猫笑过冲），
 * 再平滑回落至 MORPH_FACE_RIG，形成富有表现力的两段式路径插值。
 */
const SEMANTIC_OVERSHOOT_RIG: Record<ButlerReactionKind, MorphFaceGeometry> = {
  pouty: {
    leftBrow: 'M 6.4 7.85 C 7.55 8.55 8.6 9.3 9.95 10.05',
    rightBrow: 'M 17.6 7.85 C 16.45 8.55 15.4 9.3 14.05 10.05',
    browOpacity: 1,
    leftEye:
      'M 6.7 9.45 C 7.45 9.95 8.15 10.35 8.85 10.75 C 9.3 11.0 9.65 11.12 10.0 11.2 C 9.5 11.48 8.9 11.8 8.2 12.1 C 7.6 12.38 7.05 12.6 6.65 12.9',
    rightEye:
      'M 17.3 9.45 C 16.55 9.95 15.85 10.35 15.15 10.75 C 14.7 11.0 14.35 11.12 14.0 11.2 C 14.5 11.48 15.1 11.8 15.8 12.1 C 16.4 12.38 16.95 12.6 17.35 12.9',
    leftEyeFillOpacity: 0,
    rightEyeFillOpacity: 0,
    mouth:
      'M 8.55 16.35 C 9.3 15.35 10.15 14.55 10.95 14.6 C 11.45 14.65 11.75 15.2 12.0 15.45 C 12.25 15.2 12.55 14.65 13.05 14.6 C 13.85 14.55 14.7 15.35 15.45 16.35 C 14.05 15.05 12.85 15.45 12.0 15.72 C 11.15 15.45 9.95 15.05 8.55 16.35',
    mouthFillOpacity: 0,
    blushOpacity: 0.92,
    blushRadius: 1.32,
  },
  tickle: {
    leftBrow: 'M 6.5 8.75 C 7.5 7.65 8.7 7.65 9.75 8.7',
    rightBrow: 'M 17.5 8.75 C 16.5 7.65 15.3 7.65 14.25 8.7',
    browOpacity: 0.9,
    leftEye:
      'M 6.45 12.05 C 6.95 10.95 7.4 10.15 7.95 9.75 C 8.28 9.5 8.65 9.5 8.95 9.75 C 9.4 10.12 9.65 10.8 10.0 11.7 C 10.15 11.45 10.35 11.15 10.5 10.9',
    rightEye:
      'M 17.55 12.05 C 17.05 10.95 16.6 10.15 16.05 9.75 C 15.72 9.5 15.35 9.5 15.05 9.75 C 14.6 10.12 14.35 10.8 14.0 11.7 C 13.85 11.45 13.65 11.15 13.5 10.9',
    leftEyeFillOpacity: 0,
    rightEyeFillOpacity: 0,
    mouth:
      'M 8.05 13.75 C 9.35 14.1 10.65 14.22 12.0 14.22 C 13.35 14.22 14.65 14.1 15.95 13.75 C 15.7 15.45 14.85 16.85 13.6 17.4 C 13.0 17.65 12.48 17.72 12.0 17.72 C 11.52 17.72 11.0 17.65 10.4 17.4 C 9.15 16.85 8.3 15.45 8.05 13.75',
    mouthFillOpacity: 0.42,
    blushOpacity: 0.88,
    blushRadius: 1.24,
  },
  singing: {
    leftBrow: 'M 6.6 8.65 C 7.6 7.75 8.7 7.75 9.7 8.62',
    rightBrow: 'M 17.4 8.65 C 16.4 7.75 15.3 7.75 14.3 8.62',
    browOpacity: 0.85,
    leftEye:
      'M 6.7 11.75 C 7.15 10.75 7.55 10.15 8.02 9.95 C 8.35 9.82 8.68 9.82 8.98 9.95 C 9.42 10.15 9.68 10.75 9.98 11.65 C 10.1 11.5 10.22 11.3 10.32 11.15',
    rightEye:
      'M 17.3 11.75 C 16.85 10.75 16.45 10.15 15.98 9.95 C 15.65 9.82 15.32 9.82 15.02 9.95 C 14.58 10.15 14.32 10.75 14.02 11.65 C 13.9 11.5 13.78 11.3 13.68 11.15',
    leftEyeFillOpacity: 0,
    rightEyeFillOpacity: 0,
    mouth:
      'M 9.95 15.0 C 9.95 14.1 10.45 13.55 11.1 13.45 C 11.55 13.38 12.45 13.38 12.9 13.45 C 13.55 13.55 14.05 14.1 14.05 15.0 C 14.05 15.95 13.45 16.65 12.75 16.8 C 12.3 16.9 11.7 16.9 11.25 16.8 C 10.55 16.65 9.95 15.95 9.95 15.0',
    mouthFillOpacity: 0.32,
    blushOpacity: 0.72,
    blushRadius: 1.04,
  },
  surprise: {
    leftBrow: 'M 6.3 8.15 C 7.45 6.75 8.95 6.75 10.1 8.15',
    rightBrow: 'M 17.7 8.15 C 16.55 6.75 15.05 6.75 13.9 8.15',
    browOpacity: 1,
    leftEye:
      'M 6.45 11.15 C 6.45 9.95 7.35 9.15 8.4 9.15 C 9.45 9.15 10.35 9.95 10.35 11.15 C 10.35 12.35 9.45 13.15 8.4 13.15 C 7.35 13.15 6.45 12.35 6.45 11.15',
    rightEye:
      'M 17.55 11.15 C 17.55 9.95 16.65 9.15 15.6 9.15 C 14.55 9.15 13.65 9.95 13.65 11.15 C 13.65 12.35 14.55 13.15 15.6 13.15 C 16.65 13.15 17.55 12.35 17.55 11.15',
    leftEyeFillOpacity: 1,
    rightEyeFillOpacity: 1,
    mouth:
      'M 9.7 15.25 C 9.7 14.2 10.3 13.55 11.05 13.42 C 11.55 13.34 12.45 13.34 12.95 13.42 C 13.7 13.55 14.3 14.2 14.3 15.25 C 14.3 16.3 13.65 17.05 12.85 17.18 C 12.35 17.26 11.65 17.26 11.15 17.18 C 10.35 17.05 9.7 16.3 9.7 15.25',
    mouthFillOpacity: 0.38,
    blushOpacity: 0.56,
    blushRadius: 0.96,
  },
  playful: {
    leftBrow: 'M 6.55 8.55 C 7.55 7.58 8.7 7.58 9.75 8.5',
    rightBrow: 'M 17.35 9.1 C 16.4 8.7 15.3 8.7 14.3 9.1',
    browOpacity: 0.94,
    leftEye:
      'M 6.75 11.2 C 6.75 10.15 7.45 9.48 8.35 9.48 C 9.25 9.48 9.95 10.15 9.95 11.2 C 9.95 12.25 9.25 12.92 8.35 12.92 C 7.45 12.92 6.75 12.25 6.75 11.2',
    rightEye:
      'M 17.1 9.95 C 16.35 10.35 15.6 10.7 14.8 11.05 C 14.35 11.25 14.05 11.32 14.05 11.38 C 14.65 11.72 15.35 12.0 16.1 12.28 C 16.55 12.42 16.92 12.58 17.2 12.75',
    leftEyeFillOpacity: 1,
    rightEyeFillOpacity: 0,
    mouth:
      'M 8.45 14.05 C 9.2 15.15 10.05 15.85 10.95 15.85 C 11.48 15.85 11.78 15.35 12.0 14.95 C 12.22 15.35 12.62 15.95 13.35 15.95 C 14.2 15.95 14.98 15.2 15.6 14.0 C 14.55 15.72 13.3 16.25 12.0 16.02 C 10.7 16.25 9.48 15.68 8.45 14.05',
    mouthFillOpacity: 0,
    blushOpacity: 0.75,
    blushRadius: 0.98,
  },
  dizzy: {
    leftBrow: 'M 6.5 9.35 C 7.55 8.9 8.6 8.35 9.7 8.1',
    rightBrow: 'M 17.5 9.05 C 16.45 8.8 15.4 8.55 14.3 8.4',
    browOpacity: 0.82,
    leftEye:
      'M 6.65 11.1 C 6.65 9.9 7.45 9.15 8.5 9.15 C 9.55 9.15 10.35 9.9 10.35 11.1 C 10.35 12.3 9.55 13.05 8.5 13.05 C 7.45 13.05 6.65 12.3 6.65 11.1',
    rightEye:
      'M 17.35 11.1 C 17.35 9.9 16.55 9.15 15.5 9.15 C 14.45 9.15 13.65 9.9 13.65 11.1 C 13.65 12.3 14.45 13.05 15.5 13.05 C 16.55 13.05 17.35 12.3 17.35 11.1',
    leftEyeFillOpacity: 0,
    rightEyeFillOpacity: 0,
    mouth:
      'M 8.75 15.35 C 9.45 14.45 10.15 14.45 10.75 15.35 C 11.22 16.05 11.62 16.05 12.0 15.35 C 12.38 14.65 12.78 14.65 13.25 15.35 C 13.85 16.25 14.55 16.25 15.25 15.35 C 14.1 16.25 12.95 15.15 12.0 15.48 C 11.05 15.15 9.9 16.25 8.75 15.35',
    mouthFillOpacity: 0,
    blushOpacity: 0.3,
    blushRadius: 0.82,
  },
  supercharge: {
    leftBrow: 'M 6.45 8.35 C 7.55 8.22 8.65 8.22 9.75 8.35',
    rightBrow: 'M 17.55 8.35 C 16.45 8.22 15.35 8.22 14.25 8.35',
    browOpacity: 0.82,
    leftEye:
      'M 7.5 11.2 C 7.5 10.3 7.98 9.65 8.6 9.65 C 9.22 9.65 9.7 10.3 9.7 11.2 C 9.7 12.1 9.22 12.75 8.6 12.75 C 7.98 12.75 7.5 12.1 7.5 11.2',
    rightEye:
      'M 16.5 11.2 C 16.5 10.3 16.02 9.65 15.4 9.65 C 14.78 9.65 14.3 10.3 14.3 11.2 C 14.3 12.1 14.78 12.75 15.4 12.75 C 16.02 12.75 16.5 12.1 16.5 11.2',
    leftEyeFillOpacity: 1,
    rightEyeFillOpacity: 1,
    mouth:
      'M 9.1 14.7 C 9.95 15.65 10.9 16.1 12.0 16.1 C 13.1 16.1 14.05 15.65 14.9 14.7 C 14.42 15.62 13.7 16.25 12.9 16.38 C 12.32 16.46 11.68 16.46 11.1 16.38 C 10.3 16.25 9.58 15.62 9.1 14.7',
    mouthFillOpacity: 0,
    blushOpacity: 0.24,
    blushRadius: 0.85,
  },
};

/**
 * ButlerReactionConfig 统一 SVG 表情动效库（支持语义反馈层两段式 CSS d: path(...) 形状路径插值变形）：
 * 覆盖 7 组高表现力拟人情绪动态：
 * - pouty (小脾气/愤怒)
 * - singing (欢乐轻哼/开心)
 * - dizzy (晕头转向)
 * - tickle (咯咯直笑/开心)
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
  morphSpeed = 'normal',
  semanticMorphEnabled = true,
  onMorphComplete,
}) => {
  const isHeader = variant === 'header';

  const [morphState, setMorphState] = useState<{
    rig: MorphFaceGeometry;
    stage: 'settled' | 'overshoot';
    targetId: ButlerReactionKind;
  }>(() => ({
    rig: MORPH_FACE_RIG[reactionId] ?? MORPH_FACE_RIG.singing,
    stage: 'settled',
    targetId: reactionId,
  }));

  const prevReactionRef = useRef<ButlerReactionKind>(reactionId);
  const morphGenRef = useRef(0);
  const settledPendingGenRef = useRef<number | null>(null);
  const overshootTimerRef = useRef<number | null>(null);
  const completeFallbackTimerRef = useRef<number | null>(null);
  const onMorphCompleteRef = useRef(onMorphComplete);
  onMorphCompleteRef.current = onMorphComplete;

  const clearMorphTimers = () => {
    if (overshootTimerRef.current !== null) {
      window.clearTimeout(overshootTimerRef.current);
      overshootTimerRef.current = null;
    }
    if (completeFallbackTimerRef.current !== null) {
      window.clearTimeout(completeFallbackTimerRef.current);
      completeFallbackTimerRef.current = null;
    }
  };

  const emitMorphCompleteOnce = (
    targetId: ButlerReactionKind,
    gen: number
  ) => {
    if (settledPendingGenRef.current !== gen) return;
    settledPendingGenRef.current = null;
    if (completeFallbackTimerRef.current !== null) {
      window.clearTimeout(completeFallbackTimerRef.current);
      completeFallbackTimerRef.current = null;
    }
    const spec =
      BUTLER_SEMANTIC_FEEDBACK[targetId] ?? BUTLER_SEMANTIC_FEEDBACK.singing;
    onMorphCompleteRef.current?.(targetId, spec);
  };

  useEffect(() => {
    return () => {
      clearMorphTimers();
    };
  }, []);

  useEffect(() => {
    if (prevReactionRef.current === reactionId) return;
    prevReactionRef.current = reactionId;
    clearMorphTimers();

    morphGenRef.current += 1;
    const gen = morphGenRef.current;
    const settledRig = MORPH_FACE_RIG[reactionId] ?? MORPH_FACE_RIG.singing;

    if (powerSavingMode || morphSpeed === 'none') {
      settledPendingGenRef.current = null;
      setMorphState({
        rig: settledRig,
        stage: 'settled',
        targetId: reactionId,
      });
      return;
    }

    if (semanticMorphEnabled && morphSpeed === 'normal') {
      const overshootRig = SEMANTIC_OVERSHOOT_RIG[reactionId] ?? settledRig;
      setMorphState({
        rig: overshootRig,
        stage: 'overshoot',
        targetId: reactionId,
      });

      overshootTimerRef.current = window.setTimeout(() => {
        overshootTimerRef.current = null;
        if (morphGenRef.current !== gen) return;
        settledPendingGenRef.current = gen;
        setMorphState({
          rig: settledRig,
          stage: 'settled',
          targetId: reactionId,
        });
        completeFallbackTimerRef.current = window.setTimeout(() => {
          emitMorphCompleteOnce(reactionId, gen);
        }, 530);
      }, 175);
      return;
    }

    // morphSpeed === 'hold' 或非过冲模式：直接平滑插值至目标形状并在结束时回调
    settledPendingGenRef.current = gen;
    setMorphState({
      rig: settledRig,
      stage: 'settled',
      targetId: reactionId,
    });
    const fallbackMs = morphSpeed === 'hold' ? 265 : 530;
    completeFallbackTimerRef.current = window.setTimeout(() => {
      emitMorphCompleteOnce(reactionId, gen);
    }, fallbackMs);
  }, [reactionId, morphSpeed, powerSavingMode, semanticMorphEnabled]);

  const rig = morphState.rig;
  const effectiveMorphClass =
    powerSavingMode || morphSpeed === 'none'
      ? ''
      : morphState.stage === 'overshoot'
      ? 'butler-morph-path-overshoot'
      : morphSpeed === 'hold'
      ? 'butler-morph-path-hold'
      : 'butler-morph-path';

  const groupAnimate = powerSavingMode
    ? undefined
    : reactionId === 'playful'
    ? { rotate: [-4.5, 4.5, -2.5, 0] }
    : reactionId === 'surprise'
    ? { y: [0, -0.9, 0], scale: [1, 1.07, 1] }
    : reactionId === 'pouty'
    ? { x: [-0.65, 0.65, -0.45, 0.45, 0], rotate: [-2.2, 2.2, -1.5, 1.5, 0] }
    : reactionId === 'singing'
    ? { rotate: [-3.8, 3.8, -3.8], y: [0, -0.85, 0] }
    : reactionId === 'dizzy'
    ? {
        rotate: [0, 360, 346, 372, 354, 360],
        x: [0, -0.75, 0.75, -0.45, 0.45, 0],
        y: [0, -0.5, 0.35, -0.35, 0],
      }
    : reactionId === 'tickle'
    ? { y: [0, -1.15, 0.25, -0.95, 0], rotate: [-3.2, 3.2, -3.2] }
    : reactionId === 'supercharge'
    ? { scale: [1, 1.065, 1], y: [0, -0.65, 0] }
    : undefined;

  const blushFill = isHeader
    ? reactionId === 'pouty'
      ? '#fecdd3'
      : reactionId === 'singing'
      ? '#99f6e4'
      : '#fbcfe8'
    : accentColor;

  return (
    <motion.svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
      animate={groupAnimate}
      transition={{
        duration:
          reactionId === 'pouty'
            ? 1.25
            : reactionId === 'dizzy'
            ? 2.2
            : reactionId === 'tickle'
            ? 1.35
            : reactionId === 'supercharge'
            ? 1.55
            : 2.0,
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

      {/* 满电超能态护目镜框（独立淡入淡出，不影响核心五官 CSS 路径插值） */}
      <g
        className={effectiveMorphClass}
        style={{ opacity: reactionId === 'supercharge' ? 1 : 0 }}
      >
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
      </g>

      {/* 持久五官变形层：左眉 & 右眉（CSS d: path(...) 形状插值） */}
      <path
        d={rig.leftBrow}
        className={effectiveMorphClass}
        stroke="currentColor"
        strokeWidth="1.28"
        strokeLinecap="round"
        style={
          {
            d: `path("${rig.leftBrow}")`,
            opacity: rig.browOpacity,
          } as React.CSSProperties
        }
      />
      <path
        d={rig.rightBrow}
        className={effectiveMorphClass}
        stroke="currentColor"
        strokeWidth="1.28"
        strokeLinecap="round"
        style={
          {
            d: `path("${rig.rightBrow}")`,
            opacity: rig.browOpacity,
          } as React.CSSProperties
        }
      />

      {/* 持久五官变形层：左眼 & 右眼（M + 4×C 复杂路径插值） */}
      <path
        d={rig.leftEye}
        className={effectiveMorphClass}
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="currentColor"
        style={
          {
            d: `path("${rig.leftEye}")`,
            fillOpacity: rig.leftEyeFillOpacity,
          } as React.CSSProperties
        }
      />
      <path
        d={rig.rightEye}
        className={effectiveMorphClass}
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="currentColor"
        style={
          {
            d: `path("${rig.rightEye}")`,
            fillOpacity: rig.rightEyeFillOpacity,
          } as React.CSSProperties
        }
      />

      {/* 持久腮红层 */}
      <circle
        cx="6.45"
        cy="13.65"
        r={rig.blushRadius}
        fill={blushFill}
        className={effectiveMorphClass}
        style={{ opacity: rig.blushOpacity }}
      />
      <circle
        cx="17.55"
        cy="13.65"
        r={rig.blushRadius}
        fill={blushFill}
        className={effectiveMorphClass}
        style={{ opacity: rig.blushOpacity }}
      />

      {/* 持久五官变形层：嘴巴（M + 6×C 复杂路径插值，并在过渡结束时通知触发光晕反馈） */}
      <path
        d={rig.mouth}
        className={effectiveMorphClass}
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill={isHeader ? '#fbcfe8' : accentColor}
        onTransitionEnd={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.propertyName !== 'd') return;
          if (morphState.stage !== 'settled') return;
          emitMorphCompleteOnce(morphState.targetId, morphGenRef.current);
        }}
        style={
          {
            d: `path("${rig.mouth}")`,
            fillOpacity: rig.mouthFillOpacity,
          } as React.CSSProperties
        }
      />

      {/* 专属眼神/口型高光装饰层 */}
      {reactionId === 'surprise' && (
        <>
          <path
            d="M8.4 9.9l.35.95.95.35-.95.35-.35.95-.35-.95-.95-.35.95-.35z"
            fill={isHeader ? '#fef08a' : '#ffffff'}
          />
          <path
            d="M15.6 9.9l.35.95.95.35-.95.35-.35.95-.35-.95-.95-.35.95-.35z"
            fill={isHeader ? '#fef08a' : '#ffffff'}
          />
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

      {reactionId === 'playful' && (
        <>
          <circle cx="8.75" cy="10.85" r="0.45" fill="#ffffff" />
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

      {reactionId === 'pouty' && (
        <motion.path
          d="M18.1 3.7c.9.35 1.55 1.05 1.9 1.95"
          stroke={isHeader ? '#fecdd3' : accentColor}
          strokeWidth="1.35"
          strokeLinecap="round"
          animate={
            powerSavingMode
              ? undefined
              : { opacity: [0.3, 1, 0.3], y: [0.4, -0.5, 0.4] }
          }
          transition={{ duration: 1.15, repeat: Infinity, ease: 'easeInOut' }}
        />
      )}

      {reactionId === 'singing' && (
        <motion.path
          d="M19.3 6.2V3.3l1.7-.4v2.1"
          stroke={isHeader ? '#ccfbf1' : accentColor}
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          animate={
            powerSavingMode
              ? undefined
              : { y: [0.6, -0.8, 0.6], opacity: [0.55, 1, 0.55] }
          }
          transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
        />
      )}

      {reactionId === 'dizzy' && (
        <>
          <motion.g
            animate={powerSavingMode ? undefined : { rotate: 360 }}
            transition={{ duration: 0.9, repeat: Infinity, ease: 'linear' }}
            style={{ transformOrigin: '8.5px 11.1px' }}
          >
            <path
              d="M8.5 11.1c0-.45.45-.75.85-.55.5.25.55.95.1 1.35-.6.55-1.55.35-1.9-.35-.4-.85.05-1.85.95-2.05"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
              fill="none"
            />
            <circle cx="8.5" cy="11.1" r="0.55" fill="currentColor" />
          </motion.g>
          <motion.g
            animate={powerSavingMode ? undefined : { rotate: -360 }}
            transition={{ duration: 0.9, repeat: Infinity, ease: 'linear' }}
            style={{ transformOrigin: '15.5px 11.1px' }}
          >
            <path
              d="M15.5 11.1c0-.45-.45-.75-.85-.55-.5.25-.55.95-.1 1.35.6.55 1.55.35 1.9-.35.4-.85-.05-1.85-.95-2.05"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
              fill="none"
            />
            <circle cx="15.5" cy="11.1" r="0.55" fill="currentColor" />
          </motion.g>
          <motion.circle
            cx="19.6"
            cy="3.4"
            r="0.95"
            fill={isHeader ? '#ddd6fe' : accentColor}
            animate={
              powerSavingMode
                ? undefined
                : { opacity: [0.35, 1, 0.35], y: [0.35, -0.55, 0.35] }
            }
            transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
          />
        </>
      )}

      {reactionId === 'supercharge' && (
        <motion.path
          d="M19.5 2.4l-1.1 1.8h1.1l-.9 1.7"
          stroke={isHeader ? '#6ee7b7' : accentColor}
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeLinejoin="round"
          animate={
            powerSavingMode
              ? undefined
              : { opacity: [0.45, 1, 0.45], scale: [0.9, 1.18, 0.9] }
          }
          transition={{ duration: 1.25, repeat: Infinity, ease: 'easeInOut' }}
          style={{ transformOrigin: '19.1px 4.1px' }}
        />
      )}
    </motion.svg>
  );
};

/**
 * 头像/悬浮按钮周边的 SVG 动效粒子群（与 ButlerReactionConfig.id 1:1 映射，覆盖全部 7 种情绪）
 */
export const ButlerReactionOverlayParticles: React.FC<{
  reactionId: ButlerReactionKind;
  powerSavingMode?: boolean;
  compact?: boolean;
}> = ({ reactionId, powerSavingMode = false, compact = false }) => {
  if (powerSavingMode) return null;

  if (reactionId === 'pouty') {
    const puffs = compact
      ? [
          { x: -14, y: -11, delay: 0, kind: 'steam' as const },
          { x: 10, y: -13, delay: 0.14, kind: 'anger' as const },
          { x: -2, y: -17, delay: 0.26, kind: 'steam' as const },
        ]
      : [
          { x: -18, y: -24, delay: 0, kind: 'steam' as const },
          { x: 18, y: -30, delay: 0.14, kind: 'anger' as const },
          { x: 1, y: -38, delay: 0.26, kind: 'steam' as const },
        ];
    return (
      <>
        {puffs.map((p, idx) => (
          <motion.svg
            key={`pouty-svg-${idx}`}
            viewBox="0 0 16 16"
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.35, x: 0, y: 0 }}
            animate={{
              opacity: [0, 1, 1, 0],
              scale: [0.45, 1.12, 0.85],
              x: p.x,
              y: p.y,
              rotate: p.kind === 'anger' ? [-10, 10, -6] : [0, -8, 8],
            }}
            transition={{
              duration: 1.25,
              delay: p.delay,
              repeat: 2,
              ease: APPLE_EASE,
            }}
            className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-3.5 h-3.5 z-40 drop-shadow-sm"
          >
            {p.kind === 'anger' ? (
              <g stroke="#fb7185" strokeWidth="1.9" strokeLinecap="round" fill="none">
                <path d="M3.5 6.5Q6.2 6.2 6.5 3.5" />
                <path d="M9.5 3.5Q9.8 6.2 12.5 6.5" />
                <path d="M3.5 9.5Q6.2 9.8 6.5 12.5" />
                <path d="M9.5 12.5Q9.8 9.8 12.5 9.5" />
              </g>
            ) : (
              <path
                d="M5.2 11.8a2.8 2.8 0 0 1-.4-5.5 3.6 3.6 0 0 1 6.9-.6 2.6 2.6 0 0 1-.3 6.1H5.2Z"
                fill="#fda4af"
                stroke="#f43f5e"
                strokeWidth="1.1"
              />
            )}
          </motion.svg>
        ))}
      </>
    );
  }

  if (reactionId === 'singing') {
    const notes = compact
      ? [
          { x: -14, y: -12, delay: 0, color: '#2dd4bf', rot: -14, beam: false },
          { x: 10, y: -14, delay: 0.18, color: '#38bdf8', rot: 12, beam: true },
          { x: -3, y: -18, delay: 0.34, color: '#5eead4', rot: -6, beam: false },
        ]
      : [
          { x: -17, y: -28, delay: 0, color: '#2dd4bf', rot: -14, beam: false },
          { x: 17, y: -35, delay: 0.18, color: '#38bdf8', rot: 14, beam: true },
          { x: -2, y: -43, delay: 0.34, color: '#5eead4', rot: -8, beam: false },
        ];
    return (
      <>
        {notes.map((n, idx) => (
          <motion.svg
            key={`singing-svg-${idx}`}
            viewBox="0 0 16 16"
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.4, x: 0, y: 0 }}
            animate={{
              opacity: [0, 1, 1, 0],
              scale: [0.45, 1.08, 0.9],
              x: [0, n.x * 0.65, n.x],
              y: [0, n.y * 0.5, n.y],
              rotate: [0, n.rot, -n.rot * 0.5],
            }}
            transition={{
              duration: 1.45,
              delay: n.delay,
              repeat: 2,
              ease: 'easeOut',
            }}
            className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-3.5 h-3.5 z-40 drop-shadow-sm"
          >
            {n.beam ? (
              <g fill={n.color} stroke={n.color} strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5.5 11.5V4.2l6.2-1.4v7.3" fill="none" />
                <circle cx="4.1" cy="11.8" r="1.7" />
                <circle cx="10.3" cy="10.4" r="1.7" />
              </g>
            ) : (
              <g fill={n.color} stroke={n.color} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M8.4 11.4V3.4c1.7.5 3.1 1.4 3.4 2.8" fill="none" />
                <circle cx="6.7" cy="11.6" r="1.9" />
              </g>
            )}
          </motion.svg>
        ))}
      </>
    );
  }

  if (reactionId === 'dizzy') {
    const orbits = compact
      ? [
          { x: -14, y: -11, delay: 0, color: '#a78bfa', rot: 220 },
          { x: 10, y: -12, delay: 0.16, color: '#22d3ee', rot: -220 },
          { x: -2, y: -17, delay: 0.3, color: '#c4b5fd', rot: 180 },
        ]
      : [
          { x: -18, y: -25, delay: 0, color: '#a78bfa', rot: 240 },
          { x: 18, y: -27, delay: 0.16, color: '#22d3ee', rot: -240 },
          { x: 0, y: -38, delay: 0.3, color: '#c4b5fd', rot: 180 },
        ];
    return (
      <>
        {orbits.map((o, idx) => (
          <motion.svg
            key={`dizzy-svg-${idx}`}
            viewBox="0 0 16 16"
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.4, x: 0, y: 0, rotate: 0 }}
            animate={{
              opacity: [0, 1, 1, 0],
              scale: [0.45, 1.1, 0.8],
              x: [0, o.x * 1.15, o.x * 0.85],
              y: [0, o.y, o.y - 2],
              rotate: [0, o.rot],
            }}
            transition={{
              duration: 1.4,
              delay: o.delay,
              repeat: 2,
              ease: 'easeInOut',
            }}
            className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-3.5 h-3.5 z-40 drop-shadow-sm"
          >
            {idx === 2 ? (
              <path
                d="M8 2.5a5.5 5.5 0 1 1-4.9 3"
                stroke={o.color}
                strokeWidth="1.8"
                strokeLinecap="round"
                fill="none"
              />
            ) : (
              <path
                d="M8 1.4l1.6 4.4 4.4 1.6-4.4 1.6L8 13.4 6.4 9 2 7.4l4.4-1.6Z"
                fill={o.color}
              />
            )}
          </motion.svg>
        ))}
      </>
    );
  }

  if (reactionId === 'tickle') {
    const giggles = compact
      ? [
          { x: -14, y: -12, delay: 0, color: '#f472b6', kind: 'heart' as const },
          { x: 10, y: -13, delay: 0.14, color: '#fbbf24', kind: 'arc' as const },
          { x: -2, y: -18, delay: 0.28, color: '#ec4899', kind: 'spark' as const },
        ]
      : [
          { x: -17, y: -27, delay: 0, color: '#f472b6', kind: 'heart' as const },
          { x: 17, y: -31, delay: 0.14, color: '#fbbf24', kind: 'arc' as const },
          { x: 0, y: -40, delay: 0.28, color: '#ec4899', kind: 'spark' as const },
        ];
    return (
      <>
        {giggles.map((g, idx) => (
          <motion.svg
            key={`tickle-svg-${idx}`}
            viewBox="0 0 16 16"
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.35, x: 0, y: 0 }}
            animate={{
              opacity: [0, 1, 1, 0],
              scale: [0.4, 1.15, 0.85],
              x: g.x,
              y: [0, g.y - 2, g.y],
              rotate: [-12, 14, -8],
            }}
            transition={{
              duration: 1.25,
              delay: g.delay,
              repeat: 2,
              ease: APPLE_EASE,
            }}
            className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-3.5 h-3.5 z-40 drop-shadow-sm"
          >
            {g.kind === 'heart' ? (
              <path
                d="M8 13.7s-4.8-2.9-5.7-6.1C1.7 5.2 3.4 3.2 5.5 3.4c1.1.1 2 .8 2.5 1.7.5-.9 1.4-1.6 2.5-1.7 2.1-.2 3.8 1.8 3.2 4.2-.9 3.2-5.7 6.1-5.7 6.1z"
                fill={g.color}
              />
            ) : g.kind === 'arc' ? (
              <g stroke={g.color} strokeWidth="2" strokeLinecap="round" fill="none">
                <path d="M3.5 10.5c1.8-3.8 7.2-3.8 9 0" />
                <circle cx="8" cy="4.2" r="1.2" fill={g.color} stroke="none" />
              </g>
            ) : (
              <path
                d="M8 0.8L9.6 6.4L15.2 8L9.6 9.6L8 15.2L6.4 9.6L0.8 8L6.4 6.4Z"
                fill={g.color}
              />
            )}
          </motion.svg>
        ))}
      </>
    );
  }

  if (reactionId === 'supercharge') {
    const bolts = compact
      ? [
          { x: -14, y: -12, delay: 0, color: '#34d399', isBolt: true },
          { x: 10, y: -13, delay: 0.14, color: '#38bdf8', isBolt: true },
          { x: -2, y: -18, delay: 0.24, color: '#fde047', isBolt: false },
        ]
      : [
          { x: -18, y: -27, delay: 0, color: '#34d399', isBolt: true },
          { x: 18, y: -32, delay: 0.14, color: '#38bdf8', isBolt: true },
          { x: 0, y: -41, delay: 0.24, color: '#fde047', isBolt: false },
        ];
    return (
      <>
        {bolts.map((b, idx) => (
          <motion.svg
            key={`supercharge-svg-${idx}`}
            viewBox="0 0 16 16"
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.35, x: 0, y: 0 }}
            animate={{
              opacity: [0, 1, 1, 0],
              scale: [0.45, 1.18, 0.82],
              x: b.x,
              y: b.y,
              rotate: b.isBolt ? [-10, 8, -4] : [0, 45, 90],
            }}
            transition={{
              duration: 1.2,
              delay: b.delay,
              repeat: 2,
              ease: APPLE_EASE,
            }}
            className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-3.5 h-3.5 z-40 drop-shadow-sm"
          >
            {b.isBolt ? (
              <path
                d="M9.4 1.2L4.2 8.6h3.5l-1.1 6.2 5.2-7.4H8.3l1.1-6.2Z"
                fill={b.color}
              />
            ) : (
              <path
                d="M8 0.5L9.8 6.2L15.5 8L9.8 9.8L8 15.5L6.2 9.8L0.5 8L6.2 6.2Z"
                fill={b.color}
              />
            )}
          </motion.svg>
        ))}
      </>
    );
  }

  if (reactionId === 'surprise') {
    const bursts = compact
      ? [
          { x: -14, y: -12, delay: 0, color: '#f59e0b', scale: 0.9 },
          { x: 10, y: -14, delay: 0.14, color: '#ec4899', scale: 1.0 },
          { x: -2, y: -17, delay: 0.28, color: '#fde047', scale: 0.85 },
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
            className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-3.5 h-3.5 z-40 drop-shadow-sm"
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
          { x: -13, y: -12, delay: 0, rot: -16 },
          { x: 9, y: -14, delay: 0.18, rot: 18 },
          { x: -2, y: -17, delay: 0.3, rot: 8 },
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
            className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-3.5 h-3.5 z-40 drop-shadow-sm"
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
