import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { v4 as uuidv4 } from 'uuid';
import { AlertTriangle, CheckCircle2, Clock, Plus } from 'lucide-react';
import { db } from '../db/dexie.js';
import { enqueueOfflineMutation } from '../db/syncEngine.js';
import { formatINR, formatNum, useI18n } from '../i18n/index.jsx';
import BottomSheet from '../components/BottomSheet.jsx';
import MemberSelector from '../components/MemberSelector.jsx';

export default function SavingsPage({ user, group }) {
  const { t, lang } = useI18n();
  const [monthYear, setMonthYear] = useState(() => new Date().toISOString().slice(0, 7));
  const [filter, setFilter] = useState('all'); // 'all' | 'pending' | 'paid'

  // Bottom Sheet state for one-handed saving entry
  const [selectedMember, setSelectedMember] = useState(null);
  const [savingAmount, setSavingAmount] = useState(String(group?.monthly_saving_amount || 500));
  const [paymentMode, setPaymentMode] = useState('cash');

  // Bottom Sheet state for Late Fee / Fine (Dand)
  const [fineSheetOpen, setFineSheetOpen] = useState(false);
  const [fineMemberId, setFineMemberId] = useState('');
  const [fineAmount, setFineAmount] = useState('50');
  const [fineReason, setFineReason] = useState('');

  const members = useLiveQuery(() => db.members.toArray(), [], []);
  const savings = useLiveQuery(() => db.savings.where('month_year').equals(monthYear).toArray(), [monthYear], []);
  const fines = useLiveQuery(() => db.fines.orderBy('recorded_at').reverse().toArray(), [], []);
  const membersById = new Map(members.map((m) => [m.id, m]));

  const paidByMemberId = new Map(savings.map((s) => [s.member_id, s]));
  const defaultAmount = Number(group?.monthly_saving_amount || 500);
  const paidCount = members.filter((m) => paidByMemberId.has(m.id)).length;
  const pendingCount = members.length - paidCount;
  const progressPct = members.length > 0 ? Math.round((paidCount / members.length) * 100) : 0;

  const filteredMembers = members.filter((m) => {
    const isPaid = paidByMemberId.has(m.id);
    if (filter === 'pending') return !isPaid;
    if (filter === 'paid') return isPaid;
    return true;
  });

  const openSavingSheet = (member) => {
    if (paidByMemberId.has(member.id)) return;
    setSelectedMember(member);
    setSavingAmount(String(defaultAmount));
    setPaymentMode('cash');
  };

  const handleConfirmSaving = async (e) => {
    e.preventDefault();
    if (!selectedMember || Number(savingAmount) <= 0) return;
    await enqueueOfflineMutation({
      type: 'RECORD_SAVING',
      groupId: group.id,
      actorId: user.id,
      payload: {
        id: uuidv4(),
        memberId: selectedMember.id,
        amount: Number(savingAmount),
        monthYear,
        paymentMode
      }
    });
    setSelectedMember(null);
  };

  const recordAllPending = async () => {
    for (const m of members) {
      if (!paidByMemberId.has(m.id)) {
        await enqueueOfflineMutation({
          type: 'RECORD_SAVING',
          groupId: group.id,
          actorId: user.id,
          payload: {
            id: uuidv4(),
            memberId: m.id,
            amount: defaultAmount,
            monthYear,
            paymentMode
          }
        });
      }
    }
  };

  const handleRecordFine = async (e) => {
    e.preventDefault();
    if (!fineMemberId || Number(fineAmount) <= 0) return;
    await enqueueOfflineMutation({
      type: 'RECORD_FINE',
      groupId: group.id,
      actorId: user.id,
      payload: {
        id: uuidv4(),
        memberId: fineMemberId,
        amount: Number(fineAmount),
        reason: fineReason.trim(),
        paymentMode: 'cash'
      }
    });
    setFineReason('');
    setFineSheetOpen(false);
  };

  return (
    <div className="space-y-4">
      {/* Header + Month Selector */}
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-[#0F172A]">{t('savings.title')}</h2>
        <input
          type="month"
          value={monthYear}
          onChange={(e) => setMonthYear(e.target.value)}
          className="rounded-xl bg-white border border-slate-200 px-3 py-1.5 text-xs font-bold text-[#0F172A]"
        />
      </div>

      {/* Warm Amber Cream Summary Callout Box */}
      <div className="rounded-2xl bg-[#FEF3C7] border border-amber-300 p-4 space-y-2 shadow-2xs">
        <div className="flex items-center justify-between text-sm font-bold text-[#0F172A]">
          <span>
            {formatNum(paidCount, lang)}/{formatNum(members.length, lang)}{' '}
            {lang === 'mr' ? 'सदस्यांची बचत जमा' : 'members paid'}
          </span>
          <span className="text-xs font-extrabold text-[#92400E]">{formatNum(progressPct, lang)}%</span>
        </div>
        <div className="w-full bg-white/80 rounded-full h-2.5 overflow-hidden">
          <div
            className="bg-[#F59E0B] h-2.5 rounded-full transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        {pendingCount > 0 && (
          <button
            type="button"
            onClick={recordAllPending}
            className="w-full mt-1 rounded-xl bg-[#0F766E] hover:bg-[#115E59] active:bg-[#115E59] text-white font-bold py-2.5 text-xs shadow-xs transition-all active:scale-[0.99]"
          >
            {t('savings.recordAllPending')} ({formatNum(pendingCount, lang)} × {formatINR(defaultAmount, lang)})
          </button>
        )}
      </div>

      {/* Segmented Quick-Filter Pills */}
      <div className="grid grid-cols-3 gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-2xs">
        {[
          { id: 'all', label: lang === 'mr' ? `सर्व (${formatNum(members.length, lang)})` : `All (${members.length})` },
          { id: 'pending', label: lang === 'mr' ? `बाकी (${formatNum(pendingCount, lang)})` : `Pending (${pendingCount})` },
          { id: 'paid', label: lang === 'mr' ? `जमा (${formatNum(paidCount, lang)})` : `Paid (${paidCount})` }
        ].map((pill) => {
          const active = filter === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              onClick={() => setFilter(pill.id)}
              className={`py-2 px-2 rounded-xl text-xs font-bold transition-all duration-200 ${
                active ? 'bg-[#CCFBF1] text-[#0F766E] shadow-2xs' : 'text-[#64748B] hover:bg-[#F8FAFC]'
              }`}
            >
              {pill.label}
            </button>
          );
        })}
      </div>

      {/* Tappable Member Cards (replaces dense table) */}
      <div className="space-y-2.5">
        {filteredMembers.map((m, idx) => {
          const paidEntry = paidByMemberId.get(m.id);
          const isPaid = Boolean(paidEntry);
          return (
            <div
              key={m.id}
              onClick={() => openSavingSheet(m)}
              className={`bg-white rounded-2xl border border-slate-200 p-3.5 flex items-center justify-between gap-3 shadow-2xs transition-all duration-200 ${
                !isPaid ? 'cursor-pointer hover:border-[#0F766E] active:scale-[0.99]' : ''
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#CCFBF1] text-[#0F766E] font-extrabold text-xs flex items-center justify-center shrink-0">
                  {formatNum(idx + 1, lang)}
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-[#0F172A] truncate">{m.name}</div>
                  <div className="text-xs text-[#64748B]">{m.phone}</div>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <div className="text-right">
                  <div className="text-sm font-extrabold text-[#0F172A]">
                    {formatINR(paidEntry ? paidEntry.amount : defaultAmount, lang)}
                  </div>
                </div>

                {isPaid ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#D1FAE5] text-[#059669] px-3 py-1.5 text-xs font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {t('savings.paidBadge')}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FFE4E6] text-[#E11D48] px-3 py-1.5 text-xs font-bold">
                    <Clock className="w-3.5 h-3.5" />
                    {t('savings.markPaid')}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Late Fee / Fine (Dand) Section */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-[#E11D48]" />
            {t('fines.title')}
          </h3>
          <button
            type="button"
            onClick={() => setFineSheetOpen(true)}
            className="inline-flex items-center gap-1 rounded-xl bg-[#FFE4E6] text-[#E11D48] px-3 py-1.5 text-xs font-bold transition-transform active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
            {t('fines.recordBtn')}
          </button>
        </div>

        {fines.length === 0 ? (
          <p className="text-xs text-[#64748B]">{t('fines.noFines')}</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {fines.slice(0, 10).map((f) => (
              <div key={f.id} className="py-2.5 flex items-center justify-between text-xs">
                <div>
                  <div className="font-bold text-[#0F172A]">{membersById.get(f.member_id)?.name || 'Member'}</div>
                  <div className="text-[#64748B]">{f.reason || 'Fine'}</div>
                </div>
                <div className="font-extrabold text-[#E11D48]">{formatINR(f.amount, lang)}</div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bottom Sheet Drawer: One-Handed Saving Entry */}
      <BottomSheet
        open={Boolean(selectedMember)}
        onClose={() => setSelectedMember(null)}
        title={selectedMember?.name || ''}
        subtitle={`${monthYear} • ${selectedMember?.phone || ''}`}
      >
        <form onSubmit={handleConfirmSaving} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#64748B] mb-1">{t('savings.amountCol')} (₹)</label>
            <input
              type="number"
              required
              min="1"
              value={savingAmount}
              onChange={(e) => setSavingAmount(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-xl font-extrabold text-[#0F172A] focus:outline-hidden focus:ring-2 focus:ring-[#0F766E]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            {['cash', 'upi'].map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setPaymentMode(mode)}
                className={`py-2.5 rounded-xl text-sm font-bold border transition-all ${
                  paymentMode === mode
                    ? 'bg-[#CCFBF1] border-[#0F766E] text-[#0F766E]'
                    : 'bg-white border-slate-200 text-[#64748B]'
                }`}
              >
                {t(`passbook.${mode}`)}
              </button>
            ))}
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-[#0F766E] hover:bg-[#115E59] active:bg-[#115E59] text-white font-bold py-3.5 text-base shadow-md transition-all"
          >
            {t('savings.paidBadge')} • {formatINR(savingAmount, lang)}
          </button>
        </form>
      </BottomSheet>

      {/* Bottom Sheet Drawer: One-Handed Fine Entry */}
      <BottomSheet
        open={fineSheetOpen}
        onClose={() => setFineSheetOpen(false)}
        title={t('fines.title')}
      >
        <form onSubmit={handleRecordFine} className="space-y-3">
          <MemberSelector
            members={members}
            value={fineMemberId}
            onChange={setFineMemberId}
            placeholder={t('fines.selectMember')}
          />
          <input
            type="number"
            required
            min="1"
            value={fineAmount}
            onChange={(e) => setFineAmount(e.target.value)}
            placeholder={t('fines.amount')}
            className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm font-bold text-[#0F172A]"
          />
          <input
            type="text"
            value={fineReason}
            onChange={(e) => setFineReason(e.target.value)}
            placeholder={t('fines.reason')}
            className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm text-[#0F172A]"
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-[#E11D48] hover:bg-rose-700 text-white font-bold py-3.5 text-sm shadow-md"
          >
            {t('fines.recordBtn')}
          </button>
        </form>
      </BottomSheet>
    </div>
  );
}
