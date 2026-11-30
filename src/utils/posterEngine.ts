import QRCode from 'qrcode';
import { THEME_LIBRARY } from '../data/resortData';
import { getPackageGalleryByThemeOrId } from '../data/resortImagery';
import { BookingOrder, PackageItem, ThemeKey } from '../types/resort';

export interface ThemePosterPalette {
  themeName: string;
  priDark: string;
  g1a: string;
  g1b: string;
  g1c: string;
  bgTop: string;
  bgBottom: string;
  accent: string;
  accentSoft: string;
  darkInk: string;
  midInk: string;
  lightCard: string;
  scenicTone: ThemeKey;
}

export const THEME_POSTER_PALETTES: Record<ThemeKey, ThemePosterPalette> = {
  ocean: {
    themeName: '海岛蔚蓝',
    priDark: '#063147',
    g1a: '#7DD3FC',
    g1b: '#0E7490',
    g1c: '#083344',
    bgTop: '#0B6380',
    bgBottom: '#063147',
    accent: '#C96A22',
    accentSoft: '#E3F3FA',
    darkInk: '#0D2C3A',
    midInk: '#456474',
    lightCard: '#F7FBFD',
    scenicTone: 'ocean',
  },
  forest: {
    themeName: '森林谧境',
    priDark: '#0C2F21',
    g1a: '#6EE7B7',
    g1b: '#1B5E42',
    g1c: '#0F3828',
    bgTop: '#1B5E42',
    bgBottom: '#0C2F21',
    accent: '#B45B1A',
    accentSoft: '#E6F4EC',
    darkInk: '#132A1F',
    midInk: '#4A6859',
    lightCard: '#F7FBF9',
    scenicTone: 'forest',
  },
  city: {
    themeName: '都市霓虹',
    priDark: '#0D1529',
    g1a: '#93C5FD',
    g1b: '#1E2D52',
    g1c: '#111B36',
    bgTop: '#1E2D52',
    bgBottom: '#0D1529',
    accent: '#C98A1A',
    accentSoft: '#EBF0FB',
    darkInk: '#131D36',
    midInk: '#4B587A',
    lightCard: '#F8FAFD',
    scenicTone: 'city',
  },
  heritage: {
    themeName: '古韵徽风',
    priDark: '#2B110B',
    g1a: '#FCA5A5',
    g1b: '#5E2B1E',
    g1c: '#381810',
    bgTop: '#5E2B1E',
    bgBottom: '#2B110B',
    accent: '#A33E24',
    accentSoft: '#F8EDE8',
    darkInk: '#2F1610',
    midInk: '#6B4940',
    lightCard: '#FCF9F7',
    scenicTone: 'heritage',
  },
  grassland: {
    themeName: '草原牧歌',
    priDark: '#173818',
    g1a: '#BEF264',
    g1b: '#2E6B2C',
    g1c: '#1C441D',
    bgTop: '#2E6B2C',
    bgBottom: '#173818',
    accent: '#C26A1B',
    accentSoft: '#ECF7E8',
    darkInk: '#1A301A',
    midInk: '#4B694A',
    lightCard: '#F8FBF6',
    scenicTone: 'grassland',
  },
  autumn: {
    themeName: '秋叶枫红',
    priDark: '#3D1908',
    g1a: '#FDBA74',
    g1b: '#8C3F19',
    g1c: '#4E220D',
    bgTop: '#8C3F19',
    bgBottom: '#3D1908',
    accent: '#B54714',
    accentSoft: '#FBF0E6',
    darkInk: '#361B0D',
    midInk: '#6E4C3B',
    lightCard: '#FCF9F5',
    scenicTone: 'autumn',
  },
  snow: {
    themeName: '雪域冰川',
    priDark: '#0E2238',
    g1a: '#BAE6FD',
    g1b: '#244A73',
    g1c: '#132C47',
    bgTop: '#244A73',
    bgBottom: '#0E2238',
    accent: '#B45309',
    accentSoft: '#EAF2FA',
    darkInk: '#12263C',
    midInk: '#4E6783',
    lightCard: '#F7FAFE',
    scenicTone: 'snow',
  },
  desert: {
    themeName: '大漠星辰',
    priDark: '#331A08',
    g1a: '#FDE68A',
    g1b: '#78441B',
    g1c: '#45250D',
    bgTop: '#78441B',
    bgBottom: '#331A08',
    accent: '#B55312',
    accentSoft: '#F9EFE4',
    darkInk: '#311B0C',
    midInk: '#6D523E',
    lightCard: '#FDF9F5',
    scenicTone: 'desert',
  },
  blossom: {
    themeName: '桃花秘境',
    priDark: '#3B1228',
    g1a: '#F9A8D4',
    g1b: '#882E58',
    g1c: '#4B1932',
    bgTop: '#882E58',
    bgBottom: '#3B1228',
    accent: '#B83B68',
    accentSoft: '#FCEEF4',
    darkInk: '#331324',
    midInk: '#70445B',
    lightCard: '#FEF9FB',
    scenicTone: 'blossom',
  },
};

