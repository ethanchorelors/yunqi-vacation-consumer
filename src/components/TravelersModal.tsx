import React, { useState } from 'react';
import {
  Check,
  Edit3,
  Plus,
  ShieldCheck,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { APPLE_EASE, APPLE_SPRING_SNAPPY } from '../utils/motionPrimitives';
import { ExpandableCollapse, MotionSheet } from './MotionPrimitives';
import { maskIdNumber, maskPhoneNumber } from '../data/w2AccountData';
import {
  TravelerIdType,
  TravelerProfile,
  TravelerRelation,
} from '../types/resort';

interface TravelersModalProps {
  travelers: TravelerProfile[];
  powerSavingMode?: boolean;
  onSaveTraveler: (traveler: TravelerProfile) => void;
  onDeleteTraveler: (id: string) => void;
  onSetDefaultTraveler: (id: string) => void;
  onNotify?: (msg: string, tone?: 'default' | 'warning') => void;
  onClose: () => void;
}

const RELATIONS: TravelerRelation[] = ['本人', '家人', '伴侣', '朋友', '同事'];
const ID_TYPES: TravelerIdType[] = ['身份证', '护照', '港澳台通行证'];

export const TravelersModal: React.FC<TravelersModalProps> = ({
  travelers,
  powerSavingMode = false,
  onSaveTraveler,
  onDeleteTraveler,
  onSetDefaultTraveler,
  onNotify,
  onClose,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [relation, setRelation] = useState<TravelerRelation>('家人');
  const [idType, setIdType] = useState<TravelerIdType>('身份证');
  const [idNumber, setIdNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [dietaryOrNeed, setDietaryOrNeed] = useState('');

  const openNewForm = () => {
    setEditingId(null);
    setConfirmDeleteId(null);
    setName('');
    setRelation('家人');
    setIdType('身份证');
    setIdNumber('');
    setPhone('');
    setDietaryOrNeed('');
    setFormOpen(true);
  };

  const openEditForm = (item: TravelerProfile) => {
    setEditingId(item.id);
    setConfirmDeleteId(null);
    setName(item.name);
    setRelation(item.relation);
    setIdType(item.idType);
    setIdNumber(item.idNumber);
    setPhone(item.phone);
    setDietaryOrNeed(item.dietaryOrNeed ?? '');
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanId = idNumber.trim().toUpperCase();
    const cleanPhone = phone.trim();

    if (!cleanName) {
      onNotify?.('请填写入住/出行人真实姓名', 'warning');
      return;
    }
    if (cleanId.length < 6) {
      onNotify?.('请填写有效的证件号码（至少 6 位）', 'warning');
      return;
    }
    if (cleanPhone.length < 7) {
      onNotify?.('请填写有效联系电话', 'warning');
      return;
    }

    const existing = editingId
      ? travelers.find((t) => t.id === editingId)
      : undefined;

    onSaveTraveler({
      id: editingId ?? `trv-${Date.now()}`,
      name: cleanName,
      relation,
      idType,
      idNumber: cleanId,
      phone: cleanPhone,
      dietaryOrNeed: dietaryOrNeed.trim() || undefined,
      isDefault: existing?.isDefault ?? travelers.length === 0,
    });
    setFormOpen(false);
    setEditingId(null);
  };

  return (
    <MotionSheet
      onClose={onClose}
      ariaLabel="常用出行人档案"
      powerSavingMode={powerSavingMode}
      sheetClassName="bg-[var(--bg)] text-[var(--tx)] w-full max-w-[390px] sm:max-w-[480px] lg:max-w-[640px] max-h-[86vh] rounded-t-3xl overflow-hidden flex flex-col shadow-2xl border-t border-[var(--line)]"
    >
      <div className="px-4 py-3 bg-[var(--card)] border-b border-[var(--line)] flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Users className="w-4 h-4 text-[var(--pri-d)] dark:text-[var(--pri)] shrink-0" />
            <h2 className="text-base font-extrabold text-[var(--tx)] truncate">
              常用出行人档案
            </h2>
            <span className="text-[11px] font-bold text-[var(--tx3)] tabular-nums">
              · {travelers.length} 位
            </span>
          </div>
          <p className="text-[11px] text-[var(--tx2)] mt-0.5 truncate">
            预订度假套餐时一键勾选带入，免重复填报证件信息
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭常用出行人"
          className="w-9 h-9 rounded-full bg-[var(--bg)] border border-[var(--line)] flex items-center justify-center text-[var(--tx2)] cursor-pointer shrink-0 active:scale-95 transition-transform"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-3">
        <div className="flex items-center gap-2 text-[11px] text-[var(--tx2)] px-1">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>证件号已加密脱敏展示，仅用于酒店入住登记与景区门票实名核验</span>
        </div>

        <ExpandableCollapse open={formOpen} powerSavingMode={powerSavingMode}>
          <form
            onSubmit={handleSubmit}
            className="bg-[var(--card)] border border-[var(--pri)]/40 rounded-2xl p-3.5 space-y-3"
          >
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold text-[var(--tx)]">
                  {editingId ? '编辑出行人信息' : '新增常用出行人'}
                </h3>
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="text-[11px] font-bold text-[var(--tx3)] cursor-pointer"
                >
                  取消
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10.5px] font-bold text-[var(--tx2)] mb-1">
                    真实姓名
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="与证件一致"
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs font-semibold text-[var(--tx)]"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-bold text-[var(--tx2)] mb-1">
                    关系标签
                  </label>
                  <select
                    value={relation}
                    onChange={(e) => setRelation(e.target.value as TravelerRelation)}
                    className="w-full min-h-[40px] px-2.5 py-1.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs font-semibold text-[var(--tx)]"
                  >
                    {RELATIONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-5 gap-2">
                <div className="col-span-2">
                  <label className="block text-[10.5px] font-bold text-[var(--tx2)] mb-1">
                    证件类型
                  </label>
                  <select
                    value={idType}
                    onChange={(e) => setIdType(e.target.value as TravelerIdType)}
                    className="w-full min-h-[40px] px-2 py-1.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs font-semibold text-[var(--tx)]"
                  >
                    {ID_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-span-3">
                  <label className="block text-[10.5px] font-bold text-[var(--tx2)] mb-1">
                    证件号码
                  </label>
                  <input
                    type="text"
                    value={idNumber}
                    onChange={(e) => setIdNumber(e.target.value)}
                    placeholder="请输入完整证件号"
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs font-semibold text-[var(--tx)] tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10.5px] font-bold text-[var(--tx2)] mb-1">
                    联系电话
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="11位手机号"
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs font-semibold text-[var(--tx)] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-bold text-[var(--tx2)] mb-1">
                    出行偏好（选填）
                  </label>
                  <input
                    type="text"
                    value={dietaryOrNeed}
                    onChange={(e) => setDietaryOrNeed(e.target.value)}
                    placeholder="如：静音房/儿童护栏"
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-xs font-semibold text-[var(--tx)]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {['静音房型', '高楼层', '儿童护栏', '低糖饮食', '靠窗偏好'].map(
                  (pref) => {
                    const tokens = dietaryOrNeed
                      .split(/[\/、,，\s]+/)
                      .map((s) => s.trim())
                      .filter(Boolean);
                    const active = tokens.includes(pref);
                    return (
                      <button
                        key={pref}
                        type="button"
                        onClick={() => {
                          const next = active
                            ? tokens.filter((t) => t !== pref)
                            : [...tokens, pref];
                          setDietaryOrNeed(next.join(' / '));
                        }}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer transition-colors ${
                          active
                            ? 'bg-[var(--pri-xl)] border-[var(--pri)]/50 text-[var(--pri-d)] dark:text-[var(--pri)]'
                            : 'bg-[var(--bg)] border-[var(--line)] text-[var(--tx3)] hover:text-[var(--tx)]'
                        }`}
                      >
                        {active ? `✓ ${pref}` : `+ ${pref}`}
                      </button>
                    );
                  }
                )}
              </div>

              <button
                type="submit"
                className="w-full min-h-[42px] py-2.5 rounded-full text-xs font-extrabold text-white cursor-pointer inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
                style={{ backgroundColor: 'var(--pri-d)' }}
              >
                <Check className="w-4 h-4" />
                <span>{editingId ? '保存修改' : '保存到常用出行人'}</span>
              </button>
            </form>
        </ExpandableCollapse>

        <div className="space-y-2.5">
          <AnimatePresence initial={false}>
            {travelers.map((t) => {
              const isConfirmingDelete = confirmDeleteId === t.id;
              return (
                <motion.article
                  key={t.id}
                  layout={!powerSavingMode ? 'position' : false}
                  initial={powerSavingMode ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={
                    powerSavingMode
                      ? { opacity: 0, transition: { duration: 0.1 } }
                      : {
                          opacity: 0,
                          scale: 0.97,
                          transition: { duration: 0.16, ease: APPLE_EASE },
                        }
                  }
                  transition={APPLE_SPRING_SNAPPY}
                  className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-3.5 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-sm font-extrabold text-[var(--tx)] truncate">
                          {t.name}
                        </h3>
                        <span className="text-[11px] font-bold text-[var(--tx2)]">
                          · {t.relation}
                        </span>
                        {t.isDefault && (
                          <span className="text-[10.5px] font-extrabold text-[var(--pri-d)] dark:text-[var(--pri)]">
                            · 默认下单人
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[var(--tx2)] font-mono tabular-nums">
                        {t.idType} {maskIdNumber(t.idNumber)} · {maskPhoneNumber(t.phone)}
                      </div>
                      {t.dietaryOrNeed && (
                        <div className="text-[10.5px] text-[var(--tx3)]">
                          偏好备注：{t.dietaryOrNeed}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditForm(t)}
                        aria-label={`编辑 ${t.name}`}
                        className="w-8 h-8 rounded-full bg-[var(--bg)] flex items-center justify-center text-[var(--tx2)] hover:text-[var(--pri-d)] cursor-pointer active:scale-95 transition-transform"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      {!t.isDefault && (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDeleteId((curr) =>
                              curr === t.id ? null : t.id
                            )
                          }
                          aria-label={`删除 ${t.name}`}
                          className={`w-8 h-8 rounded-full bg-[var(--bg)] flex items-center justify-center cursor-pointer active:scale-95 transition-all ${
                            isConfirmingDelete
                              ? 'text-rose-600 bg-rose-50 dark:bg-rose-950/40'
                              : 'text-[var(--tx3)] hover:text-rose-600'
                          }`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <ExpandableCollapse
                    open={isConfirmingDelete}
                    powerSavingMode={powerSavingMode}
                  >
                    <div className="pt-2 border-t border-[var(--line2)] flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold text-rose-700 dark:text-rose-300">
                        确认移除「{t.name}」的出行档案？
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteTraveler(t.id);
                            setConfirmDeleteId(null);
                            if (editingId === t.id) {
                              setFormOpen(false);
                              setEditingId(null);
                            }
                          }}
                          className="min-h-[30px] px-2.5 py-1 rounded-lg bg-rose-600 text-white font-extrabold cursor-pointer active:scale-95 transition-transform"
                        >
                          确认移除
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[var(--bg)] border border-[var(--line)] text-[var(--tx2)] font-bold cursor-pointer"
                        >
                          取消
                        </button>
                      </div>
                    </div>
                  </ExpandableCollapse>

                  {!t.isDefault && !isConfirmingDelete && (
                    <div className="pt-2 border-t border-[var(--line2)] flex justify-end">
                      <button
                        type="button"
                        onClick={() => onSetDefaultTraveler(t.id)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--pri-d)] dark:text-[var(--pri)] cursor-pointer"
                      >
                        <Star className="w-3 h-3" />
                        <span>设为默认出行人</span>
                      </button>
                    </div>
                  )}
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      </div>

      {!formOpen && (
        <div className="px-4 py-3 bg-[var(--card)] border-t border-[var(--line)] shrink-0">
          <button
            type="button"
            onClick={openNewForm}
            className="w-full min-h-[44px] py-2.5 rounded-full text-xs font-extrabold text-white cursor-pointer inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
            style={{ backgroundColor: 'var(--pri-d)' }}
          >
            <Plus className="w-4 h-4" />
            <span>新增常用出行人</span>
          </button>
        </div>
      )}
    </MotionSheet>
  );
};
