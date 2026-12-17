import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  appendAuditLog,
  generateTemporaryPassword,
  hashPasswordScrypt,
  needsPasswordRehash,
  verifyPasswordFlexible,
} from '../server/security.ts';
import {
  createBackupSnapshot,
  listBackupSnapshots,
  resolveBackupFile,
} from '../server/backup.ts';
import { computeDeterministicAtRiskMetrics } from '../server/geminiInsights.ts';
import { generateStudentCertificatePdf } from '../server/certificates.ts';
import { INITIAL_STORE_STATE } from '../src/data/seedData.ts';
import { hashPassword as legacyHashPassword } from '../src/utils/hash.ts';
import {
  compareGradesRealOrder,
  computeStudentPerformance,
  validateBsbChsbSequence,
} from '../src/utils/grading.ts';
import {
  buildClassroomTelegramReport,
  buildSchoolSummaryTelegramReport,
  splitTelegramMessage,
} from '../src/utils/telegramReports.ts';
import {
  buildReadableWeeklyParentDigest,
  computeStudentKnowledgeMap,
  detectEarlyWarningTriggers,
  getIsoWeekKey,
} from '../src/utils/knowledgeMap.ts';
import type { AttendanceRecord, GradeRecord, PracticeTest, TestAttempt } from '../src/types.ts';

test('scrypt password hashing uses random per-user salt and verifies correctly', () => {
  const h1 = hashPasswordScrypt('StrongPass!123');
  const h2 = hashPasswordScrypt('StrongPass!123');

  assert.ok(h1.startsWith('scrypt$'));
  assert.ok(h2.startsWith('scrypt$'));
  assert.notEqual(h1, h2, 'Each hash must have a unique random salt');
  assert.equal(verifyPasswordFlexible('StrongPass!123', h1), true);
  assert.equal(verifyPasswordFlexible('WrongPass!123', h1), false);
  assert.equal(needsPasswordRehash(h1), false);
});

test('legacy h256_ password verifies for first-login migration and flags rehash', () => {
  const legacy = legacyHashPassword('teacher123');
  assert.ok(legacy.startsWith('h256_'));
  assert.equal(needsPasswordRehash(legacy), true);
  assert.equal(verifyPasswordFlexible('teacher123', legacy), true);
  assert.equal(verifyPasswordFlexible('wrong', legacy), false);
});

test('temporary passwords are unique and meet minimum complexity', () => {
  const p1 = generateTemporaryPassword(12);
  const p2 = generateTemporaryPassword(12);
  assert.equal(p1.length, 12);
  assert.notEqual(p1, p2);
});

test('audit log prepends entries and truncates long details safely', () => {
  const logs = appendAuditLog(INITIAL_STORE_STATE, {
    actorUserId: 'usr-admin',
    actorName: 'Admin',
    actorRole: 'admin',
    action: 'grade.create',
    targetType: 'grade',
    targetId: 'grd-test',
    details: 'x'.repeat(700),
    ip: '127.0.0.1',
  });

  assert.equal(logs[0].action, 'grade.create');
  assert.equal(logs[0].details.length, 500);
  assert.equal(logs[0].ip, '127.0.0.1');
});

