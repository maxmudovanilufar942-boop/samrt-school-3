import 'dotenv/config';
import crypto from 'crypto';
import http from 'http';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import { GoogleGenAI, ImageTask, ThinkingLevel, Type } from '@google/genai';
import { INITIAL_STORE_STATE } from './src/data/seedData.ts';
import { adminAuth } from './src/lib/firebase-admin.ts';
import { getOrCreateUser } from './src/db/users.ts';
import {
  loadStoreFromPostgres,
  saveStoreToPostgres,
  type PersistedStoreState,
} from './src/db/storeRepo.ts';
import { ensureLibrarySeedBooks } from './server/librarySeedBooks.ts';
import { ensureSeedVideoLessons } from './server/videoSeedLessons.ts';
import {
  appendAuditLog,
  createLoginRateLimiter,
  generateTemporaryPassword,
  hashPasswordScrypt,
  needsPasswordRehash,
  verifyPasswordFlexible,
} from './server/security.ts';
import {
  createBackupSnapshot,
  ensureDailyBackupIfNeeded,
  listBackupSnapshots,
  resolveBackupFile,
} from './server/backup.ts';
import { generateStudentCertificatePdf } from './server/certificates.ts';
import {
  analyzeAtRiskStudentsWithGemini,
  answerScopedSchoolQuestionWithGemini,
  computeDeterministicAtRiskMetrics,
  draftEssayEvaluationWithGemini,
  explainConceptSimplyWithGemini,
  generatePersonalStudyPlanWithGemini,
  generateWeeklyParentReportWithGemini,
  runStudentTutorWithGemini,
} from './server/geminiInsights.ts';
import {
  buildReadableWeeklyParentDigest,
  computeStudentKnowledgeMap,
  detectEarlyWarningTriggers,
  getIsoWeekKey,
} from './src/utils/knowledgeMap.ts';
import {
  formatMonthLabelUz,
  generateMonthlyTestsFromBank,
  getCurrentMonthKey,
  getNextMonthKey,
} from './src/utils/monthlyTests.ts';
import {
  buildPerClassroomTelegramReports,
  buildSchoolSummaryTelegramReport,
  splitTelegramMessage,
} from './src/utils/telegramReports.ts';
import { validateBsbChsbSequence } from './src/utils/grading.ts';
import type {
  AssessmentType,
  AttendanceRecord,
  AttendanceStatus,
  ChatMessage,
  ClassroomStoreState,
  CurriculumPlanItem,
  ExamEvent,
  GradeRecord,
  GradingScale,
  LessonSlot,
  LessonSubstitution,
  LibraryBook,
  MoodCheckin,
  MoodScore,
  MonthlyTestConfig,
  ParentNotification,
  ParentTeacherMessage,
  PersonalStudyPlan,
  PracticeTest,
  PracticeTestQuestion,
  SchoolProfile,
  Student,
  StudentAchievement,
  TelegramBroadcastLog,
  TelegramConfig,
  TestAttempt,
  TestDifficulty,
  UserAccount,
  UserRole,
  VideoChapterMark,
  VideoLesson,
  VideoStudyNote,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const DATA_DIR = path.resolve(__dirname, 'data');
const LIBRARY_DIR = path.resolve(DATA_DIR, 'library-books');
const VIDEO_DIR = path.resolve(DATA_DIR, 'video-lessons');
const DB_FILE_PATH = path.resolve(DATA_DIR, 'sinfreja-db.json');

const SESSION_SECRET_FILE = path.resolve(DATA_DIR, '.session-secret');

function resolveSessionSecret(): string {
  const fromEnv = process.env.SESSION_SECRET?.trim();
  if (fromEnv) return fromEnv;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(SESSION_SECRET_FILE)) {
      const stored = fs.readFileSync(SESSION_SECRET_FILE, 'utf-8').trim();
      if (stored.length >= 32) return stored;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SESSION_SECRET_FILE, generated, { encoding: 'utf-8', mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

const SESSION_SECRET = resolveSessionSecret();
const TOKEN_TTL_MS = 8 * 60 * 60 * 1000;

interface AuthTokenPayload {
  userId: string;
  role: UserRole;
  fullName: string;
  linkedStudentId?: string;
  exp: number;
}

interface AuthenticatedRequest extends Request {
  authUser?: AuthTokenPayload;
}

let cachedSeedLibraryBooks: LibraryBook[] = [];
let cachedSeedVideoLessons: VideoLesson[] = [];

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(LIBRARY_DIR)) {
    fs.mkdirSync(LIBRARY_DIR, { recursive: true });
  }
  if (!fs.existsSync(VIDEO_DIR)) {
    fs.mkdirSync(VIDEO_DIR, { recursive: true });
  }
}

function backfillLessons(lessons: LessonSlot[] | undefined): LessonSlot[] {
  const base = Array.isArray(lessons) ? lessons : INITIAL_STORE_STATE.lessons;
  const seedById = new Map(INITIAL_STORE_STATE.lessons.map((l) => [l.id, l]));
  const seedBySlot = new Map(
    INITIAL_STORE_STATE.lessons.map((l) => [`${l.classroomId}:${l.day}:${l.period}`, l])
  );
  return base.map((l) => {
    const match = seedById.get(l.id) ?? seedBySlot.get(`${l.classroomId}:${l.day}:${l.period}`);
    if (!match) return l;
    return {
      ...l,
      topic: l.topic?.trim() ? l.topic : match.topic,
      textbookPage: l.textbookPage?.trim() ? l.textbookPage : match.textbookPage,
      dailyHomework: l.dailyHomework?.trim() ? l.dailyHomework : match.dailyHomework,
    };
  });
}

function migrateLegacyGradeRecord(g: GradeRecord): GradeRecord {
  const raw = g.assessmentType as string;
  if (raw === 'fb' || raw === 'bsb' || raw === 'chsb') {
    return g;
  }
  const normalized: AssessmentType =
    raw === 'nazorat' ? 'bsb' : raw === 'yakuniy' ? 'chsb' : 'fb';
  const pct = g.maxScore > 0 ? Math.max(0, Math.min(1, g.score / g.maxScore)) : 0.8;
  if (normalized === 'fb') {
    return {
      ...g,
      assessmentType: 'fb',
      score: Math.max(1, Math.min(10, Math.round(pct * 10))),
      maxScore: 10,
      quarter: g.quarter ?? 2,
    };
  }
  if (normalized === 'bsb') {
    return {
      ...g,
      assessmentType: 'bsb',
      score: Math.round(pct * 50),
      maxScore: 50,
      quarter: g.quarter ?? 2,
      bsbNumber: g.bsbNumber ?? 1,
    };
  }
  return {
    ...g,
    assessmentType: 'chsb',
    score: Math.round(pct * 40),
    maxScore: 40,
    quarter: g.quarter ?? 2,
  };
}

function getZonedDateTime(date = new Date(), timeZone = 'Asia/Tashkent'): {
  dateStr: string;
  timeStr: string;
  formatted: string;
  timeZone: string;
} {
  let safeZone = timeZone?.trim() || 'Asia/Tashkent';
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: safeZone }).format(date);
  } catch {
    safeZone = 'Asia/Tashkent';
  }
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: safeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(date);
    const getPart = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((p) => p.type === type)?.value ?? '';
    const year = getPart('year');
    const month = getPart('month');
    const day = getPart('day');
    const rawHour = getPart('hour');
    const hour = rawHour === '24' ? '00' : rawHour.padStart(2, '0');
    const minute = getPart('minute').padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;
    const timeStr = `${hour}:${minute}`;
    return {
      dateStr,
      timeStr,
      formatted: `${dateStr} ${timeStr}`,
      timeZone: safeZone,
    };
  } catch {
    const shifted = new Date(date.getTime() + 5 * 60 * 60 * 1000);
    const dateStr = shifted.toISOString().slice(0, 10);
    const timeStr = `${String(shifted.getUTCHours()).padStart(2, '0')}:${String(shifted.getUTCMinutes()).padStart(2, '0')}`;
    return {
      dateStr,
      timeStr,
      formatted: `${dateStr} ${timeStr}`,
      timeZone: 'Asia/Tashkent',
    };
  }
}

function sanitizeTelegramConfig(
  raw: Partial<TelegramConfig> | undefined,
  fallback: TelegramConfig
): TelegramConfig {
  const rawTime = typeof raw?.dispatchTime === 'string' ? raw.dispatchTime.trim() : '';
  const validTime = /^([01]\d|2[0-3]):([0-5]\d)$/.test(rawTime)
    ? rawTime
    : fallback.dispatchTime || '08:00';
  let safeZone =
    typeof raw?.timezone === 'string' && raw.timezone.trim()
      ? raw.timezone.trim().slice(0, 64)
      : fallback.timezone || 'Asia/Tashkent';
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: safeZone }).format(new Date());
  } catch {
    safeZone = 'Asia/Tashkent';
  }
  const rawGroupLink =
    typeof raw?.groupLink === 'string' && raw.groupLink.trim()
      ? raw.groupLink.trim().slice(0, 300)
      : fallback.groupLink || 'https://t.me/+wdDxU7Cz7rJlMDk6';
  const rawLastDate =
    typeof raw?.lastDispatchedDate === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(raw.lastDispatchedDate.trim())
      ? raw.lastDispatchedDate.trim()
      : undefined;

  return {
    // Strictly never persist Telegram bot tokens in JSON DB; only read process.env.TELEGRAM_BOT_TOKEN
    botToken: '',
    chatId: typeof raw?.chatId === 'string' ? raw.chatId.trim().slice(0, 120) : fallback.chatId,
    groupLink: rawGroupLink,
    autoDispatchEnabled:
      typeof raw?.autoDispatchEnabled === 'boolean'
        ? raw.autoDispatchEnabled
        : fallback.autoDispatchEnabled,
    dispatchTime: validTime,
    timezone: safeZone,
    dispatchMode:
      raw?.dispatchMode === 'single' || raw?.dispatchMode === 'per_class'
        ? raw.dispatchMode
        : fallback.dispatchMode ?? 'per_class',
    includeAttendance:
      typeof raw?.includeAttendance === 'boolean'
        ? raw.includeAttendance
        : fallback.includeAttendance,
    includeGrades:
      typeof raw?.includeGrades === 'boolean' ? raw.includeGrades : fallback.includeGrades,
    includeAbsentees:
      typeof raw?.includeAbsentees === 'boolean'
        ? raw.includeAbsentees
        : fallback.includeAbsentees,
    ...(rawLastDate ? { lastDispatchedDate: rawLastDate } : {}),
  };
}

function maskTelegramConfigForClient(config: TelegramConfig): TelegramConfig {
  return {
    ...config,
    botToken: '',
  };
}

let memoryDb: PersistedStoreState | null = null;
let dbInitPromise: Promise<PersistedStoreState> | null = null;
let pendingWriteChain: Promise<void> = Promise.resolve();
let lastWriteError: Error | null = null;

function buildSeededInitialState(): PersistedStoreState {
  if (fs.existsSync(DB_FILE_PATH)) {
    try {
      const raw = fs.readFileSync(DB_FILE_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<PersistedStoreState>;
      if (parsed && Array.isArray(parsed.classrooms) && Array.isArray(parsed.users)) {
        return normalizeLoadedState(parsed).db;
      }
    } catch {
      // fall through to INITIAL_STORE_STATE
    }
  }
  return {
    ...INITIAL_STORE_STATE,
    libraryBooks: cachedSeedLibraryBooks,
    videoLessons: cachedSeedVideoLessons,
    videoStudyNotes: [],
    seedLibraryBooksV1Seeded: cachedSeedLibraryBooks.length > 0,
    seedFictionBooksV2Seeded: cachedSeedLibraryBooks.length > 0,
    seedVideoLessonsV1Seeded: cachedSeedVideoLessons.length > 0,
    seedVideoLessonsV2TextSeeded: cachedSeedVideoLessons.length > 0,
    daily8amReportScheduleV1Seeded: true,
  };
}

function normalizeLoadedState(
  parsed: Partial<PersistedStoreState>
): { db: PersistedStoreState; changed: boolean } {
  if (!parsed || !Array.isArray(parsed.classrooms) || !Array.isArray(parsed.users)) {
    const fresh = buildSeededInitialState();
    return { db: fresh, changed: true };
  }

    const existingGrades = Array.isArray(parsed.grades) ? parsed.grades : INITIAL_STORE_STATE.grades;
    const hasLegacyGrades = existingGrades.some((g) => {
      const t = g.assessmentType as string;
      return t !== 'fb' && t !== 'bsb' && t !== 'chsb';
    });
    const needsBsbMigration = !parsed.bsbChsbMigrated || hasLegacyGrades;
    const needsDemoBsbBackfill = !parsed.demoBsbChsbV2Seeded;

    let nextClassrooms = parsed.classrooms;
    let nextGrades = existingGrades;
    let nextNotifications = Array.isArray(parsed.notifications)
      ? parsed.notifications
      : INITIAL_STORE_STATE.notifications;

    if (needsBsbMigration || needsDemoBsbBackfill) {
      if (needsBsbMigration) {
        nextClassrooms = parsed.classrooms.map((cls) => ({
          ...cls,
          gradingScale: 'bsb-chsb' as GradingScale,
        }));
      }
      const seedGradeIds = new Set(INITIAL_STORE_STATE.grades.map((g) => g.id));
      const customGrades = existingGrades
        .filter((g) => !seedGradeIds.has(g.id))
        .map(migrateLegacyGradeRecord);
      const customIds = new Set(customGrades.map((g) => g.id));
      nextGrades = [
        ...customGrades,
        ...INITIAL_STORE_STATE.grades.filter((g) => !customIds.has(g.id)),
      ];
      if (needsBsbMigration) {
        nextNotifications = nextNotifications.map((n) =>
          n.id === 'ntf-1' ? INITIAL_STORE_STATE.notifications[0] : n
        );
      }
    } else {
      nextGrades = existingGrades.map(migrateLegacyGradeRecord);
    }

    const existingEmails = new Set(parsed.users.map((u) => u.email.trim().toLowerCase()));
    const missingSeedUsers = INITIAL_STORE_STATE.users.filter(
      (u) => !existingEmails.has(u.email.trim().toLowerCase())
    );
    const baseStudents = Array.isArray(parsed.students) ? parsed.students : INITIAL_STORE_STATE.students;
    const nextUsers = ensureStudentLoginAccounts(
      baseStudents,
      missingSeedUsers.length > 0 ? [...parsed.users, ...missingSeedUsers] : parsed.users
    );
    const hasMissingChat = !Array.isArray(parsed.chatMessages);
    const needsMultiClassChatSeed = !(parsed as { classChatMultiSeeded?: boolean }).classChatMultiSeeded;
    const needsSameClassCleanup = !(parsed as { strictSameClassRestored?: boolean }).strictSameClassRestored;
    let nextChatMessages = hasMissingChat
      ? INITIAL_STORE_STATE.chatMessages
      : (parsed.chatMessages as ChatMessage[]);

    if (!hasMissingChat && needsMultiClassChatSeed) {
      const existingChatIds = new Set(nextChatMessages.map((m) => m.id));
      const missingSeeds = INITIAL_STORE_STATE.chatMessages.filter(
        (m) => !existingChatIds.has(m.id)
      );
      if (missingSeeds.length > 0) {
        nextChatMessages = [...nextChatMessages, ...missingSeeds];
      }
    }

    if (needsSameClassCleanup) {
      nextChatMessages = nextChatMessages.filter((m) => m.channelId !== 'all:students');
    }

    const safeMonthlyConfig = sanitizeMonthlyTestConfig(
      parsed.monthlyTestConfig,
      INITIAL_STORE_STATE.monthlyTestConfig
    );

    const existingBooks = Array.isArray(parsed.libraryBooks) ? parsed.libraryBooks : [];
    const needsLibraryBooksSeed =
      (!parsed.seedLibraryBooksV1Seeded || !parsed.seedFictionBooksV2Seeded) &&
      cachedSeedLibraryBooks.length > 0;
    let nextLibraryBooks = existingBooks;
    if (needsLibraryBooksSeed) {
      const existingBookIds = new Set(existingBooks.map((b) => b.id));
      const missingSeedBooks = cachedSeedLibraryBooks.filter((b) => !existingBookIds.has(b.id));
      nextLibraryBooks = [...missingSeedBooks, ...existingBooks];
    }

    const existingVideos = Array.isArray(parsed.videoLessons) ? parsed.videoLessons : [];
    const needsVideoLessonsSeed =
      !parsed.seedVideoLessonsV1Seeded && cachedSeedVideoLessons.length > 0;
    const needsVideoTextSync =
      !parsed.seedVideoLessonsV2TextSeeded && cachedSeedVideoLessons.length > 0;
    let nextVideoLessons = existingVideos;
    if (needsVideoLessonsSeed) {
      const existingVideoIds = new Set(existingVideos.map((v) => v.id));
      const missingSeedVideos = cachedSeedVideoLessons.filter((v) => !existingVideoIds.has(v.id));
      nextVideoLessons = [...missingSeedVideos, ...existingVideos];
    }
    if (needsVideoTextSync) {
      const seedById = new Map(cachedSeedVideoLessons.map((v) => [v.id, v]));
      nextVideoLessons = nextVideoLessons.map((v) => {
        const seedMatch = seedById.get(v.id);
        if (!seedMatch) return v;
        return {
          ...seedMatch,
          viewCount: v.viewCount ?? seedMatch.viewCount,
        };
      });
    }
    const nextVideoStudyNotes = Array.isArray(parsed.videoStudyNotes)
      ? parsed.videoStudyNotes
      : [];

    const needsDaily8amScheduleMigration = !parsed.daily8amReportScheduleV1Seeded;
    let nextTelegramConfig = sanitizeTelegramConfig(
      parsed.telegramConfig,
      INITIAL_STORE_STATE.telegramConfig
    );
    if (needsDaily8amScheduleMigration) {
      const legacyGroup = nextTelegramConfig.groupLink;
      nextTelegramConfig = {
        ...nextTelegramConfig,
        autoDispatchEnabled: true,
        dispatchTime: '08:00',
        timezone: nextTelegramConfig.timezone || 'Asia/Tashkent',
        groupLink:
          !legacyGroup || legacyGroup === 'https://t.me/smartschool_sinfreja'
            ? 'https://t.me/+wdDxU7Cz7rJlMDk6'
            : legacyGroup,
      };
    }

    const hadTokenInDb = Boolean(parsed.telegramConfig?.botToken);
    const result: ClassroomStoreState & {
      bsbChsbMigrated?: boolean;
      demoBsbChsbV2Seeded?: boolean;
      classChatMultiSeeded?: boolean;
      strictSameClassRestored?: boolean;
      seedLibraryBooksV1Seeded?: boolean;
      seedFictionBooksV2Seeded?: boolean;
      seedVideoLessonsV1Seeded?: boolean;
      seedVideoLessonsV2TextSeeded?: boolean;
      daily8amReportScheduleV1Seeded?: boolean;
    } = {
      ...INITIAL_STORE_STATE,
      ...parsed,
      schools:
        Array.isArray(parsed.schools) && parsed.schools.length > 0
          ? parsed.schools
          : INITIAL_STORE_STATE.schools,
      activeSchoolId: parsed.activeSchoolId || INITIAL_STORE_STATE.activeSchoolId,
      users: nextUsers,
      classrooms: nextClassrooms.map((cls) => ({
        ...cls,
        schoolId: cls.schoolId || parsed.activeSchoolId || 'sch-1',
      })),
      grades: nextGrades,
      notifications: nextNotifications,
      lessons: backfillLessons(parsed.lessons),
      practiceTests:
        Array.isArray(parsed.practiceTests) && parsed.practiceTests.length > 0
          ? parsed.practiceTests
          : INITIAL_STORE_STATE.practiceTests,
      testAttempts: Array.isArray(parsed.testAttempts)
        ? parsed.testAttempts
        : INITIAL_STORE_STATE.testAttempts,
      chatMessages: nextChatMessages,
      libraryBooks: nextLibraryBooks,
      videoLessons: nextVideoLessons,
      videoStudyNotes: nextVideoStudyNotes,
      auditLogs: Array.isArray(parsed.auditLogs)
        ? parsed.auditLogs
        : INITIAL_STORE_STATE.auditLogs,
      substitutions: Array.isArray(parsed.substitutions)
        ? parsed.substitutions
        : INITIAL_STORE_STATE.substitutions,
      curriculumPlans: Array.isArray(parsed.curriculumPlans)
        ? parsed.curriculumPlans
        : INITIAL_STORE_STATE.curriculumPlans,
      parentMessages: Array.isArray(parsed.parentMessages)
        ? parsed.parentMessages
        : INITIAL_STORE_STATE.parentMessages,
      examEvents: Array.isArray(parsed.examEvents)
        ? parsed.examEvents
        : INITIAL_STORE_STATE.examEvents,
      achievements: Array.isArray(parsed.achievements)
        ? parsed.achievements
        : INITIAL_STORE_STATE.achievements,
      studyPlans: Array.isArray(parsed.studyPlans)
        ? parsed.studyPlans
        : INITIAL_STORE_STATE.studyPlans ?? [],
      moodCheckins: Array.isArray(parsed.moodCheckins)
        ? parsed.moodCheckins
        : INITIAL_STORE_STATE.moodCheckins ?? [],
      telegramConfig: nextTelegramConfig,
      monthlyTestConfig: safeMonthlyConfig,
      bsbChsbMigrated: true,
      demoBsbChsbV2Seeded: true,
      classChatMultiSeeded: true,
      strictSameClassRestored: true,
      seedLibraryBooksV1Seeded: parsed.seedLibraryBooksV1Seeded || needsLibraryBooksSeed,
      seedFictionBooksV2Seeded: parsed.seedFictionBooksV2Seeded || needsLibraryBooksSeed,
      seedVideoLessonsV1Seeded: parsed.seedVideoLessonsV1Seeded || needsVideoLessonsSeed,
      seedVideoLessonsV2TextSeeded:
        parsed.seedVideoLessonsV2TextSeeded || needsVideoTextSync || needsVideoLessonsSeed,
      daily8amReportScheduleV1Seeded: true,
    };

    const monthlyCheck = ensureMonthlyTestsIfDue(result);

    const changed = Boolean(
      hadTokenInDb ||
        monthlyCheck.updated ||
        needsBsbMigration ||
        needsDemoBsbBackfill ||
        missingSeedUsers.length > 0 ||
        nextUsers.length !== parsed.users.length ||
        hasMissingChat ||
        needsMultiClassChatSeed ||
        needsSameClassCleanup ||
        needsLibraryBooksSeed ||
        needsVideoLessonsSeed ||
        needsVideoTextSync ||
        needsDaily8amScheduleMigration
    );

    return { db: monthlyCheck.db as PersistedStoreState, changed };
}

async function ensurePostgresStoreReady(): Promise<PersistedStoreState> {
  if (memoryDb) return memoryDb;
  if (dbInitPromise) return dbInitPromise;

  dbInitPromise = (async () => {
    try {
      const fromPg = await loadStoreFromPostgres();
      if (!fromPg) {
        const seeded = buildSeededInitialState();
        await saveStoreToPostgres(seeded);
        memoryDb = seeded;
        return seeded;
      }
      const normalized = normalizeLoadedState(fromPg);
      if (normalized.changed) {
        await saveStoreToPostgres(normalized.db);
      }
      memoryDb = normalized.db;
      return normalized.db;
    } catch (error) {
      dbInitPromise = null;
      throw error;
    }
  })();

  return dbInitPromise;
}

function readDb(): ClassroomStoreState {
  if (!memoryDb) {
    throw new Error('Cloud SQL store is not initialized yet.');
  }
  return memoryDb;
}

function sanitizeMonthlyTestConfig(
  raw: Partial<MonthlyTestConfig> | undefined,
  fallback: MonthlyTestConfig
): MonthlyTestConfig {
  const safeDay = Math.max(1, Math.min(28, Math.round(Number(raw?.dayOfMonth ?? fallback.dayOfMonth) || 1)));
  const safeCount = Math.max(
    3,
    Math.min(10, Math.round(Number(raw?.testsPerSubjectCount ?? fallback.testsPerSubjectCount) || 5))
  );
  const lastGeneratedMonth =
    typeof raw?.lastGeneratedMonth === 'string' && /^\d{4}-\d{2}$/.test(raw.lastGeneratedMonth.trim())
      ? raw.lastGeneratedMonth.trim()
      : fallback.lastGeneratedMonth;
  return {
    autoRefreshEnabled:
      typeof raw?.autoRefreshEnabled === 'boolean'
        ? raw.autoRefreshEnabled
        : fallback.autoRefreshEnabled,
    lastGeneratedMonth,
    dayOfMonth: safeDay,
    testsPerSubjectCount: safeCount,
  };
}

function ensureMonthlyTestsIfDue(db: ClassroomStoreState): {
  db: ClassroomStoreState;
  updated: boolean;
} {
  const config = sanitizeMonthlyTestConfig(db.monthlyTestConfig, INITIAL_STORE_STATE.monthlyTestConfig);
  if (!config.autoRefreshEnabled) {
    return { db, updated: false };
  }
  const now = new Date();
  const currentMonthKey = getCurrentMonthKey(now);
  if (now.getDate() < config.dayOfMonth || config.lastGeneratedMonth >= currentMonthKey) {
    return { db, updated: false };
  }

  const alreadyExists = db.practiceTests.some((t) => t.isAutoMonthly && t.monthKey === currentMonthKey);
  const todayStr = now.toISOString().slice(0, 10);
  const newTests = alreadyExists
    ? []
    : generateMonthlyTestsFromBank(currentMonthKey, 'Avtomatik oylik tizim', todayStr);

  return {
    db: {
      ...db,
      practiceTests: [...newTests, ...db.practiceTests],
      monthlyTestConfig: {
        ...config,
        lastGeneratedMonth: currentMonthKey,
      },
    },
    updated: true,
  };
}

function writeDb(nextState: ClassroomStoreState): void {
  const persisted = nextState as PersistedStoreState;
  memoryDb = persisted;
  lastWriteError = null;
  pendingWriteChain = pendingWriteChain
    .catch(() => undefined)
    .then(async () => {
      try {
        await saveStoreToPostgres(persisted);
      } catch (err) {
        lastWriteError = err instanceof Error ? err : new Error('Cloud SQL write failed');
        console.error('Failed to persist store to Cloud SQL:', err);
      }
    });
}

async function flushDbWrites(): Promise<void> {
  await pendingWriteChain;
  if (lastWriteError) {
    const err = lastWriteError;
    lastWriteError = null;
    throw err;
  }
}

function base64UrlEncode(value: string): string {
  return Buffer.from(value, 'utf-8').toString('base64url');
}

function base64UrlDecode(value: string): string {
  return Buffer.from(value, 'base64url').toString('utf-8');
}

function signToken(payload: AuthTokenPayload): string {
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

function verifyToken(token: string): AuthTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf-8');
  const b = Buffer.from(expectedSig, 'utf-8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(base64UrlDecode(encodedPayload)) as AuthTokenPayload;
    if (!parsed || !parsed.userId || !parsed.role || typeof parsed.exp !== 'number') {
      return null;
    }
    if (Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function ensureStudentLoginAccounts(
  students: ClassroomStoreState['students'],
  existingUsers: UserAccount[]
): UserAccount[] {
  const linkedIds = new Set(
    existingUsers
      .filter((u) => u.role === 'student' && u.linkedStudentId)
      .map((u) => u.linkedStudentId!)
  );
  const usedEmails = new Set(existingUsers.map((u) => u.email.trim().toLowerCase()));
  const additions: UserAccount[] = [];

  for (const stu of students) {
    if (stu.status === 'archived') continue;
    if (linkedIds.has(stu.id)) continue;

    const slugBase =
      stu.fullName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '.')
        .replace(/^\.+|\.+$/g, '') || stu.id.toLowerCase();
    const codeSuffix = stu.studentCode.toLowerCase().replace(/[^a-z0-9]+/g, '') || '001';
    let candidateEmail = `${slugBase}.${codeSuffix}@sinfreja.uz`;
    let counter = 1;
    while (usedEmails.has(candidateEmail)) {
      counter += 1;
      candidateEmail = `${slugBase}.${codeSuffix}.${counter}@sinfreja.uz`;
    }
    usedEmails.add(candidateEmail);
    linkedIds.add(stu.id);
    // Security fix: unique scrypt-hashed one-time password + forced change on first login
    const uniqueTempPass = generateTemporaryPassword(12);
    additions.push({
      id: `usr-${stu.id}`,
      fullName: stu.fullName,
      email: candidateEmail,
      passwordHash: hashPasswordScrypt(uniqueTempPass),
      role: 'student',
      isActive: true,
      mustChangePassword: true,
      createdAt: new Date().toISOString().slice(0, 10),
      linkedStudentId: stu.id,
    });
  }

  return additions.length > 0 ? [...existingUsers, ...additions] : existingUsers;
}

function sanitizeUser(user: UserAccount): UserAccount {
  return {
    ...user,
    passwordHash: '',
  };
}

function filterStateForUser(db: ClassroomStoreState, auth: AuthTokenPayload): ClassroomStoreState {
  const sanitizedUsers = db.users.map(sanitizeUser);
  const sharedVideoLessons = Array.isArray(db.videoLessons) ? db.videoLessons : [];
  const ownStudyNotes = (Array.isArray(db.videoStudyNotes) ? db.videoStudyNotes : []).filter(
    (n) => n.userId === auth.userId
  );

  const safeTelegramConfig = maskTelegramConfigForClient(
    db.telegramConfig ?? INITIAL_STORE_STATE.telegramConfig
  );

  if (auth.role === 'admin') {
    return {
      ...db,
      users: sanitizedUsers,
      telegramConfig: safeTelegramConfig,
      videoLessons: sharedVideoLessons,
      videoStudyNotes: ownStudyNotes,
      studyPlans: Array.isArray(db.studyPlans) ? db.studyPlans : [],
      moodCheckins: Array.isArray(db.moodCheckins) ? db.moodCheckins : [],
    };
  }

  if (auth.role === 'teacher') {
    // Privacy rule: Teachers never read peer student chat, and ONLY a class's homeroom curator sees individual mood responses for that class
    const curatorClassIds = new Set(
      db.classrooms
        .filter((c) => c.curator.trim().toLowerCase() === auth.fullName.trim().toLowerCase())
        .map((c) => c.id)
    );
    return {
      ...db,
      users: sanitizedUsers,
      chatMessages: [],
      telegramConfig: safeTelegramConfig,
      videoLessons: sharedVideoLessons,
      videoStudyNotes: ownStudyNotes,
      studyPlans: Array.isArray(db.studyPlans) ? db.studyPlans : [],
      moodCheckins: (Array.isArray(db.moodCheckins) ? db.moodCheckins : []).filter((m) =>
        curatorClassIds.has(m.classroomId)
      ),
      auditLogs: (db.auditLogs ?? []).slice(0, 120),
    };
  }

  // Student and Parent roles only receive their own / linked child's records
  const linkedId = auth.linkedStudentId;
  const ownStudent = db.students.find((s) => s.id === linkedId) ?? null;
  const ownClassId = ownStudent?.classroomId ?? db.activeClassroomId;
  const activeClassmateIds = new Set(
    db.students
      .filter((s) => s.status !== 'archived' && s.classroomId === ownClassId)
      .map((s) => s.id)
  );

  return {
    schools: db.schools ?? [],
    activeSchoolId: db.activeSchoolId,
    users: sanitizedUsers.filter((u) => u.id === auth.userId),
    teachers: db.teachers,
    subjects: db.subjects,
    classSubjects: db.classSubjects.filter((cs) => cs.classId === ownClassId),
    classrooms: db.classrooms.filter((c) => c.id === ownClassId),
    students: ownStudent ? [ownStudent] : [],
    attendanceRecords: ownStudent
      ? db.attendanceRecords.filter((a) => a.studentId === ownStudent.id)
      : [],
    lessons: db.lessons.filter((l) => l.classroomId === ownClassId),
    homeworks: db.homeworks
      .filter((h) => h.classroomId === ownClassId)
      .map((h) => ({
        ...h,
        submissions:
          ownStudent && h.submissions[ownStudent.id]
            ? { [ownStudent.id]: h.submissions[ownStudent.id] }
            : {},
      })),
    grades: ownStudent ? db.grades.filter((g) => g.studentId === ownStudent.id) : [],
    graphics: db.graphics.filter((g) => g.classroomId === ownClassId),
    transfers: ownStudent ? db.transfers.filter((t) => t.studentId === ownStudent.id) : [],
    notifications: ownStudent
      ? db.notifications.filter((n) => n.studentId === ownStudent.id)
      : [],
    practiceTests: db.practiceTests.filter(
      (t) => t.classroomId === 'all' || t.classroomId === ownClassId
    ),
    testAttempts: ownStudent
      ? db.testAttempts.filter((a) => a.studentId === ownStudent.id)
      : [],
    chatMessages:
      auth.role === 'student' && ownStudent && ownStudent.status !== 'archived'
        ? db.chatMessages.filter((m) => {
            if (m.classroomId !== ownClassId) return false;
            if (m.channelId === `class:${ownClassId}`) return true;
            if (m.channelId.startsWith('dm:')) {
              const isParticipant =
                m.senderStudentId === ownStudent.id || m.recipientStudentId === ownStudent.id;
              return (
                isParticipant &&
                activeClassmateIds.has(m.senderStudentId) &&
                Boolean(m.recipientStudentId && activeClassmateIds.has(m.recipientStudentId))
              );
            }
            return false;
          })
        : [],
    telegramLogs: [],
    telegramConfig: {
      ...(db.telegramConfig ?? INITIAL_STORE_STATE.telegramConfig),
      botToken: '',
    },
    libraryBooks: Array.isArray(db.libraryBooks) ? db.libraryBooks : [],
    videoLessons: sharedVideoLessons,
    videoStudyNotes: ownStudyNotes,
    monthlyTestConfig: db.monthlyTestConfig ?? INITIAL_STORE_STATE.monthlyTestConfig,
    auditLogs: [],
    substitutions: (db.substitutions ?? []).filter((s) => s.classroomId === ownClassId),
    curriculumPlans: (db.curriculumPlans ?? []).filter((p) => p.classroomId === ownClassId),
    parentMessages: ownStudent
      ? (db.parentMessages ?? []).filter((m) => m.studentId === ownStudent.id)
      : [],
    examEvents: (db.examEvents ?? []).filter((e) => e.classroomId === ownClassId),
    achievements: ownStudent
      ? (db.achievements ?? []).filter((a) => a.studentId === ownStudent.id)
      : [],
    studyPlans: ownStudent
      ? (db.studyPlans ?? []).filter((p) => p.studentId === ownStudent.id)
      : [],
    // Privacy rule: only the student sees their own mood check-in; parents do not see private psychological check-in rows
    moodCheckins:
      auth.role === 'student' && ownStudent
        ? (db.moodCheckins ?? []).filter((m) => m.studentId === ownStudent.id)
        : [],
    activeClassroomId: ownClassId,
  };
}

function appendEarlyWarningNotificationsForStudent(
  db: ClassroomStoreState,
  studentId: string
): ParentNotification[] {
  const stu = db.students.find((s) => s.id === studentId);
  const cls = stu ? db.classrooms.find((c) => c.id === stu.classroomId) : undefined;
  if (!stu || !cls) return [];

  const existingKeys = new Set(db.notifications.map((n) => n.alertKey).filter(Boolean));
  const candidates = detectEarlyWarningTriggers(stu, cls, db.grades, db.attendanceRecords);
  const created: ParentNotification[] = [];

  for (const c of candidates) {
    if (existingKeys.has(c.alertKey)) continue;
    existingKeys.add(c.alertKey);
    created.push({
      id: `ntf-ew-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`,
      studentId: c.studentId,
      studentName: c.studentName,
      classroomId: c.classroomId,
      classroomName: c.classroomName,
      type: 'ogohlantirish',
      alertKey: c.alertKey,
      title: c.title,
      message: c.message,
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      read: false,
    });
  }
  return created;
}

type TokenResolveResult =
  | { ok: true; payload: AuthTokenPayload; account: UserAccount }
  | { ok: false; status: 401 | 403; error: string };

async function resolveAuthFromToken(token: string): Promise<TokenResolveResult> {
  let decodedFirebase: Awaited<ReturnType<typeof adminAuth.verifyIdToken>> | null = null;
  try {
    decodedFirebase = await adminAuth.verifyIdToken(token);
  } catch {
    decodedFirebase = null;
  }

  if (decodedFirebase) {
    const email = (decodedFirebase.email ?? '').trim().toLowerCase();
    const safeEmail = email || `${decodedFirebase.uid}@firebase.local`;
    await getOrCreateUser(decodedFirebase.uid, safeEmail);
    const db = await ensurePostgresStoreReady();

    let account = db.users.find((u) => u.email.trim().toLowerCase() === safeEmail);
    if (!account) {
      const displayName =
        (typeof decodedFirebase.name === 'string' && decodedFirebase.name.trim()) ||
        (email ? email.split('@')[0] : 'Google Foydalanuvchi');
      const newAccount: UserAccount = {
        id: `usr-fb-${decodedFirebase.uid.slice(0, 24)}`,
        fullName: displayName,
        email: safeEmail,
        passwordHash: '',
        role: 'admin',
        isActive: true,
        createdAt: new Date().toISOString().slice(0, 10),
        mustChangePassword: false,
      };
      const nextDb: ClassroomStoreState = {
        ...db,
        users: [...db.users, newAccount],
      };
      writeDb(nextDb);
      await flushDbWrites();
      account = newAccount;
    }

    if (!account.isActive) {
      return { ok: false, status: 403, error: 'Foydalanuvchi faol emas.' };
    }

    return {
      ok: true,
      account,
      payload: {
        userId: account.id,
        role: account.role,
        fullName: account.fullName,
        linkedStudentId: account.linkedStudentId,
        exp: (decodedFirebase.exp ?? Math.floor(Date.now() / 1000) + 3600) * 1000,
      },
    };
  }

  const payload = verifyToken(token);
  if (!payload) {
    return { ok: false, status: 401, error: 'Sessiya muddati tugagan yoki token yaroqsiz.' };
  }
  const db = await ensurePostgresStoreReady();
  const user = db.users.find((u) => u.id === payload.userId);
  if (!user || !user.isActive) {
    return { ok: false, status: 403, error: 'Foydalanuvchi faol emas.' };
  }
  return {
    ok: true,
    account: user,
    payload: {
      userId: user.id,
      role: user.role,
      fullName: user.fullName,
      linkedStudentId: user.linkedStudentId,
      exp: payload.exp,
    },
  };
}

async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Avtorizatsiya talab qilinadi.' });
      return;
    }
    const token = header.slice('Bearer '.length).trim();
    if (!token) {
      res.status(401).json({ error: 'Avtorizatsiya talab qilinadi.' });
      return;
    }
    const resolved = await resolveAuthFromToken(token);
    if (!resolved.ok) {
      res.status(resolved.status).json({ error: resolved.error });
      return;
    }
    req.authUser = resolved.payload;
    next();
  } catch (error) {
    console.error('Authentication or Cloud SQL error:', error);
    res.status(500).json({ error: 'Ma’lumotlar bazasiga ulanishda xatolik yuz berdi.' });
  }
}

const imageBetaAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    apiVersion: 'v1beta',
    timeout: 300_000,
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

async function startServer() {
  ensureDataDir();
  cachedSeedLibraryBooks = await ensureLibrarySeedBooks(LIBRARY_DIR);
  cachedSeedVideoLessons = await ensureSeedVideoLessons(VIDEO_DIR);

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '6mb' }));
  const loginLimiter = createLoginRateLimiter();

  app.use('/api', async (req, res, next) => {
    if (req.path === '/health' || req.path === '/auth/config') {
      next();
      return;
    }
    try {
      await ensurePostgresStoreReady();
      next();
    } catch (error) {
      console.error('Cloud SQL initialization failed:', error);
      res.status(500).json({ error: 'Ma’lumotlar bazasiga ulanishda xatolik yuz berdi.' });
    }
  });

  const resolvePublicOrigin = (req: Request): string => {
    const envUrl = process.env.APP_URL?.trim();
    if (envUrl && /^https?:\/\//i.test(envUrl)) {
      return envUrl.replace(/\/+$/, '');
    }
    const rawProto = req.headers['x-forwarded-proto'];
    const proto = typeof rawProto === 'string' && rawProto.split(',')[0].trim() === 'https'
      ? 'https'
      : req.protocol === 'https'
        ? 'https'
        : 'http';
    const rawHost = req.get('host') || `localhost:${PORT}`;
    const safeHost = rawHost.replace(/[^a-zA-Z0-9.\-:]/g, '');
    return `${proto}://${safeHost}`;
  };

  app.get('/robots.txt', (req, res) => {
    const origin = resolvePublicOrigin(req);
    res.type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /api/',
        '',
        `Sitemap: ${origin}/sitemap.xml`,
        '',
      ].join('\n')
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const origin = resolvePublicOrigin(req);
    const today = new Date().toISOString().slice(0, 10);
    const escapeXml = (str: string) =>
      str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
    res.type('application/xml').send(
      `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${escapeXml(origin)}/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>
`
    );
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      storage: 'cloudsql-postgresql',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/auth/config', (_req, res) => {
    const demoLoginEnabled =
      process.env.NODE_ENV !== 'production' && process.env.DISABLE_DEMO_LOGIN !== 'true';
    res.json({
      demoLoginEnabled,
    });
  });

  app.post('/api/auth/firebase-session', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = readDb();
    const user = db.users.find((u) => u.id === req.authUser!.userId);
    if (!user) {
      res.status(404).json({ error: 'Foydalanuvchi topilmadi.' });
      return;
    }
    res.json({
      user: sanitizeUser(user),
    });
  });

  app.post('/api/auth/login', loginLimiter, async (req, res) => {
    try {
      const { email, password } = (req.body ?? {}) as { email?: string; password?: string };
      if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
        res.status(400).json({ error: 'Elektron pochta va parol kiritilishi shart.' });
        return;
      }

      const db = readDb();
      const cleanEmail = email.trim().toLowerCase();
      const matched = db.users.find((u) => u.email.trim().toLowerCase() === cleanEmail);
      const genericAuthError = 'Elektron pochta yoki parol noto‘g‘ri.';

      if (!matched) {
        res.status(401).json({ error: genericAuthError });
        return;
      }
      if (!matched.isActive) {
        res.status(403).json({ error: 'Ushbu foydalanuvchi akkaunti vaqtincha faolsizlantirilgan.' });
        return;
      }
      if (!verifyPasswordFlexible(password, matched.passwordHash)) {
        res.status(401).json({ error: genericAuthError });
        return;
      }

      let finalUser = matched;
      let nextDb = db;
      // Transparent migration from legacy h256_ digest to salted scrypt$ on first login
      if (needsPasswordRehash(matched.passwordHash)) {
        const upgradedHash = hashPasswordScrypt(password);
        finalUser = { ...matched, passwordHash: upgradedHash };
        nextDb = {
          ...db,
          users: db.users.map((u) => (u.id === matched.id ? finalUser : u)),
        };
      }

      nextDb = {
        ...nextDb,
        auditLogs: appendAuditLog(nextDb, {
          actorUserId: finalUser.id,
          actorName: finalUser.fullName,
          actorRole: finalUser.role,
          action: 'AUTH_LOGIN',
          targetType: 'user',
          targetId: finalUser.id,
          details: `${finalUser.email} tizimga kirdi.`,
          ip: req.ip,
        }),
      };
      writeDb(nextDb);
      await flushDbWrites();

      const token = signToken({
        userId: finalUser.id,
        role: finalUser.role,
        fullName: finalUser.fullName,
        linkedStudentId: finalUser.linkedStudentId,
        exp: Date.now() + TOKEN_TTL_MS,
      });

      res.json({
        token,
        user: sanitizeUser(finalUser),
      });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ error: 'Tizimga kirishda xatolik yuz berdi.' });
    }
  });

  app.post('/api/auth/change-password', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const auth = req.authUser!;
      const { currentPassword, newPassword } = (req.body ?? {}) as {
        currentPassword?: unknown;
        newPassword?: unknown;
      };
      if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
        res.status(400).json({ error: 'Joriy va yangi parollar kiritilishi shart.' });
        return;
      }
      if (newPassword.trim().length < 8) {
        res.status(400).json({ error: 'Yangi parol kamida 8 ta belgidan iborat bo‘lishi kerak.' });
        return;
      }
      if (currentPassword === newPassword) {
        res.status(400).json({ error: 'Yangi parol joriy paroldan farq qilishi shart.' });
        return;
      }

      const db = readDb();
      const user = db.users.find((u) => u.id === auth.userId);
      if (!user) {
        res.status(404).json({ error: 'Foydalanuvchi topilmadi.' });
        return;
      }
      if (!verifyPasswordFlexible(currentPassword, user.passwordHash)) {
        res.status(401).json({ error: 'Joriy parol noto‘g‘ri.' });
        return;
      }

      const updatedUser: UserAccount = {
        ...user,
        passwordHash: hashPasswordScrypt(newPassword),
        mustChangePassword: false,
      };
      const nextDb: ClassroomStoreState = {
        ...db,
        users: db.users.map((u) => (u.id === user.id ? updatedUser : u)),
        auditLogs: appendAuditLog(db, {
          actorUserId: auth.userId,
          actorName: auth.fullName,
          actorRole: auth.role,
          action: 'AUTH_PASSWORD_CHANGED',
          targetType: 'user',
          targetId: user.id,
          details: `${user.fullName} hisob parolini yangiladi.`,
          ip: req.ip,
        }),
      };
      writeDb(nextDb);
      await flushDbWrites();

      res.json({
        ok: true,
        user: sanitizeUser(updatedUser),
      });
    } catch (error) {
      console.error('Password change error:', error);
      res.status(500).json({ error: 'Parolni yangilashda xatolik yuz berdi.' });
    }
  });

  app.get('/api/store', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = readDb();
    res.json({
      state: filterStateForUser(db, req.authUser!),
      syncedAt: new Date().toISOString(),
    });
  });

function scoreAttemptServerSide(
  rawAttempt: Partial<TestAttempt>,
  test: PracticeTest,
  studentInfo?: { id: string; fullName: string; classroomId: string }
): TestAttempt | null {
  if (!test || !Array.isArray(test.questions) || test.questions.length === 0) return null;
  const id = typeof rawAttempt.id === 'string' && rawAttempt.id.trim() ? rawAttempt.id.trim().slice(0, 64) : '';
  if (!id) return null;

  const rawAnswers = Array.isArray(rawAttempt.answers) ? rawAttempt.answers : [];
  const normalizedAnswers = test.questions.map((_, idx) => {
    const val = Number(rawAnswers[idx]);
    return Number.isInteger(val) && val >= 0 && val <= 3 ? val : -1;
  });

  let score = 0;
  test.questions.forEach((q, idx) => {
    if (normalizedAnswers[idx] === q.correctIndex) {
      score += 1;
    }
  });
  const total = test.questions.length;
  const percent = total > 0 ? Math.round((score / total) * 100) : 0;

  return {
    id,
    testId: test.id,
    studentId: studentInfo?.id ?? String(rawAttempt.studentId ?? '').slice(0, 64),
    studentName: studentInfo?.fullName ?? String(rawAttempt.studentName ?? 'O‘quvchi').slice(0, 120),
    classroomId: studentInfo?.classroomId ?? String(rawAttempt.classroomId ?? test.classroomId).slice(0, 64),
    answers: normalizedAnswers,
    score,
    total,
    percent,
    submittedAt:
      typeof rawAttempt.submittedAt === 'string' && rawAttempt.submittedAt.trim()
        ? rawAttempt.submittedAt.trim().slice(0, 32)
        : new Date().toISOString().slice(0, 16).replace('T', ' '),
  };
}

function sanitizePracticeTest(
  raw: Partial<PracticeTest>,
  fallbackCreator: string
): PracticeTest | null {
  if (!raw || typeof raw !== 'object') return null;
  const id = typeof raw.id === 'string' ? raw.id.trim().slice(0, 64) : '';
  const title = typeof raw.title === 'string' ? raw.title.trim().slice(0, 140) : '';
  const subject = typeof raw.subject === 'string' ? raw.subject.trim().slice(0, 80) : '';
  const classroomId = typeof raw.classroomId === 'string' ? raw.classroomId.trim().slice(0, 64) : 'all';
  if (!id || !title || !subject || !classroomId) return null;

  const allowedDiff = new Set<TestDifficulty>(['boshlangich', 'orta', 'yuqori']);
  const difficulty: TestDifficulty = allowedDiff.has(raw.difficulty as TestDifficulty)
    ? (raw.difficulty as TestDifficulty)
    : 'orta';

  const durationMinutes = Math.max(1, Math.min(120, Math.round(Number(raw.durationMinutes) || 10)));
  const rawQuestions = Array.isArray(raw.questions) ? raw.questions : [];
  const questions: PracticeTestQuestion[] = [];
  for (const rq of rawQuestions) {
    if (!rq || typeof rq !== 'object') continue;
    const qId = typeof rq.id === 'string' && rq.id.trim() ? rq.id.trim().slice(0, 64) : `q-${questions.length + 1}`;
    const qText = typeof rq.question === 'string' ? rq.question.trim().slice(0, 500) : '';
    const opts = Array.isArray(rq.options) ? rq.options.slice(0, 4).map((o) => String(o ?? '').trim().slice(0, 240)) : [];
    if (!qText || opts.length !== 4 || opts.some((o) => !o)) continue;
    const correctIndex = Number.isInteger(rq.correctIndex) && rq.correctIndex >= 0 && rq.correctIndex <= 3 ? rq.correctIndex : 0;
    const explanation = typeof rq.explanation === 'string' ? rq.explanation.trim().slice(0, 600) : '';
    questions.push({
      id: qId,
      question: qText,
      options: [opts[0], opts[1], opts[2], opts[3]],
      correctIndex,
      explanation,
    });
  }
  if (questions.length === 0) return null;

  let endsAt: string | undefined;
  if (typeof raw.endsAt === 'string' && raw.endsAt.trim()) {
    const parsedEnd = new Date(raw.endsAt.trim());
    if (!Number.isNaN(parsedEnd.getTime())) {
      endsAt = parsedEnd.toISOString();
    }
  }

  return {
    id,
    title,
    subject,
    classroomId,
    difficulty,
    durationMinutes,
    createdBy:
      typeof raw.createdBy === 'string' && raw.createdBy.trim()
        ? raw.createdBy.trim().slice(0, 120)
        : fallbackCreator,
    createdAt:
      typeof raw.createdAt === 'string' && raw.createdAt.trim()
        ? raw.createdAt.trim().slice(0, 20)
        : new Date().toISOString().slice(0, 10),
    endsAt,
    monthKey:
      typeof raw.monthKey === 'string' && /^\d{4}-\d{2}$/.test(raw.monthKey.trim())
        ? raw.monthKey.trim()
        : undefined,
    isAutoMonthly: typeof raw.isAutoMonthly === 'boolean' ? raw.isAutoMonthly : undefined,
    questions,
  };
}

