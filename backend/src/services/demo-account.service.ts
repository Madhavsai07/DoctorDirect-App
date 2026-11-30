import type { SupabaseClient, User } from '@supabase/supabase-js';
import config from '../config/env';
import { pool } from '../db/pool';
import { getSupabaseAdminClient } from './supabase';

export interface DemoCredentials {
  email: string;
  password: string;
}

const DEMO_DOCTOR_PROFILE = {
  firstName: 'Demo',
  lastName: 'Doctor',
  phone: '9000000000',
  specializationName: 'General Medicine',
  licenseNumber: 'DEMO-DOC-0001',
  experienceYears: 8,
  consultationFee: 500,
  qualification: 'MBBS, MD (General Medicine)',
  bio: 'Demo doctor account for exploring DoctorDirect. Data in this account may be reset at any time.',
};

// Monday–Friday, 10:00–17:00, 30-minute slots. Only seeded when the account has no schedule yet.
const DEFAULT_WEEKDAYS = [1, 2, 3, 4, 5];

let provisioning: Promise<DemoCredentials> | null = null;

async function findAuthUserByEmail(admin: SupabaseClient, email: string): Promise<User | null> {
  const target = email.toLowerCase();
  for (let page = 1; page <= 50; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const match = data.users.find((user) => user.email?.toLowerCase() === target);
    if (match) return match;
    if (data.users.length < 200) return null;
  }
  return null;
}

/**
 * Ensures the demo auth identity exists with a confirmed email and the configured password.
 * The password is reset on every call so a visitor who changes it cannot lock others out.
 */
async function ensureAuthUser(credentials: DemoCredentials): Promise<string> {
  const admin = getSupabaseAdminClient();

  const linked = await pool.query<{ auth_user_id: string | null }>(
    'SELECT auth_user_id FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1',
    [credentials.email]
  );
  let authUserId = linked.rows[0]?.auth_user_id ?? null;

  if (authUserId) {
    const { error } = await admin.auth.admin.updateUserById(authUserId, {
      password: credentials.password,
      email_confirm: true,
    });
    if (!error) return authUserId;
    // The linked identity may have been deleted from Supabase; fall through and recreate it.
    authUserId = null;
  }

  const created = await admin.auth.admin.createUser({
    email: credentials.email,
    password: credentials.password,
    email_confirm: true,
  });
  if (created.data.user) return created.data.user.id;

  const existing = await findAuthUserByEmail(admin, credentials.email);
  if (!existing) throw created.error ?? new Error('Unable to create the demo account.');
  const { error } = await admin.auth.admin.updateUserById(existing.id, {
    password: credentials.password,
    email_confirm: true,
  });
  if (error) throw error;
  return existing.id;
}

/** Ensures an active, admin-approved doctor profile exists for the demo identity. */
async function ensureDoctorProfile(authUserId: string, email: string): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtext('doctordirect-demo-doctor'))");

    // Detach any stale application row that points at a different auth identity.
    await client.query(
      'UPDATE users SET auth_user_id = NULL WHERE auth_user_id = $1 AND LOWER(email) <> LOWER($2)',
      [authUserId, email]
    );

    const existingUser = await client.query<{ id: string; role: string }>(
      'SELECT id, role FROM users WHERE LOWER(email) = LOWER($1) FOR UPDATE',
      [email]
    );

    let userId: string;
    if (existingUser.rows[0]) {
      if (existingUser.rows[0].role !== 'doctor') {
        throw Object.assign(
          new Error('The configured demo email belongs to a non-doctor account.'),
          { status: 409 }
        );
      }
      userId = existingUser.rows[0].id;
      await client.query(
        'UPDATE users SET auth_user_id = $1, is_active = TRUE WHERE id = $2',
        [authUserId, userId]
      );
    } else {
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO users (auth_user_id, email, phone, role, first_name, last_name, is_active)
         VALUES ($1, $2, $3, 'doctor', $4, $5, TRUE)
         RETURNING id`,
        [authUserId, email, DEMO_DOCTOR_PROFILE.phone, DEMO_DOCTOR_PROFILE.firstName, DEMO_DOCTOR_PROFILE.lastName]
      );
      userId = inserted.rows[0].id;
    }

    // Record an active admin as the approver so the account looks like any approved doctor.
    const approver = await client.query<{ id: string }>(
      "SELECT id FROM users WHERE role = 'admin' AND is_active = TRUE ORDER BY created_at ASC LIMIT 1"
    );
    const approverId = approver.rows[0]?.id ?? null;

    const existingDoctor = await client.query<{ id: string }>(
      'SELECT id FROM doctors WHERE user_id = $1',
      [userId]
    );

    let doctorId: string;
    if (existingDoctor.rows[0]) {
      doctorId = existingDoctor.rows[0].id;
      await client.query(
        `UPDATE doctors
         SET verification_status = 'approved',
             verified_at = COALESCE(verified_at, NOW()),
             verified_by = COALESCE(verified_by, $2)
         WHERE id = $1`,
        [doctorId, approverId]
      );
    } else {
      const specialization = await client.query<{ id: string }>(
        `INSERT INTO specializations (name, description)
         VALUES ($1, 'Primary care and general consultations')
         ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
         RETURNING id`,
        [DEMO_DOCTOR_PROFILE.specializationName]
      );
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO doctors (
           user_id, specialization_id, license_number, experience_years, consultation_fee,
           qualification, bio, is_available, verification_status, verified_at, verified_by
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE, 'approved', NOW(), $8)
         RETURNING id`,
        [
          userId,
          specialization.rows[0].id,
          DEMO_DOCTOR_PROFILE.licenseNumber,
          DEMO_DOCTOR_PROFILE.experienceYears,
          DEMO_DOCTOR_PROFILE.consultationFee,
          DEMO_DOCTOR_PROFILE.qualification,
          DEMO_DOCTOR_PROFILE.bio,
          approverId,
        ]
      );
      doctorId = inserted.rows[0].id;

      for (const day of DEFAULT_WEEKDAYS) {
        await client.query(
          `INSERT INTO availability (doctor_id, day_of_week, start_time, end_time, slot_duration_minutes)
           VALUES ($1, $2, '10:00', '17:00', 30)`,
          [doctorId, day]
        );
      }
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Provisions (or repairs) the shared demo doctor account and returns its sign-in credentials.
 * The account is a real, approved doctor with access to every doctor feature.
 */
export async function provisionDemoDoctor(): Promise<DemoCredentials> {
  if (!config.demoDoctor.enabled) {
    throw Object.assign(new Error('The demo doctor account is disabled.'), { status: 404 });
  }

  provisioning ??= (async () => {
    const credentials: DemoCredentials = {
      email: config.demoDoctor.email,
      password: config.demoDoctor.password,
    };
    const authUserId = await ensureAuthUser(credentials);
    await ensureDoctorProfile(authUserId, credentials.email);
    return credentials;
  })();

  try {
    return await provisioning;
  } finally {
    provisioning = null;
  }
}
