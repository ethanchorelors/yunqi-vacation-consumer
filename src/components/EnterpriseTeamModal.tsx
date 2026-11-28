import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ArrowLeft,
  Briefcase,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  Compass,
  FileCheck2,
  RefreshCw,
  Send,
  Sparkles,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { PACKAGES, THEME_LIBRARY } from '../data/resortData';
import { APPLE_EASE, APPLE_SPRING_SHEET } from '../utils/motionPrimitives';
import {
  EnterpriseCompanyType,
  PackageItem,
  TeamBuildingAiQuote,
  TeamBuildingProposal,
  TeamBuildingStyleKey,
} from '../types/resort';

interface EnterpriseTeamModalProps {
  isOnline: boolean;
  powerSavingMode?: boolean;
  aiFeaturesEnabled?: boolean;
  initialProposal?: TeamBuildingProposal | null;
  onSubmittedProposal: (proposal: TeamBuildingProposal) => void;
  onSelectPackage?: (pkg: PackageItem) => void;
  onOpenSettings?: () => void;
  onNotify: (msg: string, tone?: 'default' | 'warning') => void;
  onClose: () => void;
}

const COMPANY_TYPES: Array<{
  key: EnterpriseCompanyType;
  label: string;
  desc: string;
}> = [
  { key: 'tech', label: '互联网科技', desc: '高效破冰与放松' },
  { key: 'finance', label: '金融咨询', desc: '私密会议与品质' },
  { key: 'creative', label: '文创设计', desc: '美学灵感与非遗' },
  { key: 'manufacturing', label: '实业制造', desc: '规模化协作凝聚' },
  { key: 'education', label: '教培医疗', desc: '康养疗愈与慢旅' },
  { key: 'startup', label: '创新创业', desc: '轻量灵动高性价比' },
];

const STYLE_OPTIONS: Array<{
  key: TeamBuildingStyleKey;
  label: string;
  tagline: string;
}> = [
  { key: 'forest', label: '山野森系', tagline: '竹海徒步 · 溪谷民宿' },
  { key: 'ocean', label: '海岛活力', tagline: '帆船海钓 · 沙滩篝火' },
  { key: 'heritage', label: '古镇非遗', tagline: '古宅茶叙 · 徽墨手作' },
  { key: 'grassland', label: '草原辽阔', tagline: '骑行越野 · 星空长宴' },
  { key: 'snow', label: '雪域汤泉', tagline: '粉雪体验 · 私汤舒缓' },
  { key: 'city', label: '都市私享', tagline: '天际露台 · 城市漫步' },
];

const DAY_OPTIONS = [1, 2, 3, 4, 5];
const HEADCOUNT_PRESETS = [15, 30, 60, 100];