function sanitizeLessonSlot(raw: Partial<LessonSlot>): LessonSlot | null {
  if (!raw || typeof raw !== 'object') return null;
  const id = typeof raw.id === 'string' ? raw.id.trim().slice(0, 64) : '';
  const classroomId = typeof raw.classroomId === 'string' ? raw.classroomId.trim().slice(0, 64) : '';
  const subject = typeof raw.subject === 'string' ? raw.subject.trim().slice(0, 80) : '';
  const teacher = typeof raw.teacher === 'string' ? raw.teacher.trim().slice(0, 120) : '';
  if (!id || !classroomId || !subject || !teacher) return null;

  const allowedDays = new Set(['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sha']);
  if (!raw.day || !allowedDays.has(raw.day)) return null;
  const period = Math.max(1, Math.min(8, Math.round(Number(raw.period) || 1)));

  return {
    id,
    classroomId,
    day: raw.day,
    period,
    startTime: typeof raw.startTime === 'string' ? raw.startTime.trim().slice(0, 10) : '08:30',
    endTime: typeof raw.endTime === 'string' ? raw.endTime.trim().slice(0, 10) : '09:15',
    subject,
    teacher,
    room: typeof raw.room === 'string' && raw.room.trim() ? raw.room.trim().slice(0, 40) : '204-xona',
    topic: typeof raw.topic === 'string' && raw.topic.trim() ? raw.topic.trim().slice(0, 200) : undefined,
    textbookPage:
      typeof raw.textbookPage === 'string' && raw.textbookPage.trim()
        ? raw.textbookPage.trim().slice(0, 120)
        : undefined,
    dailyHomework:
      typeof raw.dailyHomework === 'string' && raw.dailyHomework.trim()
        ? raw.dailyHomework.trim().slice(0, 240)
        : undefined,
  };
}

  app.put('/api/store', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const auth = req.authUser!;
      const incoming = req.body as Partial<ClassroomStoreState> | undefined;
      if (!incoming || typeof incoming !== 'object' || !Array.isArray(incoming.classrooms)) {
        res.status(400).json({ error: 'Yuborilgan ma’lumotlar tuzilmasi noto‘g‘ri.' });
        return;
      }

    const currentDb = readDb();
    const testById = new Map(currentDb.practiceTests.map((t) => [t.id, t]));

    if (auth.role === 'student' || auth.role === 'parent') {
      // Students and parents may mark their own notifications as read;
      // Students may also submit new practice test attempts (score calculated server-side).
      const incomingNotifList = Array.isArray(incoming.notifications) ? incoming.notifications : [];
      const readSet = new Set(
        incomingNotifList
          .filter((n) => n.studentId === auth.linkedStudentId && n.read)
          .map((n) => n.id)
      );

      let nextTestAttempts = currentDb.testAttempts;
      if (auth.role === 'student' && auth.linkedStudentId && Array.isArray(incoming.testAttempts)) {
        const ownStudent = currentDb.students.find((s) => s.id === auth.linkedStudentId);
        if (ownStudent) {
          const existingAttemptIds = new Set(currentDb.testAttempts.map((a) => a.id));
          const newValidAttempts: TestAttempt[] = [];
          for (const rawAttempt of incoming.testAttempts) {
            if (!rawAttempt || typeof rawAttempt !== 'object') continue;
            if (!rawAttempt.id || existingAttemptIds.has(rawAttempt.id)) continue;
            const test = testById.get(rawAttempt.testId);
            if (!test) continue;
            if (test.classroomId !== 'all' && test.classroomId !== ownStudent.classroomId) continue;
            if (test.endsAt) {
              const endMs = new Date(test.endsAt).getTime();
              if (!Number.isNaN(endMs) && Date.now() > endMs + 15_000) {
                res.status(400).json({
                  error: 'Test tugash vaqti o‘tib ketgan — javoblar qabul qilinmadi.',
                });
                return;
              }
            }
            const scored = scoreAttemptServerSide(rawAttempt, test, {
              id: ownStudent.id,
              fullName: ownStudent.fullName,
              classroomId: ownStudent.classroomId,
            });
            if (scored) {
              existingAttemptIds.add(scored.id);
              newValidAttempts.push(scored);
            }
          }
          if (newValidAttempts.length > 0) {
            nextTestAttempts = [...newValidAttempts, ...currentDb.testAttempts];
          }
        }
      }

      const updatedDb: ClassroomStoreState = {
        ...currentDb,
        notifications: currentDb.notifications.map((n) =>
          n.studentId === auth.linkedStudentId && readSet.has(n.id) ? { ...n, read: true } : n
        ),
        testAttempts: nextTestAttempts,
        chatMessages: currentDb.chatMessages,
        libraryBooks: Array.isArray(currentDb.libraryBooks) ? currentDb.libraryBooks : [],
        videoLessons: Array.isArray(currentDb.videoLessons) ? currentDb.videoLessons : [],
        videoStudyNotes: Array.isArray(currentDb.videoStudyNotes) ? currentDb.videoStudyNotes : [],
      };
      writeDb(updatedDb);
      await flushDbWrites();
      res.json({
        state: filterStateForUser(updatedDb, auth),
        syncedAt: new Date().toISOString(),
      });
      return;
    }

    if (auth.role === 'teacher') {
      // Teachers can manage students, attendance, grades, homeworks, lessons, notifications, and graphics
      // only for classrooms/subjects assigned to them; structural tables stay server-controlled.
      const teacherNameLower = auth.fullName.trim().toLowerCase();
      const allowedClassroomIds = new Set(
        currentDb.classrooms
          .filter(
            (cls) =>
              cls.curator.trim().toLowerCase() === teacherNameLower ||
              (cls.subjectTeachers ?? []).some(
                (st) => st.teacher.trim().toLowerCase() === teacherNameLower
              )
          )
          .map((c) => c.id)
      );

      const allowedSubjectPairs = new Set<string>();
      for (const cls of currentDb.classrooms) {
        for (const st of cls.subjectTeachers ?? []) {
          if (st.teacher.trim().toLowerCase() === teacherNameLower) {
            allowedSubjectPairs.add(`${cls.id}::${st.subject.trim().toLowerCase()}`);
          }
        }
      }

      const incomingGrades = Array.isArray(incoming.grades)
        ? incoming.grades.map(migrateLegacyGradeRecord)
        : currentDb.grades;
      for (const g of incomingGrades) {
        if (g.assessmentType === 'fb') {
          if (g.maxScore <= 0 || g.maxScore > 10 || g.score < 1 || g.score > g.maxScore) {
            res.status(400).json({
              error: 'Kunlik baho (FB) 1 dan 10 ballgacha bo‘lishi shart.',
            });
            return;
          }
        } else if (g.maxScore <= 0 || g.score < 0 || g.score > g.maxScore) {
          res.status(400).json({ error: 'Baholash qiymati ruxsat etilgan diapazondan tashqarida.' });
          return;
        }
      }

      const untouchedGrades = currentDb.grades.filter(
        (g) => !allowedSubjectPairs.has(`${g.classroomId}::${g.subject.trim().toLowerCase()}`)
      );
      const ownedIncomingGrades = incomingGrades.filter((g) =>
        allowedSubjectPairs.has(`${g.classroomId}::${g.subject.trim().toLowerCase()}`)
      );
      const combinedTeacherGrades = [...ownedIncomingGrades, ...untouchedGrades];
      const existingGradeIdSet = new Set(currentDb.grades.map((g) => g.id));
      const addedOrEditedOwned = ownedIncomingGrades.filter((g) => {
        const prev = currentDb.grades.find((c) => c.id === g.id);
        return !prev || prev.date !== g.date || prev.assessmentType !== g.assessmentType;
      });
      if (addedOrEditedOwned.length > 0) {
        const byScope = new Map<string, GradeRecord[]>();
        for (const g of combinedTeacherGrades) {
          const k = `${g.studentId}::${g.subject.trim().toLowerCase()}::${g.quarter ?? 2}`;
          const arr = byScope.get(k) ?? [];
          arr.push(g);
          byScope.set(k, arr);
        }
        for (const g of addedOrEditedOwned) {
          const k = `${g.studentId}::${g.subject.trim().toLowerCase()}::${g.quarter ?? 2}`;
          const scope = byScope.get(k) ?? [];
          const bsbs = scope.filter((x) => x.assessmentType === 'bsb');
          const chsbs = scope.filter((x) => x.assessmentType === 'chsb');
          if (g.assessmentType === 'chsb') {
            if (bsbs.length === 0) {
              res.status(400).json({
                error: `Haqiqiy tartib bo‘yicha ${g.subject} (${g.quarter ?? 2}-chorak) uchun CHSBdan oldin BSB kiritilishi shart.`,
              });
              return;
            }
            const latestBsbDate = bsbs.reduce((m, x) => (x.date > m ? x.date : m), bsbs[0].date);
            if (g.date < latestBsbDate) {
              res.status(400).json({
                error: `CHSB sanasi (${g.date}) BSB sanasidan (${latestBsbDate}) oldin bo‘lishi mumkin emas.`,
              });
              return;
            }
          } else if (g.assessmentType === 'bsb' && chsbs.length > 0 && !existingGradeIdSet.has(g.id)) {
            const earliestChsbDate = chsbs.reduce((m, x) => (x.date < m ? x.date : m), chsbs[0].date);
            if (g.date > earliestChsbDate) {
              res.status(400).json({
                error: `BSB sanasi (${g.date}) CHSB sanasidan (${earliestChsbDate}) oldin bo‘lishi kerak.`,
              });
              return;
            }
          }
        }
      }

      const allowedAttendanceStatuses = new Set(['keldi', 'kechikdi', 'sababli', 'kelmadi']);
      const incomingAttendance = Array.isArray(incoming.attendanceRecords)
        ? incoming.attendanceRecords
        : currentDb.attendanceRecords;
      const untouchedAttendance = currentDb.attendanceRecords.filter(
        (a) => !allowedClassroomIds.has(a.classId)
      );
      const ownedIncomingAttendance = incomingAttendance.filter(
        (a) => allowedClassroomIds.has(a.classId) && allowedAttendanceStatuses.has(a.status)
      );

      // Enforce unique (studentId, lessonDate)
      const dedupedAttendanceMap = new Map<string, typeof ownedIncomingAttendance[number]>();
      for (const rec of [...untouchedAttendance, ...ownedIncomingAttendance]) {
        dedupedAttendanceMap.set(`${rec.studentId}::${rec.lessonDate}`, rec);
      }

      // Students: preserve students outside teacher's classrooms; allow add/edit/archive inside allowedClassroomIds
      const existingStudentsById = new Map(currentDb.students.map((s) => [s.id, s]));
      const untouchedStudents = currentDb.students.filter(
        (s) => !allowedClassroomIds.has(s.classroomId)
      );

      let nextStudents = currentDb.students;
      if (Array.isArray(incoming.students)) {
        const seenIds = new Set(untouchedStudents.map((s) => s.id));
        const managedIncoming: typeof currentDb.students = [];

        for (const rawStu of incoming.students) {
          if (!rawStu || typeof rawStu !== 'object') continue;
          const id = typeof rawStu.id === 'string' ? rawStu.id.trim() : '';
          const fullName = typeof rawStu.fullName === 'string' ? rawStu.fullName.trim().slice(0, 120) : '';
          const classroomId = typeof rawStu.classroomId === 'string' ? rawStu.classroomId : '';
          if (!id || !fullName || !allowedClassroomIds.has(classroomId)) continue;
          if (seenIds.has(id)) continue;

          const existingStu = existingStudentsById.get(id);
          if (existingStu && !allowedClassroomIds.has(existingStu.classroomId)) {
            continue;
          }

          seenIds.add(id);
          const safeAttendance = allowedAttendanceStatuses.has(rawStu.attendance)
            ? rawStu.attendance
            : existingStu?.attendance ?? 'keldi';
          const safeStatus = rawStu.status === 'archived' ? 'archived' : 'active';
          const safeBirthYear = Math.max(2000, Math.min(2022, Math.round(Number(rawStu.birthYear) || 2011)));
          const safeAvgGrade = Math.max(1, Math.min(5, Number(rawStu.averageGrade) || 4));
          const safeSeatRow = Math.max(1, Math.min(6, Math.round(Number(rawStu.seatRow) || 1)));
          const safeSeatCol = Math.max(1, Math.min(4, Math.round(Number(rawStu.seatCol) || 1)));

          managedIncoming.push({
            id,
            userId: existingStu?.userId,
            classroomId,
            fullName,
            studentCode:
              typeof rawStu.studentCode === 'string' && rawStu.studentCode.trim()
                ? rawStu.studentCode.trim().slice(0, 24)
                : existingStu?.studentCode ?? 'O-001',
            birthYear: safeBirthYear,
            status: safeStatus,
            parentPhone:
              typeof rawStu.parentPhone === 'string' && rawStu.parentPhone.trim()
                ? rawStu.parentPhone.trim().slice(0, 40)
                : 'Kiritilmagan',
            attendance: safeAttendance,
            averageGrade: safeAvgGrade,
            seatRow: safeSeatRow,
            seatCol: safeSeatCol,
            notes: typeof rawStu.notes === 'string' ? rawStu.notes.trim().slice(0, 400) : '',
            historyPreserved:
              typeof rawStu.historyPreserved === 'boolean'
                ? rawStu.historyPreserved
                : existingStu?.historyPreserved ?? true,
          });
        }

        nextStudents = [...untouchedStudents, ...managedIncoming];
      }

      const untouchedTransfers = currentDb.transfers.filter(
        (t) => !allowedClassroomIds.has(t.fromClassroomId) || !allowedClassroomIds.has(t.toClassroomId)
      );
      const allowedIncomingTransfers = Array.isArray(incoming.transfers)
        ? incoming.transfers.filter(
            (t) => allowedClassroomIds.has(t.fromClassroomId) && allowedClassroomIds.has(t.toClassroomId)
          )
        : currentDb.transfers.filter(
            (t) => allowedClassroomIds.has(t.fromClassroomId) && allowedClassroomIds.has(t.toClassroomId)
          );

      // Lessons: scope to allowedClassroomIds while sanitizing topic/textbookPage/dailyHomework
      const untouchedLessons = currentDb.lessons.filter(
        (l) => !allowedClassroomIds.has(l.classroomId)
      );
      const ownedLessons = Array.isArray(incoming.lessons)
        ? incoming.lessons
            .map(sanitizeLessonSlot)
            .filter((l): l is LessonSlot => l !== null && allowedClassroomIds.has(l.classroomId))
        : currentDb.lessons.filter((l) => allowedClassroomIds.has(l.classroomId));

      // Practice tests & attempts scoped cleanly
      const untouchedTests = currentDb.practiceTests.filter(
        (t) => t.classroomId !== 'all' && !allowedClassroomIds.has(t.classroomId)
      );
      const managedTests = Array.isArray(incoming.practiceTests)
        ? incoming.practiceTests
            .map((t) => sanitizePracticeTest(t, auth.fullName))
            .filter(
              (t): t is PracticeTest =>
                t !== null && (t.classroomId === 'all' || allowedClassroomIds.has(t.classroomId))
            )
        : currentDb.practiceTests.filter(
            (t) => t.classroomId === 'all' || allowedClassroomIds.has(t.classroomId)
          );
      const nextPracticeTests = [...managedTests, ...untouchedTests];
      const nextTestMap = new Map(nextPracticeTests.map((t) => [t.id, t]));

      const untouchedAttempts = currentDb.testAttempts.filter(
        (a) => !allowedClassroomIds.has(a.classroomId)
      );
      const ownedAttempts = Array.isArray(incoming.testAttempts)
        ? incoming.testAttempts
            .filter((a) => a && allowedClassroomIds.has(a.classroomId))
            .map((a) => {
              const matchedTest = nextTestMap.get(a.testId);
              return matchedTest ? scoreAttemptServerSide(a, matchedTest) : null;
            })
            .filter((a): a is TestAttempt => a !== null)
        : currentDb.testAttempts.filter((a) => allowedClassroomIds.has(a.classroomId));

      const updatedDb: ClassroomStoreState = {
        ...currentDb,
        users: ensureStudentLoginAccounts(nextStudents, currentDb.users),
        attendanceRecords: Array.from(dedupedAttendanceMap.values()),
        grades: [...ownedIncomingGrades, ...untouchedGrades],
        homeworks: Array.isArray(incoming.homeworks) ? incoming.homeworks : currentDb.homeworks,
        lessons: [...ownedLessons, ...untouchedLessons],
        graphics: Array.isArray(incoming.graphics) ? incoming.graphics : currentDb.graphics,
        notifications: Array.isArray(incoming.notifications)
          ? incoming.notifications
          : currentDb.notifications,
        students: nextStudents,
        transfers: [...allowedIncomingTransfers, ...untouchedTransfers],
        practiceTests: nextPracticeTests,
        testAttempts: [...ownedAttempts, ...untouchedAttempts],
        chatMessages: currentDb.chatMessages,
        libraryBooks: Array.isArray(currentDb.libraryBooks) ? currentDb.libraryBooks : [],
        videoLessons: Array.isArray(currentDb.videoLessons) ? currentDb.videoLessons : [],
        videoStudyNotes: Array.isArray(currentDb.videoStudyNotes) ? currentDb.videoStudyNotes : [],
        telegramLogs: Array.isArray(incoming.telegramLogs)
          ? incoming.telegramLogs
          : currentDb.telegramLogs,
        telegramConfig: incoming.telegramConfig
          ? sanitizeTelegramConfig(
              {
                ...incoming.telegramConfig,
                botToken:
                  typeof incoming.telegramConfig.botToken === 'string' &&
                  incoming.telegramConfig.botToken.trim()
                    ? incoming.telegramConfig.botToken.trim()
                    : currentDb.telegramConfig?.botToken ?? '',
              },
              currentDb.telegramConfig ?? INITIAL_STORE_STATE.telegramConfig
            )
          : currentDb.telegramConfig,
        monthlyTestConfig: incoming.monthlyTestConfig
          ? sanitizeMonthlyTestConfig(
              incoming.monthlyTestConfig,
              currentDb.monthlyTestConfig ?? INITIAL_STORE_STATE.monthlyTestConfig
            )
          : currentDb.monthlyTestConfig ?? INITIAL_STORE_STATE.monthlyTestConfig,
        classrooms: Array.isArray(incoming.classrooms)
          ? currentDb.classrooms.map((existingCls) => {
              if (!allowedClassroomIds.has(existingCls.id)) return existingCls;
              const updatedCls = incoming.classrooms?.find((c) => c.id === existingCls.id);
              return updatedCls?.gradingScale
                ? { ...existingCls, gradingScale: updatedCls.gradingScale }
                : existingCls;
            })
          : currentDb.classrooms,
        activeClassroomId: incoming.activeClassroomId ?? currentDb.activeClassroomId,
      };

      writeDb(updatedDb);
      await flushDbWrites();
      res.json({
        state: filterStateForUser(updatedDb, auth),
        syncedAt: new Date().toISOString(),
      });
      return;
    }

    // Admin: preserve stored password hashes if client omitted them, and recompute attempt scores server-side
    const existingHashById = new Map(currentDb.users.map((u) => [u.id, u.passwordHash]));
    const incomingUsers = Array.isArray(incoming.users) ? incoming.users : currentDb.users;
    const mergedUsers = incomingUsers.map((u) => {
      const existing = existingHashById.get(u.id);
      if (existing) {
        return { ...u, passwordHash: existing };
      }
      const rawPwd =
        u.passwordHash && u.passwordHash.trim()
          ? u.passwordHash.trim()
          : generateTemporaryPassword(12);
      const hashed = rawPwd.startsWith('scrypt$') ? rawPwd : hashPasswordScrypt(rawPwd);
      return {
        ...u,
        passwordHash: hashed,
        mustChangePassword: u.mustChangePassword ?? true,
      };
    });

    const nextPracticeTests = Array.isArray(incoming.practiceTests)
      ? incoming.practiceTests
          .map((t) => sanitizePracticeTest(t, auth.fullName))
          .filter((t): t is PracticeTest => t !== null)
      : currentDb.practiceTests;
    const adminTestMap = new Map(nextPracticeTests.map((t) => [t.id, t]));
    const nextTestAttempts = Array.isArray(incoming.testAttempts)
      ? incoming.testAttempts
          .map((a) => {
            const matchedTest = a ? adminTestMap.get(a.testId) : undefined;
            return matchedTest ? scoreAttemptServerSide(a, matchedTest) : null;
          })
          .filter((a): a is TestAttempt => a !== null)
      : currentDb.testAttempts;

    const existingAdminStudentMap = new Map(currentDb.students.map((s) => [s.id, s]));
    const nextAdminStudents = Array.isArray(incoming.students)
      ? incoming.students.map((s) => {
          const prevStu = existingAdminStudentMap.get(s.id);
          return prevStu
            ? {
                ...s,
                attendance: prevStu.attendance,
                averageGrade: prevStu.averageGrade,
              }
            : {
                ...s,
                attendance: 'keldi' as AttendanceStatus,
                averageGrade: 4,
              };
        })
      : currentDb.students;

    const existingHomeworkMap = new Map(currentDb.homeworks.map((h) => [h.id, h]));
    const nextAdminHomeworks = Array.isArray(incoming.homeworks)
      ? incoming.homeworks.map((hw) => {
          const prevHw = existingHomeworkMap.get(hw.id);
          return {
            ...hw,
            submissions: prevHw ? prevHw.submissions : {},
          };
        })
      : currentDb.homeworks;

    const updatedDb: ClassroomStoreState & {
      bsbChsbMigrated?: boolean;
      demoBsbChsbV2Seeded?: boolean;
      classChatMultiSeeded?: boolean;
      allStudentsChatSeeded?: boolean;
    } = {
      ...currentDb,
      ...incoming,
      students: nextAdminStudents,
      homeworks: nextAdminHomeworks,
      grades: currentDb.grades,
      attendanceRecords: currentDb.attendanceRecords,
      lessons: Array.isArray(incoming.lessons)
        ? incoming.lessons.map(sanitizeLessonSlot).filter((l): l is LessonSlot => l !== null)
        : currentDb.lessons,
      practiceTests: nextPracticeTests,
      testAttempts: nextTestAttempts,
      chatMessages: currentDb.chatMessages,
      libraryBooks: Array.isArray(currentDb.libraryBooks) ? currentDb.libraryBooks : [],
      videoLessons: Array.isArray(currentDb.videoLessons) ? currentDb.videoLessons : [],
      videoStudyNotes: Array.isArray(currentDb.videoStudyNotes) ? currentDb.videoStudyNotes : [],
      auditLogs: currentDb.auditLogs ?? [],
      telegramLogs: Array.isArray(incoming.telegramLogs)
        ? incoming.telegramLogs
        : currentDb.telegramLogs,
      telegramConfig: incoming.telegramConfig
        ? sanitizeTelegramConfig(
            {
              ...incoming.telegramConfig,
              botToken: '',
            },
            currentDb.telegramConfig ?? INITIAL_STORE_STATE.telegramConfig
          )
        : currentDb.telegramConfig,
      monthlyTestConfig: incoming.monthlyTestConfig
        ? sanitizeMonthlyTestConfig(
            incoming.monthlyTestConfig,
            currentDb.monthlyTestConfig ?? INITIAL_STORE_STATE.monthlyTestConfig
          )
        : currentDb.monthlyTestConfig ?? INITIAL_STORE_STATE.monthlyTestConfig,
      users: ensureStudentLoginAccounts(nextAdminStudents, mergedUsers),
      bsbChsbMigrated: true,
      demoBsbChsbV2Seeded: true,
      classChatMultiSeeded: true,
      allStudentsChatSeeded: true,
    };

    writeDb(updatedDb);
    await flushDbWrites();
    res.json({
      state: filterStateForUser(updatedDb, auth),
      syncedAt: new Date().toISOString(),
    });
    } catch (error) {
      console.error('Failed to persist store update:', error);
      res.status(500).json({ error: 'Ma’lumotlarni saqlashda xatolik yuz berdi.' });
    }
  });

  // --- Granular Concurrency-Safe Endpoints & Enterprise Modules ---

  app.post('/api/grades', requireAuth, (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    if (auth.role !== 'teacher') {
      res.status(403).json({ error: 'Faqat o‘qituvchi baho qo‘ya oladi. Administrator baho kirita olmaydi.' });
      return;
    }
    const db = readDb();
    const raw = (req.body ?? {}) as Partial<GradeRecord>;
    const normalizedType: AssessmentType =
      raw.assessmentType === 'bsb' || raw.assessmentType === 'chsb' ? raw.assessmentType : 'fb';
    const score = Number(raw.score);
    const maxScore = Number(raw.maxScore) || (normalizedType === 'fb' ? 10 : normalizedType === 'bsb' ? 50 : 40);
    if (normalizedType === 'fb' && (maxScore <= 0 || maxScore > 10 || score < 1 || score > maxScore)) {
      res.status(400).json({ error: 'Kunlik baho (FB) 1 dan 10 ballgacha bo‘lishi shart.' });
      return;
    }
    if (normalizedType !== 'fb' && (maxScore <= 0 || score < 0 || score > maxScore)) {
      res.status(400).json({ error: 'Baholash qiymati ruxsat etilgan diapazondan tashqarida.' });
      return;
    }

    const stu = db.students.find((s) => s.id === raw.studentId);
    const cls = db.classrooms.find((c) => c.id === (raw.classroomId || stu?.classroomId));
    if (!stu || !cls) {
      res.status(404).json({ error: 'O‘quvchi yoki sinf topilmadi.' });
      return;
    }

    const newGrade: GradeRecord = {
      id: `grd-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`,
      classroomId: cls.id,
      studentId: stu.id,
      subject: String(raw.subject || 'Umumiy').trim().slice(0, 80),
      assessmentType: normalizedType,
      score,
      maxScore,
      quarter: (raw.quarter as 1 | 2 | 3 | 4) || 2,
      ...(normalizedType === 'bsb' ? { bsbNumber: Number(raw.bsbNumber) || 1 } : {}),
      date: typeof raw.date === 'string' && raw.date ? raw.date.slice(0, 10) : new Date().toISOString().slice(0, 10),
      ...(raw.comment ? { comment: String(raw.comment).trim().slice(0, 300) } : {}),
    };

    const seqErr = validateBsbChsbSequence(newGrade, db.grades);
    if (seqErr) {
      res.status(400).json({ error: seqErr });
      return;
    }

    const notif: ParentNotification = {
      id: `ntf-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`,
      studentId: stu.id,
      studentName: stu.fullName,
      classroomId: cls.id,
      classroomName: cls.name,
      type: 'baho',
      title: `Yangi ${normalizedType.toUpperCase()}: ${newGrade.subject}`,
      message: `${stu.fullName} ${newGrade.subject} fanidan ${newGrade.score}/${newGrade.maxScore} ball oldi (${newGrade.date}).`,
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      read: false,
    };

    const draftDb: ClassroomStoreState = {
      ...db,
      grades: [newGrade, ...db.grades],
      notifications: [notif, ...db.notifications],
      auditLogs: appendAuditLog(db, {
        actorUserId: auth.userId,
        actorName: auth.fullName,
        actorRole: auth.role,
        action: 'GRADE_CREATE',
        targetType: 'grade',
        targetId: newGrade.id,
        details: `${stu.fullName} · ${newGrade.subject} (${newGrade.assessmentType.toUpperCase()}): ${newGrade.score}/${newGrade.maxScore}`,
        ip: req.ip,
      }),
    };
    const earlyAlerts = appendEarlyWarningNotificationsForStudent(draftDb, stu.id);
    const nextDb: ClassroomStoreState =
      earlyAlerts.length > 0
        ? { ...draftDb, notifications: [...earlyAlerts, ...draftDb.notifications] }
        : draftDb;
    writeDb(nextDb);
    res.status(201).json({ grade: newGrade, earlyAlertsCount: earlyAlerts.length, state: filterStateForUser(nextDb, auth) });
  });

  app.post('/api/grades/batch', requireAuth, (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    if (auth.role !== 'teacher') {
      res.status(403).json({ error: 'Faqat o‘qituvchi tezkor baho kirita oladi. Administrator baho kirita olmaydi.' });
      return;
    }
    const db = readDb();
    const {
      classroomId,
      subject,
      assessmentType,
      quarter,
      bsbNumber,
      maxScore,
      date,
      entries,
    } = (req.body ?? {}) as {
      classroomId?: string;
      subject?: string;
      assessmentType?: AssessmentType;
      quarter?: 1 | 2 | 3 | 4;
      bsbNumber?: number;
      maxScore?: number;
      date?: string;
      entries?: Array<{ studentId: string; score: number; comment?: string }>;
    };

    const cls = db.classrooms.find((c) => c.id === classroomId);
    if (!cls || !subject || !Array.isArray(entries) || entries.length === 0) {
      res.status(400).json({ error: 'Sinf, fan va baholar ro‘yxati yuborilishi shart.' });
      return;
    }

    const normType: AssessmentType =
      assessmentType === 'bsb' || assessmentType === 'chsb' ? assessmentType : 'fb';
    const effMax = Number(maxScore) || (normType === 'fb' ? 10 : normType === 'bsb' ? 50 : 40);
    const effDate = typeof date === 'string' && date ? date.slice(0, 10) : new Date().toISOString().slice(0, 10);
    const createdGrades: GradeRecord[] = [];
    const createdNotifs: ParentNotification[] = [];

    for (const item of entries) {
      const stu = db.students.find((s) => s.id === item.studentId && s.classroomId === cls.id);
      if (!stu) continue;
      const sc = Number(item.score);
      if (normType === 'fb' && (effMax <= 0 || effMax > 10 || sc < 1 || sc > effMax)) {
        res.status(400).json({ error: `${stu.fullName} uchun FB baho 1–${effMax} oralig‘ida bo‘lishi shart.` });
        return;
      }
      if (normType !== 'fb' && (effMax <= 0 || sc < 0 || sc > effMax)) {
        res.status(400).json({ error: `${stu.fullName} uchun ball diapazondan tashqarida.` });
        return;
      }
      const g: GradeRecord = {
        id: `grd-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`,
        classroomId: cls.id,
        studentId: stu.id,
        subject: subject.trim().slice(0, 80),
        assessmentType: normType,
        score: sc,
        maxScore: effMax,
        quarter: quarter || 2,
        ...(normType === 'bsb' ? { bsbNumber: Number(bsbNumber) || 1 } : {}),
        date: effDate,
        ...(item.comment ? { comment: item.comment.trim().slice(0, 300) } : {}),
      };
      const seqErr = validateBsbChsbSequence(g, [...createdGrades, ...db.grades]);
      if (seqErr) {
        res.status(400).json({ error: seqErr });
        return;
      }
      createdGrades.push(g);
      createdNotifs.push({
        id: `ntf-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`,
        studentId: stu.id,
        studentName: stu.fullName,
        classroomId: cls.id,
        classroomName: cls.name,
        type: 'baho',
        title: `Yangi ${normType.toUpperCase()}: ${g.subject}`,
        message: `${stu.fullName} ${g.subject} fanidan ${g.score}/${g.maxScore} ball oldi (${g.date}).`,
        createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        read: false,
      });
    }

    const draftDb: ClassroomStoreState = {
      ...db,
      grades: [...createdGrades, ...db.grades],
      notifications: [...createdNotifs, ...db.notifications],
      auditLogs: appendAuditLog(db, {
        actorUserId: auth.userId,
        actorName: auth.fullName,
        actorRole: auth.role,
        action: 'GRADE_BATCH_CREATE',
        targetType: 'classroom',
        targetId: cls.id,
        details: `${cls.name} · ${subject} (${normType.toUpperCase()}): ${createdGrades.length} nafar o‘quvchi tezkor baholandi.`,
        ip: req.ip,
      }),
    };
    const extraEarlyAlerts: ParentNotification[] = [];
    for (const g of createdGrades) {
      extraEarlyAlerts.push(...appendEarlyWarningNotificationsForStudent(draftDb, g.studentId));
    }
    const nextDb: ClassroomStoreState =
      extraEarlyAlerts.length > 0
        ? { ...draftDb, notifications: [...extraEarlyAlerts, ...draftDb.notifications] }
        : draftDb;
    writeDb(nextDb);
    res.status(201).json({ count: createdGrades.length, state: filterStateForUser(nextDb, auth) });
  });

  app.put('/api/grades/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    if (auth.role !== 'teacher') {
      res.status(403).json({ error: 'Faqat o‘qituvchi bahoni tahrirlay oladi. Administrator bahoni o‘zgartira olmaydi.' });
      return;
    }
    const db = readDb();
    const existing = db.grades.find((g) => g.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Baho qaydi topilmadi.' });
      return;
    }
    const patch = (req.body ?? {}) as Partial<GradeRecord>;
    const normalizedType: AssessmentType =
      patch.assessmentType === 'bsb' || patch.assessmentType === 'chsb' || patch.assessmentType === 'fb'
        ? patch.assessmentType
        : existing.assessmentType;
    const score = patch.score !== undefined ? Number(patch.score) : existing.score;
    const maxScore = patch.maxScore !== undefined ? Number(patch.maxScore) : existing.maxScore;

    if (normalizedType === 'fb' && (maxScore <= 0 || maxScore > 10 || score < 1 || score > maxScore)) {
      res.status(400).json({ error: 'Kunlik baho (FB) 1 dan 10 ballgacha bo‘lishi shart.' });
      return;
    }
    if (normalizedType !== 'fb' && (maxScore <= 0 || score < 0 || score > maxScore)) {
      res.status(400).json({ error: 'Baholash qiymati ruxsat etilgan diapazondan tashqarida.' });
      return;
    }

    const updated: GradeRecord = {
      ...existing,
      assessmentType: normalizedType,
      score,
      maxScore,
      quarter: (patch.quarter as 1 | 2 | 3 | 4) ?? existing.quarter ?? 2,
      date: typeof patch.date === 'string' && patch.date ? patch.date.slice(0, 10) : existing.date,
      subject: typeof patch.subject === 'string' && patch.subject.trim() ? patch.subject.trim().slice(0, 80) : existing.subject,
      comment: patch.comment !== undefined ? String(patch.comment).trim().slice(0, 300) : existing.comment,
    };
    const otherGrades = db.grades.filter((g) => g.id !== existing.id);
    const seqErr = validateBsbChsbSequence(updated, otherGrades);
    if (seqErr) {
      res.status(400).json({ error: seqErr });
      return;
    }

    const stu = db.students.find((s) => s.id === updated.studentId);
    const nextDb: ClassroomStoreState = {
      ...db,
      grades: db.grades.map((g) => (g.id === existing.id ? updated : g)),
      auditLogs: appendAuditLog(db, {
        actorUserId: auth.userId,
        actorName: auth.fullName,
        actorRole: auth.role,
        action: 'GRADE_UPDATE',
        targetType: 'grade',
        targetId: updated.id,
        details: `${stu?.fullName ?? updated.studentId} · ${updated.subject} (${updated.assessmentType.toUpperCase()}): ${existing.score}->${updated.score}/${updated.maxScore}`,
        ip: req.ip,
      }),
    };
    writeDb(nextDb);
    res.json({ grade: updated, state: filterStateForUser(nextDb, auth) });
  });

  app.delete('/api/grades/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    if (auth.role !== 'teacher') {
      res.status(403).json({ error: 'Faqat o‘qituvchi bahoni o‘chira oladi. Administrator bahoni o‘chira olmaydi.' });
      return;
    }
    const db = readDb();
    const existing = db.grades.find((g) => g.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Baho qaydi topilmadi.' });
      return;
    }
    const stu = db.students.find((s) => s.id === existing.studentId);
    const nextDb: ClassroomStoreState = {
      ...db,
      grades: db.grades.filter((g) => g.id !== existing.id),
      auditLogs: appendAuditLog(db, {
        actorUserId: auth.userId,
        actorName: auth.fullName,
        actorRole: auth.role,
        action: 'GRADE_DELETE',
        targetType: 'grade',
        targetId: existing.id,
        details: `${stu?.fullName ?? existing.studentId} · ${existing.subject} (${existing.assessmentType.toUpperCase()}) ${existing.score}/${existing.maxScore} o‘chirildi.`,
        ip: req.ip,
      }),
    };
    writeDb(nextDb);
    res.json({ ok: true, state: filterStateForUser(nextDb, auth) });
  });

  app.post('/api/attendance', requireAuth, (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    if (auth.role !== 'teacher') {
      res.status(403).json({ error: 'Faqat o‘qituvchi davomat belgilay oladi. Administrator davomat qo‘sha olmaydi.' });
      return;
    }
    const { studentId, classId, lessonDate, status } = (req.body ?? {}) as {
      studentId?: string;
      classId?: string;
      lessonDate?: string;
      status?: AttendanceStatus;
    };
    const allowed = new Set<AttendanceStatus>(['keldi', 'kechikdi', 'sababli', 'kelmadi']);
    if (!studentId || !status || !allowed.has(status)) {
      res.status(400).json({ error: 'Davomat ma’lumotlari yaroqsiz.' });
      return;
    }
    const db = readDb();
    const stu = db.students.find((s) => s.id === studentId);
    if (!stu) {
      res.status(404).json({ error: 'O‘quvchi topilmadi.' });
      return;
    }
    const cleanDate = lessonDate && /^\d{4}-\d{2}-\d{2}$/.test(lessonDate) ? lessonDate : new Date().toISOString().slice(0, 10);
    const effClassId = classId || stu.classroomId;
    const nowTs = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const existingIdx = db.attendanceRecords.findIndex(
      (r) => r.studentId === stu.id && r.lessonDate === cleanDate
    );
    const updatedRec: AttendanceRecord = {
      id: existingIdx >= 0 ? db.attendanceRecords[existingIdx].id : `att-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`,
      studentId: stu.id,
      classId: effClassId,
      lessonDate: cleanDate,
      status,
      markedBy: auth.fullName,
      updatedAt: nowTs,
    };
    const nextRecords =
      existingIdx >= 0
        ? db.attendanceRecords.map((r, i) => (i === existingIdx ? updatedRec : r))
        : [updatedRec, ...db.attendanceRecords];
    const draftDb: ClassroomStoreState = {
      ...db,
      attendanceRecords: nextRecords,
      students: db.students.map((s) => (s.id === stu.id ? { ...s, attendance: status } : s)),
      auditLogs: appendAuditLog(db, {
        actorUserId: auth.userId,
        actorName: auth.fullName,
        actorRole: auth.role,
        action: 'ATTENDANCE_MARK',
        targetType: 'student',
        targetId: stu.id,
        details: `${stu.fullName} (${cleanDate}): ${status}`,
        ip: req.ip,
      }),
    };
    const earlyAlerts =
      status === 'kechikdi' || status === 'kelmadi'
        ? appendEarlyWarningNotificationsForStudent(draftDb, stu.id)
        : [];
    const nextDb: ClassroomStoreState =
      earlyAlerts.length > 0
        ? { ...draftDb, notifications: [...earlyAlerts, ...draftDb.notifications] }
        : draftDb;
    writeDb(nextDb);
    res.json({ record: updatedRec, earlyAlertsCount: earlyAlerts.length, state: filterStateForUser(nextDb, auth) });
  });

  app.post('/api/attendance/mark-all', requireAuth, (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    if (auth.role !== 'teacher') {
      res.status(403).json({ error: 'Faqat o‘qituvchi davomat belgilay oladi. Administrator davomat qo‘sha olmaydi.' });
      return;
    }
    const { classroomId, lessonDate } = (req.body ?? {}) as {
      classroomId?: string;
      lessonDate?: string;
    };
    const db = readDb();
    const cleanDate =
      lessonDate && /^\d{4}-\d{2}-\d{2}$/.test(lessonDate)
        ? lessonDate
        : new Date().toISOString().slice(0, 10);
    const targetStudents = db.students.filter(
      (s) =>
        s.status !== 'archived' &&
        (!classroomId || classroomId === 'all' || s.classroomId === classroomId)
    );
    if (targetStudents.length === 0) {
      res.status(400).json({ error: 'Faol o‘quvchilar topilmadi.' });
      return;
    }

    const nowTs = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const targetIds = new Set(targetStudents.map((s) => s.id));
    const mapByKey = new Map<string, AttendanceRecord>();
    for (const r of db.attendanceRecords) {
      mapByKey.set(`${r.studentId}::${r.lessonDate}`, r);
    }
    for (const stu of targetStudents) {
      const k = `${stu.id}::${cleanDate}`;
      const existing = mapByKey.get(k);
      mapByKey.set(k, {
        id: existing?.id ?? `att-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`,
        studentId: stu.id,
        classId: stu.classroomId,
        lessonDate: cleanDate,
        status: 'keldi',
        markedBy: auth.fullName,
        updatedAt: nowTs,
      });
    }

    const nextDb: ClassroomStoreState = {
      ...db,
      attendanceRecords: Array.from(mapByKey.values()),
      students: db.students.map((s) => (targetIds.has(s.id) ? { ...s, attendance: 'keldi' } : s)),
      auditLogs: appendAuditLog(db, {
        actorUserId: auth.userId,
        actorName: auth.fullName,
        actorRole: auth.role,
        action: 'ATTENDANCE_MARK_ALL',
        targetType: 'classroom',
        targetId: classroomId || 'all',
        details: `${cleanDate} sanasida ${targetStudents.length} nafar o‘quvchi "Hamma keldi" deb belgilandi.`,
        ip: req.ip,
      }),
    };
    writeDb(nextDb);
    res.json({
      ok: true,
      markedCount: targetStudents.length,
      state: filterStateForUser(nextDb, auth),
    });
  });

  app.post('/api/students/import', requireAuth, (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    if (auth.role !== 'admin' && auth.role !== 'teacher') {
      res.status(403).json({ error: 'Faqat administrator yoki o‘qituvchi o‘quvchi import qila oladi.' });
      return;
    }
    const { classroomId, rows } = (req.body ?? {}) as {
      classroomId?: string;
      rows?: Array<{
        fullName?: string;
        studentCode?: string;
        birthYear?: number;
        parentPhone?: string;
        notes?: string;
      }>;
    };
    const db = readDb();
    const cls = db.classrooms.find((c) => c.id === classroomId);
    if (!cls || !Array.isArray(rows) || rows.length === 0) {
      res.status(400).json({ error: 'Sinf va import qilinadigan o‘quvchilar ro‘yxati talab qilinadi.' });
      return;
    }

    const addedStudents: Student[] = [];
    const createdCredentials: Array<{ fullName: string; email: string; tempPassword: string }> = [];
    let nextUsers = [...db.users];
    const usedEmails = new Set(nextUsers.map((u) => u.email.trim().toLowerCase()));

    for (let i = 0; i < Math.min(rows.length, 200); i += 1) {
      const r = rows[i];
      const fullName = typeof r?.fullName === 'string' ? r.fullName.trim().slice(0, 120) : '';
      if (!fullName) continue;
      const stuId = `stu-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
      const studentCode =
        typeof r.studentCode === 'string' && r.studentCode.trim()
          ? r.studentCode.trim().slice(0, 24)
          : `SS-${Math.floor(1000 + Math.random() * 9000)}`;
      const stu: Student = {
        id: stuId,
        classroomId: cls.id,
        fullName,
        studentCode,
        birthYear: Math.max(2005, Math.min(2020, Number(r.birthYear) || 2011)),
        status: 'active',
        parentPhone:
          typeof r.parentPhone === 'string' && r.parentPhone.trim()
            ? r.parentPhone.trim().slice(0, 40)
            : '+998 90 000 00 00',
        attendance: 'keldi',
        averageGrade: 4.5,
        seatRow: (i % 3) + 1,
        seatCol: (Math.floor(i / 3) % 3) + 1,
        notes: typeof r.notes === 'string' ? r.notes.trim().slice(0, 300) : '',
        historyPreserved: true,
      };
      addedStudents.push(stu);

      const slug = fullName.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '') || stuId;
      let email = `${slug}.${studentCode.toLowerCase().replace(/[^a-z0-9]/g, '')}@sinfreja.uz`;
      let c = 1;
      while (usedEmails.has(email)) {
        c += 1;
        email = `${slug}.${c}@sinfreja.uz`;
      }
      usedEmails.add(email);
      const tempPassword = generateTemporaryPassword(10);
      nextUsers.push({
        id: `usr-${stuId}`,
        fullName,
        email,
        passwordHash: hashPasswordScrypt(tempPassword),
        role: 'student',
        isActive: true,
        mustChangePassword: true,
        createdAt: new Date().toISOString().slice(0, 10),
        linkedStudentId: stuId,
      });
      createdCredentials.push({ fullName, email, tempPassword });
    }

    if (addedStudents.length === 0) {
      res.status(400).json({ error: 'Import faylida yaroqli o‘quvchi qatori topilmadi.' });
      return;
    }

    const nextDb: ClassroomStoreState = {
      ...db,
      students: [...db.students, ...addedStudents],
      users: nextUsers,
      auditLogs: appendAuditLog(db, {
        actorUserId: auth.userId,
        actorName: auth.fullName,
        actorRole: auth.role,
        action: 'STUDENTS_IMPORT',
        targetType: 'classroom',
        targetId: cls.id,
        details: `${cls.name} sinfiga ${addedStudents.length} nafar o‘quvchi Excel/CSV orqali import qilindi.`,
        ip: req.ip,
      }),
    };
    writeDb(nextDb);
    res.status(201).json({
      importedCount: addedStudents.length,
      credentials: createdCredentials,
      state: filterStateForUser(nextDb, auth),
    });
  });

  app.get('/api/audit-logs', requireAuth, (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    if (auth.role !== 'admin' && auth.role !== 'teacher') {
      res.status(403).json({ error: 'Audit jurnalini faqat administrator yoki o‘qituvchi ko‘ra oladi.' });
      return;
    }
    const db = readDb();
    res.json({ logs: db.auditLogs ?? [] });
  });

  app.get('/api/backups', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.authUser?.role !== 'admin') {
      res.status(403).json({ error: 'Zaxira nusxalarni faqat administrator boshqara oladi.' });
      return;
    }
    res.json({ backups: listBackupSnapshots(DATA_DIR) });
  });

  app.post('/api/backups/create', requireAuth, (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    if (auth.role !== 'admin') {
      res.status(403).json({ error: 'Zaxira nusxa yaratish faqat administrator uchun ruxsat etilgan.' });
      return;
    }
    const db = readDb();
    const meta = createBackupSnapshot(DATA_DIR, db, `manual-${Date.now().toString(36)}`);
    const nextDb: ClassroomStoreState = {
      ...db,
      auditLogs: appendAuditLog(db, {
        actorUserId: auth.userId,
        actorName: auth.fullName,
        actorRole: auth.role,
        action: 'BACKUP_CREATED',
        targetType: 'backup',
        targetId: meta.filename,
        details: `Qo‘lda zaxira nusxa yaratildi (${meta.studentsCount} o‘quvchi, ${meta.gradesCount} baho).`,
        ip: req.ip,
      }),
    };
    writeDb(nextDb);
    res.status(201).json({ backup: meta, backups: listBackupSnapshots(DATA_DIR) });
  });

  app.get('/api/backups/:filename', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.authUser?.role !== 'admin') {
      res.status(403).json({ error: 'Ruxsat yo‘q.' });
      return;
    }
    const rawName = String(req.params.filename || '');
    const resolved = resolveBackupFile(DATA_DIR, rawName);
    if (!resolved) {
      res.status(404).json({ error: 'Zaxira fayli topilmadi.' });
      return;
    }
    res.download(resolved, path.basename(resolved));
  });

  app.get('/api/certificates/:studentId/pdf', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const auth = req.authUser!;
      const db = readDb();
      const student = db.students.find((s) => s.id === req.params.studentId);
      if (!student) {
        res.status(404).json({ error: 'O‘quvchi topilmadi.' });
        return;
      }
      if ((auth.role === 'student' || auth.role === 'parent') && auth.linkedStudentId !== student.id) {
        res.status(403).json({ error: 'Faqat o‘zingizga tegishli guvohnomani yuklab olishingiz mumkin.' });
        return;
      }
      const classroom = db.classrooms.find((c) => c.id === student.classroomId) ?? db.classrooms[0];
      const school = (db.schools ?? []).find((s) => s.id === classroom?.schoolId) ?? (db.schools ?? [])[0];
      const pdfBuf = await generateStudentCertificatePdf({
        student,
        classroom,
        school,
        grades: db.grades,
        homeworks: db.homeworks,
        attendanceRecords: db.attendanceRecords,
        achievements: db.achievements ?? [],
        issuedBy: auth.fullName,
      });

      const nextDb: ClassroomStoreState = {
        ...db,
        auditLogs: appendAuditLog(db, {
          actorUserId: auth.userId,
          actorName: auth.fullName,
          actorRole: auth.role,
          action: 'CERTIFICATE_PDF_EXPORT',
          targetType: 'student',
          targetId: student.id,
          details: `${student.fullName} uchun rasmiy o‘qish joyidan PDF ma’lumotnoma yuklab olindi.`,
          ip: req.ip,
        }),
      };
      writeDb(nextDb);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="guvohnoma-${student.studentCode}.pdf"`);
      res.send(pdfBuf);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'PDF guvohnoma yaratishda xatolik yuz berdi.',
      });
    }
  });

  app.post('/api/substitutions', requireAuth, (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    if (auth.role !== 'admin' && auth.role !== 'teacher') {
      res.status(403).json({ error: 'Ruxsat yo‘q.' });
      return;
    }
    const { classroomId, lessonDate, period, subject, originalTeacher, substituteTeacher, reason } =
      (req.body ?? {}) as Partial<LessonSubstitution>;
    if (!classroomId || !subject || !substituteTeacher) {
      res.status(400).json({ error: 'Sinf, fan va almashtiruvchi o‘qituvchi ko‘rsatilishi shart.' });
      return;
    }
    const db = readDb();
    const item: LessonSubstitution = {
      id: `sub-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`,
      classroomId,
      lessonDate: lessonDate || new Date().toISOString().slice(0, 10),
      period: Math.max(1, Math.min(8, Number(period) || 1)),
      subject: subject.trim().slice(0, 80),
      originalTeacher: (originalTeacher || 'Asosiy o‘qituvchi').trim().slice(0, 100),
      substituteTeacher: substituteTeacher.trim().slice(0, 100),
      reason: (reason || 'Dars almashtirish (zamena)').trim().slice(0, 240),
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      createdBy: auth.fullName,
    };
    const nextDb: ClassroomStoreState = {
      ...db,
      substitutions: [item, ...(db.substitutions ?? [])],
      auditLogs: appendAuditLog(db, {
        actorUserId: auth.userId,
        actorName: auth.fullName,
        actorRole: auth.role,
        action: 'SUBSTITUTION_CREATE',
        targetType: 'substitution',
        targetId: item.id,
        details: `${item.lessonDate} (${item.period}-para) · ${item.subject}: ${item.originalTeacher} -> ${item.substituteTeacher}`,
        ip: req.ip,
      }),
    };
    writeDb(nextDb);
    res.status(201).json({ substitution: item, state: filterStateForUser(nextDb, auth) });
  });

  app.delete('/api/substitutions/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    if (auth.role !== 'admin' && auth.role !== 'teacher') {
      res.status(403).json({ error: 'Ruxsat yo‘q.' });
      return;
    }
    const db = readDb();
    const nextDb: ClassroomStoreState = {
      ...db,
      substitutions: (db.substitutions ?? []).filter((s) => s.id !== req.params.id),
    };
    writeDb(nextDb);
    res.json({ ok: true, state: filterStateForUser(nextDb, auth) });
  });

  app.post('/api/curriculum-plans', requireAuth, (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    if (auth.role !== 'admin' && auth.role !== 'teacher') {
      res.status(403).json({ error: 'Ruxsat yo‘q.' });
      return;
    }
    const body = (req.body ?? {}) as Partial<CurriculumPlanItem>;
    if (!body.classroomId || !body.subject || !body.topic) {
      res.status(400).json({ error: 'Sinf, fan va mavzu nomi kiritilishi shart.' });
      return;
    }
    const db = readDb();
    const item: CurriculumPlanItem = {
      id: `ktp-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`,
      classroomId: body.classroomId,
      subject: body.subject.trim().slice(0, 80),
      quarter: (body.quarter as 1 | 2 | 3 | 4) || 2,
      lessonNumber: Math.max(1, Number(body.lessonNumber) || 1),
      topic: body.topic.trim().slice(0, 240),
      plannedDate: body.plannedDate || new Date().toISOString().slice(0, 10),
      status: body.status === 'completed' ? 'completed' : 'planned',
      homework: body.homework?.trim().slice(0, 240),
    };
    const nextDb: ClassroomStoreState = {
      ...db,
      curriculumPlans: [...(db.curriculumPlans ?? []), item],
    };
    writeDb(nextDb);
    res.status(201).json({ item, state: filterStateForUser(nextDb, auth) });
  });

  app.patch('/api/curriculum-plans/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    if (auth.role !== 'admin' && auth.role !== 'teacher') {
      res.status(403).json({ error: 'Ruxsat yo‘q.' });
      return;
    }
    const db = readDb();
    const status = req.body?.status === 'completed' ? 'completed' : 'planned';
    const nextDb: ClassroomStoreState = {
      ...db,
      curriculumPlans: (db.curriculumPlans ?? []).map((p) =>
        p.id === req.params.id ? { ...p, status } : p
      ),
    };
    writeDb(nextDb);
    res.json({ ok: true, state: filterStateForUser(nextDb, auth) });
  });

  app.post('/api/schools', requireAuth, (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    if (auth.role !== 'admin') {
      res.status(403).json({ error: 'Maktab qo‘shish faqat tuman/tizim administratori uchun.' });
      return;
    }
    const { name, district, address, director } = (req.body ?? {}) as Partial<SchoolProfile>;
    if (!name || !district) {
      res.status(400).json({ error: 'Maktab nomi va tuman kiritilishi shart.' });
      return;
    }
    const db = readDb();
    const school: SchoolProfile = {
      id: `sch-${Date.now().toString(36)}`,
      name: name.trim().slice(0, 120),
      district: district.trim().slice(0, 80),
      address: (address || '').trim().slice(0, 160),
      director: (director || auth.fullName).trim().slice(0, 100),
      isActive: true,
    };
    const nextDb: ClassroomStoreState = {
      ...db,
      schools: [...(db.schools ?? []), school],
      activeSchoolId: school.id,
      auditLogs: appendAuditLog(db, {
        actorUserId: auth.userId,
        actorName: auth.fullName,
        actorRole: auth.role,
        action: 'SCHOOL_CREATE',
        targetType: 'school',
        targetId: school.id,
        details: `Yangi maktab qo‘shildi: ${school.name} (${school.district})`,
        ip: req.ip,
      }),
    };
    writeDb(nextDb);
    res.status(201).json({ school, state: filterStateForUser(nextDb, auth) });
  });

  app.post('/api/schools/select', requireAuth, (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    if (auth.role !== 'admin' && auth.role !== 'teacher') {
      res.status(403).json({ error: 'Ruxsat yo‘q.' });
      return;
    }
    const { schoolId } = (req.body ?? {}) as { schoolId?: string };
    const db = readDb();
    const exists = (db.schools ?? []).some((s) => s.id === schoolId);
    if (!exists || !schoolId) {
      res.status(404).json({ error: 'Maktab topilmadi.' });
      return;
    }
    const firstSchoolClass = db.classrooms.find((c) => c.schoolId === schoolId);
    const nextDb: ClassroomStoreState = {
      ...db,
      activeSchoolId: schoolId,
      ...(firstSchoolClass ? { activeClassroomId: firstSchoolClass.id } : {}),
    };
    writeDb(nextDb);
    res.json({ ok: true, state: filterStateForUser(nextDb, auth) });
  });

  app.get('/api/parent-messages', requireAuth, (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    const db = readDb();
    const all = db.parentMessages ?? [];
    const scoped =
      auth.role === 'parent' || auth.role === 'student'
        ? all.filter((m) => m.studentId === auth.linkedStudentId)
        : all;
    res.json({ messages: scoped });
  });

  app.post('/api/parent-messages', requireAuth, (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    const { studentId, recipientTeacherName, text } = (req.body ?? {}) as {
      studentId?: string;
      recipientTeacherName?: string;
      text?: string;
    };
    if (!text || !text.trim()) {
      res.status(400).json({ error: 'Xabar matni bo‘sh bo‘lmasligi kerak.' });
      return;
    }
    const db = readDb();
    const targetStudentId =
      auth.role === 'parent' || auth.role === 'student' ? auth.linkedStudentId : studentId;
    const stu = db.students.find((s) => s.id === targetStudentId);
    if (!stu) {
      res.status(404).json({ error: 'O‘quvchi topilmadi.' });
      return;
    }
    const msg: ParentTeacherMessage = {
      id: `pmsg-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`,
      studentId: stu.id,
      studentName: stu.fullName,
      classroomId: stu.classroomId,
      senderUserId: auth.userId,
      senderName: auth.fullName,
      senderRole: auth.role,
      recipientTeacherName: recipientTeacherName?.trim().slice(0, 100),
      text: text.trim().slice(0, 1000),
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      read: false,
    };
    const nextDb: ClassroomStoreState = {
      ...db,
      parentMessages: [msg, ...(db.parentMessages ?? [])].slice(0, 400),
    };
    writeDb(nextDb);
    res.status(201).json({ message: msg, state: filterStateForUser(nextDb, auth) });
  });

  app.post('/api/exams', requireAuth, (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    if (auth.role !== 'admin' && auth.role !== 'teacher') {
      res.status(403).json({ error: 'Ruxsat yo‘q.' });
      return;
    }
    const body = (req.body ?? {}) as Partial<ExamEvent>;
    if (!body.classroomId || !body.subject || !body.title || !body.examDate) {
      res.status(400).json({ error: 'Imtihon ma’lumotlari to‘liq emas.' });
      return;
    }
    const db = readDb();
    const ev: ExamEvent = {
      id: `exm-${Date.now().toString(36)}`,
      classroomId: body.classroomId,
      subject: body.subject.trim().slice(0, 80),
      title: body.title.trim().slice(0, 140),
      examDate: body.examDate.slice(0, 10),
      examTime: (body.examTime || '09:00').slice(0, 10),
      room: (body.room || '204-xona').slice(0, 40),
      examType: body.examType === 'chsb' || body.examType === 'olimpiada' || body.examType === 'imtihon' ? body.examType : 'bsb',
      notes: body.notes?.trim().slice(0, 300),
      createdBy: auth.fullName,
    };
    const nextDb: ClassroomStoreState = {
      ...db,
      examEvents: [ev, ...(db.examEvents ?? [])],
    };
    writeDb(nextDb);
    res.status(201).json({ exam: ev, state: filterStateForUser(nextDb, auth) });
  });

  app.delete('/api/exams/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    if (auth.role !== 'admin' && auth.role !== 'teacher') {
      res.status(403).json({ error: 'Ruxsat yo‘q.' });
      return;
    }
    const db = readDb();
    const nextDb: ClassroomStoreState = {
      ...db,
      examEvents: (db.examEvents ?? []).filter((e) => e.id !== req.params.id),
    };
    writeDb(nextDb);
    res.json({ ok: true, state: filterStateForUser(nextDb, auth) });
  });

  app.post('/api/achievements', requireAuth, (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    if (auth.role !== 'admin' && auth.role !== 'teacher') {
      res.status(403).json({ error: 'Faqat o‘qituvchi yoki administrator yutuq qo‘sha oladi.' });
      return;
    }
    const body = (req.body ?? {}) as Partial<StudentAchievement>;
    if (!body.studentId || !body.title) {
      res.status(400).json({ error: 'O‘quvchi va yutuq nomi kiritilishi shart.' });
      return;
    }
    const db = readDb();
    const item: StudentAchievement = {
      id: `ach-${Date.now().toString(36)}`,
      studentId: body.studentId,
      title: body.title.trim().slice(0, 140),
      category: body.category || 'fan',
      awardLevel: body.awardLevel || 'maktab',
      date: body.date || new Date().toISOString().slice(0, 10),
      description: (body.description || '').trim().slice(0, 400),
      verifiedBy: auth.fullName,
    };
    const nextDb: ClassroomStoreState = {
      ...db,
      achievements: [item, ...(db.achievements ?? [])],
    };
    writeDb(nextDb);
    res.status(201).json({ achievement: item, state: filterStateForUser(nextDb, auth) });
  });

  app.delete('/api/achievements/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    if (auth.role !== 'admin' && auth.role !== 'teacher') {
      res.status(403).json({ error: 'Ruxsat yo‘q.' });
      return;
    }
    const db = readDb();
    const nextDb: ClassroomStoreState = {
      ...db,
      achievements: (db.achievements ?? []).filter((a) => a.id !== req.params.id),
    };
    writeDb(nextDb);
    res.json({ ok: true, state: filterStateForUser(nextDb, auth) });
  });

  app.post('/api/ai/early-warning', requireAuth, async (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    if (auth.role !== 'admin' && auth.role !== 'teacher') {
      res.status(403).json({ error: 'Ruxsat yo‘q.' });
      return;
    }
    const db = readDb();
    const classroomId = typeof req.body?.classroomId === 'string' ? req.body.classroomId : undefined;
    const metrics = computeDeterministicAtRiskMetrics(db, classroomId);
    try {
      const result = await analyzeAtRiskStudentsWithGemini(db, classroomId);
      res.json(result);
    } catch (err) {
      res.status(503).json({
        error: err instanceof Error ? err.message : 'Gemini AI tahlili mavjud emas.',
        metrics,
      });
    }
  });

  app.post('/api/ai/weekly-parent-report', requireAuth, async (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    const db = readDb();
    const targetStudentId =
      auth.role === 'parent' || auth.role === 'student'
        ? auth.linkedStudentId
        : typeof req.body?.studentId === 'string'
          ? req.body.studentId
          : auth.linkedStudentId;
    const student = db.students.find((s) => s.id === targetStudentId);
    if (!student) {
      res.status(404).json({ error: 'O‘quvchi topilmadi.' });
      return;
    }
    const classroom = db.classrooms.find((c) => c.id === student.classroomId) ?? db.classrooms[0];
    try {
      const report = await generateWeeklyParentReportWithGemini({
        student,
        classroom,
        grades: db.grades,
        homeworks: db.homeworks,
        attendanceRecords: db.attendanceRecords,
      });
      res.json({ studentName: student.fullName, classroomName: classroom.name, ...report });
    } catch (err) {
      res.status(503).json({
        error: err instanceof Error ? err.message : 'Gemini haftalik hisobotni yaratib bo‘lmadi.',
      });
    }
  });

  app.post('/api/ai/study-plan', requireAuth, async (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    const db = readDb();
    const targetStudentId =
      auth.role === 'student' || auth.role === 'parent'
        ? auth.linkedStudentId
        : typeof req.body?.studentId === 'string'
          ? req.body.studentId
          : auth.linkedStudentId;
    const student = db.students.find((s) => s.id === targetStudentId);
    if (!student) {
      res.status(404).json({ error: 'O‘quvchi topilmadi.' });
      return;
    }
    const classroom = db.classrooms.find((c) => c.id === student.classroomId) ?? db.classrooms[0];
    const mastery = computeStudentKnowledgeMap(student.id, db.practiceTests, db.testAttempts);
    const weakTopics = mastery.filter((m) => m.percent < 80);

    try {
      const generated = await generatePersonalStudyPlanWithGemini({
        student,
        classroom,
        weakTopics: weakTopics.length > 0 ? weakTopics : mastery.slice(0, 3),
      });
      const plan: PersonalStudyPlan = {
        id: `stp-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`,
        studentId: student.id,
        createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        ...generated,
      };
      const nextDb: ClassroomStoreState = {
        ...db,
        studyPlans: [plan, ...(db.studyPlans ?? [])].slice(0, 200),
      };
      writeDb(nextDb);
      res.status(201).json({ plan, weakTopics, state: filterStateForUser(nextDb, auth) });
    } catch (err) {
      res.status(503).json({
        error: err instanceof Error ? err.message : 'Gemini shaxsiy tayyorgarlik rejasini yaratib bo‘lmadi.',
        weakTopics,
      });
    }
  });

  app.post('/api/ai/school-qa', requireAuth, async (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    const rawQuestion = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    if (rawQuestion.length < 2 || rawQuestion.length > 500) {
      res.status(400).json({ error: 'Savol 2 dan 500 belgigacha bo‘lishi kerak.' });
      return;
    }

    const db = readDb();
    const scopedState = filterStateForUser(db, auth);
    const focusStudentId =
      auth.role === 'student' || auth.role === 'parent'
        ? auth.linkedStudentId
        : typeof req.body?.studentId === 'string' && req.body.studentId.trim()
          ? req.body.studentId.trim()
          : auth.linkedStudentId;

    const tzNow = getZonedDateTime(new Date(), 'Asia/Tashkent');
    const todayIso = tzNow.dateStr;
    const todayMidUtc = new Date(`${todayIso}T12:00:00Z`);
    const tomorrowMidUtc = new Date(todayMidUtc.getTime() + 24 * 60 * 60 * 1000);
    const dayMeta: Record<number, { label: string; code: string }> = {
      0: { label: 'Yakshanba', code: 'Du' },
      1: { label: 'Dushanba', code: 'Du' },
      2: { label: 'Seshanba', code: 'Se' },
      3: { label: 'Chorshanba', code: 'Ch' },
      4: { label: 'Payshanba', code: 'Pa' },
      5: { label: 'Juma', code: 'Ju' },
      6: { label: 'Shanba', code: 'Sha' },
    };
    const todayInfo = dayMeta[todayMidUtc.getUTCDay()] ?? { label: 'Dushanba', code: 'Du' };
    const tomorrowDow = tomorrowMidUtc.getUTCDay();
    const tomorrowInfo = dayMeta[tomorrowDow] ?? { label: 'Dushanba', code: 'Du' };

    try {
      const result = await answerScopedSchoolQuestionWithGemini({
        question: rawQuestion,
        role: auth.role,
        actorName: auth.fullName,
        scopedState,
        focusStudentId,
        dateContext: {
          todayIso,
          todayWeekDayLabel: todayInfo.label,
          todayWeekDayCode: todayInfo.code,
          tomorrowWeekDayLabel: tomorrowInfo.label,
          tomorrowWeekDayCode: tomorrowInfo.code,
          isTomorrowSunday: tomorrowDow === 0,
        },
      });
      res.json(result);
    } catch (err) {
      res.status(503).json({
        error: err instanceof Error ? err.message : 'Savol-javob yordamchisi hozircha ishlamayapti.',
      });
    }
  });

  app.post('/api/ai/student-tutor', requireAuth, async (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    const rawMessages = Array.isArray(req.body?.messages) ? req.body.messages : [];
    const normalizedMessages = rawMessages
      .filter(
        (m: unknown): m is { role: 'user' | 'assistant'; text: string } =>
          Boolean(m) &&
          typeof m === 'object' &&
          ((m as { role?: unknown }).role === 'user' ||
            (m as { role?: unknown }).role === 'assistant') &&
          typeof (m as { text?: unknown }).text === 'string' &&
          (m as { text: string }).text.trim().length > 0
      )
      .slice(-10)
      .map((m: { role: 'user' | 'assistant'; text: string }) => ({
        role: m.role,
        text: m.text.trim().slice(0, 1500),
      }));

    if (normalizedMessages.length === 0) {
      res.status(400).json({ error: 'Kamida bitta savol yoki xabar kiriting.' });
      return;
    }

    const db = readDb();
    const targetStudentId =
      auth.role === 'student' || auth.role === 'parent'
        ? auth.linkedStudentId
        : typeof req.body?.studentId === 'string' && req.body.studentId.trim()
          ? req.body.studentId.trim()
          : auth.linkedStudentId;
    const student = db.students.find((s) => s.id === targetStudentId);
    const classroom = student
      ? db.classrooms.find((c) => c.id === student.classroomId)
      : undefined;

    const subject =
      typeof req.body?.subject === 'string' && req.body.subject.trim()
        ? req.body.subject.trim().slice(0, 80)
        : 'Umumiy';
    const topic =
      typeof req.body?.topic === 'string' && req.body.topic.trim()
        ? req.body.topic.trim().slice(0, 160)
        : undefined;

    try {
      const result = await runStudentTutorWithGemini({
        subject,
        topic,
        studentName: student?.fullName ?? auth.fullName,
        gradeLevel: classroom?.name ?? 'Maktab sinfi',
        messages: normalizedMessages,
      });
      res.json(result);
    } catch (err) {
      res.status(503).json({
        error: err instanceof Error ? err.message : 'AI repetitor hozircha javob bera olmayapti.',
      });
    }
  });

  app.post('/api/ai/grade-draft', requireAuth, async (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    if (auth.role !== 'teacher') {
      res.status(403).json({ error: 'Bu funksiya faqat o‘qituvchi uchun.' });
      return;
    }

    const workText = typeof req.body?.workText === 'string' ? req.body.workText.trim() : '';
    if (workText.length < 10 || workText.length > 12000) {
      res.status(400).json({ error: 'Yozma ish yoki insho matni 10 dan 12000 belgigacha bo‘lishi kerak.' });
      return;
    }

    const subject =
      typeof req.body?.subject === 'string' && req.body.subject.trim()
        ? req.body.subject.trim().slice(0, 80)
        : 'Ona tili va adabiyot';
    const rawMaxScore = Number(req.body?.maxScore);
    const maxScore =
      Number.isFinite(rawMaxScore) && rawMaxScore >= 1 && rawMaxScore <= 100
        ? Math.round(rawMaxScore)
        : 10;
    const studentName =
      typeof req.body?.studentName === 'string' && req.body.studentName.trim()
        ? req.body.studentName.trim().slice(0, 120)
        : 'O‘quvchi';
    const assignmentTitle =
      typeof req.body?.assignmentTitle === 'string' && req.body.assignmentTitle.trim()
        ? req.body.assignmentTitle.trim().slice(0, 160)
        : 'Yozma ish / insho';
    const rubric =
      typeof req.body?.rubric === 'string' && req.body.rubric.trim()
        ? req.body.rubric.trim().slice(0, 800)
        : undefined;

    try {
      const result = await draftEssayEvaluationWithGemini({
        teacherName: auth.fullName,
        studentName,
        subject,
        assignmentTitle,
        maxScore,
        rubric,
        workText,
      });
      res.json({
        draftOnly: true,
        ...result,
      });
    } catch (err) {
      res.status(503).json({
        error: err instanceof Error ? err.message : 'AI qoralama tahlilini yaratib bo‘lmadi.',
      });
    }
  });

  app.post('/api/ai/explain', requireAuth, async (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    if (query.length < 2 || query.length > 1200) {
      res.status(400).json({ error: 'Savol yoki tushuntiriladigan matn 2 dan 1200 belgigacha bo‘lishi kerak.' });
      return;
    }

    const contextLabel =
      typeof req.body?.contextLabel === 'string' && req.body.contextLabel.trim()
        ? req.body.contextLabel.trim().slice(0, 120)
        : undefined;
    const classroomName =
      typeof req.body?.classroomName === 'string' && req.body.classroomName.trim()
        ? req.body.classroomName.trim().slice(0, 80)
        : undefined;

    try {
      const result = await explainConceptSimplyWithGemini({
        query,
        contextLabel,
        role: auth.role,
        classroomName,
      });
      res.json(result);
    } catch (err) {
      res.status(503).json({
        error: err instanceof Error ? err.message : 'Tushuntiruvchi AI hozircha javob bera olmayapti.',
      });
    }
  });

  app.post('/api/study-plans/:id/toggle-task', requireAuth, (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    const { taskId } = (req.body ?? {}) as { taskId?: string };
    if (!taskId) {
      res.status(400).json({ error: 'Topshiriq ID ko‘rsatilmagan.' });
      return;
    }
    const db = readDb();
    const plan = (db.studyPlans ?? []).find((p) => p.id === req.params.id);
    if (!plan) {
      res.status(404).json({ error: 'Tayyorgarlik rejasi topilmadi.' });
      return;
    }
    if ((auth.role === 'student' || auth.role === 'parent') && auth.linkedStudentId !== plan.studentId) {
      res.status(403).json({ error: 'Ruxsat yo‘q.' });
      return;
    }
    const updatedPlan: PersonalStudyPlan = {
      ...plan,
      tasks: plan.tasks.map((t) => (t.id === taskId ? { ...t, completed: !t.completed } : t)),
    };
    const nextDb: ClassroomStoreState = {
      ...db,
      studyPlans: (db.studyPlans ?? []).map((p) => (p.id === plan.id ? updatedPlan : p)),
    };
    writeDb(nextDb);
    res.json({ plan: updatedPlan, state: filterStateForUser(nextDb, auth) });
  });

  app.post('/api/parent-reports/dispatch', requireAuth, async (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    if (auth.role !== 'admin' && auth.role !== 'teacher') {
      res.status(403).json({ error: 'Faqat administrator yoki o‘qituvchi ota-onaga xulosa yubora oladi.' });
      return;
    }
    const { studentId, customHeadline, customText } = (req.body ?? {}) as {
      studentId?: string;
      customHeadline?: string;
      customText?: string;
    };
    const db = readDb();
    const student = db.students.find((s) => s.id === studentId);
    if (!student) {
      res.status(404).json({ error: 'O‘quvchi topilmadi.' });
      return;
    }
    const classroom = db.classrooms.find((c) => c.id === student.classroomId) ?? db.classrooms[0];
    const digest = buildReadableWeeklyParentDigest(
      student,
      classroom,
      db.grades,
      db.attendanceRecords,
      db.homeworks
    );

    const title =
      typeof customHeadline === 'string' && customHeadline.trim()
        ? customHeadline.trim().slice(0, 140)
        : `Haftalik ota-ona xulosasi · ${student.fullName}`;
    const message =
      typeof customText === 'string' && customText.trim()
        ? customText.trim().slice(0, 800)
        : digest.plainSummarySentence;

    const notif: ParentNotification = {
      id: `ntf-wk-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`,
      studentId: student.id,
      studentName: student.fullName,
      classroomId: classroom.id,
      classroomName: classroom.name,
      type: 'haftalik_xulosa',
      title,
      message,
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      read: false,
    };

    const tgConfig = sanitizeTelegramConfig(db.telegramConfig, INITIAL_STORE_STATE.telegramConfig);
    const tgToken = resolveEffectiveTelegramToken('', tgConfig.botToken);
    const tgChatId = resolveEffectiveTelegramChatId('', tgConfig.chatId);
    let telegramSent = false;
    let telegramError: string | undefined;
    let tgLog: TelegramBroadcastLog | null = null;

    if (tgToken && tgChatId) {
      const tgText = `📘 *${title}*\nSinf: ${classroom.name}\n\n${message}`;
      const delivery = await sendTelegramMessageSafe(tgToken, tgChatId, tgText);
      telegramSent = delivery.ok;
      telegramError = delivery.error;
      tgLog = {
        id: `tg-wk-${Date.now().toString(36)}`,
        groupLink: `${tgConfig.groupLink} (${student.fullName})`,
        message: tgText,
        sentAt: notif.createdAt,
        status: delivery.ok ? 'sent' : 'pending',
        trigger: 'manual',
        ...(delivery.error ? { errorReason: delivery.error } : {}),
      };
    }

    const nextDb: ClassroomStoreState = {
      ...db,
      notifications: [notif, ...db.notifications],
      telegramLogs: tgLog ? [tgLog, ...(db.telegramLogs ?? [])].slice(0, 60) : db.telegramLogs,
      auditLogs: appendAuditLog(db, {
        actorUserId: auth.userId,
        actorName: auth.fullName,
        actorRole: auth.role,
        action: 'PARENT_WEEKLY_DIGEST_SENT',
        targetType: 'student',
        targetId: student.id,
        details: `${student.fullName} uchun haftalik tushunarli xulosa yuborildi${telegramSent ? ' (Push + Telegram)' : ' (In-app/Push)'}.`,
        ip: req.ip,
      }),
    };
    writeDb(nextDb);
    res.status(201).json({
      notification: notif,
      digest,
      telegramSent,
      telegramError,
      state: filterStateForUser(nextDb, auth),
    });
  });

  app.post('/api/alerts/early-warning-scan', requireAuth, (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    if (auth.role !== 'admin' && auth.role !== 'teacher') {
      res.status(403).json({ error: 'Ruxsat yo‘q.' });
      return;
    }
    const { classroomId } = (req.body ?? {}) as { classroomId?: string };
    const db = readDb();
    const targetStudents = db.students.filter(
      (s) => s.status !== 'archived' && (!classroomId || s.classroomId === classroomId)
    );

    const existingKeys = new Set(db.notifications.map((n) => n.alertKey).filter(Boolean));
    const newlyCreated: ParentNotification[] = [];
    const matchedAlerts: ReturnType<typeof detectEarlyWarningTriggers> = [];

    for (const stu of targetStudents) {
      const cls = db.classrooms.find((c) => c.id === stu.classroomId);
      if (!cls) continue;
      const found = detectEarlyWarningTriggers(stu, cls, db.grades, db.attendanceRecords);
      matchedAlerts.push(...found);
      for (const c of found) {
        if (existingKeys.has(c.alertKey)) continue;
        existingKeys.add(c.alertKey);
        newlyCreated.push({
          id: `ntf-ew-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`,
          studentId: c.studentId,
          studentName: c.studentName,
          classroomId: c.classroomId,
          classroomName: c.classroomName,
          type: 'ogohlantirish',
          alertKey: c.alertKey,
          title: c.title,
          message: c.message,
          createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
          read: false,
        });
      }
    }

    const nextDb: ClassroomStoreState = {
      ...db,
      notifications: [...newlyCreated, ...db.notifications],
      auditLogs: appendAuditLog(db, {
        actorUserId: auth.userId,
        actorName: auth.fullName,
        actorRole: auth.role,
        action: 'EARLY_WARNING_SCAN',
        targetType: 'classroom',
        targetId: classroomId || 'all',
        details: `Erta ogohlantirish tekshiruvi: ${matchedAlerts.length} ta xavf aniqlandi, ${newlyCreated.length} ta yangi xabarnoma yaratildi.`,
        ip: req.ip,
      }),
    };
    writeDb(nextDb);
    res.json({
      createdCount: newlyCreated.length,
      alerts: matchedAlerts,
      state: filterStateForUser(nextDb, auth),
    });
  });

  app.post('/api/mood-checkins', requireAuth, (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    if (auth.role !== 'student' && auth.role !== 'admin') {
      res.status(403).json({ error: 'Haftalik kayfiyat belgisini faqat o‘quvchining o‘zi kiritishi mumkin.' });
      return;
    }
    const { studentId, score, note } = (req.body ?? {}) as {
      studentId?: string;
      score?: number;
      note?: string;
    };
    const db = readDb();
    const targetStudentId = auth.role === 'student' ? auth.linkedStudentId : studentId ?? auth.linkedStudentId;
    const student = db.students.find((s) => s.id === targetStudentId && s.status !== 'archived');
    if (!student) {
      res.status(404).json({ error: 'O‘quvchi topilmadi.' });
      return;
    }
    const numericScore = Math.round(Number(score));
    if (![1, 2, 3, 4, 5].includes(numericScore)) {
      res.status(400).json({ error: 'Kayfiyat bahosi 1 dan 5 gacha bo‘lishi shart.' });
      return;
    }

    const weekKey = getIsoWeekKey();
    const existingList = Array.isArray(db.moodCheckins) ? db.moodCheckins : [];
    const existingIdx = existingList.findIndex(
      (m) => m.studentId === student.id && m.weekKey === weekKey
    );

    const checkin: MoodCheckin = {
      id: existingIdx >= 0 ? existingList[existingIdx].id : `mood-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`,
      studentId: student.id,
      classroomId: student.classroomId,
      weekKey,
      mood: numericScore as MoodScore,
      ...(typeof note === 'string' && note.trim() ? { note: note.trim().slice(0, 240) } : {}),
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    };

    const nextList =
      existingIdx >= 0
        ? existingList.map((m, idx) => (idx === existingIdx ? checkin : m))
        : [checkin, ...existingList];

    const nextDb: ClassroomStoreState = {
      ...db,
      moodCheckins: nextList.slice(0, 600),
    };
    writeDb(nextDb);
    res.status(existingIdx >= 0 ? 200 : 201).json({ checkin, state: filterStateForUser(nextDb, auth) });
  });

  app.get('/api/mood-checkins/class-summary', requireAuth, (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    if (auth.role !== 'admin' && auth.role !== 'teacher') {
      res.status(403).json({ error: 'Sinf kayfiyati statistikasi faqat sinf rahbari yoki administratorga ochiq.' });
      return;
    }
    const db = readDb();
    const classroomId = typeof req.query.classroomId === 'string' ? req.query.classroomId : db.activeClassroomId;
    const weekKey = typeof req.query.weekKey === 'string' && req.query.weekKey.trim()
      ? req.query.weekKey.trim()
      : getIsoWeekKey();

    const classroom = db.classrooms.find((c) => c.id === classroomId);
    if (!classroom) {
      res.status(404).json({ error: 'Sinf topilmadi.' });
      return;
    }

    const isCuratorOrAdmin =
      auth.role === 'admin' ||
      classroom.curator.trim().toLowerCase() === auth.fullName.trim().toLowerCase();

    const rows = (Array.isArray(db.moodCheckins) ? db.moodCheckins : []).filter(
      (m) => m.classroomId === classroom.id && m.weekKey === weekKey
    );
    const totalResponses = rows.length;
    const minThresholdMet = totalResponses >= 3;

    const distribution: Record<MoodScore, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    if (minThresholdMet) {
      for (const r of rows) {
        distribution[r.mood] = (distribution[r.mood] ?? 0) + 1;
      }
    }

    const avgScore =
      minThresholdMet && totalResponses > 0
        ? Number((rows.reduce((acc, r) => acc + r.mood, 0) / totalResponses).toFixed(2))
        : null;
    const positivePercent =
      minThresholdMet && totalResponses > 0
        ? Math.round((rows.filter((r) => r.mood >= 4).length / totalResponses) * 100)
        : null;

    const studentMap = new Map(db.students.map((s) => [s.id, s]));
    const individualCheckins = isCuratorOrAdmin
      ? rows.map((r) => ({
          id: r.id,
          studentId: r.studentId,
          studentName: studentMap.get(r.studentId)?.fullName ?? r.studentId,
          score: r.mood,
          note: r.note,
          createdAt: r.createdAt,
        }))
      : [];

    res.json({
      classroomId: classroom.id,
      classroomName: classroom.name,
      weekKey,
      totalResponses,
      minThresholdMet,
      averageScore: avgScore,
      positivePercent,
      distribution: minThresholdMet ? distribution : null,
      canViewIndividual: isCuratorOrAdmin,
      individualCheckins,
    });
  });

  // Security Fix: Require authentication + admin/teacher role for Gemini SVG image generation
  app.post('/api/layers/generate', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const auth = req.authUser!;
      if (auth.role !== 'admin' && auth.role !== 'teacher') {
        res.status(403).json({
          error: 'Qatlamli SVG generatsiyasi faqat administrator yoki o‘qituvchi uchun ruxsat etilgan.',
        });
        return;
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
        res.status(400).json({
          error:
            "GEMINI_API_KEY sozlanmagan. Qatlamli SVG generatsiyasi uchun Settings > Secrets bo'limida pullik API kalitini kiriting.",
        });
        return;
      }

      const { prompt, aspectRatio, thinkingLevel } = req.body as {
        prompt?: string;
        aspectRatio?: string;
        thinkingLevel?: 'MEDIUM' | 'HIGH';
      };

      if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
        res.status(400).json({ error: "Grafika tavsifi (prompt) kiritilishi shart." });
        return;
      }

      const allowedRatios = new Set([
        '1:1',
        '2:3',
        '3:2',
        '3:4',
        '4:3',
        '4:5',
        '5:4',
        '9:16',
        '16:9',
        '21:9',
      ]);

      const safeRatio = aspectRatio && allowedRatios.has(aspectRatio) ? aspectRatio : '4:3';

      const response = await imageBetaAi.models.generateContent({
        model: 'gemini-nano-banana-3',
        contents: {
          parts: [
            {
              text: prompt.trim(),
            },
          ],
        },
        config: {
          imageConfig: {
            task: ImageTask.SVG_LAYERING,
            aspectRatio: safeRatio,
          },
          thinkingConfig: {
            thinkingLevel: thinkingLevel === 'HIGH' ? ThinkingLevel.HIGH : ThinkingLevel.MEDIUM,
          },
        },
      });

      let svg = '';
      let previewUrl = '';

      const parts = response.candidates?.[0]?.content?.parts ?? [];
      for (const part of parts) {
        if (part.thought) continue;
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType ?? '';
          if (mime === 'image/svg+xml') {
            svg = Buffer.from(part.inlineData.data, 'base64').toString('utf-8');
          } else if (mime.startsWith('image/')) {
            previewUrl = `data:${mime};base64,${part.inlineData.data}`;
          }
        }
      }

      if (!svg) {
        res.status(502).json({
          error: "Model qatlamli SVG qaytarmadi. Iltimos, so'rovni aniqlashtirib qayta urinib ko'ring.",
        });
        return;
      }

      res.json({ svg, previewUrl });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      const status =
        message.includes('PERMISSION_DENIED') || message.includes('403')
          ? 403
          : message.includes('RESOURCE_EXHAUSTED') || message.includes('429')
            ? 429
            : message.includes('API_KEY_INVALID') || message.includes('400')
              ? 400
              : 500;
      res.status(status).json({ error: message });
    }
  });

  // --- Real-Time Student Peer Chat (Strict Same-Class Isolation for All Students: REST + WebSocket) ---
  interface ChatActor {
    userId: string;
    role: UserRole;
    studentId: string;
    fullName: string;
    studentCode?: string;
    classroomId: string;
  }

  interface ChatWsSession {
    ws: WebSocket & { isAlive?: boolean };
    actor: ChatActor | null;
  }

  const chatClients = new Set<ChatWsSession>();

  const resolveChatActor = (
    db: ClassroomStoreState,
    auth: AuthTokenPayload,
    requestedStudentId?: string
  ): ChatActor | null => {
    // Available to every active student in the school, strictly scoped to their own classroom.
    // Teachers and parents are excluded from student peer chat.
    if (auth.role === 'teacher' || auth.role === 'parent') return null;

    if (auth.role === 'student') {
      const stu = db.students.find(
        (s) => s.id === auth.linkedStudentId && s.status !== 'archived'
      );
      if (!stu) return null;
      return {
        userId: auth.userId,
        role: 'student',
        studentId: stu.id,
        fullName: stu.fullName,
        studentCode: stu.studentCode,
        classroomId: stu.classroomId,
      };
    }

    const activeStudents = db.students.filter((s) => s.status !== 'archived');
    const targetStu =
      (requestedStudentId
        ? activeStudents.find((s) => s.id === requestedStudentId)
        : undefined) ?? activeStudents[0];
    if (!targetStu) return null;
    return {
      userId: auth.userId,
      role: 'admin',
      studentId: targetStu.id,
      fullName: targetStu.fullName,
      studentCode: targetStu.studentCode,
      classroomId: targetStu.classroomId,
    };
  };

  const getOnlineStudentIdsForClass = (classroomId: string): string[] => {
    const ids = new Set<string>();
    for (const c of chatClients) {
      if (c.actor && c.ws.readyState === WebSocket.OPEN && c.actor.classroomId === classroomId) {
        ids.add(c.actor.studentId);
      }
    }
    return Array.from(ids);
  };

  const canActorAccessChannel = (
    db: ClassroomStoreState,
    actor: ChatActor,
    channelId: string
  ): { ok: boolean; classroomId?: string; recipientStudentId?: string } => {
    if (channelId.startsWith('class:')) {
      const clsId = channelId.slice('class:'.length);
      if (!clsId || clsId !== actor.classroomId) return { ok: false };
      if (!db.classrooms.some((c) => c.id === clsId)) return { ok: false };
      return { ok: true, classroomId: clsId };
    }

    if (channelId.startsWith('dm:')) {
      const pair = channelId.slice('dm:'.length).split('__');
      if (pair.length !== 2) return { ok: false };
      const [a, b] = pair;
      if (!a || !b || a === b) return { ok: false };
      const expectedSorted = [a, b].sort().join('__');
      if (`dm:${expectedSorted}` !== channelId) return { ok: false };
      if (actor.studentId !== a && actor.studentId !== b) return { ok: false };
      const selfStu = db.students.find(
        (s) => s.id === actor.studentId && s.status !== 'archived' && s.classroomId === actor.classroomId
      );
      const otherId = actor.studentId === a ? b : a;
      const otherStu = db.students.find(
        (s) => s.id === otherId && s.status !== 'archived' && s.classroomId === actor.classroomId
      );
      if (!selfStu || !otherStu) return { ok: false };
      return { ok: true, classroomId: actor.classroomId, recipientStudentId: otherId };
    }

    return { ok: false };
  };

  const getMessagesForActor = (db: ClassroomStoreState, actor: ChatActor): ChatMessage[] => {
    const activeClassmateIds = new Set(
      db.students
        .filter((s) => s.status !== 'archived' && s.classroomId === actor.classroomId)
        .map((s) => s.id)
    );
    return db.chatMessages.filter((m) => {
      if (m.classroomId !== actor.classroomId) return false;
      if (m.channelId.startsWith('class:')) {
        const clsId = m.channelId.slice('class:'.length);
        return clsId === actor.classroomId;
      }
      if (m.channelId.startsWith('dm:')) {
        const isParticipant =
          m.senderStudentId === actor.studentId || m.recipientStudentId === actor.studentId;
        return (
          isParticipant &&
          activeClassmateIds.has(m.senderStudentId) &&
          Boolean(m.recipientStudentId && activeClassmateIds.has(m.recipientStudentId))
        );
      }
      return false;
    });
  };

  const getClassmatesForActor = (db: ClassroomStoreState, actor: ChatActor) => {
    return db.students
      .filter((s) => s.status !== 'archived' && s.classroomId === actor.classroomId)
      .map((s) => ({
        id: s.id,
        fullName: s.fullName,
        studentCode: s.studentCode,
        classroomId: s.classroomId,
      }));
  };

  const broadcastPresence = (classroomId: string) => {
    const onlineStudentIds = getOnlineStudentIdsForClass(classroomId);
    const payload = JSON.stringify({
      type: 'presence:update',
      classroomId,
      onlineStudentIds,
    });
    for (const c of chatClients) {
      if (c.actor && c.ws.readyState === WebSocket.OPEN && c.actor.classroomId === classroomId) {
        c.ws.send(payload);
      }
    }
  };

  const broadcastChatEvent = (
    db: ClassroomStoreState,
    channelId: string,
    payloadObj: Record<string, unknown>,
    skipClient?: ChatWsSession
  ) => {
    const payload = JSON.stringify(payloadObj);
    for (const c of chatClients) {
      if (skipClient && c === skipClient) continue;
      if (!c.actor || c.ws.readyState !== WebSocket.OPEN) continue;
      if (canActorAccessChannel(db, c.actor, channelId).ok) {
        c.ws.send(payload);
      }
    }
  };

  const createChatMessageInDb = (
    actor: ChatActor,
    raw: {
      id?: unknown;
      channelId?: unknown;
      text?: unknown;
      subjectTag?: unknown;
      replyToId?: unknown;
    }
  ): { status: number; error?: string; message?: ChatMessage; duplicate?: boolean; db?: ClassroomStoreState } => {
    const db = readDb();
    const channelId = typeof raw.channelId === 'string' ? raw.channelId.trim() : '';
    const text = typeof raw.text === 'string' ? raw.text.trim() : '';
    if (!channelId || !text) {
      return { status: 400, error: 'Xabar matni bo‘sh bo‘lmasligi kerak.' };
    }
    if (text.length > 1000) {
      return { status: 400, error: 'Xabar uzunligi 1000 belgidan oshmasligi kerak.' };
    }

    const access = canActorAccessChannel(db, actor, channelId);
    if (!access.ok || !access.classroomId) {
      return { status: 403, error: 'Ushbu chat kanaliga xabar yuborish ruxsati yo‘q.' };
    }

    const msgId =
      typeof raw.id === 'string' && raw.id.trim()
        ? raw.id.trim().slice(0, 80)
        : `chat-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const existing = db.chatMessages.find((m) => m.id === msgId);
    if (existing) {
      return { status: 200, message: existing, duplicate: true, db };
    }

    let replyToPreview: ChatMessage['replyToPreview'];
    const replyToId =
      typeof raw.replyToId === 'string' && raw.replyToId.trim()
        ? raw.replyToId.trim().slice(0, 80)
        : undefined;
    if (replyToId) {
      const parentMsg = db.chatMessages.find(
        (m) => m.id === replyToId && m.channelId === channelId
      );
      if (parentMsg) {
        replyToPreview = {
          senderName: parentMsg.senderName,
          text: parentMsg.text.slice(0, 120),
        };
      }
    }

    const now = new Date();
    const createdAt = `${now.toISOString().slice(0, 10)} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    const message: ChatMessage = {
      id: msgId,
      classroomId: access.classroomId,
      channelId,
      senderStudentId: actor.studentId,
      senderName: actor.fullName,
      senderCode: actor.studentCode,
      recipientStudentId: access.recipientStudentId,
      subjectTag:
        typeof raw.subjectTag === 'string' && raw.subjectTag.trim()
          ? raw.subjectTag.trim().slice(0, 60)
          : undefined,
      text,
      replyToId: replyToPreview ? replyToId : undefined,
      replyToPreview,
      createdAt,
    };

    const nextDb: ClassroomStoreState = {
      ...db,
      chatMessages: [...db.chatMessages, message].slice(-500),
    };
    writeDb(nextDb);
    return { status: 201, message, db: nextDb };
  };

  app.get('/api/chat', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = readDb();
    const reqStudentId = typeof req.query.studentId === 'string' ? req.query.studentId : undefined;
    const actor = resolveChatActor(db, req.authUser!, reqStudentId);
    if (!actor) {
      res.status(403).json({ error: 'Chatni faqat bir xil sinf o‘quvchilari ko‘ra oladi.' });
      return;
    }

    res.json({
      actor: {
        studentId: actor.studentId,
        fullName: actor.fullName,
        classroomId: actor.classroomId,
        role: actor.role,
      },
      messages: getMessagesForActor(db, actor),
      classmates: getClassmatesForActor(db, actor),
      onlineStudentIds: getOnlineStudentIdsForClass(actor.classroomId),
    });
  });

  app.post('/api/chat/messages', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = readDb();
    const reqStudentId =
      typeof req.body?.actingStudentId === 'string' ? req.body.actingStudentId : undefined;
    const actor = resolveChatActor(db, req.authUser!, reqStudentId);
    if (!actor) {
      res.status(403).json({ error: 'Chatga faqat bir xil sinf o‘quvchilari xabar yubora oladi.' });
      return;
    }

    const result = createChatMessageInDb(actor, req.body ?? {});
    if (result.error || !result.message || !result.db) {
      res.status(result.status).json({ error: result.error || 'Xabar yuborilmadi.' });
      return;
    }

    if (!result.duplicate) {
      broadcastChatEvent(result.db, result.message.channelId, {
        type: 'chat:message',
        message: result.message,
      });
    }

    res.status(result.status).json({ message: result.message });
  });

  app.delete('/api/chat/messages/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = readDb();
    const reqStudentId =
      typeof req.query.studentId === 'string' ? req.query.studentId : undefined;
    const actor = resolveChatActor(db, req.authUser!, reqStudentId);
    if (!actor) {
      res.status(403).json({ error: 'Ruxsat yo‘q.' });
      return;
    }
    const target = db.chatMessages.find((m) => m.id === req.params.id);
    if (!target) {
      res.json({ ok: true });
      return;
    }
    if (
      target.classroomId !== actor.classroomId ||
      !canActorAccessChannel(db, actor, target.channelId).ok
    ) {
      res.status(403).json({ error: 'Boshqa sinf xabariga kirish ruxsati yo‘q.' });
      return;
    }
    if (target.senderStudentId !== actor.studentId && req.authUser!.role !== 'admin') {
      res.status(403).json({ error: 'Faqat o‘zingiz yuborgan xabarni o‘chirishingiz mumkin.' });
      return;
    }

    const nextDb: ClassroomStoreState = {
      ...db,
      chatMessages: db.chatMessages.filter((m) => m.id !== target.id),
    };
    writeDb(nextDb);
    broadcastChatEvent(nextDb, target.channelId, {
      type: 'chat:deleted',
      messageId: target.id,
      channelId: target.channelId,
    });
    res.json({ ok: true });
  });

  const ALLOWED_BOOK_MIME_BY_EXT: Record<string, string> = {
    '.pdf': 'application/pdf',
    '.epub': 'application/epub+zip',
    '.djvu': 'image/vnd.djvu',
    '.txt': 'text/plain; charset=utf-8',
    '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.ppt': 'application/vnd.ms-powerpoint',
    '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    '.xls': 'application/vnd.ms-excel',
    '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    '.rtf': 'application/rtf',
    '.odt': 'application/vnd.oasis.opendocument.text',
  };

  function resolveConfinedLibraryFile(storedFileName: string): string | null {
    if (!/^[a-zA-Z0-9._-]+$/.test(storedFileName)) return null;
    ensureDataDir();
    const resolved = path.resolve(LIBRARY_DIR, storedFileName);
    if (!resolved.startsWith(LIBRARY_DIR + path.sep)) return null;
    return resolved;
  }

  app.get('/api/library', requireAuth, (_req: AuthenticatedRequest, res) => {
    const db = readDb();
    res.json({
      books: Array.isArray(db.libraryBooks) ? db.libraryBooks : [],
    });
  });

  app.post(
    '/api/library/upload',
    requireAuth,
    express.raw({ type: 'application/octet-stream', limit: '25mb' }),
    (req: AuthenticatedRequest, res) => {
      const auth = req.authUser!;
      if (auth.role !== 'teacher' && auth.role !== 'admin') {
        res.status(403).json({ error: 'Kutubxonaga faqat o‘qituvchi yoki administrator kitob yuklay oladi.' });
        return;
      }

      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ error: 'Yuklanadigan kitob fayli bo‘sh yoki yuborilmadi.' });
        return;
      }
      if (req.body.length > 25 * 1024 * 1024) {
        res.status(413).json({ error: 'Fayl hajmi 25 MB dan oshmasligi kerak.' });
        return;
      }

      const rawMetaHeader = req.headers['x-book-meta'];
      if (typeof rawMetaHeader !== 'string' || !rawMetaHeader.trim()) {
        res.status(400).json({ error: 'Kitob ma’lumotlari yuborilmadi.' });
        return;
      }

      let meta: {
        title?: string;
        author?: string;
        subject?: string;
        gradeLevel?: string;
        description?: string;
        fileName?: string;
      };
      try {
        meta = JSON.parse(decodeURIComponent(rawMetaHeader));
      } catch {
        res.status(400).json({ error: 'Kitob ma’lumotlari formati yaroqsiz.' });
        return;
      }

      const originalFileName = path.basename(
        typeof meta.fileName === 'string' && meta.fileName.trim() ? meta.fileName.trim() : 'kitob.pdf'
      );
      const ext = path.extname(originalFileName).toLowerCase();
      const canonicalMime = ALLOWED_BOOK_MIME_BY_EXT[ext];
      if (!canonicalMime) {
        res.status(400).json({
          error:
            'Faqat PDF, EPUB, DJVU, TXT, DOC/DOCX, PPT/PPTX, XLS/XLSX, RTF va ODT formatdagi kitoblar qo‘llab-quvvatlanadi.',
        });
        return;
      }

      if (ext === '.pdf') {
        const headerStr = req.body.subarray(0, 16).toString('latin1').trimStart();
        if (!headerStr.startsWith('%PDF-')) {
          res.status(400).json({ error: 'Yuklangan PDF fayl tuzilmasi yaroqsiz.' });
          return;
        }
      }

      const title =
        typeof meta.title === 'string' && meta.title.trim()
          ? meta.title.trim().slice(0, 140)
          : originalFileName.replace(/\.[^.]+$/, '').slice(0, 140);
      const author =
        typeof meta.author === 'string' && meta.author.trim()
          ? meta.author.trim().slice(0, 100)
          : auth.fullName;
      const subject =
        typeof meta.subject === 'string' && meta.subject.trim()
          ? meta.subject.trim().slice(0, 80)
          : 'Umumiy';
      const gradeLevel =
        typeof meta.gradeLevel === 'string' && meta.gradeLevel.trim()
          ? meta.gradeLevel.trim().slice(0, 50)
          : 'Barcha sinflar';
      const description =
        typeof meta.description === 'string' ? meta.description.trim().slice(0, 600) : '';

      const storedFileName = `book-${Date.now().toString(36)}-${crypto.randomBytes(6).toString('hex')}${ext}`;
      const targetPath = resolveConfinedLibraryFile(storedFileName);
      if (!targetPath) {
        res.status(400).json({ error: 'Fayl manzili yaroqsiz.' });
        return;
      }

      try {
        fs.writeFileSync(targetPath, req.body);
      } catch {
        res.status(500).json({ error: 'Kitob faylini serverga saqlashda xatolik yuz berdi.' });
        return;
      }

      const newBook: LibraryBook = {
        id: `book-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`,
        title,
        author,
        subject,
        gradeLevel,
        description,
        originalFileName: originalFileName.slice(0, 180),
        storedFileName,
        mimeType: canonicalMime,
        fileSize: req.body.length,
        uploadedByUserId: auth.userId,
        uploadedByName: auth.fullName,
        uploadedByRole: auth.role,
        createdAt: new Date().toISOString(),
        downloadCount: 0,
      };

      const db = readDb();
      const nextBooks = [newBook, ...(Array.isArray(db.libraryBooks) ? db.libraryBooks : [])];
      const nextDb: ClassroomStoreState = {
        ...db,
        libraryBooks: nextBooks,
      };
      writeDb(nextDb);

      res.status(201).json({
        book: newBook,
        books: nextBooks,
      });
    }
  );

  app.get('/api/library/:id/file', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = readDb();
    const books = Array.isArray(db.libraryBooks) ? db.libraryBooks : [];
    const targetIdx = books.findIndex((b) => b.id === req.params.id);
    if (targetIdx === -1) {
      res.status(404).json({ error: 'Kitob topilmadi.' });
      return;
    }

    const book = books[targetIdx];
    const resolvedPath = resolveConfinedLibraryFile(book.storedFileName);
    if (!resolvedPath || !fs.existsSync(resolvedPath)) {
      res.status(404).json({ error: 'Kitob fayli server xotirasida topilmadi.' });
      return;
    }

    const isDownload = req.query.download === '1';
    if (isDownload) {
      const nextBooks = books.map((b, idx) =>
        idx === targetIdx ? { ...b, downloadCount: (b.downloadCount || 0) + 1 } : b
      );
      writeDb({ ...db, libraryBooks: nextBooks });
    }

    const ext = path.extname(book.storedFileName).toLowerCase();
    const safeMime = ALLOWED_BOOK_MIME_BY_EXT[ext] || 'application/octet-stream';
    const asciiFallback = book.originalFileName.replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_');
    const dispositionType = isDownload ? 'attachment' : 'inline';

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', safeMime);
    res.setHeader(
      'Content-Disposition',
      `${dispositionType}; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(book.originalFileName)}`
    );
    res.sendFile(resolvedPath);
  });

  app.delete('/api/library/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    const db = readDb();
    const books = Array.isArray(db.libraryBooks) ? db.libraryBooks : [];
    const target = books.find((b) => b.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Kitob topilmadi.' });
      return;
    }

    const canDelete =
      auth.role === 'admin' ||
      (auth.role === 'teacher' && target.uploadedByUserId === auth.userId);
    if (!canDelete) {
      res.status(403).json({ error: 'Faqat yuklagan o‘qituvchi yoki administrator kitobni o‘chira oladi.' });
      return;
    }

    const resolvedPath = resolveConfinedLibraryFile(target.storedFileName);
    if (resolvedPath && fs.existsSync(resolvedPath)) {
      try {
        fs.unlinkSync(resolvedPath);
      } catch {
        // Ignore file unlink failure if already missing
      }
    }

    const nextBooks = books.filter((b) => b.id !== target.id);
    writeDb({ ...db, libraryBooks: nextBooks });
    res.json({ ok: true, books: nextBooks });
  });

  const ALLOWED_VIDEO_MIME_BY_EXT: Record<string, string> = {
    '.mp4': 'video/mp4',
    '.m4v': 'video/mp4',
    '.webm': 'video/webm',
    '.mov': 'video/quicktime',
  };

  function resolveConfinedVideoFile(storedFileName: string): string | null {
    if (!/^[a-zA-Z0-9._-]+$/.test(storedFileName)) return null;
    ensureDataDir();
    const resolved = path.resolve(VIDEO_DIR, storedFileName);
    if (!resolved.startsWith(VIDEO_DIR + path.sep)) return null;
    return resolved;
  }

  function sanitizeTakeaways(raw: unknown): string[] {
    if (!Array.isArray(raw)) return [];
    return raw
      .map((item) => (typeof item === 'string' ? item.trim().slice(0, 240) : ''))
      .filter(Boolean)
      .slice(0, 12);
  }

  function sanitizeVideoChapters(raw: unknown): VideoChapterMark[] {
    if (!Array.isArray(raw)) return [];
    const seenTimes = new Set<number>();
    const list: VideoChapterMark[] = [];
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as {
        timeSeconds?: unknown;
        label?: unknown;
        explanation?: unknown;
        highlights?: unknown;
      };
      const sec = Math.max(0, Math.min(36000, Math.floor(Number(obj.timeSeconds) || 0)));
      const label = typeof obj.label === 'string' ? obj.label.trim().slice(0, 120) : '';
      if (!label || seenTimes.has(sec)) continue;
      seenTimes.add(sec);
      const explanation =
        typeof obj.explanation === 'string' && obj.explanation.trim()
          ? obj.explanation.trim().slice(0, 1200)
          : undefined;
      const highlights = Array.isArray(obj.highlights)
        ? obj.highlights
            .map((h) => (typeof h === 'string' ? h.trim().slice(0, 240) : ''))
            .filter(Boolean)
            .slice(0, 10)
        : undefined;
      list.push({
        timeSeconds: sec,
        label,
        ...(explanation ? { explanation } : {}),
        ...(highlights && highlights.length > 0 ? { highlights } : {}),
      });
    }
    return list.sort((a, b) => a.timeSeconds - b.timeSeconds).slice(0, 20);
  }

  function validateExternalVideoUrl(rawUrl: unknown): string | null {
    if (typeof rawUrl !== 'string') return null;
    const trimmed = rawUrl.trim();
    if (!trimmed || trimmed.length > 600) return null;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return null;
      }
      return parsed.toString();
    } catch {
      return null;
    }
  }

  app.get('/api/videos', requireAuth, (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    const db = readDb();
    const videos = Array.isArray(db.videoLessons) ? db.videoLessons : [];
    const studyNotes = (Array.isArray(db.videoStudyNotes) ? db.videoStudyNotes : []).filter(
      (n) => n.userId === auth.userId
    );
    res.json({ videos, studyNotes });
  });

  app.post(
    '/api/videos/upload',
    requireAuth,
    express.raw({ type: 'application/octet-stream', limit: '100mb' }),
    (req: AuthenticatedRequest, res) => {
      const auth = req.authUser!;
      if (auth.role !== 'teacher' && auth.role !== 'admin') {
        res.status(403).json({ error: 'Faqat o‘qituvchi yoki administrator videodars yuklay oladi.' });
        return;
      }

      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ error: 'Yuklanadigan video fayli bo‘sh yoki yuborilmadi.' });
        return;
      }
      if (req.body.length > 100 * 1024 * 1024) {
        res.status(413).json({ error: 'Video fayli hajmi 100 MB dan oshmasligi kerak.' });
        return;
      }

      const rawMetaHeader = req.headers['x-video-meta'];
      if (typeof rawMetaHeader !== 'string' || !rawMetaHeader.trim()) {
        res.status(400).json({ error: 'Videodars ma’lumotlari yuborilmadi.' });
        return;
      }

      let meta: {
        title?: string;
        subject?: string;
        gradeLevel?: string;
        teacherName?: string;
        description?: string;
        lessonScript?: string;
        keyTakeaways?: string[];
        practicePrompt?: string;
        chapters?: VideoChapterMark[];
        durationSeconds?: number;
        fileName?: string;
      };
      try {
        meta = JSON.parse(decodeURIComponent(rawMetaHeader));
      } catch {
        res.status(400).json({ error: 'Videodars ma’lumotlari formati yaroqsiz.' });
        return;
      }

      const originalFileName = path.basename(
        typeof meta.fileName === 'string' && meta.fileName.trim() ? meta.fileName.trim() : 'dars.mp4'
      );
      const ext = path.extname(originalFileName).toLowerCase();
      const canonicalMime = ALLOWED_VIDEO_MIME_BY_EXT[ext];
      if (!canonicalMime) {
        res.status(400).json({
          error: 'Faqat MP4, WebM, MOV va M4V formatidagi video fayllar qo‘llab-quvvatlanadi.',
        });
        return;
      }

      const title =
        typeof meta.title === 'string' && meta.title.trim()
          ? meta.title.trim().slice(0, 140)
          : originalFileName.replace(/\.[^.]+$/, '').slice(0, 140);
      const subject =
        typeof meta.subject === 'string' && meta.subject.trim()
          ? meta.subject.trim().slice(0, 80)
          : 'Umumiy';
      const gradeLevel =
        typeof meta.gradeLevel === 'string' && meta.gradeLevel.trim()
          ? meta.gradeLevel.trim().slice(0, 50)
          : 'Barcha sinflar';
      const teacherName =
        typeof meta.teacherName === 'string' && meta.teacherName.trim()
          ? meta.teacherName.trim().slice(0, 100)
          : auth.fullName;
      const description =
        typeof meta.description === 'string' ? meta.description.trim().slice(0, 800) : '';
      const lessonScript =
        typeof meta.lessonScript === 'string' && meta.lessonScript.trim()
          ? meta.lessonScript.trim().slice(0, 6000)
          : undefined;
      const practicePrompt =
        typeof meta.practicePrompt === 'string' ? meta.practicePrompt.trim().slice(0, 400) : '';
      const durationSeconds = Math.max(
        0,
        Math.min(36000, Math.round(Number(meta.durationSeconds) || 0))
      );

      const storedFileName = `vid-${Date.now().toString(36)}-${crypto.randomBytes(6).toString('hex')}${ext}`;
      const targetPath = resolveConfinedVideoFile(storedFileName);
      if (!targetPath) {
        res.status(400).json({ error: 'Video fayl manzili yaroqsiz.' });
        return;
      }

      try {
        fs.writeFileSync(targetPath, req.body);
      } catch {
        res.status(500).json({ error: 'Video faylini serverga saqlashda xatolik yuz berdi.' });
        return;
      }

      const newVideo: VideoLesson = {
        id: `vid-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`,
        title,
        subject,
        gradeLevel,
        description,
        ...(lessonScript ? { lessonScript } : {}),
        keyTakeaways: sanitizeTakeaways(meta.keyTakeaways),
        practicePrompt,
        chapters: sanitizeVideoChapters(meta.chapters),
        sourceType: 'upload',
        storedFileName,
        originalFileName: originalFileName.slice(0, 180),
        mimeType: canonicalMime,
        fileSize: req.body.length,
        durationSeconds,
        teacherName,
        uploadedByUserId: auth.userId,
        uploadedByName: auth.fullName,
        uploadedByRole: auth.role,
        createdAt: new Date().toISOString(),
        viewCount: 0,
      };

      const db = readDb();
      const nextVideos = [newVideo, ...(Array.isArray(db.videoLessons) ? db.videoLessons : [])];
      writeDb({ ...db, videoLessons: nextVideos });

      res.status(201).json({ video: newVideo, videos: nextVideos });
    }
  );

  app.post('/api/videos', requireAuth, (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    if (auth.role !== 'teacher' && auth.role !== 'admin') {
      res.status(403).json({ error: 'Faqat o‘qituvchi yoki administrator videodars qo‘sha oladi.' });
      return;
    }

    const body = (req.body ?? {}) as {
      title?: string;
      subject?: string;
      gradeLevel?: string;
      teacherName?: string;
      description?: string;
      lessonScript?: string;
      externalUrl?: string;
      keyTakeaways?: string[];
      practicePrompt?: string;
      chapters?: VideoChapterMark[];
      durationSeconds?: number;
    };

    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 140) : '';
    if (!title) {
      res.status(400).json({ error: 'Videodars sarlavhasini kiriting.' });
      return;
    }

    const validUrl = validateExternalVideoUrl(body.externalUrl);
    if (!validUrl) {
      res.status(400).json({ error: 'Yaroqli https:// yoki http:// video havolasini kiriting.' });
      return;
    }

    const lowerPath = validUrl.toLowerCase().split('?')[0];
    const inferredMime = lowerPath.endsWith('.webm')
      ? 'video/webm'
      : lowerPath.endsWith('.mov')
        ? 'video/quicktime'
        : lowerPath.endsWith('.mp4') || lowerPath.endsWith('.m4v')
          ? 'video/mp4'
          : 'text/html';

    const lessonScript =
      typeof body.lessonScript === 'string' && body.lessonScript.trim()
        ? body.lessonScript.trim().slice(0, 6000)
        : undefined;

    const newVideo: VideoLesson = {
      id: `vid-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`,
      title,
      subject:
        typeof body.subject === 'string' && body.subject.trim()
          ? body.subject.trim().slice(0, 80)
          : 'Umumiy',
      gradeLevel:
        typeof body.gradeLevel === 'string' && body.gradeLevel.trim()
          ? body.gradeLevel.trim().slice(0, 50)
          : 'Barcha sinflar',
      description:
        typeof body.description === 'string' ? body.description.trim().slice(0, 800) : '',
      ...(lessonScript ? { lessonScript } : {}),
      keyTakeaways: sanitizeTakeaways(body.keyTakeaways),
      practicePrompt:
        typeof body.practicePrompt === 'string' ? body.practicePrompt.trim().slice(0, 400) : '',
      chapters: sanitizeVideoChapters(body.chapters),
      sourceType: 'external',
      externalUrl: validUrl,
      mimeType: inferredMime,
      fileSize: 0,
      durationSeconds: Math.max(0, Math.min(36000, Math.round(Number(body.durationSeconds) || 0))),
      teacherName:
        typeof body.teacherName === 'string' && body.teacherName.trim()
          ? body.teacherName.trim().slice(0, 100)
          : auth.fullName,
      uploadedByUserId: auth.userId,
      uploadedByName: auth.fullName,
      uploadedByRole: auth.role,
      createdAt: new Date().toISOString(),
      viewCount: 0,
    };

    const db = readDb();
    const nextVideos = [newVideo, ...(Array.isArray(db.videoLessons) ? db.videoLessons : [])];
    writeDb({ ...db, videoLessons: nextVideos });

    res.status(201).json({ video: newVideo, videos: nextVideos });
  });

  app.get('/api/videos/:id/stream', async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      const rawHeaderToken =
        authHeader && authHeader.startsWith('Bearer ')
          ? authHeader.slice('Bearer '.length).trim()
          : '';
      const rawQueryToken = typeof req.query.token === 'string' ? req.query.token.trim() : '';
      const token = rawHeaderToken || rawQueryToken;
      if (!token) {
        res.status(401).json({ error: 'Avtorizatsiya talab qilinadi.' });
        return;
      }

      const resolved = await resolveAuthFromToken(token);
      if (!resolved.ok) {
        res.status(resolved.status).json({ error: resolved.error });
        return;
      }

      const db = readDb();

    const videos = Array.isArray(db.videoLessons) ? db.videoLessons : [];
    const video = videos.find((v) => v.id === req.params.id);
    if (!video || video.sourceType !== 'upload' || !video.storedFileName) {
      res.status(404).json({ error: 'Video dars topilmadi.' });
      return;
    }

    const resolvedPath = resolveConfinedVideoFile(video.storedFileName);
    if (!resolvedPath || !fs.existsSync(resolvedPath)) {
      res.status(404).json({ error: 'Video fayli server xotirasida topilmadi.' });
      return;
    }

    const stat = fs.statSync(resolvedPath);
    const totalSize = stat.size;
    const ext = path.extname(video.storedFileName).toLowerCase();
    const mimeType = ALLOWED_VIDEO_MIME_BY_EXT[ext] || 'video/mp4';
    const rangeHeader = req.headers.range;

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Type', mimeType);

    if (rangeHeader) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
      if (!match) {
        res.status(416).setHeader('Content-Range', `bytes */${totalSize}`).end();
        return;
      }
      const start = match[1] ? Number(match[1]) : 0;
      const requestedEnd = match[2] ? Number(match[2]) : totalSize - 1;
      const end = Math.min(totalSize - 1, requestedEnd);

      if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= totalSize) {
        res.status(416).setHeader('Content-Range', `bytes */${totalSize}`).end();
        return;
      }

      const chunkSize = end - start + 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${totalSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': mimeType,
        'X-Content-Type-Options': 'nosniff',
      });
      fs.createReadStream(resolvedPath, { start, end }).pipe(res);
      return;
    }

    res.writeHead(200, {
      'Content-Length': totalSize,
      'Content-Type': mimeType,
      'Accept-Ranges': 'bytes',
      'X-Content-Type-Options': 'nosniff',
    });
    fs.createReadStream(resolvedPath).pipe(res);
    } catch (error) {
      console.error('Video stream error:', error);
      res.status(500).json({ error: 'Video oqimini ochishda xatolik yuz berdi.' });
    }
  });

  app.post('/api/videos/:id/view', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = readDb();
    const videos = Array.isArray(db.videoLessons) ? db.videoLessons : [];
    const targetIdx = videos.findIndex((v) => v.id === req.params.id);
    if (targetIdx === -1) {
      res.status(404).json({ error: 'Videodars topilmadi.' });
      return;
    }

    const nextViewCount = (videos[targetIdx].viewCount || 0) + 1;
    const nextVideos = videos.map((v, idx) =>
      idx === targetIdx ? { ...v, viewCount: nextViewCount } : v
    );
    writeDb({ ...db, videoLessons: nextVideos });
    res.json({ viewCount: nextViewCount, videos: nextVideos });
  });

  app.put('/api/videos/:id/study', requireAuth, (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    const db = readDb();
    const videos = Array.isArray(db.videoLessons) ? db.videoLessons : [];
    if (!videos.some((v) => v.id === req.params.id)) {
      res.status(404).json({ error: 'Videodars topilmadi.' });
      return;
    }

    const body = (req.body ?? {}) as { noteText?: unknown; completed?: unknown };
    const noteText = typeof body.noteText === 'string' ? body.noteText.slice(0, 4000) : '';
    const completed = Boolean(body.completed);
    const updatedNote: VideoStudyNote = {
      videoId: req.params.id,
      userId: auth.userId,
      noteText,
      completed,
      updatedAt: new Date().toISOString(),
    };

    const existingNotes = Array.isArray(db.videoStudyNotes) ? db.videoStudyNotes : [];
    const filteredOther = existingNotes.filter(
      (n) => !(n.videoId === req.params.id && n.userId === auth.userId)
    );
    const allNotes = [updatedNote, ...filteredOther];
    writeDb({ ...db, videoStudyNotes: allNotes });

    res.json({
      note: updatedNote,
      studyNotes: allNotes.filter((n) => n.userId === auth.userId),
    });
  });

  app.delete('/api/videos/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const auth = req.authUser!;
    const db = readDb();
    const videos = Array.isArray(db.videoLessons) ? db.videoLessons : [];
    const target = videos.find((v) => v.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Videodars topilmadi.' });
      return;
    }

    const canDelete =
      auth.role === 'admin' ||
      (auth.role === 'teacher' && target.uploadedByUserId === auth.userId);
    if (!canDelete) {
      res.status(403).json({
        error: 'Faqat yuklagan o‘qituvchi yoki administrator videodarsni o‘chira oladi.',
      });
      return;
    }

    if (target.sourceType === 'upload' && target.storedFileName) {
      const resolvedPath = resolveConfinedVideoFile(target.storedFileName);
      if (resolvedPath && fs.existsSync(resolvedPath)) {
        try {
          fs.unlinkSync(resolvedPath);
        } catch {
          // Ignore file unlink failure if already missing
        }
      }
    }

    const nextVideos = videos.filter((v) => v.id !== target.id);
    const nextNotes = (Array.isArray(db.videoStudyNotes) ? db.videoStudyNotes : []).filter(
      (n) => n.videoId !== target.id
    );
    writeDb({ ...db, videoLessons: nextVideos, videoStudyNotes: nextNotes });
    res.json({
      ok: true,
      videos: nextVideos,
      studyNotes: nextNotes.filter((n) => n.userId === auth.userId),
    });
  });

  async function sendTelegramSingleChunk(
    token: string,
    chatId: string,
    text: string
  ): Promise<{ ok: boolean; error?: string }> {
    try {
      const tgRes = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          parse_mode: 'Markdown',
        }),
      });
      const tgData = (await tgRes.json().catch(() => ({}))) as {
        ok?: boolean;
        description?: string;
      };
      if (tgRes.ok && tgData.ok) {
        return { ok: true };
      }

      const desc = tgData.description || '';
      if (desc.toLowerCase().includes('parse entities') || desc.toLowerCase().includes("can't find end")) {
        const plainRes = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatId,
            text,
          }),
        });
        const plainData = (await plainRes.json().catch(() => ({}))) as {
          ok?: boolean;
          description?: string;
        };
        if (plainRes.ok && plainData.ok) {
          return { ok: true };
        }
        return { ok: false, error: plainData.description || 'Telegram Bot API orqali xabar yetkazilmadi' };
      }

      return { ok: false, error: desc || 'Telegram Bot API orqali xabar yetkazilmadi' };
    } catch (err: unknown) {
      return { ok: false, error: err instanceof Error ? err.message : 'Tarmoq xatosi' };
    }
  }

  async function sendTelegramMessageSafe(
    token: string,
    chatId: string,
    text: string
  ): Promise<{ ok: boolean; error?: string }> {
    const chunks = splitTelegramMessage(text, 3800);
    for (let i = 0; i < chunks.length; i += 1) {
      const res = await sendTelegramSingleChunk(token, chatId, chunks[i]);
      if (!res.ok) {
        return res;
      }
      if (i < chunks.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 150));
      }
    }
    return { ok: true };
  }

  // Security fix: Telegram Bot Token is resolved strictly from server .env (never persisted in DB)
  function resolveEffectiveTelegramToken(_overrideToken?: unknown, _configToken?: string): string {
    const rawEnv = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
    return rawEnv && rawEnv !== 'MY_TELEGRAM_BOT_TOKEN' ? rawEnv : '';
  }

  function resolveEffectiveTelegramChatId(bodyChatId: unknown, configChatId?: string): string {
    const placeholder = '@sinfreja_maktab_9a';
    const rawBody = typeof bodyChatId === 'string' ? bodyChatId.trim() : '';
    const rawConfig = typeof configChatId === 'string' ? configChatId.trim() : '';
    const rawEnv = (process.env.TELEGRAM_CHAT_ID || '').trim();
    const validEnv = rawEnv && rawEnv !== 'MY_TELEGRAM_CHAT_ID' ? rawEnv : '';

    if (rawBody && rawBody !== placeholder) return rawBody;
    if (rawConfig && rawConfig !== placeholder) return rawConfig;
    if (validEnv) return validEnv;
    return rawBody || rawConfig;
  }

  function buildScheduledOutboundItems(
    db: ClassroomStoreState,
    config: TelegramConfig,
    dateStr: string
  ): Array<{ classroomName: string; text: string }> {
    if (config.dispatchMode === 'single') {
      return [
        {
          classroomName: 'Umumiy maktab hisoboti',
          text: buildSchoolSummaryTelegramReport({
            classrooms: db.classrooms,
            students: db.students,
            attendanceRecords: db.attendanceRecords,
            grades: db.grades,
            homeworks: db.homeworks,
            config,
            dateLabel: dateStr,
          }),
        },
      ];
    }
    return buildPerClassroomTelegramReports({
      classrooms: db.classrooms,
      students: db.students,
      attendanceRecords: db.attendanceRecords,
      grades: db.grades,
      homeworks: db.homeworks,
      config,
      dateLabel: dateStr,
    }).map((r) => ({ classroomName: r.classroomName, text: r.text }));
  }

  async function dispatchReportsBatch(params: {
    db: ClassroomStoreState;
    config: TelegramConfig;
    items: Array<{ classroomName: string; text: string }>;
    token: string;
    chatId: string;
    groupLink: string;
    dateStr: string;
    timeStrFormatted: string;
    trigger: 'auto' | 'manual';
  }): Promise<{
    logs: TelegramBroadcastLog[];
    sentCount: number;
    failedCount: number;
    directApiSuccess: boolean;
    directApiError: string | null;
    results: Array<{ classroomName: string; ok: boolean; error?: string }>;
  }> {
    const { items, token, chatId, groupLink, timeStrFormatted, trigger } = params;
    let directApiSuccess = false;
    let directApiError: string | null = null;
    let sentCount = 0;
    let failedCount = 0;
    const results: Array<{ classroomName: string; ok: boolean; error?: string }> = [];

    if (!token) {
      directApiError = 'Telegram Bot tokeni kiritilmagan (Bot & Vaqt sozlamalarida token kiriting).';
    } else if (!chatId) {
      directApiError = 'Telegram guruh Chat ID kiritilmagan.';
    } else {
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        const delivery = await sendTelegramMessageSafe(token, chatId, item.text);
        results.push({ classroomName: item.classroomName, ok: delivery.ok, error: delivery.error });
        if (delivery.ok) {
          sentCount += 1;
        } else {
          failedCount += 1;
          if (!directApiError && delivery.error) {
            directApiError = delivery.error;
          }
        }
        if (i < items.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, 350));
        }
      }
      directApiSuccess = sentCount > 0 && failedCount === 0;
    }

    const logs: TelegramBroadcastLog[] = items.map((item, idx) => {
      const ok = Boolean(results[idx]?.ok);
      const itemError = results[idx]?.error || (!ok ? directApiError || undefined : undefined);
      return {
        id: `tg-${trigger}-${Date.now().toString(36)}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        groupLink: `${groupLink} (${item.classroomName})`,
        message: item.text,
        sentAt: timeStrFormatted,
        status: ok ? 'sent' : 'pending',
        trigger,
        ...(itemError ? { errorReason: itemError } : {}),
      };
    });

    return {
      logs,
      sentCount,
      failedCount,
      directApiSuccess,
      directApiError,
      results,
    };
  }

  app.get('/api/telegram/status', requireAuth, (req: AuthenticatedRequest, res) => {
    const role = req.authUser?.role;
    if (role !== 'admin' && role !== 'teacher') {
      res.status(403).json({ error: 'Ruxsat berilmagan.' });
      return;
    }
    const db = readDb();
    const config = sanitizeTelegramConfig(db.telegramConfig, INITIAL_STORE_STATE.telegramConfig);
    const rawToken = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
    const rawChat = (process.env.TELEGRAM_CHAT_ID || '').trim();
    const zoned = getZonedDateTime(new Date(), config.timezone || 'Asia/Tashkent');
    res.json({
      serverBotTokenConfigured: Boolean(rawToken && rawToken !== 'MY_TELEGRAM_BOT_TOKEN'),
      serverChatIdConfigured: Boolean(rawChat && rawChat !== 'MY_TELEGRAM_CHAT_ID'),
      hasBotToken: Boolean(resolveEffectiveTelegramToken('', config.botToken)),
      currentZonedTime: zoned,
      telegramConfig: maskTelegramConfigForClient(config),
      telegramLogs: Array.isArray(db.telegramLogs) ? db.telegramLogs.slice(0, 30) : [],
    });
  });

  app.put('/api/telegram/config', requireAuth, (req: AuthenticatedRequest, res) => {
    const role = req.authUser?.role;
    if (role !== 'admin' && role !== 'teacher') {
      res.status(403).json({ error: 'Faqat admin yoki o‘qituvchi hisobot jadvalini o‘zgartira oladi.' });
      return;
    }
    const db = readDb();
    const current = sanitizeTelegramConfig(db.telegramConfig, INITIAL_STORE_STATE.telegramConfig);
    const body = (req.body ?? {}) as Partial<TelegramConfig>;

    let nextConfig = sanitizeTelegramConfig(
      {
        ...current,
        ...body,
        botToken: '',
      },
      current
    );

    const zoned = getZonedDateTime(new Date(), nextConfig.timezone || 'Asia/Tashkent');
    if (
      body.dispatchTime &&
      body.dispatchTime !== current.dispatchTime &&
      nextConfig.dispatchTime > zoned.timeStr &&
      nextConfig.lastDispatchedDate === zoned.dateStr
    ) {
      const { lastDispatchedDate: _removed, ...rest } = nextConfig;
      nextConfig = rest;
    }

    const nextDb: ClassroomStoreState = {
      ...db,
      telegramConfig: nextConfig,
    };
    writeDb(nextDb);
    res.json({
      ok: true,
      hasBotToken: Boolean(resolveEffectiveTelegramToken('', nextConfig.botToken)),
      telegramConfig: maskTelegramConfigForClient(nextConfig),
      currentZonedTime: zoned,
    });
  });

  app.post('/api/telegram/detect-chats', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const role = req.authUser?.role;
      if (role !== 'admin' && role !== 'teacher') {
        res.status(403).json({ error: 'Faqat admin yoki o‘qituvchi bot guruhlarini tekshira oladi.' });
        return;
      }

      const db = readDb();
      const config = db.telegramConfig ?? INITIAL_STORE_STATE.telegramConfig;
      const effectiveToken = resolveEffectiveTelegramToken(req.body?.botToken, config.botToken);

      if (!effectiveToken) {
        res.status(400).json({ error: 'Avval Telegram Bot tokenini kiriting.' });
        return;
      }

      const [meRes, updatesRes] = await Promise.all([
        fetch(`https://api.telegram.org/bot${effectiveToken}/getMe`),
        fetch(`https://api.telegram.org/bot${effectiveToken}/getUpdates?limit=50`),
      ]);
      const meData = (await meRes.json().catch(() => ({}))) as {
        ok?: boolean;
        description?: string;
        result?: { username?: string; first_name?: string };
      };
      if (!meRes.ok || !meData.ok) {
        res.status(400).json({
          error: meData.description || 'Bot token yaroqsiz yoki Telegram API rad etdi.',
        });
        return;
      }

      const updatesData = (await updatesRes.json().catch(() => ({}))) as {
        ok?: boolean;
        result?: Array<{
          message?: { chat?: { id?: number | string; title?: string; username?: string; type?: string } };
          edited_message?: { chat?: { id?: number | string; title?: string; username?: string; type?: string } };
          channel_post?: { chat?: { id?: number | string; title?: string; username?: string; type?: string } };
          my_chat_member?: { chat?: { id?: number | string; title?: string; username?: string; type?: string } };
        }>;
      };

      const chatMap = new Map<string, { id: string; title: string; username?: string; type: string }>();
      for (const upd of updatesData.result ?? []) {
        const chat =
          upd.message?.chat ??
          upd.edited_message?.chat ??
          upd.channel_post?.chat ??
          upd.my_chat_member?.chat;
        if (!chat || chat.id === undefined) continue;
        if (chat.type !== 'group' && chat.type !== 'supergroup' && chat.type !== 'channel') continue;
        const idStr = String(chat.id);
        if (!chatMap.has(idStr)) {
          chatMap.set(idStr, {
            id: idStr,
            title: chat.title || chat.username || idStr,
            username: chat.username,
            type: chat.type,
          });
        }
      }

      res.json({
        ok: true,
        botUsername: meData.result?.username ?? '',
        botName: meData.result?.first_name ?? 'Telegram Bot',
        chats: Array.from(chatMap.values()),
      });
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Telegram tekshirishda xatolik.' });
    }
  });

  app.post('/api/telegram/broadcast', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const role = req.authUser?.role;
      if (role !== 'admin' && role !== 'teacher') {
        res.status(403).json({ error: 'Faqat admin yoki o‘qituvchi Telegram hisobotini yuborishi mumkin.' });
        return;
      }

      const { groupLink, message, messages, mode, chatId, botToken } = req.body ?? {};
      const db = readDb();
      const config = sanitizeTelegramConfig(db.telegramConfig, INITIAL_STORE_STATE.telegramConfig);
      const effectiveToken = resolveEffectiveTelegramToken(botToken, config.botToken);
      const effectiveChatId = resolveEffectiveTelegramChatId(chatId, config.chatId);
      const effectiveGroupLink = (
        (typeof groupLink === 'string' ? groupLink : '') ||
        config.groupLink ||
        'https://t.me/+wdDxU7Cz7rJlMDk6'
      ).trim();

      const zoned = getZonedDateTime(new Date(), config.timezone || 'Asia/Tashkent');

      let outboundItems: Array<{ classroomName: string; text: string }> = [];
      if (Array.isArray(messages) && messages.length > 0) {
        outboundItems = messages
          .slice(0, 40)
          .map((item: { classroomName?: unknown; text?: unknown }) => ({
            classroomName:
              typeof item?.classroomName === 'string' && item.classroomName.trim()
                ? item.classroomName.trim().slice(0, 80)
                : 'Sinf hisoboti',
            text: typeof item?.text === 'string' ? item.text.trim().slice(0, 24000) : '',
          }))
          .filter((item) => item.text.length > 0);
      } else if (mode === 'per_class') {
        outboundItems = buildPerClassroomTelegramReports({
          classrooms: db.classrooms,
          students: db.students,
          attendanceRecords: db.attendanceRecords,
          grades: db.grades,
          homeworks: db.homeworks,
          config,
          dateLabel: zoned.dateStr,
        }).map((r) => ({ classroomName: r.classroomName, text: r.text }));
      } else if (typeof message === 'string' && message.trim()) {
        outboundItems = [{ classroomName: 'Umumiy hisobot', text: message.trim().slice(0, 24000) }];
      } else if (mode === 'single') {
        outboundItems = [
          {
            classroomName: 'Umumiy maktab hisoboti',
            text: buildSchoolSummaryTelegramReport({
              classrooms: db.classrooms,
              students: db.students,
              attendanceRecords: db.attendanceRecords,
              grades: db.grades,
              homeworks: db.homeworks,
              config,
              dateLabel: zoned.dateStr,
            }),
          },
        ];
      }

      if (outboundItems.length === 0) {
        res.status(400).json({ error: 'Yuboriladigan hisobot matni bo‘sh.' });
        return;
      }

      const batch = await dispatchReportsBatch({
        db,
        config,
        items: outboundItems,
        token: effectiveToken,
        chatId: effectiveChatId,
        groupLink: effectiveGroupLink,
        dateStr: zoned.dateStr,
        timeStrFormatted: zoned.formatted,
        trigger: 'manual',
      });

      const updatedLogs = [...batch.logs, ...(db.telegramLogs ?? [])].slice(0, 60);
      const nextDb: ClassroomStoreState = {
        ...db,
        telegramLogs: updatedLogs,
        telegramConfig: {
          ...config,
          lastDispatchedDate: batch.directApiSuccess ? zoned.dateStr : config.lastDispatchedDate,
        },
      };
      writeDb(nextDb);

      res.json({
        ok: true,
        log: batch.logs[0],
        logs: batch.logs,
        telegramLogs: updatedLogs,
        telegramConfig: maskTelegramConfigForClient(nextDb.telegramConfig ?? config),
        hasBotToken: Boolean(effectiveToken),
        sentCount: batch.sentCount,
        totalCount: outboundItems.length,
        failedCount: batch.failedCount,
        directApiSuccess: batch.directApiSuccess,
        directApiError: batch.directApiError,
        results: batch.results,
      });
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Ichki xatolik yuz berdi' });
    }
  });

  let isRunningTelegramScheduler = false;
  async function runScheduledTelegramDispatch() {
    if (!memoryDb) return;
    if (isRunningTelegramScheduler) return;
    isRunningTelegramScheduler = true;
    try {
      const db = readDb();
      const config = sanitizeTelegramConfig(db.telegramConfig, INITIAL_STORE_STATE.telegramConfig);
      if (!config.autoDispatchEnabled || !config.dispatchTime) return;

      const zoned = getZonedDateTime(new Date(), config.timezone || 'Asia/Tashkent');
      if (zoned.timeStr >= config.dispatchTime && config.lastDispatchedDate !== zoned.dateStr) {
        const effectiveToken = resolveEffectiveTelegramToken('', config.botToken);
        const effectiveChatId = resolveEffectiveTelegramChatId('', config.chatId);
        const groupLabel = config.groupLink || 'https://t.me/+wdDxU7Cz7rJlMDk6';
        const items = buildScheduledOutboundItems(db, config, zoned.dateStr);

        if (items.length === 0) return;

        const batch = await dispatchReportsBatch({
          db,
          config,
          items,
          token: effectiveToken,
          chatId: effectiveChatId,
          groupLink: groupLabel,
          dateStr: zoned.dateStr,
          timeStrFormatted: zoned.formatted,
          trigger: 'auto',
        });

        const latestDb = readDb();
        const nextDb: ClassroomStoreState = {
          ...latestDb,
          telegramLogs: [...batch.logs, ...(latestDb.telegramLogs ?? [])].slice(0, 60),
          telegramConfig: {
            ...sanitizeTelegramConfig(latestDb.telegramConfig, config),
            lastDispatchedDate: zoned.dateStr,
          },
        };
        writeDb(nextDb);
      }
    } catch {
      // ignore background scheduler errors
    } finally {
      isRunningTelegramScheduler = false;
    }
  }

  const initialTelegramTimer = setTimeout(() => {
    void runScheduledTelegramDispatch();
  }, 3000);

  const telegramScheduler = setInterval(() => {
    void runScheduledTelegramDispatch();
  }, 20000);

  async function generateMonthlyTestsServer(
    targetMonthKey: string,
    existingTests: PracticeTest[],
    createdBy: string,
    questionsPerTest = 5
  ): Promise<{ tests: PracticeTest[]; source: 'gemini' | 'bank' }> {
    const todayStr = new Date().toISOString().slice(0, 10);
    const safeQuestionCount = Math.max(3, Math.min(8, Math.round(questionsPerTest) || 5));
    const apiKey = process.env.GEMINI_API_KEY;

    if (apiKey && apiKey !== 'MY_GEMINI_API_KEY') {
      try {
        const ai = new GoogleGenAI({
          apiKey,
          httpOptions: {
            headers: {
              'User-Agent': 'aistudio-build',
            },
          },
        });
        const monthLabel = formatMonthLabelUz(targetMonthKey);
        const existingTitles = existingTests.slice(0, 18).map((t) => t.title).join('; ');
        const prompt = `O'zbekiston umumta'lim maktablari (8–10-sinf) o'quvchilari uchun ${monthLabel} oylik mahorat testlari to'plamini tuzing.
Jami 6 ta fan bo'yicha 6 ta alohida test yarating:
1) Matematika (orta, 15 daqiqa)
2) Fizika (orta, 12 daqiqa)
3) Ingliz tili (boshlangich, 10 daqiqa — savollar va variantlar ingliz tilida, izoh o'zbek tilida)
4) Informatika (yuqori, 15 daqiqa)
5) Ona tili (boshlangich, 10 daqiqa)
6) Kimyo (yuqori, 15 daqiqa)

Talablar:
- Har bir testda aniq ${safeQuestionCount} ta savol bo'lsin.
- Har bir savolda 4 ta mantiqiy variant (A, B, C, D) va aniq 1 ta to'g'ri javob indeksi (0..3) bo'lsin.
- To'g'ri javob indekslarini (0, 1, 2, 3) xilma-xil taqsimlang (hammasini bir xil indeks qilmang).
- Har bir savolga qisqa va tushunarli o'zbekcha yechim/izoh (explanation) yozing.
- Mavzular avvalgi testlardan farq qilsin: ${existingTitles || 'Kvadrat tenglamalar, Nyuton qonunlari'}.
- Har bir test sarlavhasi "${monthLabel}: <Mavzu>" shaklida bo'lsin.`;

        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  subject: { type: Type.STRING },
                  difficulty: { type: Type.STRING },
                  durationMinutes: { type: Type.INTEGER },
                  questions: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        question: { type: Type.STRING },
                        options: { type: Type.ARRAY, items: { type: Type.STRING } },
                        correctIndex: { type: Type.INTEGER },
                        explanation: { type: Type.STRING },
                      },
                      required: ['question', 'options', 'correctIndex', 'explanation'],
                    },
                  },
                },
                required: ['title', 'subject', 'difficulty', 'durationMinutes', 'questions'],
              },
            },
          },
        });

        const rawJson = response.text?.trim();
        if (rawJson) {
          const parsed = JSON.parse(rawJson) as Partial<PracticeTest>[];
          if (Array.isArray(parsed) && parsed.length >= 4) {
            const uniqueSuffix = Date.now().toString(36).slice(-4);
            const sanitized = parsed
              .map((item, idx) =>
                sanitizePracticeTest(
                  {
                    ...item,
                    id: `tst-ai-${targetMonthKey}-${idx + 1}-${uniqueSuffix}`,
                    classroomId: 'all',
                    createdBy: `${createdBy} (AI oylik)`,
                    createdAt: todayStr,
                    monthKey: targetMonthKey,
                    isAutoMonthly: true,
                  },
                  createdBy
                )
              )
              .filter((t): t is PracticeTest => t !== null && t.questions.length >= 3);

            if (sanitized.length >= 4) {
              return { tests: sanitized, source: 'gemini' };
            }
          }
        }
      } catch {
        // Fallback to curriculum bank when Gemini is unavailable or fails
      }
    }

    const bankTests = generateMonthlyTestsFromBank(targetMonthKey, createdBy, todayStr);
    return { tests: bankTests, source: 'bank' };
  }

  app.post('/api/tests/generate-monthly', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const role = req.authUser?.role;
      if (role !== 'admin' && role !== 'teacher') {
        res.status(403).json({
          error: 'Faqat administrator yoki o‘qituvchi yangi oylik testlarni shakllantirishi mumkin.',
        });
        return;
      }

      const db = readDb();
      const config = sanitizeMonthlyTestConfig(
        db.monthlyTestConfig,
        INITIAL_STORE_STATE.monthlyTestConfig
      );
      const currentMonthKey = getCurrentMonthKey();
      const bodyMonth = typeof req.body?.monthKey === 'string' ? req.body.monthKey.trim() : '';
      const targetMonthKey = /^\d{4}-\d{2}$/.test(bodyMonth)
        ? bodyMonth
        : config.lastGeneratedMonth >= currentMonthKey
          ? getNextMonthKey(config.lastGeneratedMonth)
          : currentMonthKey;

      const generated = await generateMonthlyTestsServer(
        targetMonthKey,
        db.practiceTests,
        req.authUser!.fullName || 'Smart School Oylik Tizim',
        config.testsPerSubjectCount
      );

      const remainingTests = db.practiceTests.filter(
        (t) => !(t.isAutoMonthly && t.monthKey === targetMonthKey)
      );
      const nextLastGeneratedMonth =
        targetMonthKey > config.lastGeneratedMonth ? targetMonthKey : config.lastGeneratedMonth;

      const nextDb: ClassroomStoreState = {
        ...db,
        practiceTests: [...generated.tests, ...remainingTests],
        monthlyTestConfig: {
          ...config,
          lastGeneratedMonth: nextLastGeneratedMonth,
        },
      };

      writeDb(nextDb);
      res.json({
        ok: true,
        monthKey: targetMonthKey,
        source: generated.source,
        generatedCount: generated.tests.length,
        tests: generated.tests,
        state: filterStateForUser(nextDb, req.authUser!),
      });
    } catch (err: unknown) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Oylik testlarni yaratishda xatolik yuz berdi.',
      });
    }
  });

  const monthlyTestScheduler = setInterval(async () => {
    if (!memoryDb) return;
    try {
      const db = readDb();
      const config = sanitizeMonthlyTestConfig(
        db.monthlyTestConfig,
        INITIAL_STORE_STATE.monthlyTestConfig
      );
      if (!config.autoRefreshEnabled) return;
      const now = new Date();
      const currentMonthKey = getCurrentMonthKey(now);
      if (now.getDate() >= config.dayOfMonth && config.lastGeneratedMonth < currentMonthKey) {
        const generated = await generateMonthlyTestsServer(
          currentMonthKey,
          db.practiceTests,
          'Avtomatik oylik tizim',
          config.testsPerSubjectCount
        );
        const remaining = db.practiceTests.filter(
          (t) => !(t.isAutoMonthly && t.monthKey === currentMonthKey)
        );
        const nextDb: ClassroomStoreState = {
          ...db,
          practiceTests: [...generated.tests, ...remaining],
          monthlyTestConfig: {
            ...config,
            lastGeneratedMonth: currentMonthKey,
          },
        };
        writeDb(nextDb);
      }
    } catch {
      // ignore scheduler background errors
    }
  }, 60 * 60 * 1000);

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr:
          process.env.DISABLE_HMR === 'true'
            ? false
            : { server: httpServer, path: '/__vite_hmr' },
        ws: {
          server: httpServer,
          path: '/__vite_hmr',
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  const wss = new WebSocketServer({ noServer: true });
  httpServer.on('upgrade', (req, socket, head) => {
    const pathname = new URL(req.url || '/', 'http://localhost').pathname;
    if (pathname === '/ws/chat') {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    } else if (pathname !== '/__vite_hmr') {
      socket.destroy();
    }
  });

  const heartbeatInterval = setInterval(() => {
    for (const client of chatClients) {
      if (client.ws.isAlive === false) {
        const clsId = client.actor?.classroomId;
        chatClients.delete(client);
        client.ws.terminate();
        if (clsId) broadcastPresence(clsId);
        continue;
      }
      client.ws.isAlive = false;
      client.ws.ping();
    }
  }, 30000);

  const dailyBackupTimer = setInterval(() => {
    if (!memoryDb) return;
    try {
      ensureDailyBackupIfNeeded(DATA_DIR, readDb());
    } catch {
      // ignore scheduled backup failure
    }
  }, 6 * 60 * 60 * 1000);

  wss.on('close', () => {
    clearTimeout(initialTelegramTimer);
    clearInterval(heartbeatInterval);
    clearInterval(telegramScheduler);
    clearInterval(monthlyTestScheduler);
    clearInterval(dailyBackupTimer);
  });

  wss.on('connection', (rawWs) => {
    const ws = rawWs as WebSocket & { isAlive?: boolean };
    ws.isAlive = true;
    const session: ChatWsSession = { ws, actor: null };
    chatClients.add(session);

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('message', async (data) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(data.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      if (msg.type === 'auth') {
        try {
          const token = typeof msg.token === 'string' ? msg.token : '';
          const resolved = await resolveAuthFromToken(token);
          if (!resolved.ok) {
            ws.send(JSON.stringify({ type: 'chat:error', error: resolved.error }));
            ws.close();
            return;
          }
          const db = readDb();
          const actor = resolveChatActor(
            db,
            resolved.payload,
            typeof msg.actingStudentId === 'string' ? msg.actingStudentId : undefined
          );
          if (!actor) {
            ws.send(
              JSON.stringify({
                type: 'chat:error',
                error: 'Chatni faqat bir xil sinf o‘quvchilari ko‘ra oladi.',
              })
            );
            ws.close();
            return;
          }

        const prevClass = session.actor?.classroomId;
        session.actor = actor;
        ws.send(
          JSON.stringify({
            type: 'chat:init',
            actor: {
              studentId: actor.studentId,
              fullName: actor.fullName,
              classroomId: actor.classroomId,
              role: actor.role,
            },
            messages: getMessagesForActor(db, actor),
            classmates: getClassmatesForActor(db, actor),
            onlineStudentIds: getOnlineStudentIdsForClass(actor.classroomId),
          })
        );
        broadcastPresence(actor.classroomId);
        if (prevClass && prevClass !== actor.classroomId) {
          broadcastPresence(prevClass);
        }
        } catch (err) {
          console.error('WebSocket auth error:', err);
          ws.send(JSON.stringify({ type: 'chat:error', error: 'Server xatoligi yuz berdi.' }));
          ws.close();
        }
        return;
      }

      if (!session.actor) {
        ws.send(JSON.stringify({ type: 'chat:error', error: 'Avtorizatsiya talab qilinadi.' }));
        return;
      }

      if (msg.type === 'chat:send') {
        const result = createChatMessageInDb(session.actor, msg);
        if (result.error || !result.message || !result.db) {
          ws.send(JSON.stringify({ type: 'chat:error', error: result.error }));
          return;
        }
        if (!result.duplicate) {
          broadcastChatEvent(result.db, result.message.channelId, {
            type: 'chat:message',
            message: result.message,
          });
        } else {
          ws.send(JSON.stringify({ type: 'chat:message', message: result.message }));
        }
        return;
      }

      if (msg.type === 'chat:delete') {
        const messageId = typeof msg.messageId === 'string' ? msg.messageId : '';
        if (!messageId) return;
        const db = readDb();
        const target = db.chatMessages.find((m) => m.id === messageId);
        if (!target) return;
        if (
          target.classroomId !== session.actor.classroomId ||
          !canActorAccessChannel(db, session.actor, target.channelId).ok
        ) {
          ws.send(
            JSON.stringify({
              type: 'chat:error',
              error: 'Boshqa sinf xabariga kirish ruxsati yo‘q.',
            })
          );
          return;
        }
        if (target.senderStudentId !== session.actor.studentId && session.actor.role !== 'admin') {
          ws.send(
            JSON.stringify({
              type: 'chat:error',
              error: 'Faqat o‘zingiz yuborgan xabarni o‘chirishingiz mumkin.',
            })
          );
          return;
        }
        const nextDb: ClassroomStoreState = {
          ...db,
          chatMessages: db.chatMessages.filter((m) => m.id !== messageId),
        };
        writeDb(nextDb);
        broadcastChatEvent(nextDb, target.channelId, {
          type: 'chat:deleted',
          messageId: target.id,
          channelId: target.channelId,
        });
        return;
      }

      if (msg.type === 'chat:typing') {
        const channelId = typeof msg.channelId === 'string' ? msg.channelId : '';
        const isTyping = Boolean(msg.isTyping);
        const db = readDb();
        if (!canActorAccessChannel(db, session.actor, channelId).ok) return;
        broadcastChatEvent(
          db,
          channelId,
          {
            type: 'chat:typing',
            channelId,
            studentId: session.actor.studentId,
            fullName: session.actor.fullName,
            isTyping,
          },
          session
        );
      }
    });

    ws.on('close', () => {
      const clsId = session.actor?.classroomId;
      chatClients.delete(session);
      if (clsId) {
        broadcastPresence(clsId);
      }
    });
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
    void ensurePostgresStoreReady().catch((err) => {
      console.error('Initial Cloud SQL warm-up error:', err);
    });
  });
}

startServer();
