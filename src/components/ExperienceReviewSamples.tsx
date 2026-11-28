import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ClipboardCheck,
  Heart,
  Sparkles,
  ThumbsUp,
  Users,
} from 'lucide-react';
import type { PackageItem } from '../types/resort';

type ReviewLens = 'family' | 'duo' | 'planning';
type ReviewFilter = 'all' | ReviewLens;

interface ExperienceSample {
  id: string;
  lens: ReviewLens;
  label: string;
  title: string;
  body: string;
  tags: string[];
}

const LOCAL_HELPFUL_KEY = 'yunqi_demo_experience_helpful_v1';

function loadHelpfulMarks(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(LOCAL_HELPFUL_KEY) || '[]') as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((value): value is string => typeof value === 'string')
      : [];
  } catch {
    return [];
  }
}

function buildExperienceSamples(pkg: PackageItem): ExperienceSample[] {
  const id = pkg.id;
  const familyHighlight =
    pkg.highlights.find((item) => /儿童|亲子|家庭|孩子|儿童餐|自然导师/.test(item)) ||
    pkg.highlights[0] ||
    pkg.summary;
  const leadHighlight = pkg.highlights[0] || pkg.summary;
  const serviceCategories = Array.from(new Set(pkg.services.map((item) => item.category)))
    .slice(0, 4)
    .join('、');
  const samples: ExperienceSample[] = [];

  if (pkg.scenes.includes('family')) {
    samples.push({
      id: `${id}-family`,
      lens: 'family',
      label: '亲子视角',
      title: '把“省心”拆成能确认的小细节',
      body: `套餐亮点提到「${familyHighlight}」。带孩子出行时，建议出发前再核对适用年龄、预约时段，以及天气不佳时的替代安排。`,
      tags: ['适用年龄', '预约时段', '雨天备选'],
    });
  }

  if (pkg.scenes.includes('couple') || pkg.scenes.includes('private')) {
    samples.push({
      id: `${id}-duo`,
      lens: 'duo',
      label: '双人视角',
      title: '留一点空白，假期会更松弛',
      body: `「${leadHighlight}」可以作为这趟假期的体验主线。建议提前确认接驳时间、项目预约和餐食时段，把赶路留少一点。`,
      tags: ['接驳衔接', '项目预约', '留白节奏'],
    });
  }

  if (samples.length < 2) {
    const firstService = pkg.services[0];
    samples.push({
      id: `${id}-planning`,
      lens: 'planning',
      label: '出发前核对',
      title: '权益清单看懂了，行程就更踏实',
      body: `页面列出的服务覆盖${serviceCategories || '住、食、玩、行'}。出发前可再确认集合地点、开始时间，以及是否有需自理或另行预约的项目。${firstService ? `例如「${firstService.title}」的具体衔接安排。` : ''}`,
      tags: ['集合地点', '开始时间', '自理项目'],
    });
  }

  return samples;
}

const FILTER_LABELS: Record<ReviewFilter, string> = {
  all: '全部视角',
  family: '亲子同行',
  duo: '情侣 / 闺蜜',
  planning: '出发前核对',
};

