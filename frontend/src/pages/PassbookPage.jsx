import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Download } from 'lucide-react';
import { db } from '../db/dexie.js';
import { formatINR, useI18n } from '../i18n/index.jsx';
import { exportPassbookPdf } from '../services/pdfGenerator.js';

export default function PassbookPage({ user, group }) {
  const { t, lang } = useI18n();
  const [exporting, setExporting] = useState(false);

  const mySavings = useLiveQuery(
    () => db.savings.where('member_id').equals(user.id).reverse().sortBy('recorded_at'),
    [user.id],
    []
  );
  const myLoans = useLiveQuery(
    () => db.loans.where('member_id').equals(user.id).reverse().sortBy('disbursed_at'),
    [user.id],
    []
  );

  const handleDownloadPdf = async () => {
    setExporting(true);
    try {
      await exportPassbookPdf({ lang, group, member: user, savings: mySavings, loans: myLoans });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-[#0F172A]">{t('passbook.title')}</h2>
        <button
          type="button"
          onClick={handleDownloadPdf}
          disabled={exporting}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] active:bg-[#115E59] text-white px-3.5 py-2 text-xs font-bold shadow-xs transition-all active:scale-95 disabled:opacity-60"
        >
          <Download className="w-4 h-4" />
          <span>{t('passbook.downloadPdf')}</span>
        </button>
      </div>

      <section className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-2xs">
        <h3 className="text-sm font-bold text-[#059669]">{t('passbook.mySavings')}</h3>
        {mySavings.length === 0 ? (
          <p className="text-sm text-[#64748B]">{t('passbook.noSavings')}</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {mySavings.map((s) => (
              <div key={s.id} className="py-2.5 flex items-center justify-between text-sm">
                <div>
                  <div className="font-bold text-[#0F172A]">{s.month_year}</div>
                  <div className="text-xs font-medium text-[#64748B]">{t(`passbook.${s.payment_mode}`)}</div>
                </div>
                <div className="font-extrabold text-[#059669] bg-[#D1FAE5] px-2.5 py-1 rounded-full text-xs">
                  {formatINR(s.amount, lang)}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-2xs">
        <h3 className="text-sm font-bold text-[#E11D48]">{t('passbook.myLoans')}</h3>
        {myLoans.length === 0 ? (
          <p className="text-sm text-[#64748B]">{t('passbook.noLoans')}</p>
        ) : (
          <div className="space-y-2.5">
            {myLoans.map((l) => {
              const rem = Math.max(0, Number(l.total_payable) - Number(l.amount_paid));
              return (
                <div key={l.id} className="rounded-xl bg-[#F8FAFC] p-3 border border-slate-200">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-[#0F172A]">{formatINR(l.principal_amount, lang)}</span>
                    <span
                      className={`text-xs px-2.5 py-0.5 rounded-full font-bold ${
                        l.status === 'closed'
                          ? 'bg-[#D1FAE5] text-[#059669]'
                          : 'bg-[#FFE4E6] text-[#E11D48]'
                      }`}
                    >
                      {l.status === 'closed' ? t('loans.closed') : `${t('dashboard.remaining')}: ${formatINR(rem, lang)}`}
                    </span>
                  </div>
                  <div className="text-xs text-stone-500 mt-1">
                    {l.purpose || 'Loan'} • {l.monthly_interest_rate}% / mo • {l.tenure_months}m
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
