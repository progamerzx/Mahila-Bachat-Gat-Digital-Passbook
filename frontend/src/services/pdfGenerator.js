import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { formatINR } from '../i18n/index.jsx';

async function renderHtmlToPdfBlob(htmlContent) {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.left = '-9999px';
  iframe.style.top = '0';
  iframe.style.width = '780px';
  iframe.style.height = '1120px';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  try {
    const doc = iframe.contentDocument;
    doc.open();
    doc.write(`<!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <style>
            * { box-sizing: border-box; }
            body {
              margin: 0;
              padding: 32px;
              width: 720px;
              background: #ffffff;
              color: #1c1917;
              font-family: "Noto Sans Devanagari", "Plus Jakarta Sans", Arial, sans-serif;
            }
          </style>
        </head>
        <body>${htmlContent}</body>
      </html>`);
    doc.close();

    await new Promise((resolve) => setTimeout(resolve, 60));

    const canvas = await html2canvas(doc.body, {
      scale: 2,
      backgroundColor: '#ffffff',
      useCORS: true
    });
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const imgWidth = pageWidth - 40;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;
    pdf.addImage(imgData, 'PNG', 20, 20, imgWidth, imgHeight);
    return pdf;
  } finally {
    document.body.removeChild(iframe);
  }
}

async function saveOrSharePdf(pdf, filename) {
  if (Capacitor.isNativePlatform()) {
    const base64 = pdf.output('datauristring').split(',')[1];
    const saved = await Filesystem.writeFile({
      path: filename,
      data: base64,
      directory: Directory.Cache
    });
    await Share.share({
      title: filename,
      url: saved.uri,
      dialogTitle: filename
    });
    return;
  }
  pdf.save(filename);
}

export async function exportPassbookPdf({ lang, group, member, savings, loans }) {
  const totalSaved = savings.reduce((acc, s) => acc + Number(s.amount), 0);
  const title = lang === 'mr' ? 'डिजिटल पासबुक' : 'Digital Passbook';
  const rows = savings
    .slice(0, 24)
    .map(
      (s) => `
      <tr>
        <td style="padding:8px;border-bottom:1px solid #e7e5e4;">${s.month_year}</td>
        <td style="padding:8px;border-bottom:1px solid #e7e5e4;">${formatINR(s.amount)}</td>
        <td style="padding:8px;border-bottom:1px solid #e7e5e4;">${s.payment_mode.toUpperCase()}</td>
      </tr>`
    )
    .join('');

  const loanRows = loans
    .map((l) => {
      const rem = Math.max(0, Number(l.total_payable) - Number(l.amount_paid));
      return `
      <tr>
        <td style="padding:8px;border-bottom:1px solid #e7e5e4;">${formatINR(l.principal_amount)} (${l.monthly_interest_rate}%)</td>
        <td style="padding:8px;border-bottom:1px solid #e7e5e4;">${formatINR(l.total_payable)}</td>
        <td style="padding:8px;border-bottom:1px solid #e7e5e4;">${formatINR(rem)}</td>
      </tr>`;
    })
    .join('');

  const html = `
    <div style="border:2px solid #0f766e;border-radius:12px;padding:24px;">
      <h1 style="margin:0;color:#0f766e;font-size:24px;">${group?.name || 'महिला बचत गट'}</h1>
      <p style="margin:4px 0 16px;color:#57534e;font-size:14px;">${title} • ${member?.name || ''} (${member?.phone || ''})</p>
      <div style="background:#f0fdfa;padding:12px 16px;border-radius:8px;margin-bottom:20px;">
        <strong>${lang === 'mr' ? 'एकूण बचत' : 'Total Savings'}:</strong> ${formatINR(totalSaved)}
      </div>
      <h3 style="margin:0 0 8px;font-size:16px;">${lang === 'mr' ? 'मासिक बचत नोंदी' : 'Monthly Savings'}</h3>
      <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:20px;">
        <thead>
          <tr style="background:#f5f5f4;text-align:left;">
            <th style="padding:8px;">${lang === 'mr' ? 'महिना' : 'Month'}</th>
            <th style="padding:8px;">${lang === 'mr' ? 'रक्कम' : 'Amount'}</th>
            <th style="padding:8px;">${lang === 'mr' ? 'प्रकार' : 'Mode'}</th>
          </tr>
        </thead>
        <tbody>${rows || `<tr><td colspan="3" style="padding:8px;">-</td></tr>`}</tbody>
      </table>
      <h3 style="margin:0 0 8px;font-size:16px;">${lang === 'mr' ? 'कर्ज तपशील' : 'Loans'}</h3>
      <table style="width:100%;border-collapse:collapse;font-size:13px;">
        <thead>
          <tr style="background:#f5f5f4;text-align:left;">
            <th style="padding:8px;">${lang === 'mr' ? 'मुद्दल' : 'Principal'}</th>
            <th style="padding:8px;">${lang === 'mr' ? 'एकूण परतफेड' : 'Total Payable'}</th>
            <th style="padding:8px;">${lang === 'mr' ? 'बाकी' : 'Remaining'}</th>
          </tr>
        </thead>
        <tbody>${loanRows || `<tr><td colspan="3" style="padding:8px;">-</td></tr>`}</tbody>
      </table>
    </div>
  `;

  const pdf = await renderHtmlToPdfBlob(html);
  await saveOrSharePdf(pdf, `passbook-${member?.phone || 'member'}.pdf`);
}

