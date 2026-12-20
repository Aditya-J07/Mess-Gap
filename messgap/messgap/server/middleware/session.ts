import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type Database from 'better-sqlite3';
import type { AppConfig } from '../config.js';
import { seedDefaultMessMenusForStudent } from '../db/seed.js';

export const SESSION_COOKIE_NAME = 'mg_demo_session';
const SESSION_TTL_DAYS = 30;

export interface AuthenticatedRequest extends Request {
  studentId?: string;
  sessionId?: string;
}

export function hashSessionToken(token: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(token).digest('hex');
}

export function createSessionForStudent(
  db: Database.Database,
  config: AppConfig,
  studentId: string
): { rawToken: string; sessionId: string; expiresAt: string } {
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashSessionToken(rawToken, config.sessionSecret);
  const sessionId = `sess-${crypto.randomUUID()}`;
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000
  ).toISOString();

  db.prepare(
    `INSERT INTO sessions (id, student_id, token_hash, expires_at, created_at, last_seen_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(sessionId, studentId, tokenHash, expiresAt, now.toISOString(), now.toISOString());

  return { rawToken, sessionId, expiresAt };
}

export function setSessionCookie(
  res: Response,
  rawToken: string,
  config: AppConfig
): void {
  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.nodeEnv === 'production',
    maxAge: SESSION_TTL_DAYS * 24 * 60 * 60 * 1000,
    path: '/'
  });
}

export function clearSessionCookie(res: Response, config: AppConfig): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.nodeEnv === 'production',
    path: '/'
  });
}

export function createAnonymousStudent(db: Database.Database): string {
  const studentId = `stu-${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO student_profiles (
        id, name, college, hostel_type, location, default_budget_inr,
        dietary_preference, is_demo_profile, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
    ).run(
      studentId,
      'Campus Student',
      'Demo Institute of Technology',
      'Hostel',
      'Knowledge Park, Greater Noida',
      150,
      'Veg',
      now,
      now
    );

    db.prepare(
      `INSERT INTO food_preferences (
        id, student_id, cuisines_json, spice_level, avoid_ingredients_json,
        preferred_meal_times_json, updated_at
      ) VALUES (?, ?, ?, 'Medium', '[]', ?, ?)`
    ).run(
      `pref-${crypto.randomUUID()}`,
      studentId,
      JSON.stringify(['North Indian', 'South Indian']),
      JSON.stringify(['Dinner', 'Lunch']),
      now
    );

    db.prepare(
      `INSERT INTO feedback_and_consent (
        id, student_id, analytics_consent, feedback_consent, meal_rating, private_note, created_at, updated_at
      ) VALUES (?, ?, 0, 0, NULL, '', ?, ?)`
    ).run(`cons-${crypto.randomUUID()}`, studentId, now, now);

    seedDefaultMessMenusForStudent(db, studentId);
  });

  tx();
  return studentId;
}

export function attachSessionMiddleware(db: Database.Database, config: AppConfig) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
    if (typeof rawToken === 'string' && rawToken.length > 0) {
      const tokenHash = hashSessionToken(rawToken, config.sessionSecret);
      const row = db
        .prepare(
          `SELECT id, student_id, expires_at FROM sessions WHERE token_hash = ?`
        )
        .get(tokenHash) as
        | { id: string; student_id: string; expires_at: string }
        | undefined;

      if (row && new Date(row.expires_at).getTime() > Date.now()) {
        req.studentId = row.student_id;
        req.sessionId = row.id;
        db.prepare('UPDATE sessions SET last_seen_at = ? WHERE id = ?').run(
          new Date().toISOString(),
          row.id
        );
      }
    }
    next();
  };
}

export function requireSession(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.studentId) {
    res.status(401).json({
      error: 'UNAUTHORIZED',
      message: 'Active student session is required. Bootstrap a session first.'
    });
    return;
  }
  next();
}