export interface AiProductPosterSpec {
  poeticHeadline: string;
  editorialSubline: string;
  highlightPills: string[];
  posterPalette: {
    bgTop: string;
    bgBottom: string;
    accent: string;
    accentSoft: string;
    darkInk: string;
    midInk: string;
    lightCard: string;
  };
  moodTag: string;
}

export type PosterRenderInput =
  | {
      kind: 'product';
      pkg: PackageItem;
      aiSpec?: AiProductPosterSpec | null;
      photoSrc?: string;
      photoCaption?: string;
    }
  | {
      kind: 'order';
      order: BookingOrder;
      themeOverride?: ThemeKey;
      /** 公开分享时默认开启脱敏，隐藏订单号与核销码原文 */
      privacyMask?: boolean;
      photoSrc?: string;
      photoCaption?: string;
    };

const FONT_SANS =
  '"Noto Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif';
const FONT_SERIF =
  '"Noto Serif SC", "Songti SC", "STSong", "Noto Sans SC", serif';

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const chars = Array.from(text);
  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const test = current + ch;
    if (ctx.measureText(test).width > maxWidth && current.length > 0) {
      lines.push(current);
      current = ch;
      if (lines.length >= maxLines) {
        const last = lines[maxLines - 1];
        lines[maxLines - 1] =
          last.length > 1 ? `${last.slice(0, last.length - 1)}…` : `${last}…`;
        return lines;
      }
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

function drawScenicBackdrop(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  tone: ThemePosterPalette['scenicTone']
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  const orbGrad = ctx.createRadialGradient(
    x + w * 0.78,
    y + h * 0.28,
    12,
    x + w * 0.78,
    y + h * 0.28,
    240
  );
  orbGrad.addColorStop(0, 'rgba(255,255,255,0.28)');
  orbGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = orbGrad;
  ctx.fillRect(x, y, w, h);

  if (tone === 'ocean') {
    ctx.fillStyle = 'rgba(255,255,255,0.11)';
    ctx.beginPath();
    ctx.moveTo(x, y + h * 0.68);
    ctx.bezierCurveTo(
      x + w * 0.3,
      y + h * 0.56,
      x + w * 0.65,
      y + h * 0.78,
      x + w,
      y + h * 0.64
    );
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.moveTo(x, y + h * 0.8);
    ctx.bezierCurveTo(
      x + w * 0.35,
      y + h * 0.7,
      x + w * 0.7,
      y + h * 0.9,
      x + w,
      y + h * 0.76
    );
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    ctx.fill();
  } else if (
    tone === 'forest' ||
    tone === 'autumn' ||
    tone === 'snow' ||
    tone === 'grassland' ||
    tone === 'blossom'
  ) {
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x + w * 0.25, y + h * 0.52);
    ctx.lineTo(x + w * 0.55, y + h * 0.76);
    ctx.lineTo(x + w * 0.82, y + h * 0.44);
    ctx.lineTo(x + w, y + h * 0.68);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    ctx.fill();
  } else if (tone === 'desert') {
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.beginPath();
    ctx.moveTo(x, y + h * 0.72);
    ctx.quadraticCurveTo(x + w * 0.36, y + h * 0.54, x + w * 0.7, y + h * 0.74);
    ctx.quadraticCurveTo(x + w * 0.88, y + h * 0.82, x + w, y + h * 0.7);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (let i = 0; i < 6; i++) {
      const bx = x + 36 + i * 118;
      const bw = 72 + (i % 3) * 18;
      const bh = 80 + (i % 4) * 38;
      ctx.fillRect(bx, y + h - bh, bw, bh);
    }
  }

  ctx.restore();
}

