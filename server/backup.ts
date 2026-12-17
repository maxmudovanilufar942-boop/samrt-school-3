import fs from 'fs';
import path from 'path';
import type { BackupSnapshotMeta, ClassroomStoreState } from '../src/types.ts';

const BACKUP_NAME_RE = /^backup-\d{4}-\d{2}-\d{2}(?:-[a-z0-9-]+)?\.json$/i;
const MAX_BACKUPS_RETAINED = 14;

export function ensureBackupDir(dataDir: string): string {
  const backupDir = path.resolve(dataDir, 'backups');
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }
  return backupDir;
}

export function createBackupSnapshot(
  dataDir: string,
  db: ClassroomStoreState,
  tag?: string
): BackupSnapshotMeta {
  const backupDir = ensureBackupDir(dataDir);
  const datePart = new Date().toISOString().slice(0, 10);
  const cleanTag = tag
    ? '-' +
      tag
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 24)
    : '';
  const filename = `backup-${datePart}${cleanTag}.json`;
  const targetPath = path.resolve(backupDir, filename);
  if (!targetPath.startsWith(backupDir + path.sep)) {
    throw new Error('Invalid backup target path');
  }

  // Strip telegram bot token from backups defensively
  const sanitizedSnapshot: ClassroomStoreState = {
    ...db,
    telegramConfig: {
      ...db.telegramConfig,
      botToken: '',
    },
  };

  const payload = JSON.stringify(sanitizedSnapshot, null, 2);
  const tmpPath = path.resolve(backupDir, `.tmp-${process.pid}-${Date.now()}.json`);
  fs.writeFileSync(tmpPath, payload, 'utf-8');
  fs.renameSync(tmpPath, targetPath);

  pruneOldBackups(backupDir);

  const stat = fs.statSync(targetPath);
  return {
    filename,
    createdAt: stat.mtime.toISOString(),
    sizeBytes: stat.size,
    studentsCount: Array.isArray(db.students) ? db.students.length : 0,
    gradesCount: Array.isArray(db.grades) ? db.grades.length : 0,
  };
}

export function ensureDailyBackupIfNeeded(
  dataDir: string,
  db: ClassroomStoreState
): BackupSnapshotMeta | null {
  const backupDir = ensureBackupDir(dataDir);
  const datePart = new Date().toISOString().slice(0, 10);
  const dailyFile = `backup-${datePart}.json`;
  const fullPath = path.resolve(backupDir, dailyFile);
  if (fs.existsSync(fullPath)) {
    return null;
  }
  return createBackupSnapshot(dataDir, db);
}

function pruneOldBackups(backupDir: string): void {
  try {
    const entries = fs
      .readdirSync(backupDir)
      .filter((name) => BACKUP_NAME_RE.test(name))
      .map((name) => {
        const full = path.resolve(backupDir, name);
        return { name, full, mtime: fs.statSync(full).mtimeMs };
      })
      .sort((a, b) => b.mtime - a.mtime);

    if (entries.length > MAX_BACKUPS_RETAINED) {
      for (const old of entries.slice(MAX_BACKUPS_RETAINED)) {
        try {
          fs.unlinkSync(old.full);
        } catch {
          // ignore cleanup failure
        }
      }
    }
  } catch {
    // ignore
  }
}

export function listBackupSnapshots(dataDir: string): BackupSnapshotMeta[] {
  const backupDir = ensureBackupDir(dataDir);
  const files = fs
    .readdirSync(backupDir)
    .filter((name) => BACKUP_NAME_RE.test(name));

  const metas: BackupSnapshotMeta[] = [];
  for (const filename of files) {
    const fullPath = path.resolve(backupDir, filename);
    if (!fullPath.startsWith(backupDir + path.sep)) continue;
    try {
      const stat = fs.statSync(fullPath);
      const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf-8')) as Partial<ClassroomStoreState>;
      metas.push({
        filename,
        createdAt: stat.mtime.toISOString(),
        sizeBytes: stat.size,
        studentsCount: Array.isArray(parsed.students) ? parsed.students.length : 0,
        gradesCount: Array.isArray(parsed.grades) ? parsed.grades.length : 0,
      });
    } catch {
      // skip corrupted snapshot
    }
  }
  return metas.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function resolveBackupFile(dataDir: string, filename: string): string | null {
  if (!BACKUP_NAME_RE.test(filename)) return null;
  const backupDir = ensureBackupDir(dataDir);
  const resolved = path.resolve(backupDir, filename);
  if (!resolved.startsWith(backupDir + path.sep)) return null;
  if (!fs.existsSync(resolved)) return null;
  return resolved;
}
