import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ImagePlus,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { PACKAGES } from '../data/resortData';
import { BookingOrder, OrderMemoryPhoto, ThemeKey } from '../types/resort';
import {
  ItineraryLocale,
  translateDayLabel,
  translatePackageTitle,
} from '../utils/itineraryI18n';
import {
  PreparedPhotoSource,
  loadPreparedImage,
} from '../utils/photoWatermark';
import {
  PhotoWatermarkModal,
  WatermarkedPhotoResult,
} from './PhotoWatermarkModal';
import { MotionSheet } from './MotionPrimitives';

interface OrderMemoryPhotosProps {
  order: BookingOrder;
  appliedTheme: ThemeKey;
  locale?: ItineraryLocale;
  onAddPhoto: (orderId: string, photo: OrderMemoryPhoto) => void;
  onUpdatePhoto: (
    orderId: string,
    photoId: string,
    patch: Partial<Pick<OrderMemoryPhoto, 'day' | 'caption'>>
  ) => void;
  onDeletePhoto: (orderId: string, photoId: string) => void;
  onNotify: (msg: string, tone?: 'default' | 'warning') => void;
}

function getDayShortDate(checkInDate: string, dayLabel: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(checkInDate);
  const dMatch = /(\d+)/.exec(dayLabel);
  if (!m || !dMatch) return null;
  const offset = Math.max(0, Number(dMatch[1]) - 1);
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + offset);
  return `${String(dt.getMonth() + 1).padStart(2, '0')}/${String(dt.getDate()).padStart(2, '0')}`;
}