export const ExperienceReviewSamples: React.FC<{ pkg: PackageItem }> = ({ pkg }) => {
  const samples = useMemo(() => buildExperienceSamples(pkg), [pkg]);
  const [activeFilter, setActiveFilter] = useState<ReviewFilter>('all');
  const [helpfulMarks, setHelpfulMarks] = useState<string[]>(loadHelpfulMarks);

  useEffect(() => {
    try {
      window.localStorage.setItem(LOCAL_HELPFUL_KEY, JSON.stringify(helpfulMarks));
    } catch {
      // 本机存储不可用时，仍保留当前页面会话中的交互状态。
    }
  }, [helpfulMarks]);

  const availableFilters = useMemo(() => {
    const lenses = Array.from(new Set(samples.map((item) => item.lens)));
    return [
      { key: 'all' as const, label: FILTER_LABELS.all },
      ...lenses.map((key) => ({ key, label: FILTER_LABELS[key] })),
    ];
  }, [samples]);
  const visibleSamples = activeFilter === 'all'
    ? samples
    : samples.filter((item) => item.lens === activeFilter);

  const toggleHelpful = (id: string) => {
    setHelpfulMarks((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id]
    );
  };

  return (
    <section
      aria-labelledby="experience-samples-title"
      className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--card)]"
    >
      <div className="border-b border-[var(--line2)] bg-gradient-to-r from-[var(--pri-xl)]/70 to-[var(--card)] px-3.5 py-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="mb-1 flex items-center gap-1.5 text-[10px] font-extrabold tracking-wide text-[var(--pri-d)] dark:text-[var(--pri)]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>体验口碑 · 原型样例</span>
            </div>
            <h3 id="experience-samples-title" className="text-[13px] font-extrabold text-[var(--tx)]">
              先从同行视角看看这趟假期
            </h3>
          </div>
          <span className="shrink-0 rounded-full border border-[var(--pri)]/20 bg-[var(--card)] px-2 py-1 text-[9px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)]">
            本地演示
          </span>
        </div>
        <p className="mt-1.5 text-[10.5px] leading-relaxed text-[var(--tx2)]">
          以下是根据套餐信息整理的情境提示，不是真实住客评价或订单反馈；仅供预订前查看与筛选。
        </p>
      </div>

      <div className="px-3.5 pt-3">
        <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist" aria-label="筛选体验视角">
          {availableFilters.map((filter) => (
            <button
              key={filter.key}
              type="button"
              role="tab"
              aria-selected={activeFilter === filter.key}
              onClick={() => setActiveFilter(filter.key)}
              className={`min-h-[34px] shrink-0 rounded-full px-3 text-[10.5px] font-bold transition-colors ${
                activeFilter === filter.key
                  ? 'bg-[var(--pri-d)] text-white'
                  : 'bg-[var(--bg)] text-[var(--tx2)] hover:bg-[var(--pri-xl)]'
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2.5 p-3.5 pt-2">
        {visibleSamples.map((sample) => {
          const marked = helpfulMarks.includes(sample.id);
          const Icon = sample.lens === 'family' ? Users : sample.lens === 'duo' ? Heart : ClipboardCheck;
          return (
            <article key={sample.id} className="rounded-xl border border-[var(--line2)] bg-[var(--bg)] p-3">
              <div className="flex items-start gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--card)] text-[var(--pri-d)] shadow-sm dark:text-[var(--pri)]">
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-[var(--card)] px-2 py-0.5 text-[9px] font-extrabold text-[var(--tx2)]">{sample.label}</span>
                    <span className="text-[9px] font-semibold text-[var(--tx3)]">情境示例 · 非真实评价</span>
                  </div>
                  <h4 className="text-[11.5px] font-extrabold leading-snug text-[var(--tx)]">{sample.title}</h4>
                  <p className="mt-1.5 text-[10.5px] leading-relaxed text-[var(--tx2)]">{sample.body}</p>
                </div>
              </div>
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line2)] pt-2">
                <div className="flex flex-wrap gap-1" aria-label="出发前可确认的事项">
                  {sample.tags.map((tag) => (
                    <span key={tag} className="inline-flex items-center gap-1 rounded-md bg-[var(--card)] px-1.5 py-1 text-[9px] font-semibold text-[var(--tx2)]">
                      <Check className="h-2.5 w-2.5 text-[var(--pri)]" />{tag}
                    </span>
                  ))}
                </div>
                <button
                  type="button"
                  aria-pressed={marked}
                  onClick={() => toggleHelpful(sample.id)}
                  className={`inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-full px-2.5 text-[9.5px] font-bold transition-colors ${
                    marked
                      ? 'bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)]'
                      : 'bg-[var(--card)] text-[var(--tx2)] hover:text-[var(--pri-d)]'
                  }`}
                >
                  <ThumbsUp className="h-3 w-3" />
                  {marked ? '已标记 · 本机' : '对我有帮助'}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <div className="flex items-start gap-1.5 border-t border-[var(--line2)] px-3.5 py-2.5 text-[9.5px] leading-relaxed text-[var(--tx3)]">
        <Check className="mt-0.5 h-3 w-3 shrink-0 text-[var(--pri)]" />
        <p>套餐详情仅供查看体验口碑；完成行程后，才可在对应订单中保存本机评价草稿。当前未接入真实评价发布服务。</p>
      </div>
    </section>
  );
};
