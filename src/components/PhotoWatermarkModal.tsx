import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  Layers,
  MapPin,
  Smile,
  Sparkles,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { THEME_LIBRARY } from '../data/resortData';
import {
  BookingOrder,
  OrderPhotoWatermarkMeta,
  PhotoWatermarkStyle,
  ThemeKey,
} from '../types/resort';
import {
  ItineraryLocale,
  translateDayLabel,
  translateDestination,
} from '../utils/itineraryI18n';
import {
  MOOD_PRESETS,
  PreparedPhotoSource,
  WATERMARK_STYLES,
  formatWatermarkDate,
  renderWatermarkedToCanvas,
} from '../utils/photoWatermark';
import { APPLE_EASE, APPLE_SPRING_SHEET } from '../utils/motionPrimitives';

export interface WatermarkedPhotoResult {
  dataUrl: string;
  aspectRatio: number;
  day: string;
  caption?: string;
  watermark?: OrderPhotoWatermarkMeta;
}

interface PhotoWatermarkModalProps {
  preparedSource: PreparedPhotoSource | null;
  order: BookingOrder;
  appliedTheme: ThemeKey;
  locale: ItineraryLocale;
  initialDay: string;
  dayOptions: string[];
  onClose: () => void;
  onConfirm: (result: WatermarkedPhotoResult) => void;
}

