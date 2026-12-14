import Dexie from 'dexie';

export const db = new Dexie('BachatGatPassbookDB');

db.version(2).stores({
  groups: 'id',
  members: 'id, group_id, phone, role',
  savings: 'id, group_id, member_id, month_year, recorded_at',
  loans: 'id, group_id, member_id, status, disbursed_at',
  emi_payments: 'id, group_id, loan_id, member_id, paid_at',
  fines: 'id, group_id, member_id, recorded_at',
  meeting_notes: 'id, group_id, meeting_date, created_at',
  sync_queue: '++seq, mutationId, type, status, createdAt',
  meta: 'key',
  offline_credentials: 'phone'
});

export async function getMeta(key, fallback = null) {
  const row = await db.meta.get(key);
  return row ? row.value : fallback;
}

export async function setMeta(key, value) {
  await db.meta.put({ key, value });
}

export async function clearGroupData() {
  await db.transaction(
    'rw',
    [db.groups, db.members, db.savings, db.loans, db.emi_payments, db.fines, db.meeting_notes, db.sync_queue],
    async () => {
      await db.groups.clear();
      await db.members.clear();
      await db.savings.clear();
      await db.loans.clear();
      await db.emi_payments.clear();
      await db.fines.clear();
      await db.meeting_notes.clear();
      await db.sync_queue.clear();
    }
  );
}
