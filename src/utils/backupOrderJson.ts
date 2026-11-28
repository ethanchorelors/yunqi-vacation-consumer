import { BookingOrder } from '../types/resort';

interface SaveFilePickerOptions {
  suggestedName?: string;
  types?: Array<{
    description?: string;
    accept: Record<string, string[]>;
  }>;
}

interface FileSystemWritableStreamLike {
  write: (data: string | Blob) => Promise<void>;
  close: () => Promise<void>;
}

interface FileSystemFileHandleLike {
  createWritable: () => Promise<FileSystemWritableStreamLike>;
}

type WindowWithFilePicker = Window & {
  showSaveFilePicker?: (
    options?: SaveFilePickerOptions
  ) => Promise<FileSystemFileHandleLike>;
};

export interface BackupOrderResult {
  status: 'saved' | 'cancelled';
  method?: 'fs-access' | 'download-fallback';
  fileName?: string;
}

function formatLocalTimestamp(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`;
}

export async function backupOrderJsonToLocal(
  order: BookingOrder
): Promise<BackupOrderResult> {
  const now = new Date();
  const safeTitle = order.packageTitle.replace(/[\\/:*?"<>|]/g, '_');
  const fileName = `${order.id}-${safeTitle}-backup.json`;

  const payload = {
    schema: 'yunqi-resort-order-backup/v1',
    exportedAt: now.toISOString(),
    exportedAtLocal: formatLocalTimestamp(now),
    source: '云栖度假 · 离线行程容灾备份',
    order,
  };
  const jsonContent = JSON.stringify(payload, null, 2);

  const win = window as WindowWithFilePicker;
  if (typeof win.showSaveFilePicker === 'function') {
    try {
      const handle = await win.showSaveFilePicker({
        suggestedName: fileName,
        types: [
          {
            description: '行程备份 JSON 文件',
            accept: { 'application/json': ['.json'] },
          },
        ],
      });
      const writable = await handle.createWritable();
      await writable.write(jsonContent);
      await writable.close();
      return { status: 'saved', method: 'fs-access', fileName };
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return { status: 'cancelled' };
      }
      // 跨源 iframe 或浏览器权限受限时降级为 Blob 下载，确保离线备份始终可达
    }
  }

  const blob = new Blob([jsonContent], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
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

  return { status: 'saved', method: 'download-fallback', fileName };
}
