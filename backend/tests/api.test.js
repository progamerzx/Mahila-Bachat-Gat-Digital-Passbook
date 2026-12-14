import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { v4 as uuidv4 } from 'uuid';

// Ensure tests run against the deterministic in-memory store rather than a live .env DATABASE_URL
process.env.DATABASE_URL = '';
const { createApp } = await import('../src/index.js');
const { calculateFlatLoanSchedule, splitEmiPayment } = await import('../src/utils/loanMath.js');

function startTestServer() {
  const app = createApp();
  const server = http.createServer(app);
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

test('calculateFlatLoanSchedule computes flat monthly interest accurately', () => {
  const schedule = calculateFlatLoanSchedule(5000, 2, 10);
  assert.equal(schedule.monthlyInterestAmount, 100);
  assert.equal(schedule.totalInterest, 1000);
  assert.equal(schedule.totalPayable, 6000);
  assert.equal(schedule.monthlyEmi, 600);
});

test('splitEmiPayment splits interest and principal and closes loan when fully paid', () => {
  const loan = { total_payable: 1200, amount_paid: 600, monthly_interest_amount: 100 };
  const split = splitEmiPayment(loan, 600);
  assert.equal(split.interestComponent, 100);
  assert.equal(split.principalComponent, 500);
  assert.equal(split.newAmountPaid, 1200);
  assert.equal(split.isClosed, true);
});

test('API auth, RBAC, and idempotent offline sync', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    // 1. Register a fresh group + Adhyaksha on empty DB
    const regRes = await fetch(`${baseUrl}/api/auth/register-group`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        groupName: 'Test Bachat Gat',
        village: 'Test Village',
        monthlySavingAmount: 500,
        defaultInterestRate: 2,
        adhyakshaName: 'Sunita Patil',
        phone: '9876543210',
        pin: '1234'
      })
    });
    assert.equal(regRes.status, 201);
    const adhyakshaData = await regRes.json();
    assert.equal(adhyakshaData.member.role, 'adhyaksha');
    assert.ok(adhyakshaData.token);

    // 2. Adhyaksha adds a regular member, then that member logs in
    const addMemberRes = await fetch(`${baseUrl}/api/ledger/members`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adhyakshaData.token}`
      },
      body: JSON.stringify({ name: 'Kavita Shinde', phone: '9876543212', role: 'member', pin: '1234' })
    });
    assert.equal(addMemberRes.status, 201);

    const memberRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '9876543212', pin: '1234' })
    });
    assert.equal(memberRes.status, 200);
    const memberData = await memberRes.json();
    assert.equal(memberData.member.role, 'member');

    // 3. Regular member cannot push mutations
    const forbiddenRes = await fetch(`${baseUrl}/api/sync/push`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${memberData.token}`
      },
      body: JSON.stringify({ mutations: [] })
    });
    assert.equal(forbiddenRes.status, 403);

    // 4. Adhyaksha pushes an offline saving mutation twice (idempotency check)
    const mutationId = uuidv4();
    const savingId = uuidv4();
    const pushBody = {
      mutations: [
        {
          mutationId,
          type: 'RECORD_SAVING',
          payload: {
            id: savingId,
            memberId: memberData.member.id,
            amount: 500,
            monthYear: '2026-12',
            paymentMode: 'cash'
          }
        }
      ]
    };

    const firstPush = await fetch(`${baseUrl}/api/sync/push`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adhyakshaData.token}`
      },
      body: JSON.stringify(pushBody)
    });
    assert.equal(firstPush.status, 200);
    const firstJson = await firstPush.json();
    assert.equal(firstJson.results[0].status, 'applied');

    const secondPush = await fetch(`${baseUrl}/api/sync/push`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adhyakshaData.token}`
      },
      body: JSON.stringify(pushBody)
    });
    assert.equal(secondPush.status, 200);
    const secondJson = await secondPush.json();
    assert.equal(secondJson.results[0].status, 'duplicate');

    const matchingSavings = secondJson.snapshot.savings.filter((s) => s.id === savingId);
    assert.equal(matchingSavings.length, 1);

    // 5. Adhyaksha pushes a fine (dand) and a meeting note (Sabha Nond)
    const fineId = uuidv4();
    const noteId = uuidv4();
    const extraPush = await fetch(`${baseUrl}/api/sync/push`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adhyakshaData.token}`
      },
      body: JSON.stringify({
        mutations: [
          {
            mutationId: uuidv4(),
            type: 'RECORD_FINE',
            payload: {
              id: fineId,
              memberId: memberData.member.id,
              amount: 50,
              reason: 'Late payment',
              paymentMode: 'cash'
            }
          },
          {
            mutationId: uuidv4(),
            type: 'ADD_MEETING_NOTE',
            payload: {
              id: noteId,
              meetingDate: '2026-12-14',
              title: 'December Sabha',
              notes: 'All members attended',
              attendeesCount: 5
            }
          }
        ]
      })
    });
    assert.equal(extraPush.status, 200);
    const extraJson = await extraPush.json();
    assert.ok(extraJson.snapshot.fines.some((f) => f.id === fineId && f.amount === 50));
    assert.ok(extraJson.snapshot.meetingNotes.some((n) => n.id === noteId && n.title === 'December Sabha'));
  } finally {
    server.close();
  }
});
