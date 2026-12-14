import { v4 as uuidv4 } from 'uuid';
import { isPostgresMode, memoryDb, pool, sanitizeMember } from './pool.js';
import { calculateFlatLoanSchedule, roundCurrency, splitEmiPayment } from '../utils/loanMath.js';

function nowIso() {
  return new Date().toISOString();
}

function normalizePhone(phone) {
  return String(phone || '').replace(/\D/g, '').slice(-10);
}

export async function findMemberByPhone(phone) {
  const clean = normalizePhone(phone);
  if (isPostgresMode) {
    const { rows } = await pool.query('SELECT * FROM members WHERE phone = $1 AND is_active = TRUE LIMIT 1', [clean]);
    return rows[0] || null;
  }
  return memoryDb.members.find((m) => m.phone === clean && m.is_active) || null;
}

export async function findMemberById(id) {
  if (isPostgresMode) {
    const { rows } = await pool.query('SELECT * FROM members WHERE id = $1 LIMIT 1', [id]);
    return rows[0] || null;
  }
  return memoryDb.members.find((m) => m.id === id) || null;
}

export async function findGroupById(groupId) {
  if (isPostgresMode) {
    const { rows } = await pool.query('SELECT * FROM groups WHERE id = $1 LIMIT 1', [groupId]);
    return rows[0] || null;
  }
  return memoryDb.groups.find((g) => g.id === groupId) || null;
}

