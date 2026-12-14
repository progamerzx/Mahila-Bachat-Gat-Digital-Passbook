import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BellRing,
  FileDown,
  MessageCircle,
  NotebookPen,
  PiggyBank,
  Receipt,
  TrendingUp,
  UserCheck,
  Users,
  Wallet
} from 'lucide-react';
import { db } from '../db/dexie.js';
import { formatINR, useI18n } from '../i18n/index.jsx';
import {
  buildDueReminderMessage,
  buildGroupDueListMessage,
  buildMeetingSummaryMessage,
  buildSavingReminderMessage,
  openWhatsAppText
} from '../services/whatsapp.js';
import { exportMonthlyReportPdf } from '../services/pdfGenerator.js';

export default function DashboardPage({ user, group, onNavigate }) {
  const { t, lang } = useI18n();
  const [exporting, setExporting] = useState(false);
  const currentMonth = new Date().toISOString().slice(0, 7);

  const members = useLiveQuery(() => db.members.toArray(), [], []);
  const savings = useLiveQuery(() => db.savings.toArray(), [], []);
  const loans = useLiveQuery(() => db.loans.toArray(), [], []);
  const emis = useLiveQuery(() => db.emi_payments.toArray(), [], []);
  const fines = useLiveQuery(() => db.fines.toArray(), [], []);

  const membersById = new Map(members.map((m) => [m.id, m]));
  const totalSavings = savings.reduce((sum, s) => sum + Number(s.amount || 0), 0);
  const interestEarned = emis.reduce((sum, e) => sum + Number(e.interest_component || 0), 0);
  const totalFines = fines.reduce((sum, f) => sum + Number(f.amount || 0), 0);
  const principalRecovered = emis.reduce((sum, e) => sum + Number(e.principal_component || 0), 0);
  const totalLoanDisbursed = loans.reduce((sum, l) => sum + Number(l.principal_amount || 0), 0);
  const outstandingLoan = Math.max(0, totalLoanDisbursed - principalRecovered);
  const totalFund = totalSavings + interestEarned + totalFines - outstandingLoan;

  const mySavings = savings
    .filter((s) => s.member_id === user?.id)
    .reduce((sum, s) => sum + Number(s.amount || 0), 0);

  const activeLoans = loans.filter((l) => l.status === 'active');

  // Automated Due Reminders for current month
  const paidThisMonthIds = new Set(savings.filter((s) => s.month_year === currentMonth).map((s) => s.member_id));
  const pendingSavingsMembers = members.filter((m) => !paidThisMonthIds.has(m.id));
  const paidEmiThisMonthLoanIds = new Set(
    emis.filter((e) => String(e.paid_at || '').startsWith(currentMonth)).map((e) => e.loan_id)
  );
  const dueLoans = activeLoans.filter((l) => !paidEmiThisMonthLoanIds.has(l.id));
  const isOfficer = user?.role === 'adhyaksha' || user?.role === 'sachiv';

  const handleShareSummary = () => {
    const msg = buildMeetingSummaryMessage({
      lang,
      group,
      stats: { totalFund, totalSavings, interestEarned, outstandingLoan },
      activeLoans,
      membersById
    });
    openWhatsAppText(msg);
  };

  const handleDownloadMonthlyPdf = async () => {
    setExporting(true);
    try {
      await exportMonthlyReportPdf({
        lang,
        group,
        monthYear: currentMonth,
        stats: { totalFund, totalSavings, interestEarned, outstandingLoan },
        members,
        savings,
        fines,
        activeLoans
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Digital Passbook / Total Group Fund Hero Card - Deep Peacock Teal */}
      <div className="rounded-2xl bg-gradient-to-br from-[#0F766E] to-[#115E59] text-white p-5 shadow-md">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[#CCFBF1] uppercase tracking-wide">{t('dashboard.totalFund')}</span>
          <div className="w-9 h-9 rounded-xl bg-white/15 backdrop-blur-xs flex items-center justify-center">
            <Wallet className="w-5 h-5 text-[#F59E0B]" />
          </div>
        </div>
        <div className="text-3xl font-extrabold mt-1">{formatINR(totalFund, lang)}</div>
        <div className="mt-4 pt-3 border-t border-white/15 flex items-center justify-between text-sm">
          <span className="text-teal-100 font-medium">{t('dashboard.myBalance')}</span>
          <span className="font-extrabold text-[#F59E0B] text-lg">{formatINR(mySavings, lang)}</span>
        </div>
      </div>

      {/* Quick Access to Sabha Nond & Members */}
      <div className={`grid ${isOfficer ? 'grid-cols-2' : 'grid-cols-1'} gap-2.5`}>
        <button
          type="button"
          onClick={() => onNavigate?.('sabha')}
          className="flex items-center justify-center gap-2 rounded-2xl bg-white border border-slate-200 hover:border-[#0F766E] p-3 text-sm font-bold text-[#0F172A] shadow-2xs transition-all active:scale-[0.98]"
        >
          <span className="w-8 h-8 rounded-xl bg-[#CCFBF1] flex items-center justify-center">
            <NotebookPen className="w-4 h-4 text-[#0F766E]" />
          </span>
          <span>{t('nav.sabha')}</span>
        </button>
        {isOfficer && (
          <button
            type="button"
            onClick={() => onNavigate?.('members')}
            className="flex items-center justify-center gap-2 rounded-2xl bg-white border border-slate-200 hover:border-[#0F766E] p-3 text-sm font-bold text-[#0F172A] shadow-2xs transition-all active:scale-[0.98]"
          >
            <span className="w-8 h-8 rounded-xl bg-[#CCFBF1] flex items-center justify-center">
              <UserCheck className="w-4 h-4 text-[#0F766E]" />
            </span>
            <span>{t('nav.members')}</span>
          </button>
        )}
      </div>

      {/* Semantic Ledger KPI Cards */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl bg-white p-3.5 border border-slate-200 shadow-2xs">
          <div className="w-8 h-8 rounded-xl bg-[#D1FAE5] flex items-center justify-center mb-1.5">
            <PiggyBank className="w-4 h-4 text-[#059669]" />
          </div>
          <div className="text-xs font-medium text-[#64748B] leading-tight">{t('dashboard.totalSavings')}</div>
          <div className="text-base font-extrabold text-[#059669] mt-1">{formatINR(totalSavings, lang)}</div>
        </div>
        <div className="rounded-2xl bg-white p-3.5 border border-slate-200 shadow-2xs">
          <div className="w-8 h-8 rounded-xl bg-[#CCFBF1] flex items-center justify-center mb-1.5">
            <TrendingUp className="w-4 h-4 text-[#0F766E]" />
          </div>
          <div className="text-xs font-medium text-[#64748B] leading-tight">{t('dashboard.interestEarned')}</div>
          <div className="text-base font-extrabold text-[#0F766E] mt-1">{formatINR(interestEarned, lang)}</div>
        </div>
        <div className="rounded-2xl bg-white p-3.5 border border-slate-200 shadow-2xs">
          <div className="w-8 h-8 rounded-xl bg-[#FFE4E6] flex items-center justify-center mb-1.5">
            <Users className="w-4 h-4 text-[#E11D48]" />
          </div>
          <div className="text-xs font-medium text-[#64748B] leading-tight">{t('dashboard.activeLoanOut')}</div>
          <div className="text-base font-extrabold text-[#E11D48] mt-1">{formatINR(outstandingLoan, lang)}</div>
        </div>
        <div className="rounded-2xl bg-white p-3.5 border border-slate-200 shadow-2xs">
          <div className="w-8 h-8 rounded-xl bg-[#FEF3C7] flex items-center justify-center mb-1.5">
            <Receipt className="w-4 h-4 text-[#F59E0B]" />
          </div>
          <div className="text-xs font-medium text-[#64748B] leading-tight">{t('dashboard.totalFines')}</div>
          <div className="text-base font-extrabold text-[#0F172A] mt-1">{formatINR(totalFines, lang)}</div>
        </div>
      </div>

      {/* WhatsApp Summary & Monthly PDF Report */}
      <div className="grid grid-cols-1 gap-2.5">
        <button
          type="button"
          onClick={handleShareSummary}
          className="w-full flex items-center justify-center gap-2 rounded-2xl bg-[#059669] hover:bg-[#047857] text-white font-bold py-3.5 px-4 shadow-sm transition-all active:scale-[0.99]"
        >
          <MessageCircle className="w-5 h-5" />
          <span>{t('dashboard.shareSummaryWa')}</span>
        </button>

        <button
          type="button"
          onClick={handleDownloadMonthlyPdf}
          disabled={exporting}
          className="w-full flex items-center justify-center gap-2 rounded-2xl bg-[#0F766E] hover:bg-[#115E59] active:bg-[#115E59] text-white font-bold py-3 px-4 shadow-sm transition-all active:scale-[0.99] disabled:opacity-60"
        >
          <FileDown className="w-5 h-5" />
          <span>{t('dashboard.downloadMonthlyPdf')} ({currentMonth})</span>
        </button>
      </div>

      {/* Automated EMI & Saving Due Reminders */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#0F172A] flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#F59E0B]" />
            <BellRing className="w-4 h-4 text-[#F59E0B]" />
            {t('dashboard.dueRemindersTitle')}
          </h2>
          {isOfficer && (pendingSavingsMembers.length > 0 || dueLoans.length > 0) && (
            <button
              type="button"
              onClick={() =>
                openWhatsAppText(
                  buildGroupDueListMessage({
                    lang,
                    group,
                    monthYear: currentMonth,
                    pendingSavings: pendingSavingsMembers,
                    dueLoans,
                    membersById
                  })
                )
              }
              className="text-[11px] font-bold text-[#059669] bg-[#D1FAE5] px-2.5 py-1 rounded-full shrink-0 transition-transform active:scale-95"
            >
              {t('dashboard.sendAllDueWa')}
            </button>
          )}
        </div>

        {pendingSavingsMembers.length === 0 && dueLoans.length === 0 ? (
          <p className="text-sm text-[#059669] font-semibold bg-[#D1FAE5]/60 rounded-xl px-3 py-2">{t('dashboard.allClear')}</p>
        ) : (
          <div className="space-y-2">
            {pendingSavingsMembers.map((m) => (
              <div
                key={`sav-${m.id}`}
                className="flex items-center justify-between rounded-xl bg-[#FEF3C7]/70 border border-amber-200 px-3 py-2.5 text-xs"
              >
                <div>
                  <span className="font-bold text-[#0F172A]">{m.name}</span>
                  <span className="text-[#92400E] font-medium ml-2">• {t('dashboard.savingPending')}</span>
                </div>
                {isOfficer && (
                  <button
                    type="button"
                    onClick={() =>
                      openWhatsAppText(
                        buildSavingReminderMessage({
                          lang,
                          group,
                          member: m,
                          monthYear: currentMonth,
                          amount: group?.monthly_saving_amount || 500
                        }),
                        m.phone
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-white border border-amber-300 px-2.5 py-1 font-semibold text-[#0F172A] transition-transform active:scale-95"
                  >
                    <MessageCircle className="w-3 h-3 text-[#059669]" />
                    {t('dashboard.sendReminder')}
                  </button>
                )}
              </div>
            ))}

            {dueLoans.map((l) => {
              const m = membersById.get(l.member_id);
              return (
                <div
                  key={`emi-${l.id}`}
                  className="flex items-center justify-between rounded-xl bg-[#FFE4E6]/60 border border-rose-200 px-3 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-bold text-[#0F172A]">{m?.name || 'Member'}</span>
                    <span className="text-[#E11D48] font-semibold ml-2">• {t('dashboard.emiDue')}</span>
                  </div>
                  {isOfficer && m && (
                    <button
                      type="button"
                      onClick={() =>
                        openWhatsAppText(buildDueReminderMessage({ lang, group, member: m, loan: l }), m.phone)
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-white border border-rose-200 px-2.5 py-1 font-semibold text-[#E11D48] transition-transform active:scale-95"
                    >
                      <MessageCircle className="w-3 h-3" />
                      {t('dashboard.sendReminder')}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Active Borrowers */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-2xs">
        <h2 className="text-base font-bold text-[#0F172A]">{t('dashboard.activeBorrowers')}</h2>
        {activeLoans.length === 0 ? (
          <p className="text-sm text-[#64748B]">{t('dashboard.noActiveLoans')}</p>
        ) : (
          <div className="space-y-2.5">
            {activeLoans.map((loan) => {
              const member = membersById.get(loan.member_id);
              const remaining = Math.max(0, Number(loan.total_payable) - Number(loan.amount_paid));
              const pct = Math.min(100, Math.round((Number(loan.amount_paid) / Number(loan.total_payable)) * 100));
              return (
                <div key={loan.id} className="rounded-xl bg-[#F8FAFC] p-3 border border-slate-200">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#0F172A]">{member?.name || 'Member'}</span>
                    <span className="text-xs font-bold text-[#E11D48] bg-[#FFE4E6] px-2.5 py-0.5 rounded-full">
                      {t('dashboard.remaining')}: {formatINR(remaining, lang)}
                    </span>
                  </div>
                  <div className="text-xs font-medium text-[#64748B] mt-0.5">{loan.purpose || 'Internal Loan'}</div>
                  <div className="w-full bg-slate-200 rounded-full h-2 mt-2 overflow-hidden">
                    <div className="bg-[#F59E0B] h-2 rounded-full transition-all duration-300" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
