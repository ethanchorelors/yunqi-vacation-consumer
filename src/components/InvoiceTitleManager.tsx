import React, { useMemo, useState } from 'react';
import {
  Building2,
  Check,
  Edit3,
  Mail,
  Plus,
  Receipt,
  Search,
  Star,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { APPLE_EASE, APPLE_SPRING_SNAPPY } from '../utils/motionPrimitives';
import { ExpandableCollapse, SegmentedSlidePill } from './MotionPrimitives';
import { InvoiceTitle, InvoiceTitleType } from '../types/resort';

interface InvoiceTitleManagerProps {
  invoiceTitles: InvoiceTitle[];
  invoiceableOrdersCount?: number;
  issuedInvoicesCount?: number;
  onSaveTitle: (title: InvoiceTitle) => void;
  onDeleteTitle: (id: string) => void;
  onSetDefaultTitle: (id: string) => void;
  onOpenInvoiceModal?: () => void;
  onNotify: (msg: string, tone?: 'default' | 'warning') => void;
}

type TitleFilterType = 'all' | InvoiceTitleType;

export const InvoiceTitleManager: React.FC<InvoiceTitleManagerProps> = ({
  invoiceTitles,
  invoiceableOrdersCount = 0,
  issuedInvoicesCount = 0,
  onSaveTitle,
  onDeleteTitle,
  onSetDefaultTitle,
  onOpenInvoiceModal,
  onNotify,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<TitleFilterType>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [titleType, setTitleType] = useState<InvoiceTitleType>('personal');
  const [name, setName] = useState('');
  const [taxId, setTaxId] = useState('');
  const [email, setEmail] = useState('');
  const [setAsDefault, setSetAsDefault] = useState(false);

  const personalCount = useMemo(
    () => invoiceTitles.filter((t) => t.titleType === 'personal').length,
    [invoiceTitles]
  );
  const companyCount = useMemo(
    () => invoiceTitles.filter((t) => t.titleType === 'company').length,
    [invoiceTitles]
  );

  const filteredTitles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return invoiceTitles.filter((item) => {
      if (filterType !== 'all' && item.titleType !== filterType) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.taxId ?? '').toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q)
      );
    });
  }, [invoiceTitles, filterType, searchQuery]);

  const openCreateForm = () => {
    setEditingId(null);
    setConfirmDeleteId(null);
    setTitleType('personal');
    setName('');
    setTaxId('');
    setEmail('linqi@yunqi-member.cn');
    setSetAsDefault(invoiceTitles.length === 0);
    setFormOpen(true);
  };

  const openEditForm = (item: InvoiceTitle) => {
    setEditingId(item.id);
    setConfirmDeleteId(null);
    setTitleType(item.titleType);
    setName(item.name);
    setTaxId(item.taxId ?? '');
    setEmail(item.email);
    setSetAsDefault(Boolean(item.isDefault));
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanTax = taxId.trim().toUpperCase();
    const cleanEmail = email.trim();

    if (!cleanName) {
      onNotify('请填写发票抬头名称', 'warning');
      return;
    }
    if (titleType === 'company' && cleanTax.length < 15) {
      onNotify('企业抬头请填写 15-20 位纳税人识别号', 'warning');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      onNotify('请填写有效的接收电子邮箱', 'warning');
      return;
    }

    const existing = editingId
      ? invoiceTitles.find((t) => t.id === editingId)
      : undefined;

    onSaveTitle({
      id: editingId ?? `inv-title-${Date.now()}`,
      titleType,
      name: cleanName,
      taxId: titleType === 'company' ? cleanTax : undefined,
      email: cleanEmail,
      isDefault: setAsDefault || existing?.isDefault || invoiceTitles.length === 0,
    });

    setFormOpen(false);
    setEditingId(null);
  };

  return (
    <section
      id="profile-invoice-titles"
      aria-label="个人发票抬头管理"
      className="scroll-mt-16 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Receipt className="w-4 h-4 text-[var(--pri)] shrink-0" />
          <h2 className="text-[16px] font-extrabold text-[var(--tx)] truncate">
            发票抬头管理
          </h2>
          <span className="text-[11px] font-bold text-[var(--tx3)] tabular-nums shrink-0">
            · {invoiceTitles.length} 个
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onOpenInvoiceModal && (
            <button
              type="button"
              onClick={onOpenInvoiceModal}
              className="min-h-[32px] px-2.5 py-1 rounded-xl bg-[var(--card)] border border-[var(--line)] hover:border-[var(--pri)]/45 text-[11px] font-bold text-[var(--tx2)] hover:text-[var(--pri-d)] cursor-pointer transition-colors"
            >
              {invoiceableOrdersCount > 0
                ? `去开票 (${invoiceableOrdersCount})`
                : `发票中心 (${issuedInvoicesCount})`}
            </button>
          )}
          <button
            type="button"
            onClick={openCreateForm}
            className="min-h-[32px] px-2.5 py-1 rounded-xl text-[11px] font-extrabold text-white inline-flex items-center gap-1 cursor-pointer"
            style={{ backgroundColor: 'var(--pri-d)' }}
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>新增抬头</span>
          </button>
        </div>
      </div>

      {/* 查：检索与类型筛选栏 */}
      <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-2.5 space-y-2">
        <div className="relative flex items-center">
          <Search className="w-3.5 h-3.5 text-[var(--tx3)] absolute left-3 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜索抬头名称、纳税人识别号或邮箱…"
            aria-label="搜索发票抬头"
            className="w-full min-h-[36px] pl-8 pr-8 py-1.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs font-semibold text-[var(--tx)] placeholder:text-[var(--tx3)]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="清空搜索"
              className="absolute right-2.5 w-5 h-5 rounded-full bg-[var(--line2)] flex items-center justify-center text-[var(--tx2)] cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        <div
          role="tablist"
          aria-label="抬头类型筛选"
          className="grid grid-cols-3 gap-1 p-0.5 rounded-xl bg-[var(--bg)] border border-[var(--line2)]"
        >
          {(
            [
              { key: 'all', label: `全部 (${invoiceTitles.length})` },
              { key: 'personal', label: `个人 (${personalCount})` },
              { key: 'company', label: `企业 (${companyCount})` },
            ] as Array<{ key: TitleFilterType; label: string }>
          ).map((tab) => {
            const active = filterType === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilterType(tab.key)}
                className={`relative min-h-[30px] py-1 px-2 rounded-lg text-[11px] font-bold cursor-pointer transition-colors tabular-nums ${
                  active
                    ? 'text-white'
                    : 'text-[var(--tx2)] hover:text-[var(--tx)]'
                }`}
              >
                {active && (
                  <SegmentedSlidePill layoutId="invoice-title-filter" />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 增 / 改：内联编辑表单 */}
      <ExpandableCollapse open={formOpen}>
        <form
          onSubmit={handleSubmit}
          className="bg-[var(--card)] border border-[var(--pri)]/45 rounded-3xl p-4 space-y-3 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold text-[var(--tx)]">
              {editingId ? '编辑发票抬头' : '新增个人 / 企业发票抬头'}
            </h3>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setEditingId(null);
              }}
              className="text-[11px] font-bold text-[var(--tx3)] hover:text-[var(--tx)] cursor-pointer"
            >
              取消
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { key: 'personal', label: '个人 / 非企业', icon: User },
                { key: 'company', label: '企业单位', icon: Building2 },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = titleType === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setTitleType(opt.key)}
                  className={`min-h-[38px] py-1.5 px-2.5 rounded-xl text-[11px] font-bold border cursor-pointer inline-flex items-center justify-center gap-1.5 transition-colors ${
                    active
                      ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)]'
                      : 'bg-[var(--bg)] text-[var(--tx2)] border-[var(--line)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          <div>
            <label className="block text-[10.5px] font-bold text-[var(--tx2)] mb-1">
              {titleType === 'company' ? '企业全称' : '抬头名称'}
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                titleType === 'company' ? '请输入营业执照全称' : '请输入个人姓名'
              }
              className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs font-semibold text-[var(--tx)]"
            />
          </div>

          {titleType === 'company' && (
            <div>
              <label className="block text-[10.5px] font-bold text-[var(--tx2)] mb-1">
                纳税人识别号 / 统一社会信用代码
              </label>
              <input
                type="text"
                value={taxId}
                onChange={(e) => setTaxId(e.target.value)}
                placeholder="15-20 位字母或数字"
                className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs font-mono font-semibold text-[var(--tx)]"
              />
            </div>
          )}

          <div>
            <label className="block text-[10.5px] font-bold text-[var(--tx2)] mb-1">
              默认收票电子邮箱
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs font-semibold text-[var(--tx)]"
            />
          </div>

          <label className="flex items-center gap-2 text-[11px] font-semibold text-[var(--tx2)] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={setAsDefault}
              onChange={(e) => setSetAsDefault(e.target.checked)}
              className="rounded border-[var(--line)] accent-[var(--pri-d)]"
            />
            <span>设为默认开票抬头（申请开票时自动带入）</span>
          </label>

          <button
            type="submit"
            className="w-full min-h-[42px] py-2.5 rounded-full text-xs font-extrabold text-white cursor-pointer inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
            style={{ backgroundColor: 'var(--pri-d)' }}
          >
            <Check className="w-4 h-4" />
            <span>{editingId ? '保存抬头修改' : '保存发票抬头'}</span>
          </button>
        </form>
      </ExpandableCollapse>

      {/* 抬头列表 */}
      {filteredTitles.length === 0 ? (
        <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 text-center space-y-2">
          <p className="text-xs font-bold text-[var(--tx2)]">
            {invoiceTitles.length === 0
              ? '暂未保存常用发票抬头，添加后可在订单完成页一键申请开票'
              : '未找到匹配的发票抬头，换个关键词或筛选类型试试'}
          </p>
          {invoiceTitles.length === 0 && !formOpen && (
            <button
              type="button"
              onClick={openCreateForm}
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full text-xs font-extrabold text-white cursor-pointer active:scale-95 transition-transform"
              style={{ backgroundColor: 'var(--pri-d)' }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>立即添加首个抬头</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          <AnimatePresence initial={false}>
            {filteredTitles.map((item) => {
              const isConfirmingDelete = confirmDeleteId === item.id;
              return (
                <motion.article
                  key={item.id}
                  layout="position"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{
                    opacity: 0,
                    scale: 0.97,
                    transition: { duration: 0.16, ease: APPLE_EASE },
                  }}
                  transition={APPLE_SPRING_SNAPPY}
                  className={`bg-[var(--card)] border rounded-2xl p-3.5 space-y-2 transition-colors ${
                    item.isDefault
                      ? 'border-[var(--pri)]/45'
                      : 'border-[var(--line)]'
                  }`}
                >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-extrabold ${
                          item.titleType === 'company'
                            ? 'bg-sky-50 text-sky-800 border border-sky-200 dark:bg-sky-950/45 dark:text-sky-300 dark:border-sky-800/50'
                            : 'bg-[var(--pri-xl)] text-[var(--pri-d)] dark:text-[var(--pri)]'
                        }`}
                      >
                        {item.titleType === 'company' ? (
                          <Building2 className="w-2.5 h-2.5 shrink-0" />
                        ) : (
                          <User className="w-2.5 h-2.5 shrink-0" />
                        )}
                        <span>{item.titleType === 'company' ? '企业' : '个人'}</span>
                      </span>

                      <h3 className="text-xs font-extrabold text-[var(--tx)] truncate">
                        {item.name}
                      </h3>

                      {item.isDefault && (
                        <span className="text-[10px] font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)]">
                          · 默认抬头
                        </span>
                      )}
                    </div>

                    {item.taxId && (
                      <div className="text-[11px] font-mono text-[var(--tx2)] truncate tabular-nums">
                        税号：{item.taxId}
                      </div>
                    )}

                    <div className="inline-flex items-center gap-1 text-[10.5px] text-[var(--tx3)] truncate max-w-full">
                      <Mail className="w-3 h-3 shrink-0" />
                      <span className="truncate">{item.email}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditForm(item)}
                      aria-label={`编辑抬头 ${item.name}`}
                      className="w-8 h-8 rounded-full bg-[var(--bg)] border border-[var(--line2)] flex items-center justify-center text-[var(--tx2)] hover:text-[var(--pri-d)] cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDeleteId((curr) =>
                          curr === item.id ? null : item.id
                        )
                      }
                      aria-label={`删除抬头 ${item.name}`}
                      className="w-8 h-8 rounded-full bg-[var(--bg)] border border-[var(--line2)] flex items-center justify-center text-[var(--tx3)] hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <ExpandableCollapse open={isConfirmingDelete}>
                  <div className="pt-2 border-t border-[var(--line2)] flex items-center justify-between gap-2 text-[10.5px]">
                    <span className="font-bold text-rose-700 dark:text-rose-300">
                      确认移除该常用抬头？
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteTitle(item.id);
                          setConfirmDeleteId(null);
                          if (editingId === item.id) {
                            setFormOpen(false);
                            setEditingId(null);
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-extrabold cursor-pointer active:scale-95 transition-transform"
                      >
                        确认删除
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1 rounded-lg bg-[var(--bg)] border border-[var(--line)] text-[var(--tx2)] font-bold cursor-pointer"
                      >
                        取消
                      </button>
                    </div>
                  </div>
                </ExpandableCollapse>

                {!isConfirmingDelete && (
                  <div className="pt-2 border-t border-[var(--line2)] flex items-center justify-between gap-2">
                    {!item.isDefault ? (
                      <button
                        type="button"
                        onClick={() => onSetDefaultTitle(item.id)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer"
                      >
                        <Star className="w-3 h-3" />
                        <span>设为默认抬头</span>
                      </button>
                    ) : (
                      <span className="text-[10.5px] text-[var(--tx3)]">
                        开票时优先自动带入此抬头
                      </span>
                    )}

                    {onOpenInvoiceModal && (
                      <button
                        type="button"
                        onClick={onOpenInvoiceModal}
                        className="text-[11px] font-bold text-[var(--tx2)] hover:text-[var(--pri-d)] cursor-pointer"
                      >
                        用于开票 →
                      </button>
                    )}
                  </div>
                )}
              </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </section>
  );
};