function formatCapturedTimestamp(date: Date): string {
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${mm}-${dd} ${hh}:${min}`;
}

export const OrderMemoryPhotos: React.FC<OrderMemoryPhotosProps> = ({
  order,
  appliedTheme,
  locale = 'zh',
  onAddPhoto,
  onUpdatePhoto,
  onDeletePhoto,
  onNotify,
}) => {
  const isEn = locale === 'en';
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const dayOptions = useMemo(() => {
    const pkg = PACKAGES.find((p) => p.id === order.packageId);
    const pkgMatch = pkg?.duration.match(/(\d+)\s*天/);
    const pkgDays = pkgMatch ? Number(pkgMatch[1]) : 2;
    const maxStepDay = order.steps.reduce((max, st) => {
      const m = /(\d+)/.exec(st.day);
      return m ? Math.max(max, Number(m[1])) : max;
    }, 1);
    const totalDays = Math.min(6, Math.max(2, pkgDays, maxStepDay));
    const set = new Set<string>(
      Array.from({ length: totalDays }, (_, i) => `第${i + 1}天`)
    );
    order.steps.forEach((st) => {
      if (st.day) set.add(st.day);
    });
    (order.photos ?? []).forEach((ph) => {
      if (ph.day) set.add(ph.day);
    });
    return Array.from(set).sort((a, b) => {
      const na = Number(/(\d+)/.exec(a)?.[1] ?? 99);
      const nb = Number(/(\d+)/.exec(b)?.[1] ?? 99);
      return na - nb;
    });
  }, [order.packageId, order.steps, order.photos]);

  const [dayFilter, setDayFilter] = useState<string>('all');
  const [captureDay, setCaptureDay] = useState<string>(() => dayOptions[0] ?? '第1天');
  const [isCapturing, setIsCapturing] = useState(false);
  const [pendingCapture, setPendingCapture] = useState<PreparedPhotoSource | null>(
    null
  );
  const [editingPhoto, setEditingPhoto] = useState<OrderMemoryPhoto | null>(null);
  const [draftCaption, setDraftCaption] = useState('');
  const [draftDay, setDraftDay] = useState('第1天');

  const photos = useMemo(() => order.photos ?? [], [order.photos]);

  const filteredPhotos = useMemo(() => {
    if (dayFilter === 'all') return photos;
    return photos.filter((p) => p.day === dayFilter);
  }, [photos, dayFilter]);

  // 将照片分配到左右两列实现紧凑相册瀑布流（左列首格预留给「+」拍摄入口）
  const { leftColumn, rightColumn } = useMemo(() => {
    const left: OrderMemoryPhoto[] = [];
    const right: OrderMemoryPhoto[] = [];
    let leftHeight = 0.85; // 预留给顶部「+」拍摄卡片的高度权重
    let rightHeight = 0;

    filteredPhotos.forEach((photo) => {
      const cardWeight = 1 / Math.max(0.68, photo.aspectRatio) + 0.14;
      if (leftHeight <= rightHeight) {
        left.push(photo);
        leftHeight += cardWeight;
      } else {
        right.push(photo);
        rightHeight += cardWeight;
      }
    });

    return { leftColumn: left, rightColumn: right };
  }, [filteredPhotos]);

  const triggerSystemCamera = (targetDay?: string) => {
    if (targetDay) {
      setCaptureDay(targetDay);
    }
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsCapturing(true);
    try {
      const prepared = await loadPreparedImage(file);
      setPendingCapture(prepared);
    } catch {
      onNotify(
        isEn
          ? 'Failed to load photo. Please try another image.'
          : '照片读取失败，请重试或换一张图片',
        'warning'
      );
    } finally {
      setIsCapturing(false);
    }
  };

  const handleConfirmWatermarkedPhoto = (result: WatermarkedPhotoResult) => {
    const photo: OrderMemoryPhoto = {
      id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      dataUrl: result.dataUrl,
      day: result.day,
      caption: result.caption,
      aspectRatio: result.aspectRatio,
      capturedAt: formatCapturedTimestamp(new Date()),
      watermark: result.watermark,
    };
    onAddPhoto(order.id, photo);
    setPendingCapture(null);
    setCaptureDay(result.day);
    if (dayFilter !== 'all' && dayFilter !== result.day) {
      setDayFilter(result.day);
    }
    const dayText = translateDayLabel(result.day, locale);
    onNotify(
      result.watermark
        ? isEn
          ? `Watermarked photo saved to ${dayText}`
          : `已叠加智能水印并保存至「${dayText}」相册`
        : isEn
        ? `Photo saved to ${dayText}`
        : `已保存至「${dayText}」回忆相册`
    );
  };

  const openPhotoEditor = (photo: OrderMemoryPhoto) => {
    setEditingPhoto(photo);
    setDraftCaption(photo.caption ?? '');
    setDraftDay(photo.day);
  };

  const renderPhotoCard = (photo: OrderMemoryPhoto) => {
    const shortDate = getDayShortDate(order.checkInDate, photo.day);
    const hasBakedWatermark =
      Boolean(photo.watermark) && photo.watermark?.style !== 'none';
    return (
      <button
        key={photo.id}
        type="button"
        onClick={() => openPhotoEditor(photo)}
        className="group relative w-full rounded-xl overflow-hidden border border-[var(--line)] bg-[var(--card)] text-left cursor-pointer shadow-2xs block"
      >
        <img
          src={photo.dataUrl}
          alt={photo.caption || `${order.destination} ${photo.day} 回忆照片`}
          className="w-full object-cover block"
          style={{ aspectRatio: String(photo.aspectRatio) }}
        />

        <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-black/60 backdrop-blur-xs text-[9.5px] font-bold text-white tabular-nums">
          {translateDayLabel(photo.day, locale)}
          {shortDate ? ` · ${shortDate}` : ''}
        </div>

        {(!hasBakedWatermark || photo.caption) && (
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent px-2 pt-5 pb-1.5">
            {photo.caption ? (
              <p className="text-[10.5px] font-semibold text-white line-clamp-2 leading-snug">
                {photo.caption}
              </p>
            ) : (
              <p className="text-[9.5px] text-white/85 tabular-nums">
                {photo.capturedAt}
              </p>
            )}
          </div>
        )}
      </button>
    );
  };

  return (
    <div className="rounded-2xl bg-[var(--bg)] border border-[var(--line)] p-3 space-y-2.5">
      {/* 隐藏的相册 / 相机文件调用输入 */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
        aria-label={isEn ? 'Upload or capture memory photo' : '上传或拍摄回忆照片'}
      />

      {/* 区块标题栏 */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Camera className="w-3.5 h-3.5 text-[var(--pri-d)] shrink-0" />
            <span className="text-xs font-extrabold text-[var(--tx)]">
              {isEn ? 'Memory Album' : '回忆照片'}
            </span>
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-white border border-[var(--line)] text-[var(--tx2)] tabular-nums">
              {isEn ? `${photos.length} photos` : `${photos.length} 张`}
            </span>
          </div>
          <p className="text-[10px] text-[var(--tx3)] mt-0.5">
            {isEn
              ? 'Upload photos with destination, date & mood watermarks'
              : '上传旅途照片，支持叠加目的地、日期与定制心情水印'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => triggerSystemCamera()}
          disabled={isCapturing}
          aria-label={isEn ? 'Add memory photo' : '添加回忆照片'}
          className="inline-flex items-center gap-1 px-3 min-h-[36px] rounded-xl text-[11px] font-extrabold text-white cursor-pointer shrink-0 shadow-xs disabled:opacity-60 whitespace-nowrap"
          style={{ backgroundColor: 'var(--pri-d)' }}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>
            {isCapturing
              ? isEn
                ? 'Loading...'
                : '读取中'
              : isEn
              ? 'Add Photo'
              : '上传 / 拍照片'}
          </span>
        </button>
      </div>

      {/* 天数筛选与拍摄关联天数选择器 */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
        <button
          type="button"
          onClick={() => setDayFilter('all')}
          className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold whitespace-nowrap cursor-pointer border transition-colors ${
            dayFilter === 'all'
              ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)]'
              : 'bg-white text-[var(--tx2)] border-[var(--line)]'
          }`}
        >
          {isEn ? `All (${photos.length})` : `全部 (${photos.length})`}
        </button>

        {dayOptions.map((day) => {
          const dayCount = photos.filter((p) => p.day === day).length;
          const active = dayFilter === day;
          const shortDate = getDayShortDate(order.checkInDate, day);
          return (
            <button
              key={day}
              type="button"
              onClick={() => {
                setDayFilter(day);
                setCaptureDay(day);
              }}
              className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold whitespace-nowrap cursor-pointer border transition-colors tabular-nums ${
                active
                  ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)]'
                  : 'bg-white text-[var(--tx2)] border-[var(--line)]'
              }`}
            >
              {translateDayLabel(day, locale)}
              {shortDate ? ` ${shortDate}` : ''}
              {dayCount > 0 ? ` (${dayCount})` : ''}
            </button>
          );
        })}
      </div>

      {/* 拍摄目标天数 quick selector（当筛选为「全部」时方便切换关联天数） */}
      {dayFilter === 'all' && (
        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white border border-[var(--line2)] text-[10.5px]">
          <span className="text-[var(--tx2)] font-semibold shrink-0">
            {isEn ? 'Link new photo to:' : '新照片默认关联：'}
          </span>
          <div className="flex items-center gap-1 overflow-x-auto">
            {dayOptions.map((day) => (
              <button
                key={day}
                type="button"
                onClick={() => setCaptureDay(day)}
                className={`px-2 py-0.5 rounded-md font-bold cursor-pointer whitespace-nowrap ${
                  captureDay === day
                    ? 'bg-[var(--pri-xl)] text-[var(--pri-d)]'
                    : 'text-[var(--tx3)] hover:text-[var(--tx2)]'
                }`}
              >
                {translateDayLabel(day, locale)}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 小相册双列瀑布流卡片 */}
      <div className="grid grid-cols-2 gap-2 items-start">
        {/* 左列：内置「+」拍摄入口卡片 + 瀑布流照片 */}
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => triggerSystemCamera()}
            disabled={isCapturing}
            className="w-full rounded-xl border-2 border-dashed border-[var(--pri)]/45 bg-[var(--pri-xl)]/65 hover:bg-[var(--pri-xl)] px-2.5 py-4 flex flex-col items-center justify-center text-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
          >
            <span className="w-8 h-8 rounded-full bg-white border border-[var(--pri)]/30 flex items-center justify-center text-[var(--pri-d)] shadow-2xs">
              <Plus className="w-4 h-4" />
            </span>
            <span className="text-[11px] font-extrabold text-[var(--pri-d)]">
              {isCapturing
                ? isEn
                  ? 'Preparing...'
                  : '正在读取...'
                : isEn
                ? 'Upload & Watermark'
                : '上传照片并加水印'}
            </span>
            <span className="text-[9.5px] font-semibold text-[var(--tx2)]">
              {isEn
                ? `Saves to ${translateDayLabel(captureDay, locale)}`
                : `将关联至 ${captureDay}`}
            </span>
          </button>

          {leftColumn.map((photo) => renderPhotoCard(photo))}
        </div>

        {/* 右列：瀑布流照片（无照片时展示轻量引导卡保持相册构图均衡） */}
        <div className="space-y-2">
          {filteredPhotos.length === 0 ? (
            <div className="rounded-xl bg-white border border-[var(--line)] px-3 py-4 flex flex-col items-center justify-center text-center gap-1.5 min-h-[112px]">
              <ImagePlus className="w-5 h-5 text-[var(--tx3)]" />
              <div className="text-[11px] font-bold text-[var(--tx)]">
                {dayFilter === 'all'
                  ? isEn
                    ? 'Capture Trip Moments'
                    : '记录旅途瞬间'
                  : isEn
                  ? `No photos on ${translateDayLabel(dayFilter, locale)}`
                  : `${dayFilter} 暂无照片`}
              </div>
              <p className="text-[10px] text-[var(--tx3)] leading-relaxed">
                {isEn
                  ? 'Snap coastal views, mist, or dining highlights into your day gallery'
                  : '随手拍下海风、山雾或美食，自动整理为分日瀑布流相册'}
              </p>
            </div>
          ) : (
            rightColumn.map((photo) => renderPhotoCard(photo))
          )}
        </div>
      </div>

      {/* 回忆照片大图预览与天数/备注编辑抽屉 */}
      <AnimatePresence>
        {editingPhoto && (
          <MotionSheet
            key="memory-photo-sheet"
            onClose={() => setEditingPhoto(null)}
            dataTheme={appliedTheme}
            ariaLabel="编辑回忆照片"
            sheetClassName="bg-[var(--card)] border-t border-[var(--line)] w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] rounded-t-3xl px-4 sm:px-6 pt-2.5 pb-5 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onUpdatePhoto(order.id, editingPhoto.id, {
                  day: draftDay,
                  caption: draftCaption.trim() || undefined,
                });
                setEditingPhoto(null);
                onNotify('已更新照片所属天数与说明');
              }}
              className="space-y-3.5 mt-2"
            >

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--tx)]">
                  <Sparkles className="w-3.5 h-3.5 text-[var(--pri-d)]" />
                  <span>
                    {translatePackageTitle(order.packageTitle, locale)} ·{' '}
                    {isEn ? 'Photo Details' : '回忆详情'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingPhoto(null)}
                  aria-label={isEn ? 'Close photo details' : '关闭照片详情'}
                  className="w-8 h-8 rounded-full bg-[var(--bg)] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="rounded-2xl overflow-hidden bg-slate-100 border border-[var(--line)]">
                <img
                  src={editingPhoto.dataUrl}
                  alt={editingPhoto.caption || '回忆照片大图'}
                  className="w-full max-h-[260px] object-contain mx-auto block"
                />
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-[var(--tx2)]">
                  {isEn ? 'Itinerary Day' : '关联行程天数'}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {dayOptions.map((day) => {
                    const active = draftDay === day;
                    const shortDate = getDayShortDate(order.checkInDate, day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => setDraftDay(day)}
                        className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer tabular-nums ${
                          active
                            ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)]'
                            : 'bg-[var(--bg)] text-[var(--tx2)] border-[var(--line)]'
                        }`}
                      >
                        {translateDayLabel(day, locale)}
                        {shortDate ? ` (${shortDate})` : ''}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor={`photo-caption-${editingPhoto.id}`}
                  className="block text-[11px] font-bold text-[var(--tx2)] mb-1"
                >
                  {isEn ? 'Caption (Optional)' : '瞬间配文（选填）'}
                </label>
                <input
                  id={`photo-caption-${editingPhoto.id}`}
                  type="text"
                  maxLength={40}
                  value={draftCaption}
                  onChange={(e) => setDraftCaption(e.target.value)}
                  placeholder={isEn ? 'Add a quick memory note...' : '记录当时的风景或心情...'}
                  className="w-full px-3 py-2 text-xs bg-[var(--bg)] border border-[var(--line)] rounded-xl"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onDeletePhoto(order.id, editingPhoto.id);
                    setEditingPhoto(null);
                    onNotify(isEn ? 'Photo removed from album' : '已从回忆相册移除该照片');
                  }}
                  className="inline-flex items-center justify-center gap-1 px-3.5 py-2.5 rounded-full border border-red-200 bg-red-50 text-red-700 text-xs font-bold cursor-pointer min-h-[42px]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Delete' : '删除'}</span>
                </button>

                <button
                  type="submit"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full text-xs font-extrabold text-white cursor-pointer min-h-[42px]"
                  style={{ backgroundColor: 'var(--pri-d)' }}
                >
                  <Check className="w-4 h-4" />
                  <span>{isEn ? 'Save Changes' : '保存修改'}</span>
                </button>
              </div>
            </form>
          </MotionSheet>
        )}
      </AnimatePresence>
      {/* 智能水印叠加编辑器抽屉 */}
      <PhotoWatermarkModal
        preparedSource={pendingCapture}
        order={order}
        appliedTheme={appliedTheme}
        locale={locale}
        initialDay={captureDay}
        dayOptions={dayOptions}
        onClose={() => setPendingCapture(null)}
        onConfirm={handleConfirmWatermarkedPhoto}
      />
    </div>
  );
};
