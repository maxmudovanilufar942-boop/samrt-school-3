import crypto from 'crypto';
import rateLimit from 'express-rate-limit';
import { hashPassword as legacyHashPassword } from '../src/utils/hash.ts';
import type { AuditLogEntry, ClassroomStoreState, UserRole } from '../src/types.ts';

const SCRYPT_PREFIX = 'scrypt$';

export function hashPasswordScrypt(raw: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(raw, salt, 64).toString('hex');
  return `${SCRYPT_PREFIX}${salt}$${derived}`;
}

export function needsPasswordRehash(storedHash: string | undefined | null): boolean {
  if (!storedHash) return true;
  return !storedHash.startsWith(SCRYPT_PREFIX);
}

export function verifyPasswordFlexible(raw: string, storedHash: string | undefined | null): boolean {
  if (!raw || !storedHash) return false;
  if (storedHash.startsWith(SCRYPT_PREFIX)) {
    const parts = storedHash.split('$');
    if (parts.length !== 3) return false;
    const [, salt, expectedHex] = parts;
    if (!salt || !expectedHex) return false;
    try {
      const derived = crypto.scryptSync(raw, salt, 64);
      const expectedBuf = Buffer.from(expectedHex, 'hex');
      if (derived.length !== expectedBuf.length) return false;
      return crypto.timingSafeEqual(derived, expectedBuf);
    } catch {
      return false;
    }
  }

  // Legacy h256_ verification for transparent first-login migration
  const computedLegacy = legacyHashPassword(raw);
  const a = Buffer.from(computedLegacy, 'utf-8');
  const b = Buffer.from(storedHash, 'utf-8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function generateTemporaryPassword(length = 12): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#';
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

export function createLoginRateLimiter() {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error:
        'Juda ko‘p muvaffaqiyatsiz kirish urinishi. Xavfsizlik uchun 15 daqiqadan keyin qayta urinib ko‘ring.',
    },
  });
}

export function appendAuditLog(
  db: ClassroomStoreState,
  entry: {
    actorUserId: string;
    actorName: string;
    actorRole: UserRole;
    action: string;
    targetType: string;
    targetId: string;
    details: string;
    ip?: string;
  }
): AuditLogEntry[] {
  const now = new Date();
  const createdAt = `${now.toISOString().slice(0, 10)} ${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
  const item: AuditLogEntry = {
    id: `aud-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`,
    actorUserId: entry.actorUserId,
    actorName: entry.actorName,
    actorRole: entry.actorRole,
    action: entry.action,
    targetType: entry.targetType,
    targetId: entry.targetId,
    details: entry.details.slice(0, 500),
    createdAt,
    ...(entry.ip ? { ip: entry.ip.slice(0, 64) } : {}),
  };
  const prev = Array.isArray(db.auditLogs) ? db.auditLogs : [];
  return [item, ...prev].slice(0, 500);
}
