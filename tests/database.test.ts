import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it, expect, afterEach } from 'vitest';
import { openDatabase } from '../server/db/database.js';
import { seedDemoCatalog } from '../server/db/seed.js';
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
  it('initializes schema migrations, foreign keys, and demo catalog idempotently', () => {
    const dbPath = createTempDbPath();
    const db = openDatabase(dbPath);
    seedDemoCatalog(db);
    seedDemoCatalog(db); // idempotent second call

    const fk = db.pragma('foreign_keys', { simple: true });
    expect(fk).toBe(1);

    const restCount = db.prepare('SELECT COUNT(*) as c FROM demo_restaurants').get() as {
      c: number;
    };
    expect(restCount.c).toBe(5);

    const migrations = db.prepare('SELECT COUNT(*) as c FROM schema_migrations').get() as {
      c: number;
    };
    expect(migrations.c).toBe(1);

    db.close();
  });

  it('persists student data across database restarts without resetting', () => {
    const dbPath = createTempDbPath();
    const db1 = openDatabase(dbPath);
    const studentId = createAnonymousStudent(db1);
    db1.close();

    const db2 = openDatabase(dbPath);
    const row = db2
      .prepare('SELECT id, name FROM student_profiles WHERE id = ?')
      .get(studentId) as { id: string; name: string } | undefined;

    expect(row).toBeDefined();
    expect(row?.id).toBe(studentId);
    db2.close();
  });

  it('cascades deletion of student profile to menus and preferences', () => {
    const dbPath = createTempDbPath();
    const db = openDatabase(dbPath);
    const studentId = createAnonymousStudent(db);

    const beforeMenus = db
      .prepare('SELECT COUNT(*) as c FROM mess_menus WHERE student_id = ?')
      .get(studentId) as { c: number };
    expect(beforeMenus.c).toBeGreaterThan(0);

    db.prepare('DELETE FROM student_profiles WHERE id = ?').run(studentId);

    const afterMenus = db
      .prepare('SELECT COUNT(*) as c FROM mess_menus WHERE student_id = ?')
      .get(studentId) as { c: number };
    expect(afterMenus.c).toBe(0);
    db.close();
  });
});
