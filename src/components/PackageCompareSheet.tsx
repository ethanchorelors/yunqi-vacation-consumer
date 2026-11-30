import React, { useEffect } from 'react';
import {
  ArrowRight,
  CalendarDays,
  MapPin,
  Scale,
  Star,
  Users,
  X,
} from 'lucide-react';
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

const findServices = (pkg: PackageItem, pattern: RegExp) =>
  pkg.services.filter((service) => pattern.test(`${service.category} ${service.title} ${service.detail}`));

export const PackageCompareSheet: React.FC<PackageCompareSheetProps> = ({
  packages,
  departureDate,
  guests,
  onClose,
  onRemove,
  onSelectPackage,
}) => {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const columns = packages.length;
  const gridStyle: React.CSSProperties = {
    display: 'grid',
    gridTemplateColumns: `minmax(92px, 108px) repeat(${Math.max(columns, 1)}, minmax(224px, 1fr))`,
    minWidth: `${108 + Math.max(columns, 1) * 224}px`,
  };

  const rows: Array<{
    label: string;
    value: (pkg: PackageItem) => React.ReactNode;
  }> = [
    {
      label: '演示参考总价',
      value: (pkg) => (
        <div>
          <strong className="font-bold text-[var(--acc)] tabular-nums">¥{money(pkg.price)}</strong>
          <span className="ml-1 text-[11px] text-[var(--tx2)]">{pkg.unit}</span>
          {pkg.originalPrice && pkg.originalPrice > pkg.price && (
            <p className="mt-1 text-[11px] text-[var(--tx3)]">参考原价 ¥{money(pkg.originalPrice)}</p>
          )}
          <p className="mt-1 text-[10px] leading-4 text-[var(--tx3)]">
            静态演示参考价；费用拆分及最终价格以预订页为准
          </p>
        </div>
      ),
    },
    {
      label: '费用构成',
      value: (pkg) => (
        <span className="leading-5 text-[var(--tx2)]">
          当前仅有套餐参考价，未提供住宿、交通等分项金额；请以预订页费用明细为准。
        </span>
      ),
    },
    {
      label: '交通',
      value: (pkg) => {
        const services = findServices(pkg, /行|交通|接送|班车|用车|车程| shuttle|transfer/i);
        return (
          <span className="leading-5 text-[var(--tx2)]">
            {services.length ? services.map((service) => service.title).join('、') : '套餐数据未注明交通服务'}
            <span className="block text-[10px] text-[var(--tx3)]">静态演示，具体安排以预订页为准</span>
          </span>
        );
      },
    },
    {
      label: '房型',
      value: (pkg) => {
        const services = findServices(pkg, /房型|客房|房间|住宿|酒店|民宿|套房|大床|双床|榻榻米/i);
        return (
          <span className="leading-5 text-[var(--tx2)]">
            {services.length ? services.map((service) => service.title).join('、') : '套餐数据未注明具体房型'}
            <span className="block text-[10px] text-[var(--tx3)]">以预订页可选房型及规则为准</span>
          </span>
        );
      },
    },
    {
      label: '适合场景',
      value: (pkg) => (
        <span className="font-semibold text-[var(--tx)]">{pkg.sceneTag}</span>
      ),
    },
    {
      label: '行程时长',
      value: (pkg) => (
        <span className="font-semibold text-[var(--tx)]">{pkg.duration}</span>
      ),
    },
    {
      label: '评价口碑',
      value: (pkg) => (
        <div>
          <span className="inline-flex items-center gap-1 font-semibold text-[var(--tx)] tabular-nums">
            <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />{pkg.rating.toFixed(1)}
          </span>
          <p className="mt-1 text-[11px] leading-4 text-[var(--tx2)]">
            {pkg.reviewCount} 条评价 · 推荐率 {pkg.recommendRate}% · 已售 {pkg.soldCount}
          </p>
        </div>
      ),
    },
    {
      label: '服务权益',
      value: (pkg) => {
        const categories = Array.from(
          new Set(pkg.services.map((service) => service.category))
        ).slice(0, 4);
        return (
          <div>
            <strong className="font-bold text-[var(--tx)] tabular-nums">
              {pkg.serviceCount} 项权益
            </strong>
            <p className="mt-1 text-[11px] leading-5 text-[var(--tx2)]">
              {categories.join(' · ') || '权益明细请看套餐详情'}
            </p>
            <ul className="mt-1 list-inside list-disc text-[11px] leading-5 text-[var(--tx2)]">
              {pkg.services.slice(0, 5).map((service) => <li key={service.id}>{service.title}</li>)}
            </ul>
            {pkg.services.length > 5 && <p className="text-[10px] text-[var(--tx3)]">另有 {pkg.services.length - 5} 项，详情页查看</p>}
          </div>
        );
      },
    },
    {
      label: '旅程亮点',
      value: (pkg) => (
        <span className="leading-5 text-[var(--tx2)]">
          {pkg.highlights.slice(0, 2).join(' · ') || pkg.summary}
        </span>
      ),
    },
    {
      label: '退改保障',
      value: () => (
        <span className="leading-5 text-[var(--tx2)]">
          套餐数据未提供取消或变更规则；此处为静态演示，不代表可退改保障。请以预订页规则为准。
        </span>
      ),
    },
    {
      label: '适合人群',
      value: (pkg) => (
        <div>
          <strong className="font-semibold text-[var(--tx)]">{pkg.sceneTag}</strong>
          <p className="mt-1 text-[11px] leading-5 text-[var(--tx2)]">
            根据套餐标注场景展示：{pkg.scenes.length ? pkg.scenes.join('、') : pkg.sceneTag}；仅作选择参考。
          </p>
        </div>
      ),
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
        className="flex max-h-[92vh] w-full max-w-[1040px] flex-col overflow-hidden rounded-t-[26px] border border-[var(--line)] bg-[var(--card)] text-[var(--tx)] shadow-2xl sm:max-h-[88vh] sm:rounded-[26px]"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--line)] px-4 pb-3 pt-4 sm:px-6 sm:pt-5">
          <div className="min-w-0">
            <div className="mb-1 inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-[var(--pri-d)] dark:text-[var(--pri)]">
              <Scale className="h-3.5 w-3.5" /> 套餐横向对比
            </div>
            <h2
              id="package-compare-title"
              className="font-editorial text-base font-bold sm:text-lg text-[var(--tx)]"
            >
              把候选套餐放在一起看
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--tx2)]">
              <span className="inline-flex items-center gap-1">
                <CalendarDays className="h-3.5 w-3.5" />
                {formatLocalDate(departureDate)}
              </span>
              <span className="inline-flex items-center gap-1">
                <Users className="h-3.5 w-3.5" />
                {guests}
              </span>
              <span>最多同时比较 3 款 · 静态演示信息，以预订页规则为准</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭套餐对比"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--bg)] text-[var(--tx2)] transition hover:text-[var(--tx)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-auto px-3 pb-4 pt-3 sm:px-6">
          {packages.length < 2 && (
            <div className="mb-3 flex items-start gap-2 rounded-2xl border border-[var(--line)] bg-[var(--pri-xl)] px-3.5 py-2.5 text-[12px] leading-5 text-[var(--pri-d)] dark:text-[var(--pri)]">
              <Scale className="mt-0.5 h-4 w-4 shrink-0" />
              先看这款也可以；关闭面板后再把另一款加入对比，差异会更直观。
            </div>
          )}

          <div className="overflow-x-auto overscroll-x-contain pb-1" aria-label="套餐差异表">
            <div style={gridStyle}>
              <div className="sticky left-0 z-10 flex min-h-[164px] items-end border-b border-[var(--line)] bg-[var(--card)] px-2 pb-3 text-[11px] font-semibold text-[var(--tx3)]">
                对比维度
              </div>

              {packages.map((pkg) => (
                <div
                  key={pkg.id}
                  data-theme={pkg.theme}
                  className="relative min-h-[164px] border-b border-l border-[var(--line)] px-3.5 pb-3.5 pt-2.5"
                >
                  <button
                    type="button"
                    onClick={() => onRemove(pkg.id)}
                    aria-label={`从对比中移除${pkg.title}`}
                    className="absolute right-2.5 top-2.5 grid h-8 w-8 place-items-center rounded-full bg-[var(--bg)] text-[var(--tx3)] transition hover:text-red-600 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>

                  <div className="mb-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--pri-d)] dark:text-[var(--pri)]">
                    <MapPin className="h-3.5 w-3.5" />
                    <span>{pkg.destination}</span>
                  </div>

                  <h3 className="pr-8 text-[14px] font-bold leading-5 text-[var(--tx)]">
                    {pkg.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-[var(--tx2)]">
                    {pkg.subtitle || pkg.summary}
                  </p>

                  <button
                    type="button"
                    onClick={() => onSelectPackage(pkg)}
                    className="mt-3 inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full bg-[var(--acc)] px-3.5 text-[11px] font-semibold text-white transition hover:brightness-105 cursor-pointer"
                  >
                    <span>去详情试算</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}

              {rows.map((row) => (
                <React.Fragment key={row.label}>
                  <div className="sticky left-0 z-[5] flex min-h-[64px] items-center border-b border-[var(--line)] bg-[var(--bg)] px-2 text-[11px] font-semibold text-[var(--tx2)]">
                    {row.label}
                  </div>
                  {packages.map((pkg) => (
                    <div
                      key={`${pkg.id}-${row.label}`}
                      className="flex min-h-[64px] items-center border-b border-l border-[var(--line)] px-3.5 py-2.5 text-[12px]"
                    >
                      {row.value(pkg)}
                    </div>
                  ))}
                </React.Fragment>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