function drawPerforatedTicketDivider(
  ctx: CanvasRenderingContext2D,
  cardX: number,
  cardW: number,
  dividerY: number,
  notchFill: string
) {
  ctx.save();
  ctx.strokeStyle = 'rgba(148,163,184,0.35)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(cardX + 34, dividerY);
  ctx.lineTo(cardX + cardW - 34, dividerY);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = notchFill;
  ctx.beginPath();
  ctx.arc(cardX, dividerY, 16, -Math.PI / 2, Math.PI / 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cardX + cardW, dividerY, 16, Math.PI / 2, -Math.PI / 2);
  ctx.fill();
  ctx.restore();
}

async function createQrImage(
  content: string,
  darkColor: string,
  size: number
): Promise<HTMLImageElement | null> {
  try {
    const qrDataUrl = await QRCode.toDataURL(content, {
      width: size,
      margin: 1,
      color: { dark: darkColor, light: '#FFFFFF' },
    });
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = qrDataUrl;
    });
    return img;
  } catch {
    return null;
  }
}

function drawFallbackQrMatrix(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string
) {
  ctx.fillStyle = color;
  const cell = Math.floor(size / 9);
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if ((r * 3 + c * 5) % 2 === 0 || (r < 3 && c < 3)) {
        ctx.fillRect(x + c * cell, y + r * cell, cell - 2, cell - 2);
      }
    }
  }
}

export function maskOrderIdForPoster(orderId: string): string {
  const trimmed = orderId.trim();
  if (trimmed.length <= 6) return 'YQ****';
  return `${trimmed.slice(0, 4)}****${trimmed.slice(-2)}`;
}

export function maskVoucherCodeForPoster(code: string): string {
  const trimmed = code.trim();
  if (trimmed.length <= 4) return '****';
  return `${trimmed.slice(0, 2)}****`;
}

async function loadPosterImage(src: string): Promise<HTMLImageElement | null> {
  if (!src || typeof Image === 'undefined') return null;
  return new Promise<HTMLImageElement | null>((resolve) => {
    let settled = false;
    const finish = (img: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(img);
    };
    const timer = window.setTimeout(() => finish(null), 6000);
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    if (/^https?:\/\//i.test(src)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        finish(img);
      } else {
        finish(null);
      }
    };
    img.onerror = () => finish(null);
    img.src = src;
  });
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const scale = Math.max(w / iw, h / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  const dx = x + (w - dw) / 2;
  const dy = y + (h - dh) / 2;
  ctx.drawImage(img, dx, dy, dw, dh);
}

