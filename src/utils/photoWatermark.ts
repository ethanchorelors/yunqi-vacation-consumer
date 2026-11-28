import { PhotoWatermarkStyle } from '../types/resort';
import { ItineraryLocale, translateDayLabel } from './itineraryI18n';

export interface WatermarkStyleMeta {
  id: PhotoWatermarkStyle;
  labelZh: string;
  labelEn: string;
  hintZh: string;
  hintEn: string;
}

export const WATERMARK_STYLES: WatermarkStyleMeta[] = [
  {
    id: 'editorial',
    labelZh: '杂志刊印',
    labelEn: 'Editorial',
    hintZh: '暗角衬线排版',
    hintEn: 'Serif bottom strip',
  },
  {
    id: 'polaroid',
    labelZh: '手账白框',
    labelEn: 'Polaroid',
    hintZh: '暖白留白手账框',
    hintEn: 'Archival paper frame',
  },
  {
    id: 'stamp',
    labelZh: '行旅邮戳',
    labelEn: 'Travel Stamp',
    hintZh: '取景框与旅途印章',
    hintEn: 'Viewfinder & seal',
  },
  {
    id: 'glass',
    labelZh: '轻透角标',
    labelEn: 'Frosted Card',
    hintZh: '悬浮半透明铭牌',
    hintEn: 'Translucent badge',
  },
  {
    id: 'none',
    labelZh: '原图无印',
    labelEn: 'Clean Photo',
    hintZh: '保留纯享原图',
    hintEn: 'No overlay',
  },
];

export interface MoodPreset {
  id: string;
  zh: string;
  en: string;
}

export const MOOD_PRESETS: MoodPreset[] = [
  { id: 'coastal', zh: '山海松弛', en: 'Coastal Ease' },
  { id: 'sunset', zh: '微醺日落', en: 'Golden Hour' },
  { id: 'slow', zh: '慢调拾光', en: 'Slow Living' },
  { id: 'oxygen', zh: '林间深氧', en: 'Forest Breath' },
  { id: 'quiet', zh: '私享静谧', en: 'Quiet Escape' },
  { id: 'stars', zh: '星辰漫游', en: 'Starlight Drift' },
];

export interface WatermarkRenderOptions {
  style: PhotoWatermarkStyle;
  includeDestination: boolean;
  destinationText: string;
  includeDate: boolean;
  dateText: string;
  includeMood: boolean;
  moodText: string;
  accentColor: string;
  locale: ItineraryLocale;
}

export interface PreparedPhotoSource {
  img: HTMLImageElement;
  baseWidth: number;
  baseHeight: number;
}

const SANS_STACK =
  '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const SERIF_STACK =
  '"Noto Serif SC", "Songti SC", "Playfair Display", Georgia, serif';

export function formatWatermarkDate(
  checkInDate: string,
  dayLabel: string,
  locale: ItineraryLocale
): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(checkInDate);
  const dMatch = /(\d+)/.exec(dayLabel);
  const translatedDay = translateDayLabel(dayLabel, locale);

  if (m && dMatch) {
    const offset = Math.max(0, Number(dMatch[1]) - 1);
    const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + offset);
    const yyyy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const dd = String(dt.getDate()).padStart(2, '0');
    return `${yyyy}.${mm}.${dd} · ${translatedDay}`;
  }

  return checkInDate ? `${checkInDate} · ${translatedDay}` : translatedDay;
}

export async function loadPreparedImage(
  file: File
): Promise<PreparedPhotoSource> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('图片读取失败'));
      el.src = objectUrl;
    });

    const srcW = img.naturalWidth || 720;
    const srcH = img.naturalHeight || 720;
    const maxEdge = 720;
    const scale = Math.min(1, maxEdge / Math.max(srcW, srcH));
    const baseWidth = Math.max(240, Math.round(srcW * scale));
    const baseHeight = Math.max(240, Math.round(srcH * scale));

    return { img, baseWidth, baseHeight };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, radius);
  } else {
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }
}

function fitCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  const clean = text.trim();
  if (!clean || maxWidth <= 8) return '';
  if (ctx.measureText(clean).width <= maxWidth) return clean;
  let end = clean.length;
  while (end > 1 && ctx.measureText(`${clean.slice(0, end)}…`).width > maxWidth) {
    end -= 1;
  }
  return `${clean.slice(0, end)}…`;
}

