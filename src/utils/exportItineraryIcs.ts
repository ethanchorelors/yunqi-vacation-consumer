import { BookingOrder, ItineraryStep } from '../types/resort';

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function foldIcsLine(line: string): string {
  // RFC 5545 建议单行不超过 75 字节；按 UTF-8 字节安全折行
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;

  const chunks: string[] = [];
  let current = '';
  let currentBytes = 0;

  for (const ch of line) {
    const chBytes = encoder.encode(ch).length;
    const limit = chunks.length === 0 ? 75 : 74; // 续行首部占用 1 个空格
    if (currentBytes + chBytes > limit && current.length > 0) {
      chunks.push(current);
      current = ch;
      currentBytes = chBytes;
    } else {
      current += ch;
      currentBytes += chBytes;
    }
  }
  if (current) chunks.push(current);
  return chunks.join('\r\n ');
}

function formatUtcIcsTimestamp(date: Date): string {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const min = String(date.getUTCMinutes()).padStart(2, '0');
  const ss = String(date.getUTCSeconds()).padStart(2, '0');
  return `${yyyy}${mm}${dd}T${hh}${min}${ss}Z`;
}

function parseStepUtcRange(
  checkInDate: string,
  step: ItineraryStep
): { startUtc: Date; endUtc: Date; timeEstimated: boolean } {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(checkInDate);
  const year = dateMatch ? Number(dateMatch[1]) : 2026;
  const month = dateMatch ? Number(dateMatch[2]) - 1 : 10;
  const day = dateMatch ? Number(dateMatch[3]) : 15;

  const dayOffsetMatch = /(\d+)/.exec(step.day);
  const dayOffset = dayOffsetMatch ? Math.max(0, Number(dayOffsetMatch[1]) - 1) : 0;

  const timeMatch = /(\d{1,2}):(\d{2})/.exec(step.time);
  const hour = timeMatch ? Number(timeMatch[1]) : 10;
  const minute = timeMatch ? Number(timeMatch[2]) : 0;

  // 按中国标准时间 (UTC+8) 转换为 UTC 时间戳，确保 Apple Calendar 与 Google Calendar 跨时区准确对齐
  const startUtcMs = Date.UTC(year, month, day + dayOffset, hour - 8, minute, 0);

  let durationMin = 90;
  if (/入住|接驳|接送|登船/.test(step.title)) {
    durationMin = 60;
  } else if (/海钓|徒步|滑雪|定向|体验|骑行/.test(step.title)) {
    durationMin = 120;
  }

  return {
    startUtc: new Date(startUtcMs),
    endUtc: new Date(startUtcMs + durationMin * 60 * 1000),
    timeEstimated: !timeMatch,
  };
}

export function buildItineraryIcsContent(order: BookingOrder): string {
  const dtStamp = formatUtcIcsTimestamp(new Date());

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Yunqi Resort//Itinerary Calendar//ZH',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(`${order.packageTitle}（${order.destination}）`)}`,
    'X-WR-TIMEZONE:Asia/Shanghai',
  ];

  order.steps.forEach((step) => {
    const { startUtc, endUtc, timeEstimated } = parseStepUtcRange(
      order.checkInDate,
      step
    );

    const descriptionParts = [
      `度假套餐：${order.packageTitle}（${order.destination}）`,
      `行程订单号：${order.id}`,
      `日程安排：${step.day} ${step.time}${timeEstimated ? '（待最终预约，暂按 10:00 预留）' : ''}`,
      `合作商家：${step.merchant}`,
      `分项核销码：${step.code}（${step.verified ? '已核销' : '待核销'}）`,
      `统一通行核销码：${order.qrPassCode}`,
    ];

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${order.id}-${step.id}@yunqi-resort.app`);
    lines.push(`DTSTAMP:${dtStamp}`);
    lines.push(`DTSTART:${formatUtcIcsTimestamp(startUtc)}`);
    lines.push(`DTEND:${formatUtcIcsTimestamp(endUtc)}`);
    lines.push(
      `SUMMARY:${escapeIcsText(`[${order.destination}] ${step.title}`)}`
    );
    lines.push(
      `LOCATION:${escapeIcsText(`${step.merchant} · ${step.location}`)}`
    );
    lines.push(`DESCRIPTION:${escapeIcsText(descriptionParts.join('\n'))}`);
    lines.push('STATUS:CONFIRMED');
    lines.push('BEGIN:VALARM');
    lines.push('TRIGGER:-PT30M');
    lines.push('ACTION:DISPLAY');
    lines.push(
      `DESCRIPTION:${escapeIcsText(`云栖行程提醒：30 分钟后前往 ${step.title}`)}`
    );
    lines.push('END:VALARM');
    lines.push('END:VEVENT');
  });

  lines.push('END:VCALENDAR');

  return lines.map(foldIcsLine).join('\r\n') + '\r\n';
}

export function exportItineraryIcs(order: BookingOrder): {
  fileName: string;
  eventCount: number;
} {
  const icsContent = buildItineraryIcsContent(order);
  const blob = new Blob([icsContent], {
    type: 'text/calendar;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);

  const safeTitle = order.packageTitle.replace(/[\\/:*?"<>|]/g, '_');
  const fileName = `${safeTitle}-${order.checkInDate}.ics`;

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 4000);

  return { fileName, eventCount: order.steps.length };
}