export async function exportLoanReceiptPdf({ lang, group, member, loan }) {
  const remaining = Math.max(0, Number(loan.total_payable) - Number(loan.amount_paid));
  const html = `
    <div style="border:2px solid #0f766e;border-radius:12px;padding:24px;">
      <h1 style="margin:0;color:#0f766e;font-size:22px;">${group?.name || 'महिला बचत गट'}</h1>
      <p style="margin:4px 0 16px;color:#57534e;">${lang === 'mr' ? 'कर्ज / हप्ता पावती' : 'Loan / EMI Receipt'}</p>
      <p><strong>${lang === 'mr' ? 'सदस्य' : 'Member'}:</strong> ${member?.name || ''} (${member?.phone || ''})</p>
      <p><strong>${lang === 'mr' ? 'मुद्दल' : 'Principal'}:</strong> ${formatINR(loan.principal_amount)} (${loan.monthly_interest_rate}% / mo)</p>
      <p><strong>${lang === 'mr' ? 'एकूण परतफेड' : 'Total Payable'}:</strong> ${formatINR(loan.total_payable)}</p>
      <p><strong>${lang === 'mr' ? 'जमा रक्कम' : 'Amount Paid'}:</strong> ${formatINR(loan.amount_paid)}</p>
      <p><strong>${lang === 'mr' ? 'बाकी रक्कम' : 'Remaining'}:</strong> ${formatINR(remaining)}</p>
      <p style="margin-top:20px;font-size:12px;color:#78716c;">${new Date().toLocaleString()}</p>
    </div>
  `;

  const pdf = await renderHtmlToPdfBlob(html);
  await saveOrSharePdf(pdf, `receipt-${member?.phone || 'loan'}.pdf`);
}

