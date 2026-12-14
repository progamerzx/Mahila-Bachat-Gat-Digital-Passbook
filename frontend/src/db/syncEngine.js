import { v4 as uuidv4 } from 'uuid';
import { db, getMeta, setMeta } from './dexie.js';
import { apiRequest } from '../services/api.js';

let syncInFlight = false;

export async function applySnapshotToDexie(snapshot) {
  if (!snapshot) return;
  await db.transaction(
    'rw',
    [db.groups, db.members, db.savings, db.loans, db.emi_payments, db.fines, db.meeting_notes, db.meta],
    async () => {
      if (snapshot.group) {
        await db.groups.put(snapshot.group);
      }
      if (Array.isArray(snapshot.members) && snapshot.members.length > 0) {
        await db.members.bulkPut(snapshot.members);
      }
      if (Array.isArray(snapshot.savings) && snapshot.savings.length > 0) {
        await db.savings.bulkPut(snapshot.savings);
      }
      if (Array.isArray(snapshot.loans) && snapshot.loans.length > 0) {
        await db.loans.bulkPut(snapshot.loans);
      }
      if (Array.isArray(snapshot.emiPayments) && snapshot.emiPayments.length > 0) {
        await db.emi_payments.bulkPut(snapshot.emiPayments);
      }
      if (Array.isArray(snapshot.fines) && snapshot.fines.length > 0) {
        await db.fines.bulkPut(snapshot.fines);
      }
      if (Array.isArray(snapshot.meetingNotes) && snapshot.meetingNotes.length > 0) {
        await db.meeting_notes.bulkPut(snapshot.meetingNotes);
      }
      if (snapshot.serverTime) {
        await setMeta('lastSyncAt', snapshot.serverTime);
      }
    }
  );
}

export async function enqueueOfflineMutation({ type, payload, groupId, actorId }) {
  const mutationId = uuidv4();
  const now = new Date().toISOString();

  await db.transaction(
    'rw',
    [db.members, db.savings, db.loans, db.emi_payments, db.fines, db.meeting_notes, db.sync_queue],
    async () => {
      if (type === 'ADD_MEMBER') {
        await db.members.put({
          id: payload.id,
          group_id: groupId,
          name: payload.name,
          phone: String(payload.phone).replace(/\D/g, '').slice(-10),
          role: payload.role || 'member',
          is_active: true,
          created_at: now,
          updated_at: now
        });
      } else if (type === 'RECORD_SAVING') {
        await db.savings.put({
          id: payload.id,
          group_id: groupId,
          member_id: payload.memberId,
          amount: Number(payload.amount),
          month_year: payload.monthYear,
          payment_mode: payload.paymentMode || 'cash',
          recorded_by: actorId,
          recorded_at: payload.recordedAt || now,
          updated_at: now
        });
      } else if (type === 'ALLOT_LOAN') {
        const principal = Number(payload.principalAmount);
        const rate = Number(payload.monthlyInterestRate);
        const tenure = Number(payload.tenureMonths);
        const monthlyInterest = Math.round(principal * (rate / 100) * 100) / 100;
        const totalPayable = Math.round((principal + monthlyInterest * tenure) * 100) / 100;

        await db.loans.put({
          id: payload.id,
          group_id: groupId,
          member_id: payload.memberId,
          principal_amount: principal,
          monthly_interest_rate: rate,
          tenure_months: tenure,
          monthly_interest_amount: monthlyInterest,
          total_payable: totalPayable,
          amount_paid: 0,
          status: 'active',
          purpose: payload.purpose || '',
          disbursed_at: payload.disbursedAt || now,
          recorded_by: actorId,
          updated_at: now
        });
      } else if (type === 'RECORD_EMI') {
        const loan = await db.loans.get(payload.loanId);
        if (loan) {
          const amount = Number(payload.amount);
          const remaining = Math.max(0, Number(loan.total_payable) - Number(loan.amount_paid));
          const capped = Math.min(amount, remaining);
          const interestComp = Math.round(Math.min(capped, Number(loan.monthly_interest_amount)) * 100) / 100;
          const principalComp = Math.round(Math.max(0, capped - interestComp) * 100) / 100;
          const newPaid = Math.round((Number(loan.amount_paid) + capped) * 100) / 100;

          await db.emi_payments.put({
            id: payload.id,
            group_id: groupId,
            loan_id: loan.id,
            member_id: loan.member_id,
            principal_component: principalComp,
            interest_component: interestComp,
            total_amount: capped,
            payment_mode: payload.paymentMode || 'cash',
            paid_at: payload.paidAt || now,
            recorded_by: actorId,
            updated_at: now
          });

          await db.loans.update(loan.id, {
            amount_paid: newPaid,
            status: newPaid >= Number(loan.total_payable) - 0.01 ? 'closed' : 'active',
            updated_at: now
          });
        }
      } else if (type === 'RECORD_FINE') {
        await db.fines.put({
          id: payload.id,
          group_id: groupId,
          member_id: payload.memberId,
          amount: Number(payload.amount),
          reason: payload.reason || '',
          payment_mode: payload.paymentMode || 'cash',
          recorded_by: actorId,
          recorded_at: payload.recordedAt || now,
          updated_at: now
        });
      } else if (type === 'ADD_MEETING_NOTE') {
        await db.meeting_notes.put({
          id: payload.id,
          group_id: groupId,
          meeting_date: payload.meetingDate || now.slice(0, 10),
          title: payload.title,
          notes: payload.notes || '',
          attendees_count: Number(payload.attendeesCount || 0),
          next_meeting_date: payload.nextMeetingDate || null,
          recorded_by: actorId,
          created_at: payload.createdAt || now,
          updated_at: now
        });
      }

      await db.sync_queue.add({
        mutationId,
        type,
        payload,
        status: 'pending',
        createdAt: now,
        error: null
      });
    }
  );

  if (typeof navigator !== 'undefined' && navigator.onLine) {
    syncNow().catch(() => {});
  }
}

