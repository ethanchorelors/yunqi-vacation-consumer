import React from 'react';
import { ArrowRight, CalendarDays, MapPin, Scale, Star, Users, X } from 'lucide-react';
import type { PackageItem } from '../types/resort';
import { formatLocalDate } from '../utils/localVacationGuide';

interface PackageCompareSheetProps {
  packages: PackageItem[];
  departureDate: string;
  guests: string;
  onClose: () => void;
  onRemove: (packageId: string) => void;
  onSelectPackage: (pkg: PackageItem) => void;
}

const money = (value: number) => new Intl.NumberFormat('zh-CN').format(value);

export const PackageCompareSheet: React.FC<PackageCompareSheetProps> = ({
  packages,
  departureDate,
  guests,
  onClose,
  onRemove,
  onSelectPackage,
}) => {
  const columns = packages.length;
  const gridStyle: React.CSSProperties = {
    display: 'grid',
    gridTemplateColumns: `minmax(92px, 108px) repeat(${Math.max(columns, 1)}, minmax(224px, 1fr))`,
    minWidth: `${108 + Math.max(columns, 1) * 224}px`,
  };

  const rows: Array<{ label: string; value: (pkg: PackageItem) => React.ReactNode }> = [
    {
      label: '适合场景',
      value: (pkg) => <span className="font-semibold text-[var(--tx)]">{pkg.sceneTag}</span>,
    },
    {
      label: '行程时长',
      value: (pkg) => <span className="font-semibold text-[var(--tx)]">{pkg.duration}</span>,
    },
    {
      label: '示例评分',
      value: (pkg) => (
        <span className="inline-flex items-center gap-1 font-semibold text-[var(--tx)]">
          <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
          {pkg.rating.toFixed(1)} <span className="font-normal text-[var(--tx3)]">· 样例数据</span>
        </span>
      ),
    },
    {
      label: '服务权益',
      value: (pkg) => {
        const categories = Array.from(new Set(pkg.services.map((service) => service.category))).slice(0, 4);
        return (
          <div>
            <strong className="font-extrabold text-[var(--tx)]">{pkg.serviceCount} 项权益</strong>
            <p className="mt-1 text-[11px] leading-5 text-[var(--tx2)]">
              {categories.join(' · ') || '权益明细请看套餐详情'}
            </p>
          </div>
        );
      },
    },
    {
      label: '旅程亮点',
      value: (pkg) => <span className="leading-5 text-[var(--tx2)]">{pkg.highlights.slice(0, 2).join(' · ') || pkg.summary}</span>,
    },
    {
      label: '价格口径',
      value: (pkg) => (
        <div>
          <strong className="font-extrabold text-[var(--pri-d)]">¥{money(pkg.price)}</strong>
          <span className="ml-1 text-[11px] text-[var(--tx2)]">{pkg.unit}</span>
          <p className="mt-1 text-[10px] leading-4 text-[var(--tx3)]">页面参考基价；不含未核实的日期/房型差价</p>
        </div>
      ),
    },
    {
      label: '库存与退改',
      value: () => <span className="leading-5 text-[var(--tx2)]">实时房态、最终价格与取消规则需由商家确认；本页未接入实时服务。</span>,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="package-compare-title"
        className="flex max-h-[94vh] w-full max-w-[1040px] flex-col overflow-hidden rounded-t-[26px] border border-[var(--line)] bg-[var(--card)] text-[var(--tx)] shadow-2xl sm:max-h-[88vh] sm:rounded-[26px]"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--line)] px-4 pb-3 pt-4 sm:px-6 sm:pt-5">
          <div className="min-w-0">
            <div className="mb-1 inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[.16em] text-[var(--pri-d)]">
              <Scale className="h-3.5 w-3.5" /> Compare journeys
            </div>
            <h2 id="package-compare-title" className="text-base font-extrabold sm:text-lg">把候选套餐放在一起看</h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-[var(--tx2)]">
              <span className="inline-flex items-center gap-1"><CalendarDays className="h-3 w-3" />{formatLocalDate(departureDate)}</span>
              <span className="inline-flex items-center gap-1"><Users className="h-3 w-3" />{guests}</span>
              <span>最多比较 3 款 · 价格仍需在详情中按实际条件试算</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭套餐对比"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--bg)] text-[var(--tx2)] transition hover:text-[var(--tx)]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-auto px-3 pb-3 pt-3 sm:px-5">
          {packages.length < 2 && (
            <div className="mb-3 flex items-start gap-2 rounded-2xl border border-[var(--pri)]/20 bg-[var(--pri-xl)] px-3 py-2.5 text-[11px] leading-5 text-[var(--pri-d)]">
              <Scale className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              先看这款也可以；关闭面板后再把另一款加入对比，差异会更直观。
            </div>
          )}

          <div className="overflow-x-auto overscroll-x-contain pb-1" aria-label="套餐差异表">
            <div style={gridStyle}>
              <div className="sticky left-0 z-10 flex min-h-[158px] items-end border-b border-[var(--line)] bg-[var(--card)] px-2 pb-3 text-[10px] font-bold text-[var(--tx3)]">
                对比项目
              </div>
              {packages.map((pkg) => (
                <div key={pkg.id} className="relative min-h-[158px] border-b border-l border-[var(--line)] px-3 pb-3 pt-2">
                  <button
                    type="button"
                    onClick={() => onRemove(pkg.id)}
                    aria-label={`从对比中移除${pkg.title}`}
                    className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-[var(--bg)] text-[var(--tx3)] transition hover:text-red-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                  <div className="mb-2 inline-flex items-center gap-1 rounded-full bg-[var(--pri-xl)] px-2 py-1 text-[9px] font-bold text-[var(--pri-d)]">
                    <MapPin className="h-3 w-3" />{pkg.destination}
                  </div>
                  <h3 className="pr-7 text-[13px] font-extrabold leading-5 text-[var(--tx)]">{pkg.title}</h3>
                  <p className="mt-1 line-clamp-2 text-[10px] leading-4 text-[var(--tx2)]">{pkg.subtitle || pkg.summary}</p>
                  <button
                    type="button"
                    onClick={() => onSelectPackage(pkg)}
                    className="mt-2.5 inline-flex min-h-9 items-center justify-center gap-1 rounded-full bg-[var(--pri-d)] px-3 text-[10px] font-extrabold text-white transition hover:opacity-90"
                  >
                    去详情按条件试算 <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              ))}

              {rows.map((row) => (
                <React.Fragment key={row.label}>
                  <div className="sticky left-0 z-[5] flex min-h-[66px] items-center border-b border-[var(--line)] bg-[var(--bg)] px-2 text-[10px] font-extrabold text-[var(--tx2)]">
                    {row.label}
                  </div>
                  {packages.map((pkg) => (
                    <div key={`${pkg.id}-${row.label}`} className="flex min-h-[66px] items-center border-b border-l border-[var(--line)] px-3 py-2.5 text-[11px]">
                      {row.value(pkg)}
                    </div>
                  ))}
                </React.Fragment>
              ))}
            </div>
          </div>

          <p className="mt-2 px-1 text-[9px] leading-4 text-[var(--tx3)]">
            * 评分、权益与套餐资料为原型样例。查看评价、日期估价和商家细则，请进入对应套餐详情；此比较不创建订单，也不锁定库存。
          </p>
        </div>
      </section>
    </div>
  );
};
