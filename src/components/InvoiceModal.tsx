import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  CreditCard,
  FileDown,
  FileText,
  Link2,
  Mail,
  Receipt,
  RefreshCw,
  TicketPercent,
  User,
  X,
} from 'lucide-react';
import { MotionSheet } from './MotionPrimitives';
import {
  buildOrderSettlementChain,
  getOrderInvoiceableInfo,
} from '../data/w2AccountData';
import {
  BookingOrder,
  InvoiceTitle,
  InvoiceTitleType,
  OrderInvoiceRecord,
} from '../types/resort';

interface InvoiceModalProps {
  bookings: BookingOrder[];
  invoiceTitles: InvoiceTitle[];
  initialOrderId?: string | null;
  powerSavingMode?: boolean;
  onIssueInvoice: (orderId: string, record: OrderInvoiceRecord) => void;
  onSaveTitle: (title: InvoiceTitle) => void;
  onNotify?: (msg: string, tone?: 'default' | 'warning') => void;
  onClose: () => void;
}

const INVOICE_CONTENT_OPTIONS = [
  '*旅游服务*度假套餐代订费',
  '*住宿服务*度假酒店住宿费',
  '*旅游服务*团队考察及会务包',
];

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function toChineseCurrencyUpper(amount: number): string {
  const digits = ['零', '壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖'];
  const units = ['', '拾', '佰', '仟', '万', '拾', '佰', '仟', '亿'];
  const n = Math.max(0, Math.round(amount));
  if (n === 0) return '零元整';
  const str = String(n);
  let res = '';
  let zero = false;
  for (let i = 0; i < str.length; i++) {
    const d = Number(str[i]);
    const pos = str.length - 1 - i;
    if (d === 0) {
      zero = true;
    } else {
      if (zero) {
        res += '零';
        zero = false;
      }
      res += digits[d] + (units[pos] ?? '');
    }
  }
  return `${res}元整`;
}

