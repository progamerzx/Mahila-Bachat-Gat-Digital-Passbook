import bcrypt from 'bcryptjs';

export function createSeedData() {
  const groupId = '11111111-1111-4111-8111-111111111111';
  const adhyakshaId = '22222222-2222-4222-8222-222222222201';
  const sachivId = '22222222-2222-4222-8222-222222222202';
  const member1Id = '22222222-2222-4222-8222-222222222203';
  const member2Id = '22222222-2222-4222-8222-222222222204';
  const member3Id = '22222222-2222-4222-8222-222222222205';

  const defaultPinHash = bcrypt.hashSync('1234', 10);
  const now = new Date('2026-12-01T10:00:00.000Z').toISOString();

  const groups = [
    {
      id: groupId,
      name: 'सावित्रीबाई फुले महिला बचत गट',
      village: 'शिरूर, पुणे',
      monthly_saving_amount: 500,
      default_interest_rate: 2,
      created_at: now
    }
  ];

  const members = [
    {
      id: adhyakshaId,
      group_id: groupId,
      name: 'सुनीता पाटील',
      phone: '9876543210',
      role: 'adhyaksha',
      pin_hash: defaultPinHash,
      is_active: true,
      created_at: now,
      updated_at: now
    },
    {
      id: sachivId,
      group_id: groupId,
      name: 'मंगल जाधव',
      phone: '9876543211',
      role: 'sachiv',
      pin_hash: defaultPinHash,
      is_active: true,
      created_at: now,
      updated_at: now
    },
    {
      id: member1Id,
      group_id: groupId,
      name: 'कविता शिंदे',
      phone: '9876543212',
      role: 'member',
      pin_hash: defaultPinHash,
      is_active: true,
      created_at: now,
      updated_at: now
    },
    {
      id: member2Id,
      group_id: groupId,
      name: 'अनिता मोरे',
      phone: '9876543213',
      role: 'member',
      pin_hash: defaultPinHash,
      is_active: true,
      created_at: now,
      updated_at: now
    },
    {
      id: member3Id,
      group_id: groupId,
      name: 'प्रिया देशमुख',
      phone: '9876543214',
      role: 'member',
      pin_hash: defaultPinHash,
      is_active: true,
      created_at: now,
      updated_at: now
    }
  ];

  const savings = [
    { id: '33333333-3333-4333-8333-333333333301', group_id: groupId, member_id: adhyakshaId, amount: 500, month_year: '2026-10', payment_mode: 'cash', recorded_by: adhyakshaId, recorded_at: '2026-10-05T10:00:00.000Z', updated_at: '2026-10-05T10:00:00.000Z' },
    { id: '33333333-3333-4333-8333-333333333302', group_id: groupId, member_id: sachivId, amount: 500, month_year: '2026-10', payment_mode: 'cash', recorded_by: adhyakshaId, recorded_at: '2026-10-05T10:00:00.000Z', updated_at: '2026-10-05T10:00:00.000Z' },
    { id: '33333333-3333-4333-8333-333333333303', group_id: groupId, member_id: member1Id, amount: 500, month_year: '2026-10', payment_mode: 'upi', recorded_by: adhyakshaId, recorded_at: '2026-10-05T10:00:00.000Z', updated_at: '2026-10-05T10:00:00.000Z' },
    { id: '33333333-3333-4333-8333-333333333304', group_id: groupId, member_id: member2Id, amount: 500, month_year: '2026-10', payment_mode: 'cash', recorded_by: adhyakshaId, recorded_at: '2026-10-05T10:00:00.000Z', updated_at: '2026-10-05T10:00:00.000Z' },
    { id: '33333333-3333-4333-8333-333333333305', group_id: groupId, member_id: member3Id, amount: 500, month_year: '2026-10', payment_mode: 'cash', recorded_by: adhyakshaId, recorded_at: '2026-10-05T10:00:00.000Z', updated_at: '2026-10-05T10:00:00.000Z' },
    { id: '33333333-3333-4333-8333-333333333306', group_id: groupId, member_id: adhyakshaId, amount: 500, month_year: '2026-11', payment_mode: 'cash', recorded_by: adhyakshaId, recorded_at: '2026-11-05T10:00:00.000Z', updated_at: '2026-11-05T10:00:00.000Z' },
    { id: '33333333-3333-4333-8333-333333333307', group_id: groupId, member_id: sachivId, amount: 500, month_year: '2026-11', payment_mode: 'cash', recorded_by: adhyakshaId, recorded_at: '2026-11-05T10:00:00.000Z', updated_at: '2026-11-05T10:00:00.000Z' },
    { id: '33333333-3333-4333-8333-333333333308', group_id: groupId, member_id: member1Id, amount: 500, month_year: '2026-11', payment_mode: 'upi', recorded_by: adhyakshaId, recorded_at: '2026-11-05T10:00:00.000Z', updated_at: '2026-11-05T10:00:00.000Z' },
    { id: '33333333-3333-4333-8333-333333333309', group_id: groupId, member_id: member2Id, amount: 500, month_year: '2026-11', payment_mode: 'cash', recorded_by: adhyakshaId, recorded_at: '2026-11-05T10:00:00.000Z', updated_at: '2026-11-05T10:00:00.000Z' },
    { id: '33333333-3333-4333-8333-333333333310', group_id: groupId, member_id: member3Id, amount: 500, month_year: '2026-11', payment_mode: 'cash', recorded_by: adhyakshaId, recorded_at: '2026-11-05T10:00:00.000Z', updated_at: '2026-11-05T10:00:00.000Z' }
  ];

  // Active loan for member1Id: Principal 3000, 2% flat monthly, 6 months -> monthly interest 60, total payable 3360
  const loanId = '44444444-4444-4444-8444-444444444401';
  const loans = [
    {
      id: loanId,
      group_id: groupId,
      member_id: member1Id,
      principal_amount: 3000,
      monthly_interest_rate: 2,
      tenure_months: 6,
      monthly_interest_amount: 60,
      total_payable: 3360,
      amount_paid: 560,
      status: 'active',
      purpose: 'शिलाई मशीन खरेदी',
      disbursed_at: '2026-11-05T10:30:00.000Z',
      recorded_by: adhyakshaId,
      updated_at: '2026-12-01T10:00:00.000Z'
    }
  ];

  const emi_payments = [
    {
      id: '55555555-5555-4555-8555-555555555501',
      group_id: groupId,
      loan_id: loanId,
      member_id: member1Id,
      principal_component: 500,
      interest_component: 60,
      total_amount: 560,
      payment_mode: 'cash',
      paid_at: '2026-12-01T10:00:00.000Z',
      recorded_by: adhyakshaId,
      updated_at: '2026-12-01T10:00:00.000Z'
    }
  ];

  const fines = [
    {
      id: '66666666-6666-4666-8666-666666666601',
      group_id: groupId,
      member_id: member2Id,
      amount: 50,
      reason: 'उशिरा मासिक बचत (Late Saving)',
      payment_mode: 'cash',
      recorded_by: adhyakshaId,
      recorded_at: '2026-11-10T10:00:00.000Z',
      updated_at: '2026-11-10T10:00:00.000Z'
    }
  ];

  const meeting_notes = [
    {
      id: '77777777-7777-4777-8777-777777777701',
      group_id: groupId,
      meeting_date: '2026-12-05',
      title: 'डिसेंबर मासिक सभा व कर्ज वाटप',
      notes: 'सर्व सदस्यांनी मासिक बचत ₹500 वेळेवर जमा करण्याचे ठरले. पुढील महिन्यात नवीन बचत खाते बँकेत जोडण्याबाबत चर्चा झाली.',
      attendees_count: 5,
      next_meeting_date: '2027-01-05',
      recorded_by: adhyakshaId,
      created_at: '2026-12-05T11:00:00.000Z',
      updated_at: '2026-12-05T11:00:00.000Z'
    }
  ];

  return {
    groups,
    members,
    savings,
    loans,
    emi_payments,
    fines,
    meeting_notes,
    sync_log: []
  };
}
