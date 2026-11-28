import { jsPDF } from 'jspdf';
import { THEME_LIBRARY } from '../data/resortData';
import { BookingOrder, ItineraryStep, ThemeKey } from '../types/resort';

interface ThemePalette {
  pri: string;
  priDark: string;
  priLight: string;
  priTint: string;
  gStart: string;
  gEnd: string;
}

const PDF_THEME_PALETTES: Record<ThemeKey, ThemePalette> = {
  ocean: {
    pri: '#0b73aa',
    priDark: '#08557f',
    priLight: '#e3f1fa',
    priTint: '#f2f9fd',
    gStart: '#2b92c9',
    gEnd: '#0d588a',
  },
  forest: {
    pri: '#10786c',
    priDark: '#0a584f',
    priLight: '#e4f2f0',
    priTint: '#f1f8f7',
    gStart: '#41a884',
    gEnd: '#176953',
  },
  heritage: {
    pri: '#7d4f32',
    priDark: '#5c3821',
    priLight: '#f4eae2',
    priTint: '#fbf6f1',
    gStart: '#b3997b',
    gEnd: '#755b40',
  },
  grassland: {
    pri: '#588620',
    priDark: '#416515',
    priLight: '#edf5e1',
    priTint: '#f6faf0',
    gStart: '#82ba49',
    gEnd: '#497e23',
  },
  snow: {
    pri: '#3c6e96',
    priDark: '#294f6e',
    priLight: '#e8f1f8',
    priTint: '#f4f9fc',
    gStart: '#7aa9cc',
    gEnd: '#3c6e96',
  },
  city: {
    pri: '#4c4dc2',
    priDark: '#353496',
    priLight: '#ececfb',
    priTint: '#f6f6fd',
    gStart: '#7878e3',
    gEnd: '#4344b0',
  },
  desert: {
    pri: '#b85a1c',
    priDark: '#8f400e',
    priLight: '#fbeee4',
    priTint: '#fdf7f2',
    gStart: '#d98245',
    gEnd: '#914416',
  },
  blossom: {
    pri: '#a9385a',
    priDark: '#832542',
    priLight: '#fae8ee',
    priTint: '#fdf4f7',
    gStart: '#d67693',
    gEnd: '#943453',
  },
  autumn: {
    pri: '#9a6710',
    priDark: '#744c07',
    priLight: '#faf0d7',
    priTint: '#fdf8eb',
    gStart: '#d49b38',
    gEnd: '#8a5b11',
  },
};

const FONT_SANS =
  '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const FONT_SERIF =
  '"Noto Serif SC", "Songti SC", "PingFang SC", Georgia, serif';

function getStepDateLabel(checkInDate: string, dayLabel: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(checkInDate);
  const dMatch = /(\d+)/.exec(dayLabel);
  if (!m) return checkInDate;
  const offset = dMatch ? Math.max(0, Number(dMatch[1]) - 1) : 0;
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + offset);
  return `${String(dt.getMonth() + 1).padStart(2, '0')}/${String(dt.getDate()).padStart(2, '0')}`;
}

