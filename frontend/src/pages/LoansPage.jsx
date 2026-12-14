import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { v4 as uuidv4 } from 'uuid';
import { FileText, MessageCircle, Plus } from 'lucide-react';
import { db } from '../db/dexie.js';
import { enqueueOfflineMutation } from '../db/syncEngine.js';
import { formatINR, formatNum, useI18n } from '../i18n/index.jsx';
import { buildDueReminderMessage, buildLoanReceiptMessage, openWhatsAppText } from '../services/whatsapp.js';
import { exportLoanReceiptPdf } from '../services/pdfGenerator.js';
import BottomSheet from '../components/BottomSheet.jsx';
import MemberSelector from '../components/MemberSelector.jsx';

export default function LoansPage({ user, group }) {
  const { t, lang } = useI18n();
  const members = useLiveQuery(() => db.members.toArray(), [], []);
  const loans = useLiveQuery(() => db.loans.orderBy('disbursed_at').reverse().toArray(), [], []);

  const [filter, setFilter] = useState('all'); // 'all' | 'active' | 'closed'
  const [allotSheetOpen, setAllotSheetOpen] = useState(false);
  const [emiLoan, setEmiLoan] = useState(null);
  const [emiAmount, setEmiAmount] = useState('');
  const [emiMode, setEmiMode] = useState('cash');

  const [memberId, setMemberId] = useState('');
  const [principalAmount, setPrincipalAmount] = useState('5000');
  const [monthlyInterestRate, setMonthlyInterestRate] = useState(String(group?.default_interest_rate ?? 2));
  const [tenureMonths, setTenureMonths] = useState('10');
  const [purpose, setPurpose] = useState('');

  const membersById = new Map(members.map((m) => [m.id, m]));

  const p = Number(principalAmount || 0);
  const r = Number(monthlyInterestRate || 0);
  const n = Math.max(1, Number(tenureMonths || 1));
  const monthlyInterest = Math.round(p * (r / 100) * 100) / 100;
  const totalPayable = Math.round((p + monthlyInterest * n) * 100) / 100;
  const monthlyEmi = Math.round((totalPayable / n) * 100) / 100;

  const activeCount = loans.filter((l) => l.status === 'active').length;
  const closedCount = loans.filter((l) => l.status === 'closed').length;
  const filteredLoans = loans.filter((l) => (filter === 'all' ? true : l.status === filter));

  const handleAllotLoan = async (e) => {
    e.preventDefault();
    if (!memberId || p <= 0) return;

    await enqueueOfflineMutation({
      type: 'ALLOT_LOAN',
      groupId: group.id,
      actorId: user.id,
      payload: {
        id: uuidv4(),
        memberId,
        principalAmount: p,
        monthlyInterestRate: r,
        tenureMonths: n,
        purpose
      }
    });
    setPurpose('');
    setMemberId('');
    setAllotSheetOpen(false);
  };

  const openEmiSheet = (loan) => {
    const remaining = Math.max(0, Number(loan.total_payable) - Number(loan.amount_paid));
    const suggested = Math.min(remaining, Math.round(Number(loan.total_payable) / Number(loan.tenure_months || 1)));
    setEmiLoan(loan);
    setEmiAmount(String(suggested));
    setEmiMode('cash');
  };

  const handleRecordEmi = async (e) => {
    e.preventDefault();
    if (!emiLoan || Number(emiAmount) <= 0) return;

    await enqueueOfflineMutation({
      type: 'RECORD_EMI',
      groupId: group.id,
      actorId: user.id,
      payload: {
        id: uuidv4(),
        loanId: emiLoan.id,
        amount: Number(emiAmount),
        paymentMode: emiMode
      }
    });
    setEmiLoan(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-[#0F172A]">{t('loans.title')}</h2>
        <button
          type="button"
          onClick={() => setAllotSheetOpen(true)}
          className="inline-flex items-center gap-1 rounded-xl bg-[#0F766E] hover:bg-[#115E59] active:bg-[#115E59] text-white px-3.5 py-2 text-xs font-bold shadow-xs transition-all active:scale-95"
        >
          <Plus className="w-4 h-4" />
          {t('loans.allotLoan')}
        </button>
      </div>

      {/* Segmented Quick-Filter Pills */}
      <div className="grid grid-cols-3 gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-2xs">
        {[
          { id: 'all', label: lang === 'mr' ? `सर्व (${formatNum(loans.length, lang)})` : `All (${loans.length})` },
          { id: 'active', label: lang === 'mr' ? `सक्रिय (${formatNum(activeCount, lang)})` : `Active (${activeCount})` },
          { id: 'closed', label: lang === 'mr' ? `पूर्ण (${formatNum(closedCount, lang)})` : `Closed (${closedCount})` }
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

      {/* Loan Cards */}
      <section className="space-y-3">
        {filteredLoans.map((loan) => {
          const member = membersById.get(loan.member_id);
          const remaining = Math.max(0, Number(loan.total_payable) - Number(loan.amount_paid));
          const pct = Math.min(100, Math.round((Number(loan.amount_paid) / Number(loan.total_payable)) * 100));
          const isClosed = loan.status === 'closed';

          return (
            <div key={loan.id} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-2xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-bold text-[#0F172A]">{member?.name || 'Member'}</div>
                  <div className="text-xs text-[#64748B]">
                    {formatINR(loan.principal_amount, lang)} • {loan.monthly_interest_rate}% / mo • {loan.purpose || 'Loan'}
                  </div>
                </div>
                <span
                  className={`text-xs font-bold px-2.5 py-1 rounded-full shrink-0 ${
                    isClosed ? 'bg-[#D1FAE5] text-[#059669]' : 'bg-[#FFE4E6] text-[#E11D48]'
                  }`}
                >
                  {isClosed ? t('loans.closed') : `${t('dashboard.remaining')}: ${formatINR(remaining, lang)}`}
                </span>
              </div>

              <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                <div className="bg-[#F59E0B] h-2 rounded-full transition-all duration-300" style={{ width: `${pct}%` }} />
              </div>

              {!isClosed && (
                <button
                  type="button"
                  onClick={() => openEmiSheet(loan)}
                  className="w-full rounded-xl bg-[#0F766E] hover:bg-[#115E59] active:bg-[#115E59] text-white py-2.5 text-xs font-bold shadow-xs transition-all active:scale-[0.99]"
                >
                  {t('loans.recordEmi')}
                </button>
              )}

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    openWhatsAppText(buildLoanReceiptMessage({ lang, group, member, loan }), member?.phone)
                  }
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#D1FAE5] text-[#059669] py-2 text-[11px] font-bold transition-transform active:scale-95"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  {t('loans.sendReceiptWa')}
                </button>
                {!isClosed && (
                  <button
                    type="button"
                    onClick={() =>
                      openWhatsAppText(buildDueReminderMessage({ lang, group, member, loan }), member?.phone)
                    }
                    className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#FEF3C7] text-[#92400E] py-2 text-[11px] font-bold transition-transform active:scale-95"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    {t('loans.sendReminderWa')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => exportLoanReceiptPdf({ lang, group, member, loan })}
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#F8FAFC] text-[#0F172A] border border-slate-200 py-2 text-[11px] font-bold transition-transform active:scale-95"
                >
                  <FileText className="w-3.5 h-3.5 text-[#0F766E]" />
                  {t('loans.downloadReceiptPdf')}
                </button>
              </div>
            </div>
          );
        })}
      </section>

      {/* Bottom Sheet Drawer: Allot New Loan */}
      <BottomSheet
        open={allotSheetOpen}
        onClose={() => setAllotSheetOpen(false)}
        title={t('loans.allotLoan')}
      >
        <form onSubmit={handleAllotLoan} className="space-y-3">
          <MemberSelector
            members={members}
            value={memberId}
            onChange={setMemberId}
            placeholder={t('loans.selectMember')}
          />

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[11px] text-[#64748B] mb-1">{t('loans.principal')}</label>
              <input
                type="number"
                required
                min="100"
                value={principalAmount}
                onChange={(e) => setPrincipalAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm font-bold text-[#0F172A]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#64748B] mb-1">{t('loans.rate')}</label>
              <input
                type="number"
                step="0.5"
                required
                value={monthlyInterestRate}
                onChange={(e) => setMonthlyInterestRate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm font-bold text-[#0F172A]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#64748B] mb-1">{t('loans.tenure')}</label>
              <input
                type="number"
                required
                min="1"
                value={tenureMonths}
                onChange={(e) => setTenureMonths(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm font-bold text-[#0F172A]"
              />
            </div>
          </div>

          <input
            type="text"
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            placeholder={t('loans.purpose')}
            className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-[#0F172A]"
          />

          <div className="rounded-xl bg-[#CCFBF1]/60 border border-teal-200 p-3 text-xs space-y-1">
            <div className="font-bold text-[#0F766E]">{t('loans.previewTitle')}</div>
            <div className="flex justify-between text-[#0F172A]">
              <span>{t('loans.monthlyInterest')}:</span>
              <span className="font-bold">{formatINR(monthlyInterest, lang)}</span>
            </div>
            <div className="flex justify-between text-[#0F172A]">
              <span>{t('loans.totalPayable')}:</span>
              <span className="font-bold">{formatINR(totalPayable, lang)}</span>
            </div>
            <div className="flex justify-between text-[#0F766E]">
              <span>{t('loans.monthlyEmi')}:</span>
              <span className="font-extrabold">{formatINR(monthlyEmi, lang)}</span>
            </div>
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-[#0F766E] hover:bg-[#115E59] active:bg-[#115E59] text-white font-bold py-3.5 text-sm shadow-md"
          >
            {t('loans.approveBtn')}
          </button>
        </form>
      </BottomSheet>

      {/* Bottom Sheet Drawer: One-Handed EMI Entry */}
      <BottomSheet
        open={Boolean(emiLoan)}
        onClose={() => setEmiLoan(null)}
        title={t('loans.recordEmi')}
        subtitle={emiLoan ? membersById.get(emiLoan.member_id)?.name : ''}
      >
        <form onSubmit={handleRecordEmi} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#64748B] mb-1">{t('loans.emiAmount')}</label>
            <input
              type="number"
              required
              min="1"
              value={emiAmount}
              onChange={(e) => setEmiAmount(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-xl font-extrabold text-[#0F172A] focus:outline-hidden focus:ring-2 focus:ring-[#0F766E]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            {['cash', 'upi'].map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setEmiMode(mode)}
                className={`py-2.5 rounded-xl text-sm font-bold border transition-all ${
                  emiMode === mode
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
            className="w-full rounded-xl bg-[#0F766E] hover:bg-[#115E59] active:bg-[#115E59] text-white font-bold py-3.5 text-base shadow-md"
          >
            {t('loans.recordEmi')} • {formatINR(emiAmount, lang)}
          </button>
        </form>
      </BottomSheet>
    </div>
  );
}
