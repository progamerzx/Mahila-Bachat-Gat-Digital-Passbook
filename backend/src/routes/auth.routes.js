import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { requireAuth, requireOfficer, signAuthToken } from '../middleware/auth.js';
import {
  createGroupWithAdhyaksha,
  findGroupById,
  findMemberById,
  findMemberByPhone,
  updateMemberPin
} from '../db/repository.js';
import { sanitizeMember } from '../db/pool.js';

const router = Router();
const PIN_REGEX = /^\d{4}$/;

router.post('/register-group', async (req, res) => {
  try {
    const { groupName, village, monthlySavingAmount, defaultInterestRate, adhyakshaName, phone, pin } = req.body;
    if (!groupName || !adhyakshaName || !phone || !PIN_REGEX.test(String(pin || ''))) {
      return res.status(400).json({ error: 'Group name, Adhyaksha name, valid phone, and 4-digit PIN are required' });
    }

    const pinHash = await bcrypt.hash(String(pin), 10);
    const { group, member } = await createGroupWithAdhyaksha({
      groupName,
      village,
      monthlySavingAmount,
      defaultInterestRate,
      adhyakshaName,
      phone,
      pinHash
    });

    const token = signAuthToken(member);
    return res.status(201).json({ token, member: sanitizeMember(member), group });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Phone number is already registered' });
    }
    return res.status(500).json({ error: err.message || 'Failed to register group' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { phone, pin } = req.body;
    if (!phone || !PIN_REGEX.test(String(pin || ''))) {
      return res.status(400).json({ error: 'Phone number and 4-digit PIN are required' });
    }

    const member = await findMemberByPhone(phone);
    if (!member) {
      return res.status(401).json({ error: 'Invalid phone number or PIN' });
    }

    const valid = await bcrypt.compare(String(pin), member.pin_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid phone number or PIN' });
    }

    const group = await findGroupById(member.group_id);
    const token = signAuthToken(member);
    return res.json({ token, member: sanitizeMember(member), group });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Login failed' });
  }
});

router.post('/change-pin', requireAuth, async (req, res) => {
  try {
    const { currentPin, newPin } = req.body;
    if (!PIN_REGEX.test(String(newPin || ''))) {
      return res.status(400).json({ error: 'New PIN must be 4 digits' });
    }

    const member = await findMemberById(req.user.sub);
    if (!member) {
      return res.status(404).json({ error: 'Member not found' });
    }

    const valid = await bcrypt.compare(String(currentPin || ''), member.pin_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Current PIN is incorrect' });
    }

    const pinHash = await bcrypt.hash(String(newPin), 10);
    await updateMemberPin(member.id, pinHash);
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to change PIN' });
  }
});

router.post('/reset-member-pin', requireAuth, requireOfficer, async (req, res) => {
  try {
    const { memberId, newPin } = req.body;
    if (!memberId || !PIN_REGEX.test(String(newPin || ''))) {
      return res.status(400).json({ error: 'Member ID and 4-digit PIN are required' });
    }
    const target = await findMemberById(memberId);
    if (!target || target.group_id !== req.user.groupId) {
      return res.status(404).json({ error: 'Member not found in your group' });
    }
    const pinHash = await bcrypt.hash(String(newPin), 10);
    await updateMemberPin(memberId, pinHash);
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to reset PIN' });
  }
});

export default router;