function hexToRgba(hex: string, alpha: number): string {
  const cleaned = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `rgba(11, 115, 170, ${alpha})`;
  }
  const r = parseInt(cleaned.slice(0, 2), 16);
  const g = parseInt(cleaned.slice(2, 4), 16);
  const b = parseInt(cleaned.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function renderWatermarkedToCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  baseWidth: number,
  baseHeight: number,
  canvas: HTMLCanvasElement,
  opts: WatermarkRenderOptions
): { aspectRatio: number } {
  const dest = opts.includeDestination ? opts.destinationText.trim() : '';
  const dateStr = opts.includeDate ? opts.dateText.trim() : '';
  const mood = opts.includeMood ? opts.moodText.trim() : '';
  const hasAnyLayer = Boolean(dest || dateStr || mood);
  const activeStyle: PhotoWatermarkStyle =
    opts.style === 'none' || (!hasAnyLayer && opts.style !== 'polaroid')
      ? 'none'
      : opts.style;

  const refSize = Math.min(baseWidth, baseHeight);
  const accent = opts.accentColor || '#0B73AA';

  if (activeStyle === 'polaroid') {
    const padX = Math.max(18, Math.round(baseWidth * 0.055));
    const padTop = padX;
    const footerH = Math.max(82, Math.min(132, Math.round(baseWidth * 0.21)));
    const totalW = baseWidth + padX * 2;
    const totalH = baseHeight + padTop + footerH;

    canvas.width = totalW;
    canvas.height = totalH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { aspectRatio: Number((baseWidth / baseHeight).toFixed(2)) };
    }

    // Archival warm paper frame
    ctx.fillStyle = '#FAF8F3';
    ctx.fillRect(0, 0, totalW, totalH);

    // Subtle edge grain border
    ctx.strokeStyle = 'rgba(24, 38, 37, 0.08)';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, totalW - 1, totalH - 1);

    // Photo surface
    ctx.drawImage(source, padX, padTop, baseWidth, baseHeight);
    ctx.strokeStyle = 'rgba(24, 38, 37, 0.1)';
    ctx.lineWidth = 1;
    ctx.strokeRect(padX + 0.5, padTop + 0.5, baseWidth - 1, baseHeight - 1);

    const footerTop = padTop + baseHeight;
    const centerY = footerTop + footerH * 0.5;
    const titleSize = Math.max(15, Math.round(refSize * 0.044));
    const subSize = Math.max(10, Math.round(refSize * 0.025));
    const tagSize = Math.max(10, Math.round(refSize * 0.025));

    let rightReserve = 0;
    if (mood) {
      ctx.save();
      ctx.font = `700 ${tagSize}px ${SANS_STACK}`;
      const badgePadX = Math.max(10, Math.round(tagSize * 0.95));
      const badgeH = Math.round(tagSize * 2.1);
      const maxBadgeTextW = Math.round(baseWidth * 0.42);
      const moodLabel = fitCanvasText(ctx, mood, maxBadgeTextW);
      const textW = ctx.measureText(moodLabel).width;
      const badgeW = textW + badgePadX * 2;
      const badgeX = padX + baseWidth - badgeW;
      const badgeY = centerY - badgeH / 2;
      rightReserve = badgeW + 14;

      drawRoundedRectPath(ctx, badgeX, badgeY, badgeW, badgeH, 8);
      ctx.fillStyle = hexToRgba(accent, 0.11);
      ctx.fill();
      ctx.strokeStyle = hexToRgba(accent, 0.38);
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = accent;
      ctx.textBaseline = 'middle';
      ctx.fillText(moodLabel, badgeX + badgePadX, badgeY + badgeH / 2 + 0.5);
      ctx.restore();
    }

    const leftMaxW = Math.max(80, baseWidth - rightReserve);
    ctx.save();
    ctx.textBaseline = 'middle';
    if (dest && dateStr) {
      ctx.font = `700 ${titleSize}px ${SERIF_STACK}`;
      ctx.fillStyle = '#182625';
      const fittedDest = fitCanvasText(ctx, dest, leftMaxW);
      ctx.fillText(fittedDest, padX, centerY - subSize * 0.72);

      ctx.font = `600 ${subSize}px ${SANS_STACK}`;
      ctx.fillStyle = '#516361';
      const fittedDate = fitCanvasText(ctx, dateStr, leftMaxW);
      ctx.fillText(fittedDate, padX, centerY + titleSize * 0.74);
    } else if (dest) {
      ctx.font = `700 ${titleSize}px ${SERIF_STACK}`;
      ctx.fillStyle = '#182625';
      ctx.fillText(fitCanvasText(ctx, dest, leftMaxW), padX, centerY);
    } else if (dateStr) {
      ctx.font = `600 ${Math.round(subSize * 1.15)}px ${SANS_STACK}`;
      ctx.fillStyle = '#182625';
      ctx.fillText(fitCanvasText(ctx, dateStr, leftMaxW), padX, centerY);
    } else {
      ctx.font = `600 ${subSize}px ${SERIF_STACK}`;
      ctx.fillStyle = '#788A87';
      ctx.fillText(
        opts.locale === 'en' ? 'YUNQI RESORT MEMORY' : '云栖旅居 · 瞬间归档',
        padX,
        centerY
      );
    }
    ctx.restore();

    const ratio = Number(
      Math.min(1.45, Math.max(0.65, totalW / Math.max(1, totalH))).toFixed(2)
    );
    return { aspectRatio: ratio };
  }

  // Full-bleed styles
  canvas.width = baseWidth;
  canvas.height = baseHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { aspectRatio: Number((baseWidth / baseHeight).toFixed(2)) };
  }

  ctx.drawImage(source, 0, 0, baseWidth, baseHeight);

  if (activeStyle === 'none') {
    const ratio = Number(
      Math.min(1.45, Math.max(0.68, baseWidth / Math.max(1, baseHeight))).toFixed(2)
    );
    return { aspectRatio: ratio };
  }

  const pad = Math.max(18, Math.round(refSize * 0.05));

  if (activeStyle === 'editorial') {
    // Rich editorial bottom scrim
    const scrimH = Math.round(baseHeight * 0.44);
    const grad = ctx.createLinearGradient(0, baseHeight - scrimH, 0, baseHeight);
    grad.addColorStop(0, 'rgba(10, 16, 15, 0)');
    grad.addColorStop(0.5, 'rgba(10, 16, 15, 0.35)');
    grad.addColorStop(1, 'rgba(10, 16, 15, 0.82)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, baseHeight - scrimH, baseWidth, scrimH);

    // Subtle top-right brand mark
    ctx.save();
    const microSize = Math.max(9, Math.round(refSize * 0.02));
    ctx.font = `700 ${microSize}px ${SANS_STACK}`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(
      opts.locale === 'en' ? 'YUNQI · JOURNAL' : '云栖旅居 · MEMORY',
      baseWidth - pad,
      pad
    );
    ctx.restore();

    const titleSize = Math.max(16, Math.round(refSize * 0.048));
    const subSize = Math.max(10, Math.round(refSize * 0.025));
    const tagSize = Math.max(10, Math.round(refSize * 0.024));

    let rightReserve = 0;
    if (mood) {
      ctx.save();
      ctx.font = `700 ${tagSize}px ${SANS_STACK}`;
      const badgePadX = Math.max(10, Math.round(tagSize * 0.9));
      const badgeH = Math.round(tagSize * 2.05);
      const maxBadgeTextW = Math.round(baseWidth * 0.4);
      const moodLabel = fitCanvasText(ctx, mood, maxBadgeTextW);
      const textW = ctx.measureText(moodLabel).width;
      const badgeW = textW + badgePadX * 2;
      const badgeX = baseWidth - pad - badgeW;
      const badgeY = baseHeight - pad - badgeH;
      rightReserve = badgeW + 14;

      drawRoundedRectPath(ctx, badgeX, badgeY, badgeW, badgeH, 7);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.textBaseline = 'middle';
      ctx.fillText(moodLabel, badgeX + badgePadX, badgeY + badgeH / 2 + 0.5);
      ctx.restore();
    }

    // Left accent rule + destination & date
    const barW = Math.max(3, Math.round(refSize * 0.008));
    const textX = pad + barW + Math.max(9, Math.round(refSize * 0.022));
    const leftMaxW = Math.max(80, baseWidth - textX - pad - rightReserve);

    ctx.save();
    if (dest && dateStr) {
      const blockH = titleSize + subSize + 8;
      const blockTop = baseHeight - pad - blockH;
      ctx.fillStyle = accent;
      drawRoundedRectPath(ctx, pad, blockTop + 2, barW, blockH - 2, barW / 2);
      ctx.fill();

      ctx.font = `700 ${titleSize}px ${SERIF_STACK}`;
      ctx.fillStyle = '#FFFFFF';
      ctx.textBaseline = 'top';
      ctx.fillText(fitCanvasText(ctx, dest, leftMaxW), textX, blockTop);

      ctx.font = `600 ${subSize}px ${SANS_STACK}`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.84)';
      ctx.fillText(
        fitCanvasText(ctx, dateStr, leftMaxW),
        textX,
        blockTop + titleSize + 6
      );
    } else if (dest || dateStr) {
      const lineText = dest || dateStr;
      const fontSize = dest ? titleSize : Math.round(subSize * 1.15);
      const blockTop = baseHeight - pad - fontSize - 2;
      ctx.fillStyle = accent;
      drawRoundedRectPath(ctx, pad, blockTop + 1, barW, fontSize, barW / 2);
      ctx.fill();

      ctx.font = dest
        ? `700 ${fontSize}px ${SERIF_STACK}`
        : `600 ${fontSize}px ${SANS_STACK}`;
      ctx.fillStyle = '#FFFFFF';
      ctx.textBaseline = 'top';
      ctx.fillText(fitCanvasText(ctx, lineText, leftMaxW), textX, blockTop);
    }
    ctx.restore();
  } else if (activeStyle === 'stamp') {
    const scrimH = Math.round(baseHeight * 0.36);
    const grad = ctx.createLinearGradient(0, baseHeight - scrimH, 0, baseHeight);
    grad.addColorStop(0, 'rgba(12, 18, 17, 0)');
    grad.addColorStop(1, 'rgba(12, 18, 17, 0.74)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, baseHeight - scrimH, baseWidth, scrimH);

    // Viewfinder corner brackets
    const inset = Math.max(14, Math.round(refSize * 0.036));
    const arm = Math.max(14, Math.round(refSize * 0.04));
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 1.5;
    // Top-left
    ctx.beginPath();
    ctx.moveTo(inset, inset + arm);
    ctx.lineTo(inset, inset);
    ctx.lineTo(inset + arm, inset);
    // Top-right
    ctx.moveTo(baseWidth - inset - arm, inset);
    ctx.lineTo(baseWidth - inset, inset);
    ctx.lineTo(baseWidth - inset, inset + arm);
    // Bottom-left
    ctx.moveTo(inset, baseHeight - inset - arm);
    ctx.lineTo(inset, baseHeight - inset);
    ctx.lineTo(inset + arm, baseHeight - inset);
    // Bottom-right
    ctx.moveTo(baseWidth - inset - arm, baseHeight - inset);
    ctx.lineTo(baseWidth - inset, baseHeight - inset);
    ctx.lineTo(baseWidth - inset, baseHeight - inset - arm);
    ctx.stroke();
    ctx.restore();

    const innerPad = inset + Math.max(10, Math.round(refSize * 0.025));

    // Circular travel stamp seal on bottom-right (or top-right if mood enabled)
    let stampReserve = 0;
    if (mood || dest) {
      const r = Math.max(30, Math.min(44, Math.round(refSize * 0.095)));
      const cx = baseWidth - innerPad - r;
      const cy = baseHeight - innerPad - r;
      stampReserve = r * 2 + 16;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.15);

      ctx.fillStyle = 'rgba(18, 26, 25, 0.45)';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, r - 2, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 2.5]);
      ctx.beginPath();
      ctx.arc(0, 0, r - 6.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      const stampFont = Math.max(9, Math.round(r * 0.27));
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 ${stampFont}px ${SANS_STACK}`;
      const centerLabel = fitCanvasText(
        ctx,
        mood || dest,
        (r - 10) * 1.85
      );
      ctx.fillText(centerLabel, 0, 0);

      const microStamp = Math.max(7, Math.round(r * 0.19));
      ctx.font = `700 ${microStamp}px ${SANS_STACK}`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.fillText('YUNQI ★', 0, -r * 0.48);
      ctx.fillText('ARCHIVE', 0, r * 0.48);
      ctx.restore();
    }

    const titleSize = Math.max(15, Math.round(refSize * 0.044));
    const subSize = Math.max(10, Math.round(refSize * 0.024));
    const leftMaxW = Math.max(80, baseWidth - innerPad * 2 - stampReserve);

    ctx.save();
    ctx.textBaseline = 'bottom';
    if (dest && dateStr) {
      ctx.font = `600 ${subSize}px ${SANS_STACK}`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
      ctx.fillText(fitCanvasText(ctx, dateStr, leftMaxW), innerPad, baseHeight - innerPad);

      ctx.font = `800 ${titleSize}px ${SANS_STACK}`;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(
        fitCanvasText(ctx, dest, leftMaxW),
        innerPad,
        baseHeight - innerPad - subSize - 5
      );
    } else if (dest || dateStr) {
      ctx.font = dest
        ? `800 ${titleSize}px ${SANS_STACK}`
        : `600 ${Math.round(subSize * 1.15)}px ${SANS_STACK}`;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(
        fitCanvasText(ctx, dest || dateStr, leftMaxW),
        innerPad,
        baseHeight - innerPad
      );
    }
    ctx.restore();
  } else if (activeStyle === 'glass') {
    const margin = Math.max(14, Math.round(refSize * 0.04));
    const cardW = baseWidth - margin * 2;
    const cardH = Math.max(54, Math.min(82, Math.round(refSize * 0.145)));
    const cardX = margin;
    const cardY = baseHeight - margin - cardH;
    const innerPadX = Math.max(14, Math.round(cardH * 0.28));

    ctx.save();
    drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, 14);
    ctx.fillStyle = 'rgba(15, 24, 22, 0.66)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const centerY = cardY + cardH / 2;
    const titleSize = Math.max(14, Math.round(refSize * 0.038));
    const subSize = Math.max(10, Math.round(refSize * 0.023));
    const tagSize = Math.max(10, Math.round(refSize * 0.023));

    let rightReserve = 0;
    if (mood) {
      ctx.save();
      ctx.font = `700 ${tagSize}px ${SANS_STACK}`;
      const badgePadX = Math.max(10, Math.round(tagSize * 0.9));
      const badgeH = Math.round(tagSize * 2.1);
      const moodLabel = fitCanvasText(ctx, mood, Math.round(cardW * 0.4));
      const badgeW = ctx.measureText(moodLabel).width + badgePadX * 2;
      const badgeX = cardX + cardW - innerPadX - badgeW;
      const badgeY = centerY - badgeH / 2;
      rightReserve = badgeW + 12;

      drawRoundedRectPath(ctx, badgeX, badgeY, badgeW, badgeH, 8);
      ctx.fillStyle = accent;
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.textBaseline = 'middle';
      ctx.fillText(moodLabel, badgeX + badgePadX, badgeY + badgeH / 2 + 0.5);
      ctx.restore();
    }

    const dotR = Math.max(3.5, Math.round(refSize * 0.009));
    const dotX = cardX + innerPadX + dotR;
    const textX = dotX + dotR + 8;
    const leftMaxW = Math.max(70, cardW - innerPadX * 2 - dotR * 2 - 8 - rightReserve);

    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(dotX, centerY, dotR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textBaseline = 'middle';
    if (dest && dateStr) {
      ctx.font = `700 ${titleSize}px ${SANS_STACK}`;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(
        fitCanvasText(ctx, dest, leftMaxW),
        textX,
        centerY - subSize * 0.65
      );

      ctx.font = `600 ${subSize}px ${SANS_STACK}`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.fillText(
        fitCanvasText(ctx, dateStr, leftMaxW),
        textX,
        centerY + titleSize * 0.68
      );
    } else if (dest || dateStr) {
      ctx.font = `700 ${titleSize}px ${SANS_STACK}`;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(
        fitCanvasText(ctx, dest || dateStr, leftMaxW),
        textX,
        centerY
      );
    }
    ctx.restore();
  }

  const ratio = Number(
    Math.min(1.45, Math.max(0.68, baseWidth / Math.max(1, baseHeight))).toFixed(2)
  );
  return { aspectRatio: ratio };
}