export const EnterpriseTeamModal: React.FC<EnterpriseTeamModalProps> = ({
  isOnline,
  powerSavingMode = false,
  aiFeaturesEnabled = true,
  initialProposal = null,
  onSubmittedProposal,
  onSelectPackage,
  onOpenSettings,
  onNotify,
  onClose,
}) => {
  const [companyType, setCompanyType] = useState<EnterpriseCompanyType>(
    initialProposal?.companyType ?? 'tech'
  );
  const [participants, setParticipants] = useState<number>(
    initialProposal?.participants ?? 35
  );
  const [days, setDays] = useState<number>(initialProposal?.days ?? 2);
  const [preferredStyle, setPreferredStyle] = useState<TeamBuildingStyleKey>(
    initialProposal?.preferredStyle ?? 'forest'
  );
  const [companyName, setCompanyName] = useState<string>(
    initialProposal?.companyName ?? ''
  );
  const [contactName, setContactName] = useState<string>(
    initialProposal?.contactName ?? ''
  );
  const [contactPhone, setContactPhone] = useState<string>(
    initialProposal?.contactPhone ?? ''
  );
  const [specialNotes, setSpecialNotes] = useState<string>(
    initialProposal?.specialNotes ?? ''
  );

  const [step, setStep] = useState<'form' | 'quote' | 'submitted'>(
    initialProposal ? 'submitted' : 'form'
  );
  const [quoting, setQuoting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [aiQuote, setAiQuote] = useState<TeamBuildingAiQuote | null>(
    initialProposal?.aiQuote ?? null
  );
  const [submittedRecord, setSubmittedRecord] =
    useState<TeamBuildingProposal | null>(initialProposal);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const companyTypeMeta =
    COMPANY_TYPES.find((c) => c.key === companyType) ?? COMPANY_TYPES[0];
  const styleMeta =
    STYLE_OPTIONS.find((s) => s.key === preferredStyle) ?? STYLE_OPTIONS[0];

  const handleGenerateQuote = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg(null);

    if (!companyName.trim()) {
      setErrorMsg('请填写企业或团队名称，以便生成专属团建方案。');
      return;
    }
    if (!contactName.trim()) {
      setErrorMsg('请填写联系人姓名，方便平台顾问对接。');
      return;
    }
    if (!isOnline) {
      setErrorMsg('当前处于断网状态，无法连接 AI 计算预估报价，请联网后重试。');
      return;
    }
    if (!aiFeaturesEnabled) {
      setErrorMsg('平台 AI 智能规划已关闭，请前往「偏好设置」开启后再试。');
      return;
    }

    setQuoting(true);
    setStep('quote');

    try {
      const res = await fetch('/api/enterprise/team-proposal-quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: companyName.trim(),
          companyType,
          companyTypeLabel: companyTypeMeta.label,
          participants,
          days,
          preferredStyle,
          preferredStyleLabel: styleMeta.label,
          specialNotes: specialNotes.trim(),
          catalogPackages: PACKAGES.map((p) => ({
            id: p.id,
            title: p.title,
            destination: p.destination,
            theme: p.theme,
            duration: p.duration,
            price: p.price,
            unit: p.unit,
            summary: p.summary,
          })),
        }),
      });

      const data = (await res.json().catch(() => ({}))) as Partial<
        TeamBuildingAiQuote
      > & { error?: string };

      if (!res.ok) {
        throw new Error(data.error || `生成报价失败（${res.status}）`);
      }

      if (
        !data.proposalTitle ||
        !Array.isArray(data.budgetBreakdown) ||
        !Array.isArray(data.dayOutline)
      ) {
        throw new Error('AI 返回的方案结构不完整，请重试一次。');
      }

      setAiQuote({
        proposalTitle: data.proposalTitle,
        recommendedDestination: data.recommendedDestination ?? '莫干山',
        matchedPackageId: data.matchedPackageId || undefined,
        estimatedPerCapita: data.estimatedPerCapita ?? days * 780,
        estimatedTotalMin: data.estimatedTotalMin ?? participants * days * 720,
        estimatedTotalMax: data.estimatedTotalMax ?? participants * days * 860,
        budgetBreakdown: data.budgetBreakdown,
        dayOutline: data.dayOutline,
        aiRationale: data.aiRationale ?? '',
        vipPerks: Array.isArray(data.vipPerks) ? data.vipPerks : [],
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : '生成 AI 预估报价失败，请重试。'
      );
    } finally {
      setQuoting(false);
    }
  };

  const handleSubmitToPlatform = async () => {
    if (!aiQuote || submitting) return;
    if (!isOnline) {
      onNotify('当前处于断网状态，暂无法提交方案至平台', 'warning');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/enterprise/team-proposal-submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: companyName.trim(),
          contactName: contactName.trim(),
          contactPhone: contactPhone.trim() || undefined,
          companyType,
          companyTypeLabel: companyTypeMeta.label,
          participants,
          days,
          preferredStyle,
          preferredStyleLabel: styleMeta.label,
          specialNotes: specialNotes.trim() || undefined,
          aiQuote,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        proposal?: TeamBuildingProposal;
        message?: string;
        error?: string;
      };

      if (!res.ok || !data.proposal) {
        throw new Error(data.error || `提交失败（${res.status}）`);
      }

      setSubmittedRecord(data.proposal);
      setStep('submitted');
      onSubmittedProposal(data.proposal);
      onNotify(data.message || '已将企业团建定制方案提交至平台');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : '提交方案失败，请稍后重试。';
      setErrorMsg(msg);
      onNotify(msg, 'warning');
    } finally {
      setSubmitting(false);
    }
  };

  const matchedPkg = aiQuote?.matchedPackageId
    ? PACKAGES.find((p) => p.id === aiQuote.matchedPackageId)
    : undefined;

  if (typeof document === 'undefined') return null;

  return createPortal(
    <motion.div
      key="enterprise-team-custom-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: powerSavingMode ? 0.12 : 0.18 }}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="企业团建定制"
    >
      <motion.div
        key="enterprise-team-custom-sheet"
        initial={{ y: 40, opacity: 0.75 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 32, opacity: 0, transition: { duration: 0.18, ease: APPLE_EASE } }}
        transition={powerSavingMode ? { duration: 0.14 } : APPLE_SPRING_SHEET}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] bg-[var(--card)] border border-[var(--line)] rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[90vh] flex flex-col overflow-hidden"
      >
        <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-600 mx-auto mt-2.5 sm:hidden shrink-0" />

        {/* 顶部栏 */}
        <div className="px-4 py-3 border-b border-[var(--line)] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)] flex items-center justify-center shrink-0">
              <Briefcase className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[15px] font-extrabold text-[var(--tx)] truncate">
                企业团建定制
              </h2>
              <p className="text-[11px] text-[var(--tx3)] truncate">
                {step === 'form'
                  ? '定制参数填写 · AI 实时测算预估报价'
                  : step === 'quote'
                  ? '初步定制方案 · AI 预估报价确认'
                  : '平台已接收方案 · 专属顾问跟进中'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭企业团建定制"
            className="w-11 h-11 rounded-full bg-[var(--bg)] border border-[var(--line)] flex items-center justify-center text-[var(--tx2)] hover:text-[var(--tx)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 主体滚动区 */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-4">
          {step === 'form' && (
            <form
              id="enterprise-team-custom-form"
              onSubmit={handleGenerateQuote}
              className="space-y-4"
            >
              {/* 1. 企业类型 */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-extrabold text-[var(--tx)]">
                    企业类型
                  </label>
                  <span className="text-[11px] text-[var(--tx3)]">
                    {companyTypeMeta.desc}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {COMPANY_TYPES.map((item) => {
                    const active = item.key === companyType;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setCompanyType(item.key)}
                        className={`min-h-[42px] px-2 py-2 rounded-xl border text-[11px] font-bold transition-colors cursor-pointer truncate ${
                          active
                            ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)]'
                            : 'bg-[var(--bg)] text-[var(--tx)] border-[var(--line)] hover:border-[var(--pri)]/50'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. 预计参与人数 */}
              <div className="rounded-2xl bg-[var(--bg)] border border-[var(--line)] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="custom-team-participants"
                    className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--tx)]"
                  >
                    <Users className="w-3.5 h-3.5 text-[var(--pri)] shrink-0" />
                    <span>预计参与人数</span>
                  </label>
                  <span className="text-sm font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)] tabular-nums">
                    {participants} 人
                  </span>
                </div>

                <input
                  id="custom-team-participants"
                  type="range"
                  min={10}
                  max={200}
                  step={5}
                  value={participants}
                  onPointerDown={(e) => e.stopPropagation()}
                  onChange={(e) => setParticipants(Number(e.target.value))}
                  className="w-full accent-[var(--pri-d)] cursor-pointer"
                />

                <div className="grid grid-cols-4 gap-1.5">
                  {HEADCOUNT_PRESETS.map((preset) => {
                    const active = participants === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setParticipants(preset)}
                        className={`min-h-[34px] rounded-lg border text-[11px] font-bold tabular-nums cursor-pointer transition-colors ${
                          active
                            ? 'bg-[var(--pri-xl)] border-[var(--pri)] text-[var(--pri-d)] dark:text-[var(--pri)]'
                            : 'bg-[var(--card)] border-[var(--line)] text-[var(--tx2)]'
                        }`}
                      >
                        {preset} 人
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. 团建天数 */}
              <div className="space-y-2">
                <label className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--tx)]">
                  <CalendarDays className="w-3.5 h-3.5 text-[var(--pri)] shrink-0" />
                  <span>团建天数</span>
                </label>
                <div className="grid grid-cols-5 gap-1.5">
                  {DAY_OPTIONS.map((d) => {
                    const active = d === days;
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDays(d)}
                        className={`min-h-[42px] rounded-xl border text-[11px] font-bold tabular-nums cursor-pointer transition-colors ${
                          active
                            ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)]'
                            : 'bg-[var(--bg)] text-[var(--tx)] border-[var(--line)] hover:border-[var(--pri)]/50'
                        }`}
                      >
                        {d === 1 ? '1天' : `${d}天${d - 1}晚`}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4. 偏好的度假风格 */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--tx)]">
                    <Compass className="w-3.5 h-3.5 text-[var(--pri)] shrink-0" />
                    <span>偏好的度假风格</span>
                  </label>
                  <span className="text-[11px] text-[var(--tx3)]">
                    {THEME_LIBRARY[preferredStyle].name}风貌
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {STYLE_OPTIONS.map((style) => {
                    const active = style.key === preferredStyle;
                    const swatch = THEME_LIBRARY[style.key].swatch;
                    return (
                      <button
                        key={style.key}
                        type="button"
                        onClick={() => setPreferredStyle(style.key)}
                        className={`min-h-[54px] p-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-start gap-2 ${
                          active
                            ? 'border-[var(--pri-d)] bg-[var(--pri-xl)]'
                            : 'border-[var(--line)] bg-[var(--bg)] hover:border-[var(--pri)]/45'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="w-3 h-3 rounded-full shrink-0 mt-1 border border-black/10"
                          style={{ backgroundColor: swatch }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-[var(--tx)] truncate">
                            {style.label}
                          </div>
                          <div className="text-[10px] text-[var(--tx3)] truncate mt-0.5">
                            {style.tagline}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 5. 企业及联系人信息 */}
              <div className="space-y-2.5 pt-1 border-t border-[var(--line2)]">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label
                      htmlFor="custom-company-name"
                      className="block text-[11px] font-bold text-[var(--tx2)] mb-1"
                    >
                      企业/团队名称 *
                    </label>
                    <input
                      id="custom-company-name"
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="如：杭州云栖科技"
                      className="w-full min-h-[42px] px-3 py-2 text-xs bg-[var(--bg)] border border-[var(--line)] rounded-xl text-[var(--tx)] placeholder:text-[var(--tx3)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="custom-contact-name"
                      className="block text-[11px] font-bold text-[var(--tx2)] mb-1"
                    >
                      联系人姓名 *
                    </label>
                    <input
                      id="custom-contact-name"
                      type="text"
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="如：林女士 / HR"
                      className="w-full min-h-[42px] px-3 py-2 text-xs bg-[var(--bg)] border border-[var(--line)] rounded-xl text-[var(--tx)] placeholder:text-[var(--tx3)]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="custom-contact-phone"
                    className="block text-[11px] font-bold text-[var(--tx2)] mb-1"
                  >
                    联系电话或企业微信（选填）
                  </label>
                  <input
                    id="custom-contact-phone"
                    type="text"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="用于接收正式 PDF 方案与对公报价单"
                    className="w-full min-h-[42px] px-3 py-2 text-xs bg-[var(--bg)] border border-[var(--line)] rounded-xl text-[var(--tx)] placeholder:text-[var(--tx3)]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="custom-special-notes"
                    className="block text-[11px] font-bold text-[var(--tx2)] mb-1"
                  >
                    特别需求补充（选填）
                  </label>
                  <textarea
                    id="custom-special-notes"
                    rows={2}
                    value={specialNotes}
                    onChange={(e) => setSpecialNotes(e.target.value)}
                    placeholder="例如：需半天封闭会议室与投影、偏好素食/清真餐桌、可携带家属"
                    className="w-full px-3 py-2 text-xs bg-[var(--bg)] border border-[var(--line)] rounded-xl text-[var(--tx)] placeholder:text-[var(--tx3)] resize-none"
                  />
                </div>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300/70 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p>{errorMsg}</p>
                    {!aiFeaturesEnabled && onOpenSettings && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenSettings();
                        }}
                        className="font-extrabold underline cursor-pointer"
                      >
                        前往偏好设置开启 AI 功能
                      </button>
                    )}
                  </div>
                </div>
              )}
            </form>
          )}

          {step === 'quote' && (
            <div className="space-y-4">
              {quoting ? (
                <div
                  aria-busy="true"
                  aria-label="正在生成 AI 预估报价方案"
                  className="space-y-3"
                >
                  <div className="rounded-2xl bg-[var(--bg)] border border-[var(--line)] p-4 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)]">
                      <Sparkles className="w-4 h-4 text-[var(--acc)] animate-pulse shrink-0" />
                      <span>
                        AI 正在结合「{companyTypeMeta.label} · {participants}人 ·{' '}
                        {days}天 · {styleMeta.label}」精算报价...
                      </span>
                    </div>
                    <div className="h-5 w-3/4 rounded-md theme-skeleton-strong" />
                    <div className="h-14 w-full rounded-xl theme-skeleton" />
                    <div className="space-y-2 pt-1">
                      <div className="h-3.5 w-full rounded theme-skeleton" />
                      <div className="h-3.5 w-5/6 rounded theme-skeleton" />
                      <div className="h-3.5 w-4/5 rounded theme-skeleton" />
                    </div>
                  </div>
                </div>
              ) : errorMsg ? (
                <div className="rounded-2xl bg-[var(--bg)] border border-[var(--line)] p-4 space-y-3 text-center">
                  <div className="w-10 h-10 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center mx-auto">
                    {isOnline ? (
                      <AlertCircle className="w-5 h-5" />
                    ) : (
                      <WifiOff className="w-5 h-5" />
                    )}
                  </div>
                  <div className="text-xs font-bold text-[var(--tx)]">
                    {errorMsg}
                  </div>
                  <div className="flex items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg(null);
                        setStep('form');
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[var(--card)] border border-[var(--line)] text-xs font-bold text-[var(--tx2)] cursor-pointer min-h-[40px]"
                    >
                      修改需求
                    </button>
                    <button
                      type="button"
                      onClick={() => handleGenerateQuote()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--pri-d)] text-white text-xs font-bold cursor-pointer min-h-[40px]"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>重新生成报价</span>
                    </button>
                  </div>
                </div>
              ) : aiQuote ? (
                <div
                  data-theme={preferredStyle}
                  className="space-y-3.5"
                >
                  {/* 方案标题与 AI 预估总额卡 */}
                  <div className="rounded-2xl bg-[var(--pri-xl)] border border-[var(--pri)]/25 p-4 space-y-3">
                    <div className="space-y-1">
                      <div className="text-[11px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)]">
                        {companyName.trim()} · AI 初步定制方案
                      </div>
                      <h3 className="text-[15px] font-extrabold text-[var(--tx)] leading-snug">
                        {aiQuote.proposalTitle}
                      </h3>
                      <div className="text-[11px] text-[var(--tx2)] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
                        <span>{companyTypeMeta.label}</span>
                        <span aria-hidden="true">·</span>
                        <span>{participants} 人</span>
                        <span aria-hidden="true">·</span>
                        <span>{days === 1 ? '1天' : `${days}天${days - 1}晚`}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {styleMeta.label}（{aiQuote.recommendedDestination}）
                        </span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[var(--pri)]/15 flex items-end justify-between gap-3">
                      <div>
                        <div className="text-[10.5px] text-[var(--tx3)]">
                          AI 预估团队总报价区间
                        </div>
                        <div className="text-lg font-extrabold text-[var(--acc)] tabular-nums">
                          ¥{aiQuote.estimatedTotalMin.toLocaleString()} – ¥
                          {aiQuote.estimatedTotalMax.toLocaleString()}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[10.5px] text-[var(--tx3)]">
                          人均参考
                        </div>
                        <div className="text-sm font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)] tabular-nums">
                          ¥{aiQuote.estimatedPerCapita.toLocaleString()}/人
                        </div>
                      </div>
                    </div>

                    {aiQuote.aiRationale && (
                      <p className="text-[11px] text-[var(--tx2)] leading-relaxed pt-1 border-t border-[var(--pri)]/15">
                        {aiQuote.aiRationale}
                      </p>
                    )}
                  </div>

                  {/* 预算构成拆解 */}
                  <div className="rounded-2xl bg-[var(--bg)] border border-[var(--line)] p-3.5 space-y-2.5">
                    <div className="text-xs font-extrabold text-[var(--tx)]">
                      费用构成预估明细
                    </div>
                    <div className="space-y-2.5">
                      {aiQuote.budgetBreakdown.map((row, idx) => (
                        <div key={idx} className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-bold text-[var(--tx)] truncate">
                              {row.item}
                            </span>
                            <span className="font-extrabold text-[var(--tx)] tabular-nums shrink-0">
                              ¥{row.amount.toLocaleString()}（{row.ratioPct}%）
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-[var(--card)] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[var(--pri-d)]"
                              style={{ width: `${row.ratioPct}%` }}
                            />
                          </div>
                          {row.note && (
                            <p className="text-[10px] text-[var(--tx3)]">
                              {row.note}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 每日初步行程框架 */}
                  <div className="rounded-2xl bg-[var(--bg)] border border-[var(--line)] p-3.5 space-y-2.5">
                    <div className="text-xs font-extrabold text-[var(--tx)]">
                      初步行程安排预览
                    </div>
                    <div className="divide-y divide-[var(--line2)]">
                      {aiQuote.dayOutline.map((day, idx) => (
                        <div
                          key={idx}
                          className="py-2 first:pt-0 last:pb-0 space-y-0.5"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)]">
                              {day.dayLabel}
                            </span>
                            <span className="font-bold text-[var(--tx)] truncate">
                              {day.focus}
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--tx2)] leading-relaxed">
                            {day.schedule}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 企业专享权益 & 关联套餐 */}
                  {aiQuote.vipPerks.length > 0 && (
                    <div className="rounded-2xl bg-[var(--bg)] border border-[var(--line)] p-3.5 space-y-1.5">
                      <div className="text-xs font-extrabold text-[var(--tx)]">
                        包含企业专属权益
                      </div>
                      <div className="space-y-1">
                        {aiQuote.vipPerks.map((perk, idx) => (
                          <div
                            key={idx}
                            className="flex items-center gap-1.5 text-[11px] text-[var(--tx2)]"
                          >
                            <Check className="w-3.5 h-3.5 text-[var(--pri)] shrink-0" />
                            <span>{perk}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {matchedPkg && onSelectPackage && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectPackage(matchedPkg);
                      }}
                      className="w-full p-3 rounded-2xl bg-[var(--bg)] border border-[var(--line)] hover:border-[var(--pri)] flex items-center justify-between gap-2 text-left cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-[10.5px] text-[var(--tx3)]">
                          关联标准底版套餐参考
                        </div>
                        <div className="text-xs font-extrabold text-[var(--tx)] truncate">
                          {matchedPkg.title} · {matchedPkg.destination}
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[var(--pri)] shrink-0" />
                    </button>
                  )}
                </div>
              ) : null}
            </div>
          )}

          {step === 'submitted' && submittedRecord && (
            <div data-theme={submittedRecord.preferredStyle} className="space-y-4">
              <div className="rounded-2xl bg-[var(--pri-xl)] border border-[var(--pri)]/30 p-4 space-y-3 text-center">
                <div className="w-11 h-11 rounded-full bg-[var(--pri-d)] text-white flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-[15px] font-extrabold text-[var(--tx)]">
                    定制方案已提交至平台
                  </h3>
                  <p className="text-[11px] text-[var(--tx2)] leading-relaxed">
                    云栖企业定制顾问将在 2 小时内联系「{submittedRecord.contactName}
                    」，结合 AI 预估方案输出正式对公报价单与档期锁定。
                  </p>
                </div>
                <div className="pt-2 border-t border-[var(--pri)]/15 flex items-center justify-between text-[11px] tabular-nums">
                  <span className="text-[var(--tx3)]">方案单号</span>
                  <span className="font-mono font-bold text-[var(--pri-d)] dark:text-[var(--pri)]">
                    {submittedRecord.id}
                  </span>
                </div>
              </div>

              <div className="rounded-2xl bg-[var(--bg)] border border-[var(--line)] p-3.5 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--tx)]">
                  <FileCheck2 className="w-4 h-4 text-[var(--pri)] shrink-0" />
                  <span>{submittedRecord.aiQuote.proposalTitle}</span>
                </div>
                <div className="text-[11px] text-[var(--tx2)] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
                  <span>{submittedRecord.companyName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{submittedRecord.companyTypeLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{submittedRecord.participants} 人</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {submittedRecord.days === 1
                      ? '1天'
                      : `${submittedRecord.days}天${submittedRecord.days - 1}晚`}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{submittedRecord.preferredStyleLabel}</span>
                </div>
                <div className="pt-2 border-t border-[var(--line2)] flex items-center justify-between text-xs tabular-nums">
                  <span className="text-[var(--tx3)]">AI 预估总报价</span>
                  <span className="font-extrabold text-[var(--acc)]">
                    ¥{submittedRecord.aiQuote.estimatedTotalMin.toLocaleString()} – ¥
                    {submittedRecord.aiQuote.estimatedTotalMax.toLocaleString()}
                  </span>
                </div>
                {submittedRecord.specialNotes && (
                  <p className="text-[11px] text-[var(--tx3)] pt-1 border-t border-[var(--line2)]">
                    备注：{submittedRecord.specialNotes}
                  </p>
                )}
              </div>

              {matchedPkg && onSelectPackage && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSelectPackage(matchedPkg);
                  }}
                  className="w-full p-3 rounded-2xl bg-[var(--bg)] border border-[var(--line)] hover:border-[var(--pri)] flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-[10.5px] text-[var(--tx3)]">
                      查看参考落地度假产品
                    </div>
                    <div className="text-xs font-extrabold text-[var(--tx)] truncate">
                      {matchedPkg.title} · {matchedPkg.destination}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[var(--pri)] shrink-0" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* 底部操作栏 */}
        <div className="px-4 py-3 border-t border-[var(--line)] bg-[var(--card)] shrink-0">
          {step === 'form' && (
            <button
              type="submit"
              form="enterprise-team-custom-form"
              className="w-full min-h-[44px] px-4 py-2.5 rounded-full text-xs font-extrabold text-white flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
              style={{
                background: 'linear-gradient(135deg, var(--pri-d), var(--pri))',
              }}
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>AI 生成预估报价与初步方案</span>
            </button>
          )}

          {step === 'quote' && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={quoting || submitting}
                onClick={() => {
                  setErrorMsg(null);
                  setStep('form');
                }}
                className="min-h-[44px] px-3.5 py-2.5 rounded-full bg-[var(--bg)] border border-[var(--line)] text-xs font-bold text-[var(--tx)] inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50 shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>调整条件</span>
              </button>
              <button
                type="button"
                disabled={quoting || submitting || !aiQuote}
                onClick={handleSubmitToPlatform}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-full text-xs font-extrabold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                style={{ backgroundColor: 'var(--pri-d)' }}
              >
                <Send className="w-3.5 h-3.5 shrink-0" />
                <span>{submitting ? '正在提交至平台...' : '提交方案给平台'}</span>
              </button>
            </div>
          )}

          {step === 'submitted' && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSubmittedRecord(null);
                  setAiQuote(null);
                  setErrorMsg(null);
                  setStep('form');
                }}
                className="min-h-[44px] px-3.5 py-2.5 rounded-full bg-[var(--bg)] border border-[var(--line)] text-xs font-bold text-[var(--tx)] inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>新建定制</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-full text-xs font-extrabold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--pri-d)' }}
              >
                完成并返回个人中心
              </button>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>,
    document.body
  );
};
