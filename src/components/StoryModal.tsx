import React, { useRef, useState } from 'react';
import { AlertCircle, ArrowRight, Heart, ImagePlus, Send, Sparkles, Trash2, Video, X } from 'lucide-react';
import { PACKAGES, THEME_LIBRARY } from '../data/resortData';
import { GuestStory, PackageItem, ThemeKey } from '../types/resort';
import { MotionSheet } from './MotionPrimitives';
import { ThemeArtwork } from './ThemeArtwork';

interface StoryDetailModalProps {
  story: GuestStory;
  appliedTheme: ThemeKey;
  onToggleLike: (storyId: string) => void;
  onOpenPackage: (pkg: PackageItem) => void;
  onClose: () => void;
}

export const StoryDetailModal: React.FC<StoryDetailModalProps> = ({
  story,
  appliedTheme,
  onToggleLike,
  onOpenPackage,
  onClose,
}) => {
  const linkedPkg = story.linkedPackageId
    ? PACKAGES.find((p) => p.id === story.linkedPackageId)
    : undefined;

  return (
    <MotionSheet
      onClose={onClose}
      dataTheme={appliedTheme}
      ariaLabelledBy="story-modal-title"
      showHandle={false}
      sheetClassName="bg-[var(--card)] text-[var(--tx)] w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] rounded-t-3xl overflow-hidden shadow-2xl flex flex-col max-h-[86vh] border-t border-[var(--line)]"
    >
        <div className="relative h-48 shrink-0">
          {story.mediaPreviewUrl && story.mediaKind === 'video' ? (
            <video src={story.mediaPreviewUrl} controls playsInline className="h-full w-full object-cover" aria-label={`${story.title}视频`} />
          ) : story.mediaPreviewUrl ? (
            <img src={story.mediaPreviewUrl} alt={`${story.title}照片`} className="h-full w-full object-cover" />
          ) : (
            <ThemeArtwork theme={story.theme} gradient={story.gradient} className="w-full h-full" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20" />
          <div className="absolute top-2 left-1/2 -translate-x-1/2 w-10 h-1 rounded-full bg-white/60" />

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭游记"
            className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-white/95 text-[var(--tx)] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="absolute bottom-3.5 left-4 right-4 text-white">
            <div className="text-[11px] font-semibold text-white/90">
              {THEME_LIBRARY[story.theme].name}主题 · {story.date}
            </div>
            <h2 id="story-modal-title" className="mt-0.5 font-editorial text-lg font-bold">
              {story.title}
            </h2>
          </div>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-full theme-g1 flex items-center justify-center text-white font-extrabold text-xs">
                {story.author.slice(0, 1)}
              </span>
              <div>
                <div className="text-xs font-bold text-[var(--tx)]">{story.author}</div>
                <div className="text-[10.5px] text-[var(--tx3)]">{story.authorTag}</div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onToggleLike(story.id)}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full border text-xs font-bold tabular-nums cursor-pointer ${
                story.liked
                  ? 'border-[var(--acc)] bg-[var(--acc-l)] text-[var(--acc)]'
                  : 'border-[var(--line)] text-[var(--tx2)]'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${story.liked ? 'fill-current' : ''}`} />
              <span>{story.likes}</span>
            </button>
          </div>

          <p className="text-xs text-[var(--tx)] leading-relaxed">{story.excerpt}</p>

          {linkedPkg && (
            <div className="p-3.5 rounded-2xl bg-[var(--pri-xl)] border border-[var(--line)] flex items-center justify-between gap-2.5">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[var(--pri-d)]">
                  <Sparkles className="w-3 h-3" />
                  <span>游记同款全包套餐</span>
                </div>
                <div className="mt-0.5 text-xs font-extrabold text-[var(--tx)] truncate">
                  {linkedPkg.title}
                </div>
                <div className="text-[11px] font-bold text-[var(--acc)] tabular-nums">
                  ¥{linkedPkg.price.toLocaleString()}
                  <span className="text-[var(--tx3)] font-normal">{linkedPkg.unit}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPackage(linkedPkg);
                }}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full text-xs font-bold text-white shrink-0 cursor-pointer"
                style={{ backgroundColor: 'var(--pri-d)' }}
              >
                <span>去看看</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
    </MotionSheet>
  );
};

interface StoryComposerModalProps {
  onPublish: (story: GuestStory) => void;
  onClose: () => void;
}

export const StoryComposerModal: React.FC<StoryComposerModalProps> = ({
  onPublish,
  onClose,
}) => {
  const [title, setTitle] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [packageId, setPackageId] = useState(PACKAGES[0].id);
  const [author, setAuthor] = useState('云栖旅人');
  const [mediaPreviewUrl, setMediaPreviewUrl] = useState<string | null>(null);
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [isReadingMedia, setIsReadingMedia] = useState(false);
  const mediaInputRef = useRef<HTMLInputElement>(null);

  const selectedPkg = PACKAGES.find((p) => p.id === packageId) ?? PACKAGES[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !excerpt.trim() || mediaError || isReadingMedia) return;
    onPublish({
      id: `story-${Date.now()}`,
      theme: selectedPkg.theme,
      gradient: selectedPkg.gradient,
      aspect: 'medium',
      hasVideo: Boolean(mediaFile?.type.startsWith('video/')),
      mediaPreviewUrl: mediaPreviewUrl ?? undefined,
      mediaKind: mediaFile?.type.startsWith('video/') ? 'video' : mediaFile ? 'image' : undefined,
      demoOnly: true,
      title: title.trim(),
      excerpt: excerpt.trim(),
      linkedPackageId: selectedPkg.id,
      linkedPackageTitle: selectedPkg.title,
      author: author.trim() || '云栖旅人',
      authorTag: '本地演示发布 · 仅当前会话',
      date: '刚刚',
      likes: 1,
      liked: true,
    });
    onClose();
  };

  return (
    <MotionSheet
      onClose={onClose}
      ariaLabel="发布住客游记"
      sheetClassName="bg-[var(--card)] text-[var(--tx)] w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] rounded-t-3xl px-4 sm:px-6 pt-2.5 pb-5 shadow-2xl border-t border-[var(--line)]"
    >
      <form onSubmit={handleSubmit} className="space-y-3.5 mt-2">

        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-[var(--tx)]">分享你的度假手记</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="w-8 h-8 rounded-full bg-[var(--bg)] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div>
          <label htmlFor="story-pkg" className="block text-[11px] font-bold text-[var(--tx2)] mb-1">
            关联套餐（自动继承产品主题色）
          </label>
          <select
            id="story-pkg"
            value={packageId}
            onChange={(e) => setPackageId(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-[var(--bg)] border border-[var(--line)] rounded-xl"
          >
            {PACKAGES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}（{THEME_LIBRARY[p.theme].name}主题）
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="story-title" className="block text-[11px] font-bold text-[var(--tx2)] mb-1">
            一句话标题
          </label>
          <input
            id="story-title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="例如：早上六点的竹海露台，空气都是甜的"
            className="w-full px-3 py-2 text-xs bg-[var(--bg)] border border-[var(--line)] rounded-xl"
          />
        </div>

        <div>
          <label htmlFor="story-body" className="block text-[11px] font-bold text-[var(--tx2)] mb-1">
            真实体验片段
          </label>
          <textarea
            id="story-body"
            rows={3}
            required
            value={excerpt}
            onChange={(e) => setExcerpt(e.target.value)}
            placeholder="写写入住体验、餐食口味或一码核销是否顺畅..."
            className="w-full px-3 py-2 text-xs bg-[var(--bg)] border border-[var(--line)] rounded-xl resize-none"
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-[11px] font-bold text-[var(--tx2)]">照片 / 短视频（可选）</label>
            <span className="text-[9px] text-[var(--tx3)]">单个文件 · 最大 12 MB</span>
          </div>
          <input
            ref={mediaInputRef}
            type="file"
            accept="image/*,video/*"
            className="sr-only"
            aria-label="选择游记照片或短视频"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = '';
              if (!file) return;
              if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
                setMediaError('请选择图片或视频文件。');
                return;
              }
              if (file.size > 12 * 1024 * 1024) {
                setMediaError('文件超过 12 MB，请选择较小的照片或短视频。');
                return;
              }
              setIsReadingMedia(true);
              const reader = new FileReader();
              reader.onload = () => {
                if (typeof reader.result === 'string') {
                  setMediaFile(file);
                  setMediaPreviewUrl(reader.result);
                  setMediaError(null);
                } else {
                  setMediaError('无法读取该文件，请重试。');
                }
                setIsReadingMedia(false);
              };
              reader.onerror = () => {
                setMediaError('读取失败，请重新选择文件。');
                setIsReadingMedia(false);
              };
              reader.readAsDataURL(file);
            }}
          />
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => mediaInputRef.current?.click()} className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-dashed border-[var(--pri)]/45 bg-[var(--bg)] px-3 text-[10px] font-extrabold text-[var(--pri-d)]">
              <ImagePlus className="h-4 w-4" /><Video className="h-4 w-4" />选择媒体
            </button>
            {mediaFile && <span className="min-w-0 flex-1 truncate text-[9.5px] text-[var(--tx3)]">{mediaFile.name}</span>}
            {isReadingMedia && <span role="status" className="text-[9px] text-[var(--tx3)]">正在读取…</span>}
            {mediaFile && <button type="button" aria-label="移除媒体" onClick={() => { setMediaFile(null); setMediaPreviewUrl(null); setMediaError(null); setIsReadingMedia(false); }} className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--bg)] text-[var(--tx2)]"><Trash2 className="h-3.5 w-3.5" /></button>}
          </div>
          {mediaPreviewUrl && mediaFile && (
            <div className="overflow-hidden rounded-xl border border-[var(--line)] bg-black/5">
              {mediaFile.type.startsWith('video/') ? (
                <video src={mediaPreviewUrl} controls playsInline preload="metadata" className="max-h-44 w-full object-contain" aria-label="游记短视频预览" />
              ) : (
                <img src={mediaPreviewUrl} alt="游记照片预览" className="max-h-44 w-full object-contain" />
              )}
            </div>
          )}
          {mediaError ? (
            <p role="alert" className="flex items-center gap-1 text-[9.5px] font-semibold text-red-700"><AlertCircle className="h-3 w-3" />{mediaError}</p>
          ) : (
            <p className="text-[9px] leading-relaxed text-[var(--tx3)]">原型仅在当前页面内存中预览媒体，不会上传；刷新页面后演示帖子会消失。</p>
          )}
        </div>

        <div>
          <label htmlFor="story-author" className="block text-[11px] font-bold text-[var(--tx2)] mb-1">
            署名
          </label>
          <input
            id="story-author"
            type="text"
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-[var(--bg)] border border-[var(--line)] rounded-xl"
          />
        </div>

        <button
          type="submit"
          disabled={Boolean(mediaError) || isReadingMedia}
          className="w-full inline-flex items-center justify-center gap-1.5 py-3 rounded-full text-xs font-bold text-white cursor-pointer min-h-[44px]"
          style={{ backgroundColor: 'var(--pri-d)' }}
        >
          <Send className="w-3.5 h-3.5" />
          <span>加入本机演示信息流</span>
        </button>
      </form>
    </MotionSheet>
  );
};