export async function exportMonthlyReportPdf({ lang, group, monthYear, stats, members, savings, fines, activeLoans }) {
  const membersById = new Map(members.map((m) => [m.id, m]));
  const monthSavings = savings.filter((s) => s.month_year === monthYear);
  const paidIds = new Set(monthSavings.map((s) => s.member_id));

  const memberRows = members
    .map((m) => {
      const paidEntry = monthSavings.find((s) => s.member_id === m.id);
      const status = paidEntry
        ? `${formatINR(paidEntry.amount)} (${paidEntry.payment_mode.toUpperCase()})`
        : lang === 'mr'
        ? 'बाकी'
        : 'Pending';
      return `
        <tr>
          <td style="padding:6px 8px;border-bottom:1px solid #e7e5e4;">${m.name}</td>
          <td style="padding:6px 8px;border-bottom:1px solid #e7e5e4;">${m.phone}</td>
          <td style="padding:6px 8px;border-bottom:1px solid #e7e5e4;color:${paidIds.has(m.id) ? '#0f766e' : '#b45309'};font-weight:600;">${status}</td>
        </tr>`;
    })
    .join('');

  const loanRows = activeLoans
    .map((l) => {
      const rem = Math.max(0, Number(l.total_payable) - Number(l.amount_paid));
      return `
        <tr>
          <td style="padding:6px 8px;border-bottom:1px solid #e7e5e4;">${membersById.get(l.member_id)?.name || ''}</td>
          <td style="padding:6px 8px;border-bottom:1px solid #e7e5e4;">${formatINR(l.principal_amount)}</td>
          <td style="padding:6px 8px;border-bottom:1px solid #e7e5e4;">${formatINR(rem)}</td>
        </tr>`;
    })
    .join('');

  const fineTotal = fines.reduce((sum, f) => sum + Number(f.amount || 0), 0);

  const html = `
    <div style="border:2px solid #0f766e;border-radius:12px;padding:24px;">
      <h1 style="margin:0;color:#0f766e;font-size:22px;">${group?.name || 'महिला बचत गट'}</h1>
      <p style="margin:4px 0 16px;color:#57534e;font-size:13px;">
        ${lang === 'mr' ? 'मासिक आर्थिक अहवाल' : 'Monthly Financial Report'} • ${monthYear}
      </p>
      <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;background:#f0fdfa;padding:12px;border-radius:8px;margin-bottom:18px;font-size:13px;">
        <div><strong>${lang === 'mr' ? 'एकूण निधी' : 'Total Group Fund'}:</strong> ${formatINR(stats.totalFund)}</div>
        <div><strong>${lang === 'mr' ? 'एकूण बचत' : 'Total Savings'}:</strong> ${formatINR(stats.totalSavings)}</div>
        <div><strong>${lang === 'mr' ? 'मिळालेले व्याज' : 'Interest Earned'}:</strong> ${formatINR(stats.interestEarned)}</div>
        <div><strong>${lang === 'mr' ? 'एकूण दंड' : 'Total Fines'}:</strong> ${formatINR(fineTotal)}</div>
      </div>

      <h3 style="margin:0 0 8px;font-size:15px;">${lang === 'mr' ? 'मासिक बचत तपशील' : 'Monthly Savings Status'} (${monthYear})</h3>
      <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:18px;">
        <thead>
          <tr style="background:#f5f5f4;text-align:left;">
            <th style="padding:6px 8px;">${lang === 'mr' ? 'नाव' : 'Name'}</th>
            <th style="padding:6px 8px;">${lang === 'mr' ? 'मोबाईल' : 'Phone'}</th>
            <th style="padding:6px 8px;">${lang === 'mr' ? 'स्थिती' : 'Status'}</th>
          </tr>
        </thead>
        <tbody>${memberRows}</tbody>
      </table>

      <h3 style="margin:0 0 8px;font-size:15px;">${lang === 'mr' ? 'सक्रिय कर्जे' : 'Active Loans'}</h3>
      <table style="width:100%;border-collapse:collapse;font-size:12px;">
        <thead>
          <tr style="background:#f5f5f4;text-align:left;">
            <th style="padding:6px 8px;">${lang === 'mr' ? 'सदस्य' : 'Member'}</th>
            <th style="padding:6px 8px;">${lang === 'mr' ? 'मुद्दल' : 'Principal'}</th>
            <th style="padding:6px 8px;">${lang === 'mr' ? 'बाकी' : 'Remaining'}</th>
          </tr>
        </thead>
        <tbody>${loanRows || `<tr><td colspan="3" style="padding:8px;">-</td></tr>`}</tbody>
      </table>
    </div>
  `;

  const pdf = await renderHtmlToPdfBlob(html);
  await saveOrSharePdf(pdf, `monthly-report-${monthYear}.pdf`);
}
