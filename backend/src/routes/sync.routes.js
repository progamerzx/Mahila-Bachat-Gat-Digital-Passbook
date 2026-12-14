import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { requireAuth, requireOfficer } from '../middleware/auth.js';
import { applyMutation, getGroupSnapshot } from '../db/repository.js';

const router = Router();

router.get('/pull', requireAuth, async (req, res) => {
  try {
    const since = req.query.since ? String(req.query.since) : null;
    const snapshot = await getGroupSnapshot(req.user.groupId, since);
    return res.json(snapshot);
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to pull group data' });
  }
});

router.post('/push', requireAuth, requireOfficer, async (req, res) => {
  try {
    const { mutations } = req.body;
    if (!Array.isArray(mutations)) {
      return res.status(400).json({ error: 'mutations array is required' });
    }

    const results = [];
    for (const item of mutations) {
      const { mutationId, type, payload } = item || {};
      if (!mutationId || !type || !payload) {
        results.push({ mutationId, status: 'error', error: 'Invalid mutation item' });
        continue;
      }

      try {
        let defaultPinHash = null;
        if (type === 'ADD_MEMBER') {
          const pin = /^\d{4}$/.test(String(payload.pin || '')) ? String(payload.pin) : '1234';
          defaultPinHash = await bcrypt.hash(pin, 10);
        }

        const applied = await applyMutation({
          groupId: req.user.groupId,
          actorId: req.user.sub,
          mutationId,
          type,
          payload,
          defaultPinHash
        });
        results.push(applied);
      } catch (err) {
        results.push({ mutationId, status: 'error', error: err.message });
      }
    }

    const snapshot = await getGroupSnapshot(req.user.groupId);
    return res.json({ results, snapshot });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to push mutations' });
  }
});

export default router;
