import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { requireAuth, requireOfficer } from '../middleware/auth.js';
import { applyMutation, getGroupSnapshot } from '../db/repository.js';

const router = Router();

router.get('/snapshot', requireAuth, async (req, res) => {
  try {
    const snapshot = await getGroupSnapshot(req.user.groupId);
    return res.json(snapshot);
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to load snapshot' });
  }
});

router.post('/members', requireAuth, requireOfficer, async (req, res) => {
  try {
    const { name, phone, role, pin } = req.body;
    if (!name || !phone) {
      return res.status(400).json({ error: 'Name and phone are required' });
    }
    const cleanPin = /^\d{4}$/.test(String(pin || '')) ? String(pin) : '1234';
    const pinHash = await bcrypt.hash(cleanPin, 10);
    const result = await applyMutation({
      groupId: req.user.groupId,
      actorId: req.user.sub,
      mutationId: uuidv4(),
      type: 'ADD_MEMBER',
      payload: { name, phone, role },
      defaultPinHash: pinHash
    });
    return res.status(201).json(result.data);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.post('/savings', requireAuth, requireOfficer, async (req, res) => {
  try {
    const { memberId, amount, monthYear, paymentMode } = req.body;
    if (!memberId || !amount || !monthYear) {
      return res.status(400).json({ error: 'memberId, amount, and monthYear are required' });
    }
    const result = await applyMutation({
      groupId: req.user.groupId,
      actorId: req.user.sub,
      mutationId: uuidv4(),
      type: 'RECORD_SAVING',
      payload: { memberId, amount, monthYear, paymentMode }
    });
    return res.status(201).json(result.data);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.post('/loans', requireAuth, requireOfficer, async (req, res) => {
  try {
    const { memberId, principalAmount, monthlyInterestRate, tenureMonths, purpose } = req.body;
    if (!memberId || !principalAmount || !tenureMonths) {
      return res.status(400).json({ error: 'memberId, principalAmount, and tenureMonths are required' });
    }
    const result = await applyMutation({
      groupId: req.user.groupId,
      actorId: req.user.sub,
      mutationId: uuidv4(),
      type: 'ALLOT_LOAN',
      payload: { memberId, principalAmount, monthlyInterestRate: monthlyInterestRate ?? 2, tenureMonths, purpose }
    });
    return res.status(201).json(result.data);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.post('/emis', requireAuth, requireOfficer, async (req, res) => {
  try {
    const { loanId, amount, paymentMode } = req.body;
    if (!loanId || !amount) {
      return res.status(400).json({ error: 'loanId and amount are required' });
    }
    const result = await applyMutation({
      groupId: req.user.groupId,
      actorId: req.user.sub,
      mutationId: uuidv4(),
      type: 'RECORD_EMI',
      payload: { loanId, amount, paymentMode }
    });
    return res.status(201).json(result.data);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.post('/fines', requireAuth, requireOfficer, async (req, res) => {
  try {
    const { memberId, amount, reason, paymentMode } = req.body;
    if (!memberId || !amount) {
      return res.status(400).json({ error: 'memberId and amount are required' });
    }
    const result = await applyMutation({
      groupId: req.user.groupId,
      actorId: req.user.sub,
      mutationId: uuidv4(),
      type: 'RECORD_FINE',
      payload: { memberId, amount, reason, paymentMode }
    });
    return res.status(201).json(result.data);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.post('/meeting-notes', requireAuth, requireOfficer, async (req, res) => {
  try {
    const { meetingDate, title, notes, attendeesCount, nextMeetingDate } = req.body;
    if (!title) {
      return res.status(400).json({ error: 'Meeting title is required' });
    }
    const result = await applyMutation({
      groupId: req.user.groupId,
      actorId: req.user.sub,
      mutationId: uuidv4(),
      type: 'ADD_MEETING_NOTE',
      payload: { meetingDate, title, notes, attendeesCount, nextMeetingDate }
    });
    return res.status(201).json(result.data);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

export default router;