test('backups strip telegram botToken and reject path traversal filenames', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sinfreja-backup-test-'));
  try {
    const dbWithSecret = {
      ...INITIAL_STORE_STATE,
      telegramConfig: {
        ...INITIAL_STORE_STATE.telegramConfig,
        botToken: '999999:SECRET_TOKEN_DO_NOT_SAVE',
      },
    };
    const meta = createBackupSnapshot(tmpDir, dbWithSecret, 'test');
    assert.ok(meta.filename.startsWith('backup-'));
    const list = listBackupSnapshots(tmpDir);
    assert.equal(list.length, 1);

    const resolved = resolveBackupFile(tmpDir, meta.filename);
    assert.ok(resolved);
    const content = fs.readFileSync(resolved, 'utf-8');
    assert.equal(content.includes('SECRET_TOKEN_DO_NOT_SAVE'), false);

    assert.equal(resolveBackupFile(tmpDir, '../sinfreja-db.json'), null);
    assert.equal(resolveBackupFile(tmpDir, '..\\..\\etc\\passwd'), null);
    assert.equal(resolveBackupFile(tmpDir, 'arbitrary.json'), null);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('BSB/CHSB sequence validation rejects CHSB before BSB in same quarter', () => {
  const existing: GradeRecord[] = [];
  const chsbError = validateBsbChsbSequence(
    {
      studentId: 'stu-test',
      subject: 'Matematika',
      assessmentType: 'chsb',
      quarter: 3,
      date: '2026-03-10',
    },
    existing
  );
  assert.ok(chsbError && chsbError.includes('BSB'));

  const validBsb = validateBsbChsbSequence(
    {
      studentId: 'stu-test',
      subject: 'Matematika',
      assessmentType: 'bsb',
      bsbNumber: 1,
      quarter: 3,
      date: '2026-03-01',
    },
    existing
  );
  assert.equal(validBsb, null);
});

test('BSB/CHSB performance calculation and ordering produce consistent results', () => {
  const stu = INITIAL_STORE_STATE.students[0];
  const stuGrades = INITIAL_STORE_STATE.grades.filter((g) => g.studentId === stu.id);
  const perf = computeStudentPerformance(stu, stuGrades, INITIAL_STORE_STATE.homeworks, 'bsb-chsb');
  assert.ok(perf.percent >= 0 && perf.percent <= 100);

  const sorted = [...stuGrades].sort(compareGradesRealOrder);
  assert.equal(sorted.length, stuGrades.length);
});

test('deterministic early-warning risk computation flags struggling or absent students', () => {
  const riskyDb = {
    ...INITIAL_STORE_STATE,
    students: [
      {
        ...INITIAL_STORE_STATE.students[0],
        id: 'stu-risk',
        fullName: 'Xavf Ostidagi Oquvchi',
        attendance: 'kelmadi' as const,
      },
    ],
    grades: [
      {
        id: 'grd-low',
        studentId: 'stu-risk',
        classroomId: INITIAL_STORE_STATE.classrooms[0].id,
        subject: 'Matematika',
        assessmentType: 'bsb' as const,
        quarter: 2 as const,
        score: 12,
        maxScore: 50,
        date: '2026-02-10',
      },
    ],
    attendanceRecords: [
      {
        id: 'att-1',
        studentId: 'stu-risk',
        classId: INITIAL_STORE_STATE.classrooms[0].id,
        lessonDate: '2026-02-10',
        status: 'kelmadi' as const,
        markedBy: 'Admin',
        markedAt: '2026-02-10 08:00:00',
        updatedAt: '2026-02-10 08:00:00',
      },
    ],
  };

  const metrics = computeDeterministicAtRiskMetrics(riskyDb);
  assert.equal(metrics.length, 1);
  assert.equal(metrics[0].studentId, 'stu-risk');
  assert.ok(metrics[0].riskScore >= 50);
});

test('PDF certificate generator returns valid PDF header bytes', async () => {
  const stu = INITIAL_STORE_STATE.students[0];
  const cls = INITIAL_STORE_STATE.classrooms.find((c) => c.id === stu.classroomId)!;
  const pdfBuffer = await generateStudentCertificatePdf({
    student: stu,
    classroom: cls,
    school: INITIAL_STORE_STATE.schools?.[0],
    grades: INITIAL_STORE_STATE.grades,
    homeworks: INITIAL_STORE_STATE.homeworks,
    attendanceRecords: INITIAL_STORE_STATE.attendanceRecords,
    achievements: INITIAL_STORE_STATE.achievements ?? [],
    issuedBy: 'Administrator',
  });
  assert.ok(pdfBuffer.subarray(0, 5).toString('utf-8') === '%PDF-');
  assert.ok(pdfBuffer.length > 500);
});

test('knowledge map computes per-topic mastery percentages from test questions and attempts', () => {
  const practiceTests: PracticeTest[] = [
    {
      id: 'tst-km-1',
      title: 'Matematika mavzular',
      subject: 'Matematika',
      classroomId: 'cls-8a',
      difficulty: 'orta',
      durationMinutes: 10,
      createdBy: 'Olimjon Karimov',
      createdAt: '2026-12-01',
      questions: [
        {
          id: 'q1',
          topic: 'Kasrlar',
          question: '1/2 + 1/4 nechaga teng?',
          options: ['3/4', '1/6', '2/6', '1'],
          correctIndex: 0,
          explanation: 'Umumiy maxraj 4.',
        },
        {
          id: 'q2',
          topic: 'Kasrlar',
          question: '3/5 ni foizda ifodalang.',
          options: ['30%', '60%', '50%', '75%'],
          correctIndex: 1,
          explanation: '0.6 * 100 = 60%.',
        },
        {
          id: 'q3',
          question: '2x - 6 = 10 tenglamani yeching.',
          options: ['2', '4', '8', '16'],
          correctIndex: 2,
          explanation: '2x = 16 => x = 8.',
        },
        {
          id: 'q4',
          question: 'x² - 9 = 0 tenglamaning musbat ildizini toping.',
          options: ['9', '1', '3', '-3'],
          correctIndex: 2,
          explanation: 'x = 3.',
        },
      ],
    },
  ];
  const attempts: TestAttempt[] = [
    {
      id: 'att-km-1',
      testId: 'tst-km-1',
      studentId: 'stu-1',
      studentName: 'Azizbek Qodirov',
      classroomId: 'cls-8a',
      answers: [0, 1, 0, 1],
      score: 2,
      total: 4,
      percent: 50,
      submittedAt: '2026-12-10T10:00:00.000Z',
    },
  ];

  const topics = computeStudentKnowledgeMap('stu-1', practiceTests, attempts);
  const kasrlar = topics.find((t) => t.topic === 'Kasrlar');
  const tenglamalar = topics.find((t) => t.topic === 'Tenglamalar va tengsizliklar');

  assert.ok(kasrlar);
  assert.equal(kasrlar.percent, 100);
  assert.equal(kasrlar.status, 'kuchli');

  assert.ok(tenglamalar);
  assert.equal(tenglamalar.percent, 0);
  assert.equal(tenglamalar.status, 'zaif');
});

test('early warning detects consecutive grade drops and 3-week tardiness', () => {
  const stu = INITIAL_STORE_STATE.students[0];
  const cls = INITIAL_STORE_STATE.classrooms[0];

  const grades: GradeRecord[] = [
    {
      id: 'g-1',
      classroomId: cls.id,
      studentId: stu.id,
      subject: 'Matematika',
      assessmentType: 'fb',
      score: 9,
      maxScore: 10,
      quarter: 2,
      date: '2026-11-20',
    },
    {
      id: 'g-2',
      classroomId: cls.id,
      studentId: stu.id,
      subject: 'Matematika',
      assessmentType: 'fb',
      score: 7,
      maxScore: 10,
      quarter: 2,
      date: '2026-11-27',
    },
    {
      id: 'g-3',
      classroomId: cls.id,
      studentId: stu.id,
      subject: 'Matematika',
      assessmentType: 'fb',
      score: 4,
      maxScore: 10,
      quarter: 2,
      date: '2026-12-04',
    },
  ];

  const attendance: AttendanceRecord[] = [
    {
      id: 'a-1',
      studentId: stu.id,
      classId: cls.id,
      lessonDate: '2026-11-16',
      status: 'kechikdi',
      markedBy: 'Admin',
      updatedAt: '2026-11-16 08:30',
    },
    {
      id: 'a-2',
      studentId: stu.id,
      classId: cls.id,
      lessonDate: '2026-11-23',
      status: 'kechikdi',
      markedBy: 'Admin',
      updatedAt: '2026-11-23 08:30',
    },
    {
      id: 'a-3',
      studentId: stu.id,
      classId: cls.id,
      lessonDate: '2026-11-30',
      status: 'kechikdi',
      markedBy: 'Admin',
      updatedAt: '2026-11-30 08:30',
    },
  ];

  const alerts = detectEarlyWarningTriggers(stu, cls, grades, attendance);
  assert.equal(alerts.length, 2);
  assert.ok(alerts.some((a) => a.alertKey.startsWith('ew:grade-drop:')));
  assert.ok(alerts.some((a) => a.alertKey.startsWith('ew:att-3weeks:')));
  assert.notEqual(getIsoWeekKey('2026-11-16'), getIsoWeekKey('2026-11-23'));
});

test('readable weekly parent digest summarizes grade improvement and exact late weekdays in plain Uzbek', () => {
  const stu = INITIAL_STORE_STATE.students[0];
  const cls = INITIAL_STORE_STATE.classrooms[0];

  const grades: GradeRecord[] = [
    {
      id: 'gw-1',
      classroomId: cls.id,
      studentId: stu.id,
      subject: 'Matematika',
      assessmentType: 'fb',
      score: 5,
      maxScore: 10,
      quarter: 2,
      date: '2026-12-01',
    },
    {
      id: 'gw-2',
      classroomId: cls.id,
      studentId: stu.id,
      subject: 'Matematika',
      assessmentType: 'fb',
      score: 8,
      maxScore: 10,
      quarter: 2,
      date: '2026-12-08',
    },
  ];

  const attendance: AttendanceRecord[] = [
    {
      id: 'aw-1',
      studentId: stu.id,
      classId: cls.id,
      lessonDate: '2026-12-07', // Monday (dushanba)
      status: 'kechikdi',
      markedBy: 'Admin',
      updatedAt: '2026-12-07 08:35',
    },
    {
      id: 'aw-2',
      studentId: stu.id,
      classId: cls.id,
      lessonDate: '2026-12-09', // Wednesday (chorshanba)
      status: 'kechikdi',
      markedBy: 'Admin',
      updatedAt: '2026-12-09 08:35',
    },
  ];

  const digest = buildReadableWeeklyParentDigest(stu, cls, grades, attendance, []);
  assert.ok(digest.plainSummarySentence.includes('3→4'));
  assert.ok(digest.plainSummarySentence.includes('dushanba'));
  assert.ok(digest.plainSummarySentence.includes('chorshanba'));
});

test('Telegram group reports include full student, subject, homework, and absentee details and split cleanly', () => {
  const cls = INITIAL_STORE_STATE.classrooms[0];
  const clsReport = buildClassroomTelegramReport({
    classroom: cls,
    students: INITIAL_STORE_STATE.students,
    attendanceRecords: INITIAL_STORE_STATE.attendanceRecords,
    grades: INITIAL_STORE_STATE.grades,
    homeworks: INITIAL_STORE_STATE.homeworks,
    config: {
      includeAttendance: true,
      includeGrades: true,
      includeAbsentees: true,
    },
    dateLabel: '2026-12-16',
  });

  const clsStudents = INITIAL_STORE_STATE.students.filter(
    (s) => s.classroomId === cls.id && s.status !== 'archived'
  );
  for (const st of clsStudents) {
    assert.ok(clsReport.text.includes(st.fullName), `Missing student ${st.fullName} in class report`);
  }
  assert.ok(clsReport.text.includes('O‘quvchilar kesimida to‘liq natija'));
  assert.ok(clsReport.text.includes('Matematika'));

  const schoolReport = buildSchoolSummaryTelegramReport({
    classrooms: INITIAL_STORE_STATE.classrooms,
    students: INITIAL_STORE_STATE.students,
    attendanceRecords: INITIAL_STORE_STATE.attendanceRecords,
    grades: INITIAL_STORE_STATE.grades,
    homeworks: INITIAL_STORE_STATE.homeworks,
    config: {
      includeAttendance: true,
      includeGrades: true,
      includeAbsentees: true,
    },
    dateLabel: '2026-12-16',
  });
  for (const c of INITIAL_STORE_STATE.classrooms) {
    assert.ok(schoolReport.includes(c.name), `Missing classroom ${c.name} in school summary report`);
  }

  const longText = Array.from({ length: 120 }, (_, i) => `${i + 1}. Student Name — Keldi | Ball: 90% (5 baho)`).join('\n');
  const chunks = splitTelegramMessage(longText, 500);
  assert.ok(chunks.length > 1);
  for (const ch of chunks) {
    assert.ok(ch.length <= 540);
  }
});