export async function createGroupWithAdhyaksha({ groupName, village, monthlySavingAmount, defaultInterestRate, adhyakshaName, phone, pinHash }) {
  const cleanPhone = normalizePhone(phone);
  const groupId = uuidv4();
  const memberId = uuidv4();
  const ts = nowIso();

  if (isPostgresMode) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const gRes = await client.query(
        `INSERT INTO groups (id, name, village, monthly_saving_amount, default_interest_rate, created_at)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
        [groupId, groupName, village || '', Number(monthlySavingAmount || 200), Number(defaultInterestRate ?? 2), ts]
      );
      const mRes = await client.query(
        `INSERT INTO members (id, group_id, name, phone, role, pin_hash, is_active, created_at, updated_at)
         VALUES ($1, $2, $3, $4, 'adhyaksha', $5, TRUE, $6, $6) RETURNING *`,
        [memberId, groupId, adhyakshaName, cleanPhone, pinHash, ts]
      );
      await client.query('COMMIT');
      return { group: gRes.rows[0], member: mRes.rows[0] };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  if (memoryDb.members.some((m) => m.phone === cleanPhone)) {
    const err = new Error('Phone number already registered');
    err.code = '23505';
    throw err;
  }

  const group = {
    id: groupId,
    name: groupName,
    village: village || '',
    monthly_saving_amount: Number(monthlySavingAmount || 200),
    default_interest_rate: Number(defaultInterestRate ?? 2),
    created_at: ts
  };
  const member = {
    id: memberId,
    group_id: groupId,
    name: adhyakshaName,
    phone: cleanPhone,
    role: 'adhyaksha',
    pin_hash: pinHash,
    is_active: true,
    created_at: ts,
    updated_at: ts
  };

  memoryDb.groups.push(group);
  memoryDb.members.push(member);
  return { group, member };
}

export async function updateMemberPin(memberId, pinHash) {
  const ts = nowIso();
  if (isPostgresMode) {
    await pool.query('UPDATE members SET pin_hash = $1, updated_at = $2 WHERE id = $3', [pinHash, ts, memberId]);
    return;
  }
  const member = memoryDb.members.find((m) => m.id === memberId);
  if (member) {
    member.pin_hash = pinHash;
    member.updated_at = ts;
  }
}

export async function getGroupSnapshot(groupId, sinceIso = null) {
  if (isPostgresMode) {
    const since = sinceIso ? new Date(sinceIso).toISOString() : null;
    const group = await findGroupById(groupId);
    const filterSql = since ? 'AND updated_at > $2' : '';
    const params = since ? [groupId, since] : [groupId];

    const [membersRes, savingsRes, loansRes, emisRes, finesRes, notesRes] = await Promise.all([
      pool.query(`SELECT id, group_id, name, phone, role, is_active, created_at, updated_at FROM members WHERE group_id = $1 ${filterSql} ORDER BY created_at ASC`, params),
      pool.query(`SELECT * FROM savings WHERE group_id = $1 ${filterSql} ORDER BY recorded_at DESC`, params),
      pool.query(`SELECT * FROM loans WHERE group_id = $1 ${filterSql} ORDER BY disbursed_at DESC`, params),
      pool.query(`SELECT * FROM emi_payments WHERE group_id = $1 ${filterSql} ORDER BY paid_at DESC`, params),
      pool.query(`SELECT * FROM fines WHERE group_id = $1 ${filterSql} ORDER BY recorded_at DESC`, params),
      pool.query(`SELECT * FROM meeting_notes WHERE group_id = $1 ${filterSql} ORDER BY meeting_date DESC, created_at DESC`, params)
    ]);

    return {
      group,
      members: membersRes.rows,
      savings: savingsRes.rows.map(normalizeNumericSaving),
      loans: loansRes.rows.map(normalizeNumericLoan),
      emiPayments: emisRes.rows.map(normalizeNumericEmi),
      fines: finesRes.rows.map(normalizeNumericSaving),
      meetingNotes: notesRes.rows,
      serverTime: nowIso()
    };
  }

  const sinceMs = sinceIso ? Date.parse(sinceIso) : 0;
  const after = (row) => !sinceMs || Date.parse(row.updated_at) > sinceMs;

  return {
    group: memoryDb.groups.find((g) => g.id === groupId) || null,
    members: memoryDb.members.filter((m) => m.group_id === groupId && after(m)).map(sanitizeMember),
    savings: memoryDb.savings.filter((s) => s.group_id === groupId && after(s)),
    loans: memoryDb.loans.filter((l) => l.group_id === groupId && after(l)),
    emiPayments: memoryDb.emi_payments.filter((e) => e.group_id === groupId && after(e)),
    fines: memoryDb.fines.filter((f) => f.group_id === groupId && after(f)),
    meetingNotes: memoryDb.meeting_notes.filter((n) => n.group_id === groupId && after(n)),
    serverTime: nowIso()
  };
}

function normalizeNumericSaving(row) {
  return { ...row, amount: Number(row.amount) };
}

function normalizeNumericLoan(row) {
  return {
    ...row,
    principal_amount: Number(row.principal_amount),
    monthly_interest_rate: Number(row.monthly_interest_rate),
    tenure_months: Number(row.tenure_months),
    monthly_interest_amount: Number(row.monthly_interest_amount),
    total_payable: Number(row.total_payable),
    amount_paid: Number(row.amount_paid)
  };
}

function normalizeNumericEmi(row) {
  return {
    ...row,
    principal_component: Number(row.principal_component),
    interest_component: Number(row.interest_component),
    total_amount: Number(row.total_amount)
  };
}

export async function applyMutation({ groupId, actorId, mutationId, type, payload, defaultPinHash }) {
  const ts = nowIso();

  if (isPostgresMode) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      if (mutationId) {
        const dup = await client.query('SELECT id FROM sync_log WHERE client_mutation_id = $1', [mutationId]);
        if (dup.rowCount > 0) {
          await client.query('COMMIT');
          return { status: 'duplicate', mutationId };
        }
      }

      const result = await executePgMutation(client, { groupId, actorId, type, payload, defaultPinHash, ts });

      if (mutationId) {
        await client.query(
          'INSERT INTO sync_log (client_mutation_id, group_id, mutation_type, applied_at) VALUES ($1, $2, $3, $4)',
          [mutationId, groupId, type, ts]
        );
      }

      await client.query('COMMIT');
      return { status: 'applied', mutationId, data: result };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  // In-memory idempotency check
  if (mutationId && memoryDb.sync_log.some((entry) => entry.client_mutation_id === mutationId)) {
    return { status: 'duplicate', mutationId };
  }

  const result = executeMemoryMutation({ groupId, actorId, type, payload, defaultPinHash, ts });
  if (mutationId) {
    memoryDb.sync_log.push({ id: uuidv4(), client_mutation_id: mutationId, group_id: groupId, mutation_type: type, applied_at: ts });
  }
  return { status: 'applied', mutationId, data: result };
}

async function executePgMutation(client, { groupId, actorId, type, payload, defaultPinHash, ts }) {
  if (type === 'ADD_MEMBER') {
    const id = payload.id || uuidv4();
    const cleanPhone = normalizePhone(payload.phone);
    const role = ['adhyaksha', 'sachiv', 'member'].includes(payload.role) ? payload.role : 'member';
    const { rows } = await client.query(
      `INSERT INTO members (id, group_id, name, phone, role, pin_hash, is_active, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, TRUE, $7, $7)
       ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, role = EXCLUDED.role, updated_at = EXCLUDED.updated_at
       RETURNING id, group_id, name, phone, role, is_active, created_at, updated_at`,
      [id, groupId, payload.name, cleanPhone, role, defaultPinHash, ts]
    );
    return rows[0];
  }

  if (type === 'RECORD_SAVING') {
    const id = payload.id || uuidv4();
    const { rows } = await client.query(
      `INSERT INTO savings (id, group_id, member_id, amount, month_year, payment_mode, recorded_by, recorded_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (id) DO NOTHING
       RETURNING *`,
      [id, groupId, payload.memberId, roundCurrency(payload.amount), payload.monthYear, payload.paymentMode || 'cash', actorId, payload.recordedAt || ts, ts]
    );
    return rows[0] ? normalizeNumericSaving(rows[0]) : null;
  }

  if (type === 'ALLOT_LOAN') {
    const id = payload.id || uuidv4();
    const calc = calculateFlatLoanSchedule(payload.principalAmount, payload.monthlyInterestRate, payload.tenureMonths);
    const { rows } = await client.query(
      `INSERT INTO loans (id, group_id, member_id, principal_amount, monthly_interest_rate, tenure_months, monthly_interest_amount, total_payable, amount_paid, status, purpose, disbursed_at, recorded_by, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 0, 'active', $9, $10, $11, $12)
       ON CONFLICT (id) DO NOTHING
       RETURNING *`,
      [
        id,
        groupId,
        payload.memberId,
        calc.principalAmount,
        calc.monthlyInterestRate,
        calc.tenureMonths,
        calc.monthlyInterestAmount,
        calc.totalPayable,
        payload.purpose || '',
        payload.disbursedAt || ts,
        actorId,
        ts
      ]
    );
    return rows[0] ? normalizeNumericLoan(rows[0]) : null;
  }

  if (type === 'RECORD_EMI') {
    const loanRes = await client.query('SELECT * FROM loans WHERE id = $1 AND group_id = $2 FOR UPDATE', [payload.loanId, groupId]);
    const loan = loanRes.rows[0];
    if (!loan) throw new Error('Loan not found');
    const split = splitEmiPayment(loan, payload.amount);
    const emiId = payload.id || uuidv4();

    const emiRes = await client.query(
      `INSERT INTO emi_payments (id, group_id, loan_id, member_id, principal_component, interest_component, total_amount, payment_mode, paid_at, recorded_by, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       ON CONFLICT (id) DO NOTHING
       RETURNING *`,
      [emiId, groupId, loan.id, loan.member_id, split.principalComponent, split.interestComponent, split.totalAmount, payload.paymentMode || 'cash', payload.paidAt || ts, actorId, ts]
    );

    const newStatus = split.isClosed ? 'closed' : 'active';
    const updLoanRes = await client.query(
      'UPDATE loans SET amount_paid = $1, status = $2, updated_at = $3 WHERE id = $4 RETURNING *',
      [split.newAmountPaid, newStatus, ts, loan.id]
    );

    return {
      emi: emiRes.rows[0] ? normalizeNumericEmi(emiRes.rows[0]) : null,
      loan: normalizeNumericLoan(updLoanRes.rows[0])
    };
  }

  if (type === 'RECORD_FINE') {
    const id = payload.id || uuidv4();
    const { rows } = await client.query(
      `INSERT INTO fines (id, group_id, member_id, amount, reason, payment_mode, recorded_by, recorded_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (id) DO NOTHING
       RETURNING *`,
      [id, groupId, payload.memberId, roundCurrency(payload.amount), payload.reason || '', payload.paymentMode || 'cash', actorId, payload.recordedAt || ts, ts]
    );
    return rows[0] ? normalizeNumericSaving(rows[0]) : null;
  }

  if (type === 'ADD_MEETING_NOTE') {
    const id = payload.id || uuidv4();
    const { rows } = await client.query(
      `INSERT INTO meeting_notes (id, group_id, meeting_date, title, notes, attendees_count, next_meeting_date, recorded_by, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (id) DO NOTHING
       RETURNING *`,
      [id, groupId, payload.meetingDate || ts.slice(0, 10), payload.title, payload.notes || '', Number(payload.attendeesCount || 0), payload.nextMeetingDate || null, actorId, payload.createdAt || ts, ts]
    );
    return rows[0] || null;
  }

  throw new Error(`Unsupported mutation type: ${type}`);
}

function executeMemoryMutation({ groupId, actorId, type, payload, defaultPinHash, ts }) {
  if (type === 'ADD_MEMBER') {
    const cleanPhone = normalizePhone(payload.phone);
    const existingByPhone = memoryDb.members.find((m) => m.phone === cleanPhone);
    if (existingByPhone && existingByPhone.id !== payload.id) {
      throw new Error('Phone number already registered');
    }
    const id = payload.id || uuidv4();
    const role = ['adhyaksha', 'sachiv', 'member'].includes(payload.role) ? payload.role : 'member';
    const member = {
      id,
      group_id: groupId,
      name: payload.name,
      phone: cleanPhone,
      role,
      pin_hash: defaultPinHash,
      is_active: true,
      created_at: ts,
      updated_at: ts
    };
    memoryDb.members.push(member);
    return sanitizeMember(member);
  }

  if (type === 'RECORD_SAVING') {
    const id = payload.id || uuidv4();
    const existing = memoryDb.savings.find((s) => s.id === id);
    if (existing) return existing;
    const saving = {
      id,
      group_id: groupId,
      member_id: payload.memberId,
      amount: roundCurrency(payload.amount),
      month_year: payload.monthYear,
      payment_mode: payload.paymentMode || 'cash',
      recorded_by: actorId,
      recorded_at: payload.recordedAt || ts,
      updated_at: ts
    };
    memoryDb.savings.unshift(saving);
    return saving;
  }

  if (type === 'ALLOT_LOAN') {
    const id = payload.id || uuidv4();
    const existing = memoryDb.loans.find((l) => l.id === id);
    if (existing) return existing;
    const calc = calculateFlatLoanSchedule(payload.principalAmount, payload.monthlyInterestRate, payload.tenureMonths);
    const loan = {
      id,
      group_id: groupId,
      member_id: payload.memberId,
      principal_amount: calc.principalAmount,
      monthly_interest_rate: calc.monthlyInterestRate,
      tenure_months: calc.tenureMonths,
      monthly_interest_amount: calc.monthlyInterestAmount,
      total_payable: calc.totalPayable,
      amount_paid: 0,
      status: 'active',
      purpose: payload.purpose || '',
      disbursed_at: payload.disbursedAt || ts,
      recorded_by: actorId,
      updated_at: ts
    };
    memoryDb.loans.unshift(loan);
    return loan;
  }

  if (type === 'RECORD_EMI') {
    const loan = memoryDb.loans.find((l) => l.id === payload.loanId && l.group_id === groupId);
    if (!loan) throw new Error('Loan not found');
    const split = splitEmiPayment(loan, payload.amount);
    const emiId = payload.id || uuidv4();
    const existingEmi = memoryDb.emi_payments.find((e) => e.id === emiId);
    if (existingEmi) return { emi: existingEmi, loan };

    const emi = {
      id: emiId,
      group_id: groupId,
      loan_id: loan.id,
      member_id: loan.member_id,
      principal_component: split.principalComponent,
      interest_component: split.interestComponent,
      total_amount: split.totalAmount,
      payment_mode: payload.paymentMode || 'cash',
      paid_at: payload.paidAt || ts,
      recorded_by: actorId,
      updated_at: ts
    };
    memoryDb.emi_payments.unshift(emi);
    loan.amount_paid = split.newAmountPaid;
    loan.status = split.isClosed ? 'closed' : 'active';
    loan.updated_at = ts;
    return { emi, loan };
  }

  if (type === 'RECORD_FINE') {
    const id = payload.id || uuidv4();
    const existing = memoryDb.fines.find((f) => f.id === id);
    if (existing) return existing;
    const fine = {
      id,
      group_id: groupId,
      member_id: payload.memberId,
      amount: roundCurrency(payload.amount),
      reason: payload.reason || '',
      payment_mode: payload.paymentMode || 'cash',
      recorded_by: actorId,
      recorded_at: payload.recordedAt || ts,
      updated_at: ts
    };
    memoryDb.fines.unshift(fine);
    return fine;
  }

  if (type === 'ADD_MEETING_NOTE') {
    const id = payload.id || uuidv4();
    const existing = memoryDb.meeting_notes.find((n) => n.id === id);
    if (existing) return existing;
    const note = {
      id,
      group_id: groupId,
      meeting_date: payload.meetingDate || ts.slice(0, 10),
      title: payload.title,
      notes: payload.notes || '',
      attendees_count: Number(payload.attendeesCount || 0),
      next_meeting_date: payload.nextMeetingDate || null,
      recorded_by: actorId,
      created_at: payload.createdAt || ts,
      updated_at: ts
    };
    memoryDb.meeting_notes.unshift(note);
    return note;
  }

  throw new Error(`Unsupported mutation type: ${type}`);
}
