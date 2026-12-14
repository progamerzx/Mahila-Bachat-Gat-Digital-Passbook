import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';

export const OFFICER_ROLES = new Set(['adhyaksha', 'sachiv']);

export function signAuthToken(member) {
  return jwt.sign(
    {
      sub: member.id,
      groupId: member.group_id,
      role: member.role,
      phone: member.phone
    },
    config.jwtSecret,
    { expiresIn: '30d' }
  );
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: 'Authentication token required' });
  }

  try {
    const payload = jwt.verify(token, config.jwtSecret);
    req.user = payload;
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

export function requireOfficer(req, res, next) {
  if (!req.user || !OFFICER_ROLES.has(req.user.role)) {
    return res.status(403).json({ error: 'Only Adhyaksha or Sachiv can perform this action' });
  }
  return next();
}
