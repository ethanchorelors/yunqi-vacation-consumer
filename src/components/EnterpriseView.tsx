import React, { useState } from 'react';
import {
  Building2,
  Check,
  ChevronRight,
  FileCheck2,
  FileText,
  QrCode,
  Send,
  Sparkles,
} from 'lucide-react';
import { PACKAGES } from '../data/resortData';
import { PackageItem, TeamBuildingProposal } from '../types/resort';
import { getPackageMetrics } from '../utils/productMetrics';
import { PackageCard } from './PackageCard';

interface EnterpriseViewProps {
  savedPackageIds?: string[];
  clickBoosts?: Record<string, number>;
  submittedProposals?: TeamBuildingProposal[];
  onOpenAiTeamBuilder?: (proposal?: TeamBuildingProposal | null) => void;
  onSelectPackage: (pkg: PackageItem) => void;
  onToggleSave?: (pkgId: string, originRect?: DOMRect) => void;
  onSharePoster?: (pkg: PackageItem) => void;
  onNotify: (msg: string) => void;
}

export const EnterpriseView: React.FC<EnterpriseViewProps> = ({
  savedPackageIds = [],
  clickBoosts = {},
  submittedProposals = [],
  onOpenAiTeamBuilder,
  onSelectPackage,
  onToggleSave,
  onSharePoster,
  onNotify,
}) => {
  const [headcount, setHeadcount] = useState(35);
  const [selectedPlanId, setSelectedPlanId] = useState('pkg-anji-team');
  const [companyName, setCompanyName] = useState('');
  const [needVatInvoice, setNeedVatInvoice] = useState(true);
  const [submitted, setSubmitted] = useState(false);

  const teamPackages = PACKAGES.filter((p) => p.scenes.includes('team'));
  const selectedPkg =
    teamPackages.find((p) => p.id === selectedPlanId) ?? teamPackages[0];

  const estimatedTotal = headcount * selectedPkg.price;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim()) {
      onNotify('请先填写企业或团队名称');
      return;
    }
    setSubmitted(true);
    onNotify(`已为「${companyName.trim()}」生成 ${headcount} 人团建定制方案`);
  };

  return (
    <div className="py-4 space-y-5">
      <h1 className="text-[19px] font-extrabold text-[var(--tx)]">企业团建与员工福利</h1>

      {/* AI 专属团建方案定制入口（与快速测算整合在同一工作区） */}
      {onOpenAiTeamBuilder && (
        <section className="rounded-3xl bg-[var(--pri-xl)] border border-[var(--pri)]/25 p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)]">
                <Sparkles className="w-4 h-4 text-[var(--acc)] shrink-0" />
                <span>AI 企业团建定制工作台</span>
              </div>
              <p className="text-[11px] text-[var(--tx2)] mt-1 leading-relaxed">
                按企业行业、人数天数与偏好风格实时生成预算拆解、每日排期并提交顾问锁定档期。
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenAiTeamBuilder(null)}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-full text-xs font-extrabold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer bg-[var(--pri-d)] shadow-xs"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>发起 AI 团建方案定制</span>
          </button>

          {submittedProposals.length > 0 && (
            <div className="pt-2.5 border-t border-[var(--pri)]/15 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-[var(--tx2)]">
                <span className="inline-flex items-center gap-1">
                  <FileCheck2 className="w-3.5 h-3.5 text-[var(--pri)]" />
                  <span>已提交定制方案 ({submittedProposals.length})</span>
                </span>
              </div>
              <div className="divide-y divide-[var(--pri)]/15 rounded-2xl bg-[var(--card)] border border-[var(--line)] px-3">
                {submittedProposals.slice(0, 3).map((proposal) => (
                  <button
                    key={proposal.id}
                    type="button"
                    onClick={() => onOpenAiTeamBuilder(proposal)}
                    className="w-full min-h-[44px] py-2 flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-[var(--tx)] truncate">
                        {proposal.aiQuote.proposalTitle}
                      </div>
                      <div className="text-[10.5px] text-[var(--tx3)] truncate tabular-nums">
                        {proposal.companyName} · {proposal.participants}人 · {proposal.days}天
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[var(--tx3)] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-[var(--card)] border border-[var(--line)] rounded-3xl p-4 space-y-4"
      >
        <div className="flex items-center gap-2 text-xs font-extrabold text-[var(--tx)]">
          <Building2 className="w-4 h-4 text-[var(--pri)]" />
          <span>快速测算团建预算与对公发码</span>
        </div>

        <div className="space-y-2">
          <label className="block text-[11px] font-bold text-[var(--tx2)]">
            选择标准模板
          </label>
          <div className="space-y-2">
            {teamPackages.map((pkg) => {
              const active = pkg.id === selectedPlanId;
              return (
                <button
                  key={pkg.id}
                  type="button"
                  onClick={() => {
                    setSelectedPlanId(pkg.id);
                    setSubmitted(false);
                  }}
                  className={`w-full min-h-[44px] p-3 rounded-xl border flex items-center justify-between text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--pri-d)] bg-[var(--pri-xl)]'
                      : 'border-[var(--line)] bg-[var(--bg)]'
                  }`}
                >
                  <span className="text-xs font-bold text-[var(--tx)] truncate pr-2">
                    {pkg.title}
                  </span>
                  <span className="text-xs font-extrabold text-[var(--acc)] tabular-nums shrink-0">
                    ¥{pkg.price}
                    <span className="text-[var(--tx3)] font-medium">{pkg.unit}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold">
            <label htmlFor="team-headcount" className="text-[var(--tx2)]">
              出行人数
            </label>
            <span className="text-sm font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)] tabular-nums">
              {headcount} 人
            </span>
          </div>
          <input
            id="team-headcount"
            type="range"
            min={10}
            max={150}
            step={5}
            value={headcount}
            onPointerDown={(e) => e.stopPropagation()}
            onChange={(e) => {
              setHeadcount(Number(e.target.value));
              setSubmitted(false);
            }}
            className="w-full accent-[var(--pri-d)] cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-[var(--tx3)] tabular-nums">
            <span>10人小团</span>
            <span>50人部门</span>
            <span>150人包场</span>
          </div>
        </div>

        <div>
          <label
            htmlFor="company-name"
            className="block text-[11px] font-bold text-[var(--tx2)] mb-1"
          >
            企业 / 组织名称
          </label>
          <input
            id="company-name"
            type="text"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder="例如：杭州云溪科技有限公司"
            className="w-full min-h-[44px] px-3.5 py-2.5 text-xs bg-[var(--bg)] border border-[var(--line)] rounded-xl text-[var(--tx)] placeholder:text-[var(--tx3)]"
          />
        </div>

        <button
          type="button"
          onClick={() => setNeedVatInvoice((v) => !v)}
          className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs font-bold cursor-pointer min-h-[44px] ${
            needVatInvoice
              ? 'border-[var(--pri)] bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)]'
              : 'border-[var(--line)] bg-[var(--bg)] text-[var(--tx2)]'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <FileText className="w-4 h-4" />
            <span>开具增值税专用发票</span>
          </span>
          {needVatInvoice && <Check className="w-4 h-4" />}
        </button>

        <div className="pt-3 border-t border-[var(--line2)] flex items-center justify-between gap-3">
          <div>
            <div className="text-[10.5px] text-[var(--tx3)]">预估对公总额</div>
            <div className="text-xl font-extrabold text-[var(--acc)] tabular-nums">
              ¥{estimatedTotal.toLocaleString()}
            </div>
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[var(--pri-d)] text-xs font-bold text-white cursor-pointer min-h-[44px]"
          >
            <Send className="w-3.5 h-3.5" />
            <span>生成发码方案</span>
          </button>
        </div>

        {submitted && (
          <div className="p-3.5 rounded-2xl bg-[var(--pri-xl)] border border-[var(--line)] space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)]">
              <QrCode className="w-4 h-4" />
              <span>方案已就绪 · {companyName}</span>
            </div>
            <div className="text-[11px] text-[var(--tx2)] tabular-nums">
              {selectedPkg.title} · {headcount} 人 · 预估 ¥{estimatedTotal.toLocaleString()}
            </div>
          </div>
        )}
      </form>

      <section className="space-y-3">
        <h2 className="text-[16px] font-extrabold text-[var(--tx)]">热门团建与包场套餐</h2>
        <div className="space-y-3">
          {teamPackages.map((pkg) => (
            <PackageCard
              key={pkg.id}
              pkg={pkg}
              appliedTheme={pkg.theme}
              isSaved={savedPackageIds.includes(pkg.id)}
              favoriteCount={
                getPackageMetrics(pkg.id, savedPackageIds, clickBoosts)
                  .favoriteCount
              }
              onToggleSave={onToggleSave}
              onSharePoster={onSharePoster}
              onSelect={onSelectPackage}
            />
          ))}
        </div>
      </section>
    </div>
  );
};