function drawPosterPhotoShowcase(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  img: HTMLImageElement | null,
  palette: ThemePosterPalette,
  caption: string,
  subCaption: string,
  badgeText?: string
) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.3)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = palette.g1c;
  drawRoundRect(ctx, x, y, w, h, 28);
  ctx.fill();
  ctx.restore();

  ctx.save();
  drawRoundRect(ctx, x, y, w, h, 28);
  ctx.clip();

  if (img) {
    drawCoverImage(ctx, img, x, y, w, h);
  } else {
    const fallbackGrad = ctx.createLinearGradient(x, y, x + w, y + h);
    fallbackGrad.addColorStop(0, palette.g1a);
    fallbackGrad.addColorStop(0.55, palette.g1b);
    fallbackGrad.addColorStop(1, palette.g1c);
    ctx.fillStyle = fallbackGrad;
    ctx.fillRect(x, y, w, h);
    drawScenicBackdrop(ctx, x, y, w, h, palette.scenicTone);
  }

  // Subtle top highlight & bottom measured contrast scrim for caption legibility
  const topScrim = ctx.createLinearGradient(x, y, x, y + 64);
  topScrim.addColorStop(0, 'rgba(0,0,0,0.2)');
  topScrim.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = topScrim;
  ctx.fillRect(x, y, w, 64);

  const bottomScrim = ctx.createLinearGradient(x, y + h * 0.48, x, y + h);
  bottomScrim.addColorStop(0, 'rgba(0,0,0,0)');
  bottomScrim.addColorStop(0.6, 'rgba(0,0,0,0.34)');
  bottomScrim.addColorStop(1, 'rgba(0,0,0,0.72)');
  ctx.fillStyle = bottomScrim;
  ctx.fillRect(x, y + h * 0.48, w, h * 0.52);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 22px ${FONT_SANS}`;
  const captionLine = wrapTextLines(ctx, caption, w - 250, 1)[0] ?? caption;
  ctx.fillText(captionLine, x + 28, y + h - 48);

  ctx.fillStyle = 'rgba(255,255,255,0.84)';
  ctx.font = `500 17px ${FONT_SANS}`;
  const subLine = wrapTextLines(ctx, subCaption, w - 250, 1)[0] ?? subCaption;
  ctx.fillText(subLine, x + 28, y + h - 22);

  if (badgeText) {
    ctx.font = `700 16px ${FONT_SANS}`;
    const badgeW = Math.min(200, ctx.measureText(badgeText).width + 30);
    const bx = x + w - 24 - badgeW;
    const by = y + h - 56;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    drawRoundRect(ctx, bx, by, badgeW, 34, 17);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(badgeText, bx + 15, by + 23);
  }

  ctx.restore();

  // Crisp frame hairline border
  ctx.save();
  drawRoundRect(ctx, x, y, w, h, 28);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

async function renderProductPosterCanvas(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  pkg: PackageItem,
  aiSpec?: AiProductPosterSpec | null,
  photoSrc?: string,
  photoCaption?: string
): Promise<{ dataUrl: string; usedAiSpec: AiProductPosterSpec | null }> {
  const fallbackPalette = THEME_POSTER_PALETTES[pkg.theme];
  const palette: ThemePosterPalette = aiSpec?.posterPalette
    ? {
        ...fallbackPalette,
        ...aiSpec.posterPalette,
        scenicTone: fallbackPalette.scenicTone,
      }
    : fallbackPalette;
  const themeMeta = THEME_LIBRARY[pkg.theme];
  const defaultGalleryPhoto = getPackageGalleryByThemeOrId(
    pkg.id,
    pkg.theme,
    pkg.destination
  )[0];
  const resolvedPhotoSrc = photoSrc || defaultGalleryPhoto?.src || '';
  const resolvedPhotoCaption =
    photoCaption || defaultGalleryPhoto?.caption || `${pkg.destination}实景风光`;
  const heroPhotoImg = await loadPosterImage(resolvedPhotoSrc);

  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, palette.bgTop);
  bgGrad.addColorStop(1, palette.bgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  drawScenicBackdrop(ctx, 0, 0, W, 380, palette.scenicTone);

  // Header brand badge
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  drawRoundRect(ctx, 48, 46, 232, 40, 20);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 19px ${FONT_SANS}`;
  ctx.fillText('云栖度假 · 精选套餐推荐', 67, 73);

  // Theme badge
  const themeLabel = aiSpec?.moodTag
    ? `${themeMeta.name} · ${aiSpec.moodTag}`
    : `${themeMeta.name}主题`;
  ctx.font = `700 19px ${FONT_SANS}`;
  const themeTagW = Math.min(270, ctx.measureText(themeLabel).width + 42);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  drawRoundRect(ctx, W - 48 - themeTagW, 46, themeTagW, 40, 20);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(themeLabel, W - 48 - themeTagW + 21, 73);

  // Destination & duration
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = `600 22px ${FONT_SANS}`;
  ctx.fillText(
    `${pkg.destination} · ${pkg.duration} · ${pkg.sceneTag}`,
    48,
    126
  );

  // Main title
  const headlineText = aiSpec?.poeticHeadline || pkg.title;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 42px ${FONT_SERIF}`;
  const titleLines = wrapTextLines(ctx, headlineText, W - 96, 2);
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, 48, 180 + idx * 50);
  });

  // Subtitle
  const sublineText = aiSpec?.editorialSubline || pkg.subtitle || pkg.summary;
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = `500 20px ${FONT_SANS}`;
  const subLines = wrapTextLines(ctx, sublineText, W - 96, 2);
  const subStartY = titleLines.length > 1 ? 276 : 230;
  subLines.forEach((line, idx) => {
    ctx.fillText(line, 48, subStartY + idx * 28);
  });

  // Featured scenic photograph showcase
  const photoX = 44;
  const photoY = 336;
  const photoW = W - 88;
  const photoH = 334;
  drawPosterPhotoShowcase(
    ctx,
    photoX,
    photoY,
    photoW,
    photoH,
    heroPhotoImg,
    palette,
    resolvedPhotoCaption,
    `${pkg.destination} · 实景风物甄选`,
    `★ ${pkg.rating.toFixed(1)} 精选口碑`
  );

  // Light ticket card container
  const cardX = 44;
  const cardY = 692;
  const cardW = W - 88;
  const cardH = H - cardY - 44;

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.28)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = palette.lightCard;
  drawRoundRect(ctx, cardX, cardY, cardW, cardH, 30);
  ctx.fill();
  ctx.restore();

  // Rating / sold / price strip
  ctx.fillStyle = palette.accentSoft;
  drawRoundRect(ctx, cardX + 32, cardY + 28, cardW - 64, 112, 20);
  ctx.fill();

  ctx.fillStyle = palette.darkInk;
  ctx.font = `800 25px ${FONT_SANS}`;
  const cardTitleLine =
    wrapTextLines(ctx, pkg.title, cardW - 290, 1)[0] ?? pkg.title;
  ctx.fillText(cardTitleLine, cardX + 52, cardY + 70);

  ctx.fillStyle = palette.midInk;
  ctx.font = `600 18px ${FONT_SANS}`;
  ctx.fillText(
    `评分 ★ ${pkg.rating.toFixed(1)} · 已售 ${pkg.soldCount} 份 · ${pkg.serviceCount} 项全包权益`,
    cardX + 52,
    cardY + 108
  );

  ctx.fillStyle = palette.accent;
  ctx.font = `800 36px ${FONT_SANS}`;
  const priceStr = `¥${pkg.price.toLocaleString()}`;
  const priceW = ctx.measureText(priceStr).width;
  ctx.fillText(priceStr, cardX + cardW - 52 - priceW, cardY + 82);

  if (pkg.originalPrice) {
    ctx.fillStyle = palette.midInk;
    ctx.font = `600 17px ${FONT_SANS}`;
    const origStr = `原价 ¥${pkg.originalPrice.toLocaleString()}`;
    const origW = ctx.measureText(origStr).width;
    const origX = cardX + cardW - 52 - origW;
    const origY = cardY + 114;
    ctx.fillText(origStr, origX, origY);
    ctx.strokeStyle = palette.midInk;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(origX, origY - 6);
    ctx.lineTo(origX + origW, origY - 6);
    ctx.stroke();
  }

  // Highlights
  const highlights =
    aiSpec?.highlightPills?.length ? aiSpec.highlightPills : pkg.highlights;
  let py = cardY + 178;
  ctx.fillStyle = palette.darkInk;
  ctx.font = `800 21px ${FONT_SANS}`;
  ctx.fillText('一价全包核心礼遇', cardX + 34, py);
  py += 18;

  const allItems =
    pkg.services.length > 0
      ? pkg.services
      : highlights.map((h, i) => ({
          id: `hl-${i}`,
          category: '精选权益',
          title: h,
          merchant: pkg.destination,
          timeHint: '',
          detail: h,
          location: pkg.destination,
        }));
  const displayItems = allItems.slice(0, 4);

  displayItems.forEach((svc, idx) => {
    const rowY = py + idx * 72;
    ctx.fillStyle = '#FFFFFF';
    drawRoundRect(ctx, cardX + 32, rowY, cardW - 64, 62, 15);
    ctx.fill();
    ctx.strokeStyle = 'rgba(15,23,42,0.08)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = palette.accentSoft;
    drawRoundRect(ctx, cardX + 46, rowY + 14, 34, 34, 9);
    ctx.fill();
    ctx.fillStyle = palette.accent;
    ctx.font = `800 17px ${FONT_SANS}`;
    ctx.fillText(String(idx + 1).padStart(2, '0'), cardX + 52, rowY + 37);

    ctx.fillStyle = palette.darkInk;
    ctx.font = `700 21px ${FONT_SANS}`;
    ctx.fillText(
      wrapTextLines(ctx, svc.title, cardW - 210, 1)[0] ?? svc.title,
      cardX + 94,
      rowY + 31
    );

    ctx.fillStyle = palette.midInk;
    ctx.font = `500 16px ${FONT_SANS}`;
    const subMeta = [svc.category, svc.merchant, highlights[idx]]
      .filter(Boolean)
      .slice(0, 2)
      .join(' · ');
    ctx.fillText(
      wrapTextLines(ctx, subMeta, cardW - 210, 1)[0] ?? subMeta,
      cardX + 94,
      rowY + 52
    );
  });

  if (allItems.length > displayItems.length) {
    ctx.fillStyle = palette.midInk;
    ctx.font = `600 17px ${FONT_SANS}`;
    ctx.fillText(
      `另含 ${allItems.length - displayItems.length} 项全包权益，扫码查看完整清单`,
      cardX + 36,
      py + displayItems.length * 72 + 16
    );
  }

  // Perforated stub divider
  const dividerY = cardY + cardH - 210;
  drawPerforatedTicketDivider(ctx, cardX, cardW, dividerY, palette.bgBottom);

  // QR area
  const qrSize = 144;
  const qrX = cardX + 40;
  const qrY = dividerY + 28;
  const shareUrl = `https://yunqi.resort/pkg/${encodeURIComponent(pkg.id)}`;

  ctx.fillStyle = '#FFFFFF';
  drawRoundRect(ctx, qrX - 8, qrY - 8, qrSize + 16, qrSize + 16, 16);
  ctx.fill();

  const qrImg = await createQrImage(shareUrl, palette.darkInk, qrSize);
  if (qrImg) {
    ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
  } else {
    drawFallbackQrMatrix(ctx, qrX, qrY, qrSize, palette.darkInk);
  }

  const infoX = qrX + qrSize + 32;
  ctx.fillStyle = palette.darkInk;
  ctx.font = `800 24px ${FONT_SANS}`;
  ctx.fillText('扫码查看实时档期与详情', infoX, qrY + 40);

  ctx.fillStyle = palette.midInk;
  ctx.font = `500 18px ${FONT_SANS}`;
  ctx.fillText(
    `${pkg.destination} · 支持阶梯退改与在线选券`,
    infoX,
    qrY + 76
  );

  ctx.fillStyle = palette.accent;
  ctx.font = `700 19px ${FONT_SANS}`;
  const tagLine = `# ${highlights.slice(0, 3).join('  # ')}`;
  ctx.fillText(
    wrapTextLines(ctx, tagLine, cardX + cardW - infoX - 36, 1)[0] ?? tagLine,
    infoX,
    qrY + 118
  );

  return {
    dataUrl: canvasToDataUrl(ctx.canvas),
    usedAiSpec: aiSpec ?? null,
  };
}

