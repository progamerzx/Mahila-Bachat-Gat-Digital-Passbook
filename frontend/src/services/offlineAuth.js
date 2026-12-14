import { db } from '../db/dexie.js';

function bufferToHex(buffer) {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function hashPinWithSalt(pin, salt) {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${salt}:${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bufferToHex(digest);
}

export function normalizePhone(phone) {
  return String(phone || '').replace(/\D/g, '').slice(-10);
}

export async function saveOfflineCredential({ phone, pin, token, member, group }) {
  const cleanPhone = normalizePhone(phone);
  const saltBytes = crypto.getRandomValues(new Uint8Array(16));
  const salt = bufferToHex(saltBytes.buffer);
  const pinHash = await hashPinWithSalt(String(pin), salt);

  await db.offline_credentials.put({
    phone: cleanPhone,
    salt,
    pinHash,
    token,
    member,
    group,
    updatedAt: new Date().toISOString()
  });
}

export async function verifyOfflineCredential(phone, pin) {
  const cleanPhone = normalizePhone(phone);
  const record = await db.offline_credentials.get(cleanPhone);
  if (!record) return null;

  const computed = await hashPinWithSalt(String(pin), record.salt);
  if (computed !== record.pinHash) return null;

  return {
    token: record.token,
    member: record.member,
    group: record.group
  };
}
