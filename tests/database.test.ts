import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it, expect, afterEach } from 'vitest';
import { openDatabase } from '../server/db/database.js';
import { createAnonymousStudent } from '../server/middleware/session.js';

const tempDirs: string[] = [];

function createTempDbPath(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'messgap-db-'));
  tempDirs.push(dir);
  return path.join(dir, 'mess-gap.sqlite');
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('SQLite Database Initialization & Persistence', () => {
  it('applies migrations without creating a fake restaurant catalog', () => {
    const db = openDatabase(createTempDbPath());
    const fk = db.pragma('foreign_keys', { simple: true });
    expect(fk).toBe(1);

    const legacyCatalog = db
      .prepare("SELECT COUNT(*) as c FROM sqlite_master WHERE type = 'table' AND name = 'demo_restaurants'")
      .get() as { c: number };
    expect(legacyCatalog.c).toBe(0);

    const migrations = db.prepare('SELECT COUNT(*) as c FROM schema_migrations').get() as {
      c: number;
    };
    expect(migrations.c).toBe(4);
    db.close();
  });

  it('persists student data across database restarts without seeding sample meals', () => {
    const dbPath = createTempDbPath();
    const db1 = openDatabase(dbPath);
    let studentId: string;
    try {
      studentId = createAnonymousStudent(db1);
      const menus = db1
        .prepare('SELECT COUNT(*) as c FROM mess_menus WHERE student_id = ?')
        .get(studentId) as { c: number };
      expect(menus.c).toBe(0);
    } finally {
      db1.close();
    }

    const db2 = openDatabase(dbPath);
    try {
      const row = db2
        .prepare('SELECT id, name FROM student_profiles WHERE id = ?')
        .get(studentId!) as { id: string; name: string } | undefined;

      expect(row).toBeDefined();
      expect(row?.id).toBe(studentId);
      expect(row?.name).toBe('Student');
    } finally {
      db2.close();
    }
  });

  it('cascades deletion of student-authored menus and preferences', () => {
    const db = openDatabase(createTempDbPath());
    const studentId = createAnonymousStudent(db);
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO mess_menus
        (id, student_id, day_of_week, meal_type, title, timing_label, created_at, updated_at)
       VALUES (?, ?, 'Monday', 'Dinner', 'My menu', '7 PM', ?, ?)`
    ).run('menu-student-authored', studentId, now, now);

    const beforeMenus = db
      .prepare('SELECT COUNT(*) as c FROM mess_menus WHERE student_id = ?')
      .get(studentId) as { c: number };
    expect(beforeMenus.c).toBe(1);

    db.prepare('DELETE FROM student_profiles WHERE id = ?').run(studentId);

    const afterMenus = db
      .prepare('SELECT COUNT(*) as c FROM mess_menus WHERE student_id = ?')
      .get(studentId) as { c: number };
    expect(afterMenus.c).toBe(0);
    db.close();
  });
});