export async function syncNow() {
  if (syncInFlight) return { skipped: true };
  if (typeof navigator !== 'undefined' && !navigator.onLine) return { offline: true };

  const token = await getMeta('authToken');
  const currentUser = await getMeta('currentUser');
  if (!token || !currentUser) return { unauthenticated: true };

  syncInFlight = true;
  try {
    const pending = await db.sync_queue.where('status').equals('pending').sortBy('seq');
    const isOfficer = currentUser.role === 'adhyaksha' || currentUser.role === 'sachiv';

    if (pending.length > 0 && isOfficer) {
      const pushRes = await apiRequest('/sync/push', {
        method: 'POST',
        token,
        body: {
          mutations: pending.map((item) => ({
            mutationId: item.mutationId,
            type: item.type,
            payload: item.payload
          }))
        }
      });

      const resultMap = new Map((pushRes.results || []).map((r) => [r.mutationId, r]));
      await db.transaction('rw', db.sync_queue, async () => {
        for (const item of pending) {
          const res = resultMap.get(item.mutationId);
          if (!res) continue;
          if (res.status === 'applied' || res.status === 'duplicate') {
            await db.sync_queue.delete(item.seq);
          } else if (res.status === 'error') {
            await db.sync_queue.update(item.seq, { status: 'error', error: res.error || 'Sync failed' });
          }
        }
      });

      if (pushRes.snapshot) {
        await applySnapshotToDexie(pushRes.snapshot);
      }
    } else {
      const lastSyncAt = await getMeta('lastSyncAt');
      const query = lastSyncAt ? `?since=${encodeURIComponent(lastSyncAt)}` : '';
      const snapshot = await apiRequest(`/sync/pull${query}`, { token });
      await applySnapshotToDexie(snapshot);
    }

    return { ok: true };
  } finally {
    syncInFlight = false;
  }
}
