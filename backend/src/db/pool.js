import fs from 'node:fs';
import pg from 'pg';
import { config } from '../config/env.js';

const { Pool } = pg;

export const isPostgresMode = Boolean(config.databaseUrl);

export const pool = isPostgresMode
  ? new Pool({
      connectionString: config.databaseUrl,
      ssl: config.databaseUrl.includes('supabase') ? { rejectUnauthorized: false } : undefined
    })
  : null;

export const memoryDb = isPostgresMode
  ? null
  : {
      groups: [],
      members: [],
      savings: [],
      loans: [],
      emi_payments: [],
      fines: [],
      meeting_notes: [],
      sync_log: []
    };

export async function ensureSchema() {
  if (!isPostgresMode || !pool) return;
  const schemaSql = fs.readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');
  await pool.query(schemaSql);
  console.log('PostgreSQL schema verified (tables ready, no seed data added).');
}

export function sanitizeMember(member) {
  if (!member) return null;
  const { pin_hash: _pinHash, ...safe } = member;
  return safe;
}