function downloadElectronicInvoiceDocument(
  record: OrderInvoiceRecord,
  order: BookingOrder
): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const issueDate = record.issuedAt.slice(0, 10);
  const netPreTax = (record.amount / 1.06).toFixed(2);
  const taxAmount = (record.amount - Number(netPreTax)).toFixed(2);
  const html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <title>增值税电子普通发票 - ${escapeHtml(record.invoiceNo)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; background: #f5f5f4; color: #1c1917; margin: 0; padding: 28px; }
    .sheet { max-width: 780px; margin: 0 auto; background: #fff; border: 2px solid #b45309; border-radius: 10px; padding: 28px 30px; box-shadow: 0 12px 30px rgba(0,0,0,.08); position: relative; }
    .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #b45309; padding-bottom: 14px; }
    .title { font-size: 22px; font-weight: 800; color: #9a3412; letter-spacing: 2px; margin: 0; }
    .sub { font-size: 12px; color: #78716c; margin-top: 4px; }
    .meta { text-align: right; font-size: 12px; line-height: 1.7; font-variant-numeric: tabular-nums; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-top: 16px; border: 1px solid #d6d3d1; padding: 12px 14px; border-radius: 6px; font-size: 12.5px; line-height: 1.65; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 12.5px; }
    th, td { border: 1px solid #d6d3d1; padding: 9px 10px; text-align: left; }
    th { background: #fef3c7; color: #78350f; font-weight: 700; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .total { display: flex; justify-content: space-between; align-items: center; margin-top: 14px; padding: 12px 14px; background: #fffbeb; border: 1px solid #fcd34d; border-radius: 6px; font-size: 13px; }
    .stamp { position: absolute; right: 34px; bottom: 26px; width: 108px; height: 108px; border: 3px solid rgba(220,38,38,.78); border-radius: 50%; display: flex; align-items: center; justify-content: center; text-align: center; color: rgba(220,38,38,.85); font-size: 11px; font-weight: 800; line-height: 1.35; transform: rotate(-14deg); pointer-events: none; }
    .foot { margin-top: 18px; font-size: 11.5px; color: #57534e; line-height: 1.65; padding-right: 120px; }
    @media print { body { background: #fff; padding: 0; } .sheet { box-shadow: none; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="head">
      <div>
        <h1 class="title">全国统一电子普通发票</h1>
        <div class="sub">云栖度假平台 · 增值税电子普通发票联（报销凭证）</div>
      </div>
      <div class="meta">
        <div><strong>发票号码：</strong>${escapeHtml(record.invoiceNo)}</div>
        <div><strong>开票日期：</strong>${escapeHtml(issueDate)}</div>
        <div><strong>关联订单：</strong>${escapeHtml(order.id)}</div>
      </div>
    </div>
    <div class="grid">
      <div>
        <div><strong>购买方名称：</strong>${escapeHtml(record.titleName)}</div>
        <div><strong>抬头类型：</strong>${record.titleType === 'company' ? '企业单位' : '个人 / 非企业'}</div>
        ${record.taxId ? `<div><strong>纳税人识别号：</strong>${escapeHtml(record.taxId)}</div>` : ''}
        <div><strong>交付邮箱：</strong>${escapeHtml(record.email)}</div>
      </div>
      <div>
        <div><strong>销售方名称：</strong>云栖精选度假旅业有限公司</div>
        <div><strong>销售方税号：</strong>91330106MA2K8YUNQI</div>
        <div><strong>行程套餐：</strong>${escapeHtml(order.packageTitle)}</div>
        <div><strong>目的地/日期：</strong>${escapeHtml(order.destination)} · ${escapeHtml(order.checkInDate)}</div>
      </div>
    </div>
    <table>
      <thead>
        <tr>
          <th>项目名称</th>
          <th class="num">数量</th>
          <th class="num">不含税金额 (¥)</th>
          <th class="num">税率</th>
          <th class="num">税额 (¥)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>${escapeHtml(record.content)}</td>
          <td class="num">1</td>
          <td class="num">${netPreTax}</td>
          <td class="num">6%</td>
          <td class="num">${taxAmount}</td>
        </tr>
      </tbody>
    </table>
    <div class="total">
      <div><strong>价税合计（大写）：</strong>${escapeHtml(toChineseCurrencyUpper(record.amount))}</div>
      <div><strong>（小写）：</strong><span style="font-size:17px;font-weight:800;color:#b45309;">¥${record.amount.toLocaleString()}.00</span></div>
    </div>
    <div class="foot">
      <div>备注：本凭证按订单实付净额扣除优惠券及积分抵现后开具；可在报销系统直接打印或归档保存。</div>
      <div>核验状态：电子专章已签发 · ${escapeHtml(record.issuedAt.slice(0, 19).replace('T', ' '))}</div>
    </div>
    <div class="stamp">云栖精选度假<br/>电子发票专用章<br/>已验真</div>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `云栖电子发票-${record.invoiceNo}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({
  bookings,
  invoiceTitles,
  initialOrderId = null,
  powerSavingMode = false,
  onIssueInvoice,
  onSaveTitle,
  onNotify,
  onClose,
}) => {

  const eligibleOrders = useMemo(() => {
    return bookings.filter((o) => {
      const info = getOrderInvoiceableInfo(o);
      return info.eligible || Boolean(o.invoiceRecord);
    });
  }, [bookings]);

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(() => {
    if (initialOrderId) return initialOrderId;
    const firstPendingInvoice = eligibleOrders.find((o) => !o.invoiceRecord);
    return firstPendingInvoice?.id ?? eligibleOrders[0]?.id ?? null;
  });

  const selectedOrder = useMemo(
    () =>
      selectedOrderId
        ? bookings.find((b) => b.id === selectedOrderId) ?? null
        : null,
    [selectedOrderId, bookings]
  );

  const defaultTitle =
    invoiceTitles.find((t) => t.isDefault) ?? invoiceTitles[0];

  const [titleType, setTitleType] = useState<InvoiceTitleType>(
    () => defaultTitle?.titleType ?? 'personal'
  );
  const [titleName, setTitleName] = useState(() => defaultTitle?.name ?? '林栖');
  const [taxId, setTaxId] = useState(() => defaultTitle?.taxId ?? '');
  const [email, setEmail] = useState(
    () => defaultTitle?.email ?? 'linqi@yunqi-member.cn'
  );
  const [content, setContent] = useState(INVOICE_CONTENT_OPTIONS[0]);
  const [saveAsTitle, setSaveAsTitle] = useState(false);
  const [reissuing, setReissuing] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const applySavedTitle = (t: InvoiceTitle) => {
    setTitleType(t.titleType);
    setTitleName(t.name);
    setTaxId(t.taxId ?? '');
    setEmail(t.email);
  };

  const startReissueFromRecord = (rec: OrderInvoiceRecord) => {
    setTitleType(rec.titleType);
    setTitleName(rec.titleName);
    setTaxId(rec.taxId ?? '');
    setEmail(rec.email);
    setContent(rec.content || INVOICE_CONTENT_OPTIONS[0]);
    setReissuing(true);
  };

  const selectedInfo = selectedOrder
    ? getOrderInvoiceableInfo(selectedOrder)
    : { eligible: false, amount: 0, reason: '暂无可开票订单' };
  const selectedSettlement = useMemo(
    () => (selectedOrder ? buildOrderSettlementChain(selectedOrder) : null),
    [selectedOrder]
  );

  const activeIssuedRecord =
    selectedOrder?.invoiceRecord && !reissuing
      ? selectedOrder.invoiceRecord
      : null;

  const isFullyVoidedAfterRefund = Boolean(
    selectedOrder &&
      activeIssuedRecord &&
      selectedOrder.status === 'refunded' &&
      !selectedInfo.eligible
  );
  const isPartialRefundMismatch = Boolean(
    selectedOrder &&
      activeIssuedRecord &&
      selectedOrder.status === 'refunded' &&
      selectedInfo.eligible &&
      selectedInfo.amount < activeIssuedRecord.amount
  );

  const handleSubmitIssue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder || !selectedInfo.eligible) {
      onNotify?.(selectedInfo.reason || '当前订单暂不可开票', 'warning');
      return;
    }
    const cleanName = titleName.trim();
    const cleanTax = taxId.trim().toUpperCase();
    const cleanEmail = email.trim();

    if (!cleanName) {
      onNotify?.('请填写发票抬头名称', 'warning');
      return;
    }
    if (titleType === 'company' && cleanTax.length < 15) {
      onNotify?.('企业抬头请填写 15-20 位纳税人识别号', 'warning');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      onNotify?.('请填写有效的接收电子邮箱', 'warning');
      return;
    }

    if (saveAsTitle) {
      const matchedExisting = invoiceTitles.find(
        (t) => t.name === cleanName && t.titleType === titleType
      );
      onSaveTitle({
        id: matchedExisting?.id ?? `inv-title-${Date.now()}`,
        titleType,
        name: cleanName,
        taxId: titleType === 'company' ? cleanTax : undefined,
        email: cleanEmail,
        isDefault: matchedExisting?.isDefault,
      });
    }

    const record: OrderInvoiceRecord = {
      invoiceNo: `03300260${Math.floor(1000 + Math.random() * 8999)}`,
      titleType,
      titleName: cleanName,
      taxId: titleType === 'company' ? cleanTax : undefined,
      email: cleanEmail,
      content,
      amount: selectedInfo.amount,
      status: 'issued',
      issuedAt: new Date().toISOString(),
    };

    onIssueInvoice(selectedOrder.id, record);
    setReissuing(false);
  };

  return (
    <MotionSheet
      onClose={onClose}
      ariaLabel="个人电子发票中心"
      powerSavingMode={powerSavingMode}
      sheetClassName="bg-[var(--bg)] text-[var(--tx)] w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] max-h-[88vh] rounded-t-3xl overflow-hidden flex flex-col shadow-2xl border-t border-[var(--line)]"
    >

        <div className="px-4 py-3 bg-[var(--card)] border-b border-[var(--line)] flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Receipt className="w-4 h-4 text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0" />
              <h2 className="text-base font-extrabold text-[var(--tx)] truncate">
                个人电子发票中心
              </h2>
            </div>
            <p className="text-[11px] text-[var(--tx2)] mt-0.5 truncate">
              按实付净额开具增值税电子普通发票 · 支持换开抬头与重发邮箱
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭发票中心"
            className="w-9 h-9 rounded-full bg-[var(--bg)] border border-[var(--line)] flex items-center justify-center text-[var(--tx2)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-4">
          {/* 订单切换区 */}
          <section className="space-y-2">
            <div className="flex items-center justify-between text-xs font-extrabold text-[var(--tx)]">
              <span>选择开票订单</span>
              <span className="text-[11px] font-bold text-[var(--tx3)] tabular-nums">
                {eligibleOrders.length} 笔可开票/已开
              </span>
            </div>

            {eligibleOrders.length === 0 ? (
              <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 text-center text-xs text-[var(--tx2)]">
                当前暂无已支付可开票订单，完成度假订单支付后即可在此一键开票。
              </div>
            ) : (
              <div className="space-y-2">
                {eligibleOrders.map((ord) => {
                  const info = getOrderInvoiceableInfo(ord);
                  const active = ord.id === selectedOrder?.id;
                  const issued = Boolean(ord.invoiceRecord);
                  return (
                    <button
                      key={ord.id}
                      type="button"
                      onClick={() => {
                        setSelectedOrderId(ord.id);
                        setReissuing(false);
                      }}
                      className={`w-full text-left rounded-2xl border p-3 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--pri-xl)] border-[var(--pri)]/55'
                          : 'bg-[var(--card)] border-[var(--line)] hover:border-[var(--pri)]/35'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[var(--tx)] truncate">
                          {ord.packageTitle}
                        </span>
                        <span
                          className={`text-[11px] font-extrabold shrink-0 tabular-nums ${
                            issued && ord.status === 'refunded' && !info.eligible
                              ? 'text-rose-600 dark:text-rose-400'
                              : issued
                              ? 'text-emerald-700 dark:text-emerald-300'
                              : 'text-[var(--acc)]'
                          }`}
                        >
                          {issued
                            ? ord.status === 'refunded' && !info.eligible
                              ? '已冲红'
                              : '已开票'
                            : `可开 ¥${info.amount.toLocaleString()}`}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[10.5px] text-[var(--tx2)] mt-1 tabular-nums">
                        <span>
                          {ord.destination} · {ord.checkInDate} · {ord.id}
                        </span>
                        {issued && ord.invoiceRecord && (
                          <span className="font-mono text-[10px]">
                            No.{ord.invoiceRecord.invoiceNo.slice(-6)}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* 关联业务结算链信息 */}
          {selectedOrder && selectedSettlement && (
            <section
              aria-label="关联业务结算链信息"
              className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--tx)]">
                  <Link2 className="w-3.5 h-3.5 text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0" />
                  <span>关联业务结算链凭证</span>
                </div>
                <span className="text-[10px] font-mono text-[var(--tx3)] tabular-nums">
                  {selectedSettlement.orderId}
                </span>
              </div>

              <div className="rounded-xl bg-[var(--bg)] border border-[var(--line2)] p-2.5 space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[var(--tx2)]">
                    <CreditCard className="w-3 h-3 text-[var(--pri)] shrink-0" />
                    <span>{selectedSettlement.paymentMethodLabel}</span>
                  </span>
                  <span className="text-[10.5px] text-[var(--tx3)] tabular-nums">
                    {selectedSettlement.paidAtDisplay}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 tabular-nums">
                  <span className="text-[var(--tx3)]">档期套餐小计</span>
                  <span className="font-semibold text-[var(--tx2)]">
                    ¥{selectedSettlement.dateAdjustedSubtotal.toLocaleString()}
                  </span>
                </div>

                {selectedSettlement.couponDiscount > 0 && (
                  <div className="flex items-center justify-between gap-2 text-[var(--acc)] tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <TicketPercent className="w-3 h-3 shrink-0" />
                      <span>
                        优惠券核减
                        {selectedSettlement.couponTitle
                          ? `（${selectedSettlement.couponTitle}）`
                          : ''}
                      </span>
                    </span>
                    <span className="font-bold">
                      -¥{selectedSettlement.couponDiscount.toLocaleString()}
                    </span>
                  </div>
                )}

                {selectedSettlement.pointsDiscount > 0 && (
                  <div className="flex items-center justify-between gap-2 text-emerald-700 dark:text-emerald-300 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Coins className="w-3 h-3 shrink-0" />
                      <span>
                        积分抵现（{selectedSettlement.pointsUsed.toLocaleString()} 分）
                      </span>
                    </span>
                    <span className="font-bold">
                      -¥{selectedSettlement.pointsDiscount.toLocaleString()}
                    </span>
                  </div>
                )}

                {selectedSettlement.refundDeductedAmount > 0 && (
                  <div className="flex items-center justify-between gap-2 text-rose-600 dark:text-rose-400 tabular-nums">
                    <span>售后退款核减</span>
                    <span className="font-bold">
                      -¥{selectedSettlement.refundDeductedAmount.toLocaleString()}
                    </span>
                  </div>
                )}

                <div className="pt-1.5 border-t border-[var(--line2)] flex items-center justify-between gap-2">
                  <span className="text-[10.5px] text-[var(--tx2)] tabular-nums">
                    履约核销 {selectedSettlement.verifiedStepsCount}/
                    {selectedSettlement.totalStepsCount} 项（
                    {selectedSettlement.merchantCount} 家商户）
                    {selectedSettlement.pointsEarned > 0
                      ? ` · 返 +${selectedSettlement.pointsEarned} 分`
                      : ''}
                  </span>
                  <span className="text-xs font-extrabold text-[var(--acc)] tabular-nums shrink-0">
                    可开净额 ¥{selectedSettlement.invoiceableAmount.toLocaleString()}
                  </span>
                </div>
              </div>
            </section>
          )}

          {/* 已开票存根展示 OR 开票表单 */}
          {selectedOrder && activeIssuedRecord ? (
            <section
              className={`bg-[var(--card)] border rounded-3xl p-4 space-y-3.5 ${
                isFullyVoidedAfterRefund
                  ? 'border-rose-300/70 dark:border-rose-700/50'
                  : 'border-emerald-300/70 dark:border-emerald-700/50'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <div
                    className={`inline-flex items-center gap-1.5 text-xs font-extrabold ${
                      isFullyVoidedAfterRefund
                        ? 'text-rose-700 dark:text-rose-300'
                        : 'text-emerald-700 dark:text-emerald-300'
                    }`}
                  >
                    {isFullyVoidedAfterRefund ? (
                      <AlertTriangle className="w-4 h-4" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                    <span>
                      {isFullyVoidedAfterRefund
                        ? '电子发票已冲红作废（订单全额退款）'
                        : '电子普通发票已开具'}
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--tx3)] tabular-nums">
                    开票时间：{activeIssuedRecord.issuedAt.slice(0, 16).replace('T', ' ')}
                  </div>
                </div>
                <div
                  className={`w-11 h-11 rounded-full border-2 flex items-center justify-center text-[9px] font-extrabold leading-tight text-center rotate-[-12deg] shrink-0 ${
                    isFullyVoidedAfterRefund
                      ? 'border-slate-400/80 text-slate-500 dark:text-slate-400'
                      : 'border-rose-500/70 text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {isFullyVoidedAfterRefund ? (
                    <>
                      已冲红
                      <br />
                      作废
                    </>
                  ) : (
                    <>
                      电子专章
                      <br />
                      已验真
                    </>
                  )}
                </div>
              </div>

              {isPartialRefundMismatch && (
                <div className="rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-700/45 px-3 py-2 flex items-center justify-between gap-2 text-[10.5px]">
                  <span className="text-amber-900 dark:text-amber-200 font-semibold leading-snug">
                    订单发生部分退款，实付净额变更为 ¥{selectedInfo.amount.toLocaleString()}
                  </span>
                  <button
                    type="button"
                    onClick={() => startReissueFromRecord(activeIssuedRecord)}
                    className="px-2.5 py-1 rounded-lg bg-amber-600 text-white font-extrabold shrink-0 cursor-pointer"
                  >
                    按净额换开
                  </button>
                </div>
              )}

              <div className="rounded-2xl bg-[var(--bg)] border border-[var(--line)] p-3 space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--tx3)]">发票号码</span>
                  <span className="font-mono font-bold text-[var(--tx)] tabular-nums">
                    {activeIssuedRecord.invoiceNo}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--tx3)]">发票抬头</span>
                  <span className="font-extrabold text-[var(--tx)] truncate">
                    {activeIssuedRecord.titleName}
                  </span>
                </div>
                {activeIssuedRecord.taxId && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--tx3)]">纳税人识别号</span>
                    <span className="font-mono font-semibold text-[var(--tx2)]">
                      {activeIssuedRecord.taxId}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--tx3)]">发票内容</span>
                  <span className="font-semibold text-[var(--tx2)] truncate">
                    {activeIssuedRecord.content}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--tx3)]">接收邮箱</span>
                  <span className="font-semibold text-[var(--tx2)] truncate">
                    {activeIssuedRecord.email}
                  </span>
                </div>
                <div className="pt-1.5 border-t border-[var(--line2)] flex items-center justify-between">
                  <span className="font-bold text-[var(--tx)]">价税合计金额</span>
                  <span className="text-base font-extrabold text-[var(--acc)] tabular-nums">
                    ¥{activeIssuedRecord.amount.toLocaleString()}.00
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isFullyVoidedAfterRefund}
                    onClick={() => {
                      downloadElectronicInvoiceDocument(
                        activeIssuedRecord,
                        selectedOrder
                      );
                      onNotify?.(
                        `已保存电子发票凭证：云栖电子发票-${activeIssuedRecord.invoiceNo}.html`
                      );
                    }}
                    className="min-h-[42px] py-2 px-3 rounded-full text-xs font-extrabold text-white cursor-pointer inline-flex items-center justify-center gap-1.5 disabled:opacity-45 disabled:cursor-not-allowed"
                    style={{ backgroundColor: 'var(--pri-d)' }}
                  >
                    <FileDown className="w-3.5 h-3.5 shrink-0" />
                    <span>下载发票凭证</span>
                  </button>
                  <button
                    type="button"
                    disabled={isFullyVoidedAfterRefund}
                    onClick={() => startReissueFromRecord(activeIssuedRecord)}
                    className="min-h-[42px] py-2 px-3 rounded-full text-xs font-bold bg-[var(--bg)] border border-[var(--line)] text-[var(--tx)] cursor-pointer inline-flex items-center justify-center gap-1.5 disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                    <span>申请换开抬头</span>
                  </button>
                </div>
                <button
                  type="button"
                  disabled={isFullyVoidedAfterRefund}
                  onClick={() => {
                    try {
                      navigator.clipboard?.writeText(
                        `云栖度假电子发票\n发票号：${activeIssuedRecord.invoiceNo}\n抬头：${activeIssuedRecord.titleName}\n金额：¥${activeIssuedRecord.amount}.00`
                      );
                    } catch {
                      // ignore clipboard restrictions
                    }
                    setCopiedNotice(true);
                    if (copyTimerRef.current !== null) {
                      window.clearTimeout(copyTimerRef.current);
                    }
                    copyTimerRef.current = window.setTimeout(
                      () => setCopiedNotice(false),
                      2000
                    );
                    onNotify?.(
                      `电子发票摘要已复制并同步推送至 ${activeIssuedRecord.email}`
                    );
                  }}
                  className="w-full min-h-[38px] py-2 px-3 rounded-full text-[11.5px] font-bold bg-[var(--bg)] border border-[var(--line)] text-[var(--tx2)] hover:text-[var(--tx)] cursor-pointer inline-flex items-center justify-center gap-1.5 disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  {copiedNotice ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Mail className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {copiedNotice
                      ? '已复制摘要并推送邮箱 ✓'
                      : `重发至 ${activeIssuedRecord.email} / 复制摘要`}
                  </span>
                </button>
              </div>
            </section>
          ) : selectedOrder ? (
            <form
              onSubmit={handleSubmitIssue}
              className="bg-[var(--card)] border border-[var(--line)] rounded-3xl p-4 space-y-3.5"
            >
              <div className="flex items-center justify-between">
                <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--tx)]">
                  <FileText className="w-4 h-4 text-[var(--pri)]" />
                  <span>{reissuing ? '换开电子发票' : '填写开票信息'}</span>
                </div>
                <span className="text-xs font-extrabold text-[var(--acc)] tabular-nums">
                  开票额 ¥{selectedInfo.amount.toLocaleString()}
                </span>
              </div>

              {/* 常用抬头一键带入 */}
              {invoiceTitles.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[10.5px] font-bold text-[var(--tx3)]">
                    常用抬头一键带入
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {invoiceTitles.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => applySavedTitle(t)}
                        className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer transition-colors inline-flex items-center gap-1 ${
                          titleName === t.name && titleType === t.titleType
                            ? 'bg-[var(--pri-xl)] border-[var(--pri)]/45 text-[var(--pri-d)] dark:text-[var(--pri)]'
                            : 'bg-[var(--bg)] border-[var(--line)] text-[var(--tx2)]'
                        }`}
                      >
                        {t.titleType === 'company' ? (
                          <Building2 className="w-3 h-3 shrink-0" />
                        ) : (
                          <User className="w-3 h-3 shrink-0" />
                        )}
                        <span className="truncate max-w-[160px]">{t.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 抬头类型 */}
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { key: 'personal', label: '个人 / 非企业单位', icon: User },
                    { key: 'company', label: '企业单位（可报销）', icon: Building2 },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = titleType === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setTitleType(item.key)}
                      className={`min-h-[40px] py-2 px-2.5 rounded-xl text-[11px] font-bold border cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                        active
                          ? 'bg-[var(--pri-d)] text-white border-[var(--pri-d)]'
                          : 'bg-[var(--bg)] text-[var(--tx2)] border-[var(--line)]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <div>
                <label className="block text-[10.5px] font-bold text-[var(--tx2)] mb-1">
                  {titleType === 'company' ? '企业名称' : '抬头名称'}
                </label>
                <input
                  type="text"
                  value={titleName}
                  onChange={(e) => setTitleName(e.target.value)}
                  placeholder={
                    titleType === 'company' ? '输入营业执照全称' : '输入个人姓名'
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

              <div className="grid grid-cols-1 gap-2">
                <div>
                  <label className="block text-[10.5px] font-bold text-[var(--tx2)] mb-1">
                    发票内容
                  </label>
                  <select
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs font-semibold text-[var(--tx)]"
                  >
                    {INVOICE_CONTENT_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10.5px] font-bold text-[var(--tx2)] mb-1">
                    接收电子邮箱（开具后直发 PDF 与 OFD 版式）
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs font-semibold text-[var(--tx)]"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-[11px] font-semibold text-[var(--tx2)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={saveAsTitle}
                  onChange={(e) => setSaveAsTitle(e.target.checked)}
                  className="rounded border-[var(--line)] accent-[var(--pri-d)]"
                />
                <span>同时将此信息存为常用发票抬头</span>
              </label>

              <div className="flex items-center gap-2 pt-1">
                {reissuing && (
                  <button
                    type="button"
                    onClick={() => setReissuing(false)}
                    className="min-h-[44px] px-4 py-2.5 rounded-full text-xs font-bold bg-[var(--bg)] border border-[var(--line)] text-[var(--tx2)] cursor-pointer"
                  >
                    取消
                  </button>
                )}
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] py-2.5 rounded-full text-xs font-extrabold text-white cursor-pointer inline-flex items-center justify-center gap-1.5"
                  style={{ backgroundColor: 'var(--pri-d)' }}
                >
                  <Check className="w-4 h-4" />
                  <span>
                    确认开具电子发票（¥{selectedInfo.amount.toLocaleString()}）
                  </span>
                </button>
              </div>
            </form>
          ) : null}

          <div className="flex items-center justify-between text-[10.5px] text-[var(--tx3)] px-1">
            <span>开票方：云栖度假平台合作商（支持全国税务查验）</span>
            <span className="inline-flex items-center gap-1">
              <Copy className="w-3 h-3" />
              <span>含税电子普票</span>
            </span>
          </div>
        </div>
    </MotionSheet>
  );
};