async function renderOrderPosterCanvas(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  order: BookingOrder,
  themeOverride?: ThemeKey,
  privacyMask = true,
  photoSrc?: string,
  photoCaption?: string
): Promise<{ dataUrl: string }> {
  const effectiveTheme = themeOverride ?? order.theme;
  const palette = THEME_POSTER_PALETTES[effectiveTheme];
  const themeMeta = THEME_LIBRARY[effectiveTheme];
  const verifiedCount = order.steps.filter((s) => s.verified).length;
  const displayOrderId = privacyMask
    ? maskOrderIdForPoster(order.id)
    : order.id;
  const defaultGalleryPhoto = getPackageGalleryByThemeOrId(
    order.packageId,
    effectiveTheme,
    order.destination
  )[0];
  const resolvedPhotoSrc = photoSrc || defaultGalleryPhoto?.src || '';
  const resolvedPhotoCaption =
    photoCaption ||
    defaultGalleryPhoto?.caption ||
    `${order.destination} · 行程留念`;
  const heroPhotoImg = await loadPosterImage(resolvedPhotoSrc);

  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, palette.bgTop);
  bgGrad.addColorStop(1, palette.bgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  drawScenicBackdrop(ctx, 0, 0, W, 360, palette.scenicTone);

  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  drawRoundRect(ctx, 48, 46, 232, 40, 20);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 19px ${FONT_SANS}`;
  ctx.fillText(
    privacyMask ? '云栖度假 · 行程分享卡片' : '云栖度假 · 专属行程单',
    67,
    73
  );

  const themeTagText = `${themeMeta.name}主题`;
  ctx.font = `700 19px ${FONT_SANS}`;
  const themeTagW = ctx.measureText(themeTagText).width + 42;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  drawRoundRect(ctx, W - 48 - themeTagW, 46, themeTagW, 40, 20);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(themeTagText, W - 48 - themeTagW + 21, 73);

  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = `600 22px ${FONT_SANS}`;
  ctx.fillText(`${order.destination} · ${order.checkInDate} 入住`, 48, 126);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 44px ${FONT_SERIF}`;
  const titleLines = wrapTextLines(ctx, order.packageTitle, W - 96, 2);
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, 48, 180 + idx * 52);
  });

  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = `500 20px ${FONT_SANS}`;
  const metaLine = `订单号 ${displayOrderId} · ${order.guests} · 核销进度 ${verifiedCount}/${order.steps.length}`;
  ctx.fillText(metaLine, 48, titleLines.length > 1 ? 280 : 232);

  // Featured scenic photograph showcase
  drawPosterPhotoShowcase(
    ctx,
    44,
    310,
    W - 88,
    304,
    heroPhotoImg,
    palette,
    resolvedPhotoCaption,
    `${order.destination} · ${order.checkInDate} 旅程风光`,
    privacyMask ? '行程分享留念' : '专属行程凭证'
  );

  const cardX = 44;
  const cardY = 636;
  const cardW = W - 88;
  const cardH = H - cardY - 44;

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.28)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = palette.lightCard;
  drawRoundRect(ctx, cardX, cardY, cardW, cardH, 30);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = palette.accentSoft;
  drawRoundRect(ctx, cardX + 32, cardY + 28, cardW - 64, 88, 18);
  ctx.fill();

  ctx.fillStyle = palette.darkInk;
  ctx.font = `700 24px ${FONT_SANS}`;
  ctx.fillText(
    privacyMask
      ? '全包行程精选 · 凭证已开启隐私保护'
      : '一码通 · 全部权益核销凭证',
    cardX + 52,
    cardY + 68
  );

  ctx.fillStyle = palette.midInk;
  ctx.font = `500 18px ${FONT_SANS}`;
  ctx.fillText(
    privacyMask
      ? '核销码已自动脱敏 · 到店请使用行程页动态二维码'
      : '每项服务独立核销 · 任一步骤失败不消耗整体权益',
    cardX + 52,
    cardY + 100
  );

  const maxVisibleSteps = Math.min(order.steps.length, 5);
  const startY = cardY + 140;
  const rowHeight = 82;

  for (let i = 0; i < maxVisibleSteps; i++) {
    const step = order.steps[i];
    const rowY = startY + i * rowHeight;

    ctx.fillStyle = '#FFFFFF';
    drawRoundRect(ctx, cardX + 32, rowY, cardW - 64, 72, 16);
    ctx.fill();
    ctx.strokeStyle = step.verified
      ? 'rgba(16,185,129,0.35)'
      : 'rgba(15,23,42,0.08)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = step.verified ? '#059669' : palette.accent;
    ctx.beginPath();
    ctx.arc(cardX + 60, rowY + 36, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 14px ${FONT_SANS}`;
    ctx.fillText(
      step.verified ? '✓' : String(i + 1),
      cardX + 55,
      rowY + 41
    );

    ctx.fillStyle = palette.midInk;
    ctx.font = `600 16px ${FONT_SANS}`;
    ctx.fillText(`${step.day} · ${step.time}`, cardX + 88, rowY + 29);

    ctx.fillStyle = palette.darkInk;
    ctx.font = `700 21px ${FONT_SANS}`;
    const stepTitle =
      wrapTextLines(ctx, step.title, cardW - 280, 1)[0] ?? step.title;
    ctx.fillText(stepTitle, cardX + 88, rowY + 57);

    const badgeText = step.verified
      ? '已核销'
      : privacyMask
      ? maskVoucherCodeForPoster(step.code)
      : step.code;
    ctx.font = `700 17px ${FONT_SANS}`;
    const badgeW = Math.max(88, ctx.measureText(badgeText).width + 26);
    ctx.fillStyle = step.verified ? '#ECFDF5' : palette.accentSoft;
    drawRoundRect(ctx, cardX + cardW - 50 - badgeW, rowY + 19, badgeW, 34, 10);
    ctx.fill();

    ctx.fillStyle = step.verified ? '#047857' : palette.darkInk;
    ctx.fillText(badgeText, cardX + cardW - 50 - badgeW + 13, rowY + 42);
  }

  if (order.steps.length > maxVisibleSteps) {
    ctx.fillStyle = palette.midInk;
    ctx.font = `600 17px ${FONT_SANS}`;
    ctx.fillText(
      `另有 ${order.steps.length - maxVisibleSteps} 项行程服务，扫码或打开行程页查看全部`,
      cardX + 38,
      startY + maxVisibleSteps * rowHeight + 16
    );
  }

  const dividerY = cardY + cardH - 210;
  drawPerforatedTicketDivider(ctx, cardX, cardW, dividerY, palette.bgBottom);

  const qrSize = 144;
  const qrX = cardX + 40;
  const qrY = dividerY + 28;
  const qrPayload = privacyMask
    ? `https://yunqi.resort/share/trip/${encodeURIComponent(order.packageId)}`
    : order.qrPassCode;

  ctx.fillStyle = '#FFFFFF';
  drawRoundRect(ctx, qrX - 8, qrY - 8, qrSize + 16, qrSize + 16, 16);
  ctx.fill();

  const qrImg = await createQrImage(qrPayload, palette.darkInk, qrSize);
  if (qrImg) {
    ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
  } else {
    drawFallbackQrMatrix(ctx, qrX, qrY, qrSize, palette.darkInk);
  }

  const infoX = qrX + qrSize + 32;
  ctx.fillStyle = palette.darkInk;
  ctx.font = `700 24px ${FONT_SANS}`;
  ctx.fillText(
    privacyMask ? '同行灵感推荐 · 扫码浏览同款' : '到店出示此一码通',
    infoX,
    qrY + 40
  );

  ctx.fillStyle = palette.midInk;
  ctx.font = `500 18px ${FONT_SANS}`;
  ctx.fillText(
    privacyMask
      ? `${order.destination} · 隐匿订单与核销码，放心分享`
      : `通码凭证：${order.qrPassCode}`,
    infoX,
    qrY + 76
  );

  ctx.fillStyle = palette.accent;
  ctx.font = `700 19px ${FONT_SANS}`;
  ctx.fillText(
    `云栖度假 · ${order.destination}专属礼宾服务`,
    infoX,
    qrY + 118
  );

  return { dataUrl: canvasToDataUrl(ctx.canvas) };
}

function canvasToDataUrl(canvas: HTMLCanvasElement): string {
  const dataUrl = canvas.toDataURL('image/png');
  if (!dataUrl || dataUrl === 'data:,') {
    throw new Error('海报导出失败');
  }
  return dataUrl;
}

export async function generatePosterDataUrl(
  input: PosterRenderInput
): Promise<{ dataUrl: string; usedAiSpec: AiProductPosterSpec | null }> {
  const W = 900;
  const H = 1500;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('浏览器暂不支持 Canvas 海报绘制');
  }

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready.catch(() => undefined);
  }

  if (input.kind === 'product') {
    return renderProductPosterCanvas(
      ctx,
      W,
      H,
      input.pkg,
      input.aiSpec,
      input.photoSrc,
      input.photoCaption
    );
  }

  const res = await renderOrderPosterCanvas(
    ctx,
    W,
    H,
    input.order,
    input.themeOverride,
    input.privacyMask ?? true,
    input.photoSrc,
    input.photoCaption
  );
  return { dataUrl: res.dataUrl, usedAiSpec: null };
}