export const PhotoWatermarkModal: React.FC<PhotoWatermarkModalProps> = ({
  preparedSource,
  order,
  appliedTheme,
  locale,
  initialDay,
  dayOptions,
  onClose,
  onConfirm,
}) => {
  const isEn = locale === 'en';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const aspectRatioRef = useRef<number>(1);

  const [styleId, setStyleId] = useState<PhotoWatermarkStyle>('editorial');
  const [includeDestination, setIncludeDestination] = useState(true);
  const [includeDate, setIncludeDate] = useState(true);
  const [includeMood, setIncludeMood] = useState(true);
  const [moodText, setMoodText] = useState<string>(
    isEn ? MOOD_PRESETS[0].en : MOOD_PRESETS[0].zh
  );
  const [selectedDay, setSelectedDay] = useState<string>(initialDay);
  const [caption, setCaption] = useState('');
  const [isExporting, setIsExporting] = useState(false);

  // Reset per-upload fields whenever a new image opens the composer
  useEffect(() => {
    if (!preparedSource) return;
    setSelectedDay(initialDay);
    setCaption('');
    setIsExporting(false);
    setMoodText((prev) =>
      prev.trim() ? prev : isEn ? MOOD_PRESETS[0].en : MOOD_PRESETS[0].zh
    );
  }, [preparedSource, initialDay, isEn]);

  const destinationLabel = useMemo(
    () => translateDestination(order.destination, locale),
    [order.destination, locale]
  );

  const dateLabel = useMemo(
    () => formatWatermarkDate(order.checkInDate, selectedDay, locale),
    [order.checkInDate, selectedDay, locale]
  );

  const accentColor = useMemo(
    () => THEME_LIBRARY[order.theme]?.swatch || '#0B73AA',
    [order.theme]
  );

  const activeLayerCount =
    (includeDestination ? 1 : 0) +
    (includeDate ? 1 : 0) +
    (includeMood && moodText.trim() ? 1 : 0);

  // Live WYSIWYG canvas preview
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!preparedSource || !canvas) return;
    const { aspectRatio } = renderWatermarkedToCanvas(
      preparedSource.img,
      preparedSource.baseWidth,
      preparedSource.baseHeight,
      canvas,
      {
        style: styleId,
        includeDestination,
        destinationText: destinationLabel,
        includeDate,
        dateText: dateLabel,
        includeMood,
        moodText,
        accentColor,
        locale,
      }
    );
    aspectRatioRef.current = aspectRatio;
  }, [
    preparedSource,
    styleId,
    includeDestination,
    destinationLabel,
    includeDate,
    dateLabel,
    includeMood,
    moodText,
    accentColor,
    locale,
  ]);

  const handleSave = () => {
    const canvas = canvasRef.current;
    if (!canvas || !preparedSource || isExporting) return;

    setIsExporting(true);
    try {
      const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
      const effectiveStyle: PhotoWatermarkStyle =
        styleId === 'none' || (activeLayerCount === 0 && styleId !== 'polaroid')
          ? 'none'
          : styleId;

      const watermarkMeta: OrderPhotoWatermarkMeta | undefined =
        effectiveStyle === 'none'
          ? undefined
          : {
              style: effectiveStyle,
              destination: includeDestination ? destinationLabel : undefined,
              dateLabel: includeDate ? dateLabel : undefined,
              moodTag:
                includeMood && moodText.trim() ? moodText.trim() : undefined,
            };

      onConfirm({
        dataUrl,
        aspectRatio: aspectRatioRef.current,
        day: selectedDay,
        caption: caption.trim() || undefined,
        watermark: watermarkMeta,
      });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <AnimatePresence>
      {preparedSource && (
        <motion.div
          key="photo-watermark-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={isEn ? 'Smart Photo Watermark' : '智能水印图层'}
        >
          <motion.div
            data-theme={appliedTheme}
            initial={{ y: 40, opacity: 0.65 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 32, opacity: 0, transition: { duration: 0.18, ease: APPLE_EASE } }}
            transition={APPLE_SPRING_SHEET}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] max-h-[92vh] rounded-t-3xl sm:rounded-3xl bg-[var(--card)] border border-[var(--line)] shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Mobile grab bar */}
            <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0">
              <div className="w-10 h-1.5 rounded-full bg-[var(--line)]" />
            </div>

            {/* Header */}
            <div className="px-4 py-2.5 border-b border-[var(--line2)] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-white shrink-0"
                  style={{ backgroundColor: 'var(--pri-d)' }}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-xs font-extrabold text-[var(--tx)] truncate">
                    {isEn ? 'Smart Watermark Layer' : '智能水印叠加'}
                  </h3>
                  <p className="text-[10px] text-[var(--tx3)] truncate">
                    {isEn
                      ? 'Blend destination, date & custom mood over your photo'
                      : '叠加目的地、行程日期与定制心情标签'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label={isEn ? 'Close watermark studio' : '关闭水印编辑'}
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-full text-[var(--tx2)] hover:text-[var(--tx)] cursor-pointer shrink-0"
              >
                <span className="w-8 h-8 rounded-full bg-[var(--bg)] border border-[var(--line)] flex items-center justify-center">
                  <X className="w-4 h-4" />
                </span>
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3.5">
              {/* Live WYSIWYG Canvas Preview Stage */}
              <div className="rounded-2xl bg-[var(--bg)] border border-[var(--line)] p-2.5 flex items-center justify-center">
                <canvas
                  ref={canvasRef}
                  className="max-w-full max-h-[250px] w-auto h-auto rounded-xl shadow-sm block"
                />
              </div>

              {/* Layer Style Preset Selector */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--tx2)]">
                    <Layers className="w-3.5 h-3.5 text-[var(--pri-d)]" />
                    <span>{isEn ? 'Overlay Style' : '图层样式'}</span>
                  </span>
                  <span className="text-[10px] text-[var(--tx3)] tabular-nums">
                    {
                      WATERMARK_STYLES.find((s) => s.id === styleId)?.[
                        isEn ? 'hintEn' : 'hintZh'
                      ]
                    }
                  </span>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {WATERMARK_STYLES.map((style) => {
                    const active = styleId === style.id;
                    return (
                      <button
                        key={style.id}
                        type="button"
                        onClick={() => setStyleId(style.id)}
                        className={`min-h-[40px] px-3 rounded-xl text-[11px] font-bold whitespace-nowrap cursor-pointer border transition-colors shrink-0 ${
                          active
                            ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)] shadow-xs'
                            : 'bg-[var(--bg)] text-[var(--tx2)] border-[var(--line)] hover:border-[var(--pri)]/40'
                        }`}
                      >
                        {isEn ? style.labelEn : style.labelZh}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Smart Element Toggles */}
              <div className="space-y-2">
                <div className="text-[11px] font-bold text-[var(--tx2)]">
                  {isEn ? 'Watermark Elements' : '选择叠加要素'}
                </div>

                <div className="grid grid-cols-1 gap-2">
                  {/* 1. Destination Toggle */}
                  <button
                    type="button"
                    onClick={() => setIncludeDestination((v) => !v)}
                    aria-pressed={includeDestination}
                    className={`min-h-[44px] w-full px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-left cursor-pointer transition-colors ${
                      includeDestination
                        ? 'bg-[var(--pri-xl)] border-[var(--pri)]/45'
                        : 'bg-[var(--bg)] border-[var(--line)] opacity-80'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <MapPin
                        className={`w-4 h-4 shrink-0 ${
                          includeDestination
                            ? 'text-[var(--pri-d)]'
                            : 'text-[var(--tx3)]'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="text-[11.5px] font-bold text-[var(--tx)]">
                          {isEn ? 'Resort Destination' : '度假目的地'}
                        </div>
                        <div className="text-[10.5px] text-[var(--tx2)] truncate">
                          {destinationLabel}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold whitespace-nowrap shrink-0 ${
                        includeDestination
                          ? 'bg-[var(--pri-d)] text-white'
                          : 'bg-[var(--card)] border border-[var(--line)] text-[var(--tx3)]'
                      }`}
                    >
                      {includeDestination
                        ? isEn
                          ? 'On'
                          : '已启用'
                        : isEn
                        ? 'Off'
                        : '未开启'}
                    </span>
                  </button>

                  {/* 2. Itinerary Date Toggle */}
                  <button
                    type="button"
                    onClick={() => setIncludeDate((v) => !v)}
                    aria-pressed={includeDate}
                    className={`min-h-[44px] w-full px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-left cursor-pointer transition-colors ${
                      includeDate
                        ? 'bg-[var(--pri-xl)] border-[var(--pri)]/45'
                        : 'bg-[var(--bg)] border-[var(--line)] opacity-80'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Calendar
                        className={`w-4 h-4 shrink-0 ${
                          includeDate
                            ? 'text-[var(--pri-d)]'
                            : 'text-[var(--tx3)]'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="text-[11.5px] font-bold text-[var(--tx)]">
                          {isEn ? 'Itinerary Date' : '行程日期'}
                        </div>
                        <div className="text-[10.5px] text-[var(--tx2)] truncate tabular-nums">
                          {dateLabel}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold whitespace-nowrap shrink-0 ${
                        includeDate
                          ? 'bg-[var(--pri-d)] text-white'
                          : 'bg-[var(--card)] border border-[var(--line)] text-[var(--tx3)]'
                      }`}
                    >
                      {includeDate
                        ? isEn
                          ? 'On'
                          : '已启用'
                        : isEn
                        ? 'Off'
                        : '未开启'}
                    </span>
                  </button>

                  {/* 3. Custom Mood Tag Toggle + Editor */}
                  <div
                    className={`rounded-xl border transition-colors ${
                      includeMood
                        ? 'bg-[var(--pri-xl)] border-[var(--pri)]/45'
                        : 'bg-[var(--bg)] border-[var(--line)] opacity-85'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setIncludeMood((v) => !v)}
                      aria-pressed={includeMood}
                      className="min-h-[44px] w-full px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Smile
                          className={`w-4 h-4 shrink-0 ${
                            includeMood
                              ? 'text-[var(--pri-d)]'
                              : 'text-[var(--tx3)]'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="text-[11.5px] font-bold text-[var(--tx)]">
                            {isEn ? 'Custom Mood Tag' : '定制心情标签'}
                          </div>
                          <div className="text-[10.5px] text-[var(--tx2)] truncate">
                            {moodText.trim() ||
                              (isEn
                                ? 'Tap presets or enter custom mood'
                                : '选择心情词或输入专属标签')}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold whitespace-nowrap shrink-0 ${
                          includeMood
                            ? 'bg-[var(--pri-d)] text-white'
                            : 'bg-[var(--card)] border border-[var(--line)] text-[var(--tx3)]'
                        }`}
                      >
                        {includeMood
                          ? isEn
                            ? 'On'
                            : '已启用'
                          : isEn
                          ? 'Off'
                          : '未开启'}
                      </span>
                    </button>

                    {includeMood && (
                      <div className="px-3 pb-2.5 pt-1 border-t border-[var(--pri)]/15 space-y-2">
                        <div className="flex flex-wrap gap-1.5">
                          {MOOD_PRESETS.map((preset) => {
                            const label = isEn ? preset.en : preset.zh;
                            const isSelected = moodText === label;
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                onClick={() => setMoodText(label)}
                                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[10.5px] font-bold whitespace-nowrap border cursor-pointer transition-colors ${
                                  isSelected
                                    ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)]'
                                    : 'bg-[var(--card)] text-[var(--tx2)] border-[var(--line)] hover:border-[var(--pri)]/40'
                                }`}
                              >
                                {label}
                              </button>
                            );
                          })}
                        </div>

                        <input
                          type="text"
                          maxLength={14}
                          value={moodText}
                          onChange={(e) => setMoodText(e.target.value)}
                          placeholder={
                            isEn
                              ? 'Custom mood (max 14 chars)...'
                              : '自定义心情标签（最多14字）...'
                          }
                          aria-label={
                            isEn ? 'Custom mood tag text' : '自定义心情标签内容'
                          }
                          className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs text-[var(--tx)] placeholder:text-[var(--tx3)]"
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Itinerary Day Selector & Caption */}
              <div className="space-y-2 pt-1 border-t border-[var(--line2)]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[var(--tx2)]">
                    {isEn ? 'Link to Itinerary Day' : '关联行程天数'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {dayOptions.map((day) => {
                    const active = selectedDay === day;
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => setSelectedDay(day)}
                        className={`min-h-[36px] px-2.5 py-1 rounded-lg text-[10.5px] font-bold whitespace-nowrap cursor-pointer border transition-colors shrink-0 ${
                          active
                            ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)]'
                            : 'bg-[var(--bg)] text-[var(--tx2)] border-[var(--line)]'
                        }`}
                      >
                        {translateDayLabel(day, locale)}
                      </button>
                    );
                  })}
                </div>

                <div>
                  <label
                    htmlFor="watermark-photo-caption"
                    className="block text-[11px] font-bold text-[var(--tx2)] mb-1"
                  >
                    {isEn ? 'Album Caption (Optional)' : '相册备注（选填）'}
                  </label>
                  <input
                    id="watermark-photo-caption"
                    type="text"
                    maxLength={40}
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder={
                      isEn
                        ? 'Add a note for your memory gallery...'
                        : '记录这一刻的风景或同行故事...'
                    }
                    className="w-full min-h-[40px] px-3 py-2 text-xs bg-[var(--bg)] border border-[var(--line)] rounded-xl text-[var(--tx)] placeholder:text-[var(--tx3)]"
                  />
                </div>
              </div>
            </div>

            {/* Sticky Footer Action Bar */}
            <div className="px-4 py-3 border-t border-[var(--line2)] bg-[var(--card)] flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 rounded-full border border-[var(--line)] bg-[var(--bg)] text-[var(--tx2)] text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                {isEn ? 'Cancel' : '取消'}
              </button>

              <button
                type="button"
                onClick={handleSave}
                disabled={isExporting}
                className="flex-1 min-h-[44px] px-4 rounded-full text-xs font-extrabold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-60 whitespace-nowrap"
                style={{ backgroundColor: 'var(--pri-d)' }}
              >
                <Check className="w-4 h-4 shrink-0" />
                <span>
                  {isExporting
                    ? isEn
                      ? 'Saving...'
                      : '合成保存中...'
                    : isEn
                    ? 'Save to Memory Album'
                    : '应用并保存至相册'}
                </span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