function formatExportTime(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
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
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const chars = Array.from(text);
  const lines: string[] = [];
  let current = '';

  for (const ch of chars) {
    const test = current + ch;
    if (ctx.measureText(test).width > maxWidth && current.length > 0) {
      lines.push(current);
      current = ch;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

function drawDeterministicQr(
  ctx: CanvasRenderingContext2D,
  seedText: string,
  x: number,
  y: number,
  size: number,
  fgColor: string
) {
  const grid = 21;
  const cell = size / grid;

  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const isFinderCell = (r: number, c: number, fr: number, fc: number) => {
    const dr = r - fr;
    const dc = c - fc;
    if (dr < 0 || dr > 6 || dc < 0 || dc > 6) return null;
    if (dr === 0 || dr === 6 || dc === 0 || dc === 6) return true;
    if (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4) return true;
    return false;
  };

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x, y, size, size);

  ctx.fillStyle = fgColor;
  for (let r = 0; r < grid; r++) {
    for (let c = 0; c < grid; c++) {
      const f1 = isFinderCell(r, c, 0, 0);
      const f2 = isFinderCell(r, c, 0, grid - 7);
      const f3 = isFinderCell(r, c, grid - 7, 0);
      if (f1 !== null || f2 !== null || f3 !== null) {
        if (f1 === true || f2 === true || f3 === true) {
          ctx.fillRect(x + c * cell, y + r * cell, Math.ceil(cell), Math.ceil(cell));
        }
        continue;
      }
      // 保留定位框周围 1px 静默区
      if (
        (r === 7 && (c <= 7 || c >= grid - 8)) ||
        (c === 7 && (r <= 7 || r >= grid - 8)) ||
        (r === grid - 8 && c <= 7) ||
        (c === grid - 8 && r <= 7)
      ) {
        continue;
      }

      const bitSeed = (hash ^ (r * 31 + c * 17) ^ ((r + 3) * (c + 5))) >>> 0;
      if (bitSeed % 11 < 5) {
        ctx.fillRect(x + c * cell, y + r * cell, Math.ceil(cell), Math.ceil(cell));
      }
    }
  }
}

interface MeasuredStepLayout {
  step: ItineraryStep;
  index: number;
  titleLines: string[];
  locationLines: string[];
  cardHeight: number;
}

export async function exportItineraryPdf(
  order: BookingOrder,
  appliedTheme: ThemeKey
): Promise<string> {
  const palette = PDF_THEME_PALETTES[appliedTheme] ?? PDF_THEME_PALETTES.ocean;
  const themeMeta = THEME_LIBRARY[order.theme];
  const verifiedCount = order.steps.filter((s) => s.verified).length;

  const pageWidthPx = 780;
  const padX = 36;
  const contentW = pageWidthPx - padX * 2;
  const maxPageHeightPx = 1480;
  const footerHeightPx = 68;
  const pageWidthMm = 105; // 移动端单栏阅读适配宽度

  // 预测量所有步骤卡片高度以支持自动安全分页
  const measureCanvas = document.createElement('canvas');
  measureCanvas.width = pageWidthPx;
  measureCanvas.height = 100;
  const mCtx = measureCanvas.getContext('2d');
  if (!mCtx) {
    throw new Error('无法初始化 PDF 绘制画布');
  }

  const measuredSteps: MeasuredStepLayout[] = order.steps.map((step, index) => {
    mCtx.font = `700 22px ${FONT_SANS}`;
    const titleLines = wrapCanvasText(mCtx, step.title, contentW - 140);
    mCtx.font = `500 17px ${FONT_SANS}`;
    const locationLines = wrapCanvasText(
      mCtx,
      `${step.merchant} · ${step.location}`,
      contentW - 44
    );

    const cardHeight =
      22 + // top pad
      28 + // day/time & code row
      10 +
      titleLines.length * 30 +
      8 +
      locationLines.length * 24 +
      20; // bottom pad

    return { step, index, titleLines, locationLines, cardHeight };
  });

  // 首页头部高度（Banner + 统一核销码卡片 + 列表小标题）
  const firstPageHeaderH = 290 + 18 + 184 + 26 + 38;
  const continuationHeaderH = 98;

  const pages: MeasuredStepLayout[][] = [];
  let currentGroup: MeasuredStepLayout[] = [];
  let cursorY = firstPageHeaderH;

  for (const item of measuredSteps) {
    const gap = currentGroup.length > 0 ? 14 : 0;
    if (
      currentGroup.length > 0 &&
      cursorY + gap + item.cardHeight + footerHeightPx + 20 > maxPageHeightPx
    ) {
      pages.push(currentGroup);
      currentGroup = [item];
      cursorY = continuationHeaderH + item.cardHeight;
    } else {
      cursorY += gap + item.cardHeight;
      currentGroup.push(item);
    }
  }
  if (currentGroup.length > 0 || pages.length === 0) {
    pages.push(currentGroup);
  }

  const exportedAtLabel = formatExportTime(new Date());
  const totalPages = pages.length;

  let doc: jsPDF | null = null;

  for (let pageIdx = 0; pageIdx < pages.length; pageIdx++) {
    const stepItems = pages[pageIdx];
    const isFirstPage = pageIdx === 0;
    const stepsTotalH = stepItems.reduce(
      (acc, item, i) => acc + item.cardHeight + (i > 0 ? 14 : 0),
      0
    );
    const bodyBottomY =
      (isFirstPage ? firstPageHeaderH : continuationHeaderH) + stepsTotalH;
    const rawPageH = bodyBottomY + 26 + footerHeightPx;
    const pageHeightPx = isFirstPage
      ? Math.max(820, rawPageH)
      : Math.max(540, rawPageH);
    const pageHeightMm = Number(
      ((pageHeightPx / pageWidthPx) * pageWidthMm).toFixed(2)
    );

    const canvas = document.createElement('canvas');
    canvas.width = pageWidthPx;
    canvas.height = pageHeightPx;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    // 背景
    ctx.fillStyle = '#f4f6f5';
    ctx.fillRect(0, 0, pageWidthPx, pageHeightPx);

    let y = 0;

    if (isFirstPage) {
      // 主题渐变头图卡片
      const bannerH = 290;
      const grad = ctx.createLinearGradient(0, 0, pageWidthPx, bannerH);
      grad.addColorStop(0, palette.gStart);
      grad.addColorStop(1, palette.gEnd);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, pageWidthPx, bannerH);

      // 装饰柔光圆
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.beginPath();
      ctx.arc(pageWidthPx - 60, 44, 110, 0, Math.PI * 2);
      ctx.fill();

      // 顶部标签与订单号
      ctx.font = `700 17px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fillText(`云栖度假 · 电子行程单 · ${themeMeta.name}主题`, padX, 46);

      ctx.textAlign = 'right';
      ctx.font = `600 16px ${FONT_SANS}`;
      ctx.fillText(order.id, pageWidthPx - padX, 46);
      ctx.textAlign = 'left';

      // 主标题
      ctx.font = `700 34px ${FONT_SERIF}`;
      ctx.fillStyle = '#ffffff';
      const bannerTitleLines = wrapCanvasText(ctx, order.packageTitle, contentW).slice(
        0,
        2
      );
      let titleY = 104;
      bannerTitleLines.forEach((line) => {
        ctx.fillText(line, padX, titleY);
        titleY += 42;
      });

      // 行程关键信息条
      const metaBoxY = 198;
      drawRoundedRectPath(ctx, padX, metaBoxY, contentW, 64, 16);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fill();

      const metaCols = [
        { label: '目的地', val: order.destination },
        { label: '出发日期', val: order.checkInDate },
        { label: '出行人数', val: order.guests },
        { label: '核销进度', val: `${verifiedCount}/${order.steps.length}` },
      ];
      const colW = contentW / metaCols.length;
      metaCols.forEach((col, i) => {
        const cx = padX + i * colW + 14;
        ctx.font = `500 13px ${FONT_SANS}`;
        ctx.fillStyle = 'rgba(255,255,255,0.82)';
        ctx.fillText(col.label, cx, metaBoxY + 23);
        ctx.font = `700 16px ${FONT_SANS}`;
        ctx.fillStyle = '#ffffff';
        ctx.fillText(col.val, cx, metaBoxY + 48);
      });

      y = bannerH + 18;

      // 统一核销通行码卡片
      const qrCardH = 184;
      drawRoundedRectPath(ctx, padX, y, contentW, qrCardH, 22);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#e4eae9';
      ctx.lineWidth = 2;
      ctx.stroke();

      // 左侧二维码方块
      const qrBoxSize = 136;
      const qrX = padX + 22;
      const qrY = y + 24;
      drawRoundedRectPath(ctx, qrX - 6, qrY - 6, qrBoxSize + 12, qrBoxSize + 12, 14);
      ctx.fillStyle = palette.priTint;
      ctx.fill();
      drawDeterministicQr(
        ctx,
        order.qrPassCode,
        qrX,
        qrY,
        qrBoxSize,
        palette.priDark
      );

      // 右侧通行码信息
      const infoX = qrX + qrBoxSize + 24;
      ctx.font = `700 15px ${FONT_SANS}`;
      ctx.fillStyle = palette.priDark;
      ctx.fillText('一价全包统一核销码', infoX, y + 48);

      ctx.font = `800 22px ${FONT_SANS}`;
      ctx.fillStyle = '#182625';
      ctx.fillText(order.qrPassCode, infoX, y + 84);

      ctx.font = `500 15px ${FONT_SANS}`;
      ctx.fillStyle = '#516361';
      const hintLines = wrapCanvasText(
        ctx,
        '住宿、餐饮与在地活动均可出示此码或下方分项核销码扫码履约',
        contentW - (infoX - padX) - 20
      ).slice(0, 2);
      let hy = y + 116;
      hintLines.forEach((hl) => {
        ctx.fillText(hl, infoX, hy);
        hy += 22;
      });

      ctx.font = `700 16px ${FONT_SANS}`;
      ctx.fillStyle = palette.priDark;
      ctx.fillText(`订单金额 ¥${order.totalPrice.toLocaleString()}`, infoX, y + 164);

      y += qrCardH + 26;

      // 区块标题
      ctx.font = `800 20px ${FONT_SANS}`;
      ctx.fillStyle = '#182625';
      ctx.fillText('行程步骤与时间安排', padX, y + 24);
      ctx.textAlign = 'right';
      ctx.font = `600 15px ${FONT_SANS}`;
      ctx.fillStyle = '#788a87';
      ctx.fillText(`共 ${order.steps.length} 项服务`, pageWidthPx - padX, y + 24);
      ctx.textAlign = 'left';

      y += 38;
    } else {
      // 续页紧凑页眉
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, pageWidthPx, 74);
      ctx.fillStyle = '#e4eae9';
      ctx.fillRect(0, 73, pageWidthPx, 2);

      ctx.font = `700 18px ${FONT_SANS}`;
      ctx.fillStyle = palette.priDark;
      ctx.fillText(`${order.packageTitle} · 行程续页`, padX, 45);
      ctx.textAlign = 'right';
      ctx.font = `600 15px ${FONT_SANS}`;
      ctx.fillStyle = '#788a87';
      ctx.fillText(order.id, pageWidthPx - padX, 45);
      ctx.textAlign = 'left';
      y = continuationHeaderH;
    }

    // 渲染每项行程步骤卡片
    stepItems.forEach((item, idx) => {
      if (idx > 0) y += 14;
      const { step, index, titleLines, locationLines, cardHeight } = item;
      const dateStr = getStepDateLabel(order.checkInDate, step.day);

      drawRoundedRectPath(ctx, padX, y, contentW, cardHeight, 18);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = step.verified ? '#bbf7d0' : '#e4eae9';
      ctx.lineWidth = 2;
      ctx.stroke();

      // 左侧主题色竖条
      drawRoundedRectPath(ctx, padX + 12, y + 18, 6, cardHeight - 36, 3);
      ctx.fillStyle = step.verified ? '#059669' : palette.pri;
      ctx.fill();

      const innerX = padX + 30;
      const rowY = y + 40;

      // 日期 & 时间标头
      ctx.font = `700 16px ${FONT_SANS}`;
      ctx.fillStyle = palette.priDark;
      ctx.fillText(
        `${String(index + 1).padStart(2, '0')} · ${step.day} (${dateStr}) · ${step.time}`,
        innerX,
        rowY
      );

      // 右上角核销码 / 状态胶囊
      const badgeLabel = step.verified ? `已核销 · ${step.code}` : `核销码 ${step.code}`;
      ctx.font = `700 14px ${FONT_SANS}`;
      const badgeW = Math.ceil(ctx.measureText(badgeLabel).width) + 22;
      const badgeX = padX + contentW - badgeW - 18;
      const badgeY = y + 18;
      drawRoundedRectPath(ctx, badgeX, badgeY, badgeW, 30, 8);
      ctx.fillStyle = step.verified ? '#ecfdf5' : palette.priLight;
      ctx.fill();

      ctx.fillStyle = step.verified ? '#047857' : palette.priDark;
      ctx.fillText(badgeLabel, badgeX + 11, badgeY + 20);

      // 步骤名称
      let textY = rowY + 34;
      ctx.font = `700 22px ${FONT_SANS}`;
      ctx.fillStyle = '#182625';
      titleLines.forEach((line) => {
        ctx.fillText(line, innerX, textY);
        textY += 30;
      });

      // 商家与地点
      textY += 2;
      ctx.font = `500 17px ${FONT_SANS}`;
      ctx.fillStyle = '#516361';
      locationLines.forEach((line) => {
        ctx.fillText(line, innerX, textY);
        textY += 24;
      });

      y += cardHeight;
    });

    // 底部页脚
    const footerY = pageHeightPx - 26;
    ctx.font = `500 14px ${FONT_SANS}`;
    ctx.fillStyle = '#788a87';
    ctx.fillText(`导出时间 ${exportedAtLabel} · 云栖度假电子行程单`, padX, footerY);
    ctx.textAlign = 'right';
    ctx.fillText(`第 ${pageIdx + 1} / ${totalPages} 页`, pageWidthPx - padX, footerY);
    ctx.textAlign = 'left';

    const imgData = canvas.toDataURL('image/png');
    if (!doc) {
      doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: [pageWidthMm, pageHeightMm],
        compress: true,
      });
    } else {
      doc.addPage([pageWidthMm, pageHeightMm], 'portrait');
    }
    doc.addImage(imgData, 'PNG', 0, 0, pageWidthMm, pageHeightMm, undefined, 'FAST');
  }

  const safeTitle = order.packageTitle.replace(/[\\/:*?"<>|]/g, '_');
  const fileName = `${safeTitle}-行程单-${order.checkInDate}.pdf`;
  if (!doc) {
    throw new Error('无法生成 PDF 文档');
  }
  doc.save(fileName);
  return fileName;
}
