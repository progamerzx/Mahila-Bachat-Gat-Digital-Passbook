import { formatINR } from '../i18n/index.jsx';

export function openWhatsAppText(text, phone = '') {
  const cleanPhone = String(phone || '').replace(/\D/g, '').slice(-10);
  const base = cleanPhone.length === 10 ? `https://wa.me/91${cleanPhone}` : 'https://wa.me/';
  const url = `${base}?text=${encodeURIComponent(text)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

export function buildMeetingSummaryMessage({ lang, group, stats, activeLoans, membersById }) {
  const dateStr = new Date().toLocaleDateString(lang === 'mr' ? 'mr-IN' : 'en-IN');

  if (lang === 'mr') {
    const loanLines = activeLoans.length
      ? activeLoans
          .map((l) => {
            const name = membersById.get(l.member_id)?.name || '';
            const rem = Math.max(0, Number(l.total_payable) - Number(l.amount_paid));
            return `• ${name}: बाकी ${formatINR(rem)}`;
          })
          .join('\n')
      : '• सध्या सक्रिय कर्ज नाही';

    return [
      `*${group?.name || 'महिला बचत गट'}*`,
      `📅 दिनांक: ${dateStr}`,
      ``,
      `💰 *गटाचा एकूण निधी:* ${formatINR(stats.totalFund)}`,
      `🏦 *एकूण बचत:* ${formatINR(stats.totalSavings)}`,
      `📈 *मिळालेले व्याज:* ${formatINR(stats.interestEarned)}`,
      `📤 *वितरित थकीत कर्ज:* ${formatINR(stats.outstandingLoan)}`,
      ``,
      `*सक्रिय कर्जदार:*`,
      loanLines,
      ``,
      `✅ पारदर्शक डिजिटल पासबुक`
    ].join('\n');
  }

  const loanLines = activeLoans.length
    ? activeLoans
        .map((l) => {
          const name = membersById.get(l.member_id)?.name || '';
          const rem = Math.max(0, Number(l.total_payable) - Number(l.amount_paid));
          return `• ${name}: Remaining ${formatINR(rem)}`;
        })
        .join('\n')
    : '• No active loans';

  return [
    `*${group?.name || 'Mahila Bachat Gat'}*`,
    `📅 Date: ${dateStr}`,
    ``,
    `💰 *Total Group Fund:* ${formatINR(stats.totalFund)}`,
    `🏦 *Total Savings:* ${formatINR(stats.totalSavings)}`,
    `📈 *Interest Earned:* ${formatINR(stats.interestEarned)}`,
    `📤 *Outstanding Loans:* ${formatINR(stats.outstandingLoan)}`,
    ``,
    `*Active Borrowers:*`,
    loanLines
  ].join('\n');
}

export function buildLoanReceiptMessage({ lang, group, member, loan, latestAmount }) {
  const remaining = Math.max(0, Number(loan.total_payable) - Number(loan.amount_paid));
  if (lang === 'mr') {
    return [
      `*${group?.name || 'महिला बचत गट'} - पावती*`,
      `👩 नाव: ${member?.name || ''}`,
      latestAmount ? `✅ जमा रक्कम: ${formatINR(latestAmount)}` : `💳 मंजूर कर्ज: ${formatINR(loan.principal_amount)}`,
      `📊 एकूण परतफेड: ${formatINR(loan.total_payable)}`,
      `⏳ बाकी रक्कम: ${formatINR(remaining)}`,
      `धन्यवाद!`
    ].join('\n');
  }

  return [
    `*${group?.name || 'Bachat Gat'} - Receipt*`,
    `👩 Member: ${member?.name || ''}`,
    latestAmount ? `✅ Paid Amount: ${formatINR(latestAmount)}` : `💳 Loan Principal: ${formatINR(loan.principal_amount)}`,
    `📊 Total Payable: ${formatINR(loan.total_payable)}`,
    `⏳ Remaining Balance: ${formatINR(remaining)}`,
    `Thank you!`
  ].join('\n');
}

export function buildDueReminderMessage({ lang, group, member, loan }) {
  const remaining = Math.max(0, Number(loan.total_payable) - Number(loan.amount_paid));
  const emi = Math.round(Number(loan.total_payable) / Number(loan.tenure_months || 1));

  if (lang === 'mr') {
    return [
      `नमस्कार *${member?.name || ''}*,`,
      `*${group?.name || 'महिला बचत गट'}* तर्फे विनंती:`,
      `तुमचा मासिक कर्ज हप्ता *${formatINR(emi)}* जमा करणे बाकी आहे.`,
      `एकूण बाकी कर्ज: ${formatINR(remaining)}.`,
      `कृपया पुढील मीटिंगमध्ये हप्ता जमा करावा.`
    ].join('\n');
  }

  return [
    `Hello *${member?.name || ''}*,`,
    `Reminder from *${group?.name || 'Bachat Gat'}*:`,
    `Your monthly loan EMI of *${formatINR(emi)}* is due.`,
    `Total remaining balance: ${formatINR(remaining)}.`
  ].join('\n');
}

export function buildSavingReminderMessage({ lang, group, member, monthYear, amount }) {
  if (lang === 'mr') {
    return [
      `नमस्कार *${member?.name || ''}*,`,
      `*${group?.name || 'महिला बचत गट'}* तर्फे आठवण:`,
      `${monthYear} महिन्याची तुमची मासिक बचत *${formatINR(amount)}* जमा करणे बाकी आहे.`,
      `कृपया लवकरात लवकर जमा करावी.`
    ].join('\n');
  }
  return [
    `Hello *${member?.name || ''}*,`,
    `Reminder from *${group?.name || 'Bachat Gat'}*:`,
    `Your monthly saving of *${formatINR(amount)}* for ${monthYear} is pending.`
  ].join('\n');
}

export function buildGroupDueListMessage({ lang, group, monthYear, pendingSavings, dueLoans, membersById }) {
  if (lang === 'mr') {
    const savLines = pendingSavings.length
      ? pendingSavings.map((m) => `• ${m.name}`).join('\n')
      : '• सर्व सदस्यांची बचत जमा ✓';
    const loanLines = dueLoans.length
      ? dueLoans.map((l) => `• ${membersById.get(l.member_id)?.name || ''}: ${formatINR(Math.round(Number(l.total_payable) / Number(l.tenure_months || 1)))}`).join('\n')
      : '• कोणताही हप्ता बाकी नाही ✓';

    return [
      `*${group?.name || 'महिला बचत गट'} - थकबाकी यादी (${monthYear})*`,
      ``,
      `📌 *मासिक बचत बाकी:*`,
      savLines,
      ``,
      `📌 *कर्ज हप्ता (EMI) बाकी:*`,
      loanLines
    ].join('\n');
  }

  const savLines = pendingSavings.length ? pendingSavings.map((m) => `• ${m.name}`).join('\n') : '• All paid ✓';
  const loanLines = dueLoans.length
    ? dueLoans.map((l) => `• ${membersById.get(l.member_id)?.name || ''}: ${formatINR(Math.round(Number(l.total_payable) / Number(l.tenure_months || 1)))}`).join('\n')
    : '• None due ✓';

  return [
    `*${group?.name || 'Bachat Gat'} - Due List (${monthYear})*`,
    ``,
    `📌 *Pending Monthly Savings:*`,
    savLines,
    ``,
    `📌 *Pending Loan EMIs:*`,
    loanLines
  ].join('\n');
}

export function buildSabhaNoteMessage({ lang, group, note }) {
  if (lang === 'mr') {
    return [
      `*${group?.name || 'महिला बचत गट'} - सभा नोंद*`,
      `📅 तारीख: ${note.meeting_date}`,
      `📌 विषय: *${note.title}*`,
      `👥 उपस्थित: ${note.attendees_count}`,
      ``,
      `${note.notes}`,
      note.next_meeting_date ? `\n🗓️ पुढील सभा: ${note.next_meeting_date}` : ''
    ]
      .filter(Boolean)
      .join('\n');
  }
  return [
    `*${group?.name || 'Bachat Gat'} - Meeting Note*`,
    `📅 Date: ${note.meeting_date}`,
    `📌 Subject: *${note.title}*`,
    `👥 Attendees: ${note.attendees_count}`,
    ``,
    `${note.notes}`,
    note.next_meeting_date ? `\n🗓️ Next Meeting: ${note.next_meeting_date}` : ''
  ]
    .filter(Boolean)
    .join('\n');
}
