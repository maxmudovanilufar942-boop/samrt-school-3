import { db } from './index.ts';
import {
  achievements,
  attendanceRecords,
  auditLogs,
  chatMessages,
  classrooms,
  classSubjects,
  curriculumPlans,
  examEvents,
  grades,
  graphics,
  homeworks,
  lessons,
  libraryBooks,
  moodCheckins,
  notifications,
  parentMessages,
  practiceTests,
  schoolAccounts,
  schools,
  schoolSettings,
  students,
  studyPlans,
  subjects,
  substitutions,
  teachers,
  telegramLogs,
  testAttempts,
  transfers,
  videoLessons,
  videoStudyNotes,
} from './schema.ts';
import type {
  AssessmentType,
  AttendanceRecord,
  AttendanceStatus,
  AuditLogEntry,
  ChatMessage,
  Classroom,
  ClassroomStoreState,
  ClassSubjectAssignment,
  CurriculumPlanItem,
  ExamEvent,
  GradeRecord,
  GradingScale,
  Homework,
  HomeworkSubmission,
  LayeredGraphic,
  LessonSlot,
  LessonSubstitution,
  LibraryBook,
  MoodCheckin,
  MoodScore,
  MonthlyTestConfig,
  ParentNotification,
  ParentTeacherMessage,
  PersonalStudyPlan,
  PersonalStudyTask,
  PracticeTest,
  PracticeTestQuestion,
  SchoolProfile,
  Student,
  StudentAchievement,
  StudentStatus,
  StudentTransferRecord,
  StudyDrillQuestion,
  SubjectItem,
  SubjectTeacher,
  TeacherProfile,
  TelegramBroadcastLog,
  TelegramConfig,
  TestAttempt,
  TestDifficulty,
  UserAccount,
  UserRole,
  VideoChapterMark,
  VideoLesson,
  VideoStudyNote,
} from '../types.ts';

export type PersistedStoreState = ClassroomStoreState & {
  bsbChsbMigrated?: boolean;
  demoBsbChsbV2Seeded?: boolean;
  classChatMultiSeeded?: boolean;
  strictSameClassRestored?: boolean;
  seedLibraryBooksV1Seeded?: boolean;
  seedFictionBooksV2Seeded?: boolean;
  seedVideoLessonsV1Seeded?: boolean;
  seedVideoLessonsV2TextSeeded?: boolean;
  daily8amReportScheduleV1Seeded?: boolean;
};

const SETTINGS_KEY = 'default';

function chunkArray<T>(items: T[], size = 200): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

export async function loadStoreFromPostgres(): Promise<PersistedStoreState | null> {
  try {
    const settingsRows = await db.select().from(schoolSettings);
    if (settingsRows.length === 0) {
      return null;
    }

    const [
      schoolRows,
      accountRows,
      teacherRows,
      subjectRows,
      classSubjectRows,
      classroomRows,
      studentRows,
      attendanceRows,
      lessonRows,
      homeworkRows,
      gradeRows,
      graphicRows,
      transferRows,
      notificationRows,
      practiceTestRows,
      testAttemptRows,
      chatMessageRows,
      libraryBookRows,
      videoLessonRows,
      videoStudyNoteRows,
      telegramLogRows,
      auditLogRows,
      substitutionRows,
      curriculumPlanRows,
      parentMessageRows,
      examEventRows,
      achievementRows,
      studyPlanRows,
      moodCheckinRows,
    ] = await Promise.all([
      db.select().from(schools),
      db.select().from(schoolAccounts),
      db.select().from(teachers),
      db.select().from(subjects),
      db.select().from(classSubjects),
      db.select().from(classrooms),
      db.select().from(students),
      db.select().from(attendanceRecords),
      db.select().from(lessons),
      db.select().from(homeworks),
      db.select().from(grades),
      db.select().from(graphics),
      db.select().from(transfers),
      db.select().from(notifications),
      db.select().from(practiceTests),
      db.select().from(testAttempts),
      db.select().from(chatMessages),
      db.select().from(libraryBooks),
      db.select().from(videoLessons),
      db.select().from(videoStudyNotes),
      db.select().from(telegramLogs),
      db.select().from(auditLogs),
      db.select().from(substitutions),
      db.select().from(curriculumPlans),
      db.select().from(parentMessages),
      db.select().from(examEvents),
      db.select().from(achievements),
      db.select().from(studyPlans),
      db.select().from(moodCheckins),
    ]);

    const settings = settingsRows[0];
    const flags = (settings.flags ?? {}) as Record<string, boolean>;

    return {
      schools: schoolRows.map(
        (r): SchoolProfile => ({
          id: r.id,
          name: r.name,
          district: r.district,
          address: r.address,
          director: r.director,
          isActive: r.isActive,
        })
      ),
      activeSchoolId: settings.activeSchoolId ?? undefined,
      activeClassroomId: settings.activeClassroomId,
      users: accountRows.map(
        (r): UserAccount => ({
          id: r.id,
          fullName: r.fullName,
          email: r.email,
          passwordHash: r.passwordHash,
          role: r.role as UserRole,
          isActive: r.isActive,
          createdAt: r.createdAt,
          linkedStudentId: r.linkedStudentId ?? undefined,
          mustChangePassword: Boolean(r.mustChangePassword),
        })
      ),
      teachers: teacherRows.map(
        (r): TeacherProfile => ({
          id: r.id,
          userId: r.userId,
          fullName: r.fullName,
          specialization: r.specialization,
        })
      ),
      subjects: subjectRows.map(
        (r): SubjectItem => ({
          id: r.id,
          name: r.name,
        })
      ),
      classSubjects: classSubjectRows.map(
        (r): ClassSubjectAssignment => ({
          id: r.id,
          classId: r.classId,
          subjectId: r.subjectId,
          teacherId: r.teacherId,
        })
      ),
      classrooms: classroomRows.map(
        (r): Classroom => ({
          id: r.id,
          schoolId: r.schoolId ?? undefined,
          name: r.name,
          roomNumber: r.roomNumber,
          gradeLevel: r.gradeLevel,
          curator: r.curator,
          shift: r.shift as Classroom['shift'],
          capacity: r.capacity,
          academicYear: r.academicYear,
          gradingScale: (r.gradingScale as GradingScale | null) ?? undefined,
          subjectTeachers: (r.subjectTeachers as SubjectTeacher[] | null) ?? [],
        })
      ),
      students: studentRows.map(
        (r): Student => ({
          id: r.id,
          userId: r.userId ?? undefined,
          classroomId: r.classroomId,
          fullName: r.fullName,
          studentCode: r.studentCode,
          birthYear: r.birthYear,
          status: r.status as StudentStatus,
          parentPhone: r.parentPhone,
          attendance: r.attendance as AttendanceStatus,
          averageGrade: r.averageGrade,
          seatRow: r.seatRow,
          seatCol: r.seatCol,
          notes: r.notes,
          historyPreserved: r.historyPreserved ?? undefined,
        })
      ),
      attendanceRecords: attendanceRows.map(
        (r): AttendanceRecord => ({
          id: r.id,
          studentId: r.studentId,
          classId: r.classId,
          lessonDate: r.lessonDate,
          status: r.status as AttendanceStatus,
          markedBy: r.markedBy,
          updatedAt: r.updatedAt,
        })
      ),
      lessons: lessonRows.map(
        (r): LessonSlot => ({
          id: r.id,
          classroomId: r.classroomId,
          day: r.day as LessonSlot['day'],
          period: r.period,
          startTime: r.startTime,
          endTime: r.endTime,
          subject: r.subject,
          teacher: r.teacher,
          room: r.room,
          topic: r.topic ?? undefined,
          textbookPage: r.textbookPage ?? undefined,
          dailyHomework: r.dailyHomework ?? undefined,
        })
      ),
      homeworks: homeworkRows.map(
        (r): Homework => ({
          id: r.id,
          classroomId: r.classroomId,
          subject: r.subject,
          title: r.title,
          description: r.description,
          dueDate: r.dueDate,
          maxScore: r.maxScore,
          createdAt: r.createdAt,
          submissions: (r.submissions as Record<string, HomeworkSubmission>) ?? {},
        })
      ),
      grades: gradeRows.map(
        (r): GradeRecord => ({
          id: r.id,
          classroomId: r.classroomId,
          studentId: r.studentId,
          subject: r.subject,
          subjectId: r.subjectId ?? undefined,
          teacherId: r.teacherId ?? undefined,
          assessmentType: r.assessmentType as AssessmentType,
          score: r.score,
          maxScore: r.maxScore,
          quarter: (r.quarter as 1 | 2 | 3 | 4 | null) ?? undefined,
          bsbNumber: r.bsbNumber ?? undefined,
          date: r.date,
          comment: r.comment ?? undefined,
          originClassroomName: r.originClassroomName ?? undefined,
        })
      ),
      graphics: graphicRows.map(
        (r): LayeredGraphic => ({
          id: r.id,
          classroomId: r.classroomId,
          title: r.title,
          svgContent: r.svgContent,
          previewUrl: r.previewUrl ?? undefined,
          createdAt: r.createdAt,
          source: r.source as LayeredGraphic['source'],
        })
      ),
      transfers: transferRows.map(
        (r): StudentTransferRecord => ({
          id: r.id,
          studentId: r.studentId,
          studentName: r.studentName,
          studentCode: r.studentCode,
          fromClassroomId: r.fromClassroomId,
          fromClassroomName: r.fromClassroomName,
          toClassroomId: r.toClassroomId,
          toClassroomName: r.toClassroomName,
          transferredAt: r.transferredAt,
          reason: r.reason,
          preserveHistory: r.preserveHistory,
          snapshot: r.snapshot as StudentTransferRecord['snapshot'],
        })
      ),
      notifications: notificationRows.map(
        (r): ParentNotification => ({
          id: r.id,
          studentId: r.studentId,
          studentName: r.studentName,
          classroomId: r.classroomId,
          classroomName: r.classroomName,
          type: r.type as ParentNotification['type'],
          title: r.title,
          message: r.message,
          createdAt: r.createdAt,
          read: r.read,
          alertKey: r.alertKey ?? undefined,
        })
      ),
      practiceTests: practiceTestRows.map(
        (r): PracticeTest => ({
          id: r.id,
          title: r.title,
          subject: r.subject,
          classroomId: r.classroomId,
          difficulty: r.difficulty as TestDifficulty,
          durationMinutes: r.durationMinutes,
          createdBy: r.createdBy,
          createdAt: r.createdAt,
          endsAt: r.endsAt ?? undefined,
          monthKey: r.monthKey ?? undefined,
          isAutoMonthly: r.isAutoMonthly ?? undefined,
          questions: (r.questions as PracticeTestQuestion[]) ?? [],
        })
      ),
      testAttempts: testAttemptRows.map(
        (r): TestAttempt => ({
          id: r.id,
          testId: r.testId,
          studentId: r.studentId,
          studentName: r.studentName,
          classroomId: r.classroomId,
          answers: r.answers ?? [],
          score: r.score,
          total: r.total,
          percent: r.percent,
          submittedAt: r.submittedAt,
        })
      ),
      chatMessages: chatMessageRows.map(
        (r): ChatMessage => ({
          id: r.id,
          classroomId: r.classroomId,
          channelId: r.channelId,
          senderStudentId: r.senderStudentId,
          senderName: r.senderName,
          senderCode: r.senderCode ?? undefined,
          recipientStudentId: r.recipientStudentId ?? undefined,
          subjectTag: r.subjectTag ?? undefined,
          text: r.text,
          replyToId: r.replyToId ?? undefined,
          replyToPreview: r.replyToPreview ?? undefined,
          createdAt: r.createdAt,
        })
      ),
      libraryBooks: libraryBookRows.map(
        (r): LibraryBook => ({
          id: r.id,
          title: r.title,
          author: r.author,
          subject: r.subject,
          gradeLevel: r.gradeLevel,
          description: r.description,
          originalFileName: r.originalFileName,
          storedFileName: r.storedFileName,
          mimeType: r.mimeType,
          fileSize: r.fileSize,
          uploadedByUserId: r.uploadedByUserId,
          uploadedByName: r.uploadedByName,
          uploadedByRole: r.uploadedByRole as UserRole,
          createdAt: r.createdAt,
          downloadCount: r.downloadCount,
        })
      ),
      videoLessons: videoLessonRows.map(
        (r): VideoLesson => ({
          id: r.id,
          title: r.title,
          subject: r.subject,
          gradeLevel: r.gradeLevel,
          description: r.description,
          keyTakeaways: r.keyTakeaways ?? [],
          practicePrompt: r.practicePrompt,
          lessonScript: r.lessonScript ?? undefined,
          chapters: (r.chapters as VideoChapterMark[]) ?? [],
          sourceType: r.sourceType as VideoLesson['sourceType'],
          externalUrl: r.externalUrl ?? undefined,
          storedFileName: r.storedFileName ?? undefined,
          originalFileName: r.originalFileName ?? undefined,
          mimeType: r.mimeType,
          fileSize: r.fileSize,
          durationSeconds: r.durationSeconds,
          teacherName: r.teacherName,
          uploadedByUserId: r.uploadedByUserId,
          uploadedByName: r.uploadedByName,
          uploadedByRole: r.uploadedByRole as UserRole,
          createdAt: r.createdAt,
          viewCount: r.viewCount,
        })
      ),
      videoStudyNotes: videoStudyNoteRows.map(
        (r): VideoStudyNote => ({
          videoId: r.videoId,
          userId: r.userId,
          noteText: r.noteText,
          completed: r.completed,
          updatedAt: r.updatedAt,
        })
      ),
      telegramLogs: telegramLogRows.map(
        (r): TelegramBroadcastLog => ({
          id: r.id,
          groupLink: r.groupLink,
          message: r.message,
          sentAt: r.sentAt,
          status: r.status as TelegramBroadcastLog['status'],
          trigger: (r.trigger as TelegramBroadcastLog['trigger']) ?? undefined,
          errorReason: r.errorReason ?? undefined,
        })
      ),
      telegramConfig: settings.telegramConfig as unknown as TelegramConfig,
      monthlyTestConfig: settings.monthlyTestConfig as unknown as MonthlyTestConfig,
      auditLogs: auditLogRows.map(
        (r): AuditLogEntry => ({
          id: r.id,
          actorUserId: r.actorUserId,
          actorName: r.actorName,
          actorRole: r.actorRole as UserRole,
          action: r.action,
          targetType: r.targetType,
          targetId: r.targetId,
          details: r.details,
          createdAt: r.createdAt,
          ip: r.ip ?? undefined,
        })
      ),
      substitutions: substitutionRows.map(
        (r): LessonSubstitution => ({
          id: r.id,
          classroomId: r.classroomId,
          lessonDate: r.lessonDate,
          period: r.period,
          subject: r.subject,
          originalTeacher: r.originalTeacher,
          substituteTeacher: r.substituteTeacher,
          reason: r.reason,
          createdAt: r.createdAt,
          createdBy: r.createdBy,
        })
      ),
      curriculumPlans: curriculumPlanRows.map(
        (r): CurriculumPlanItem => ({
          id: r.id,
          classroomId: r.classroomId,
          subject: r.subject,
          quarter: r.quarter as 1 | 2 | 3 | 4,
          lessonNumber: r.lessonNumber,
          topic: r.topic,
          plannedDate: r.plannedDate,
          status: r.status as CurriculumPlanItem['status'],
          homework: r.homework ?? undefined,
        })
      ),
      parentMessages: parentMessageRows.map(
        (r): ParentTeacherMessage => ({
          id: r.id,
          studentId: r.studentId,
          studentName: r.studentName,
          classroomId: r.classroomId,
          senderUserId: r.senderUserId,
          senderName: r.senderName,
          senderRole: r.senderRole as UserRole,
          recipientTeacherName: r.recipientTeacherName ?? undefined,
          text: r.text,
          createdAt: r.createdAt,
          read: r.read,
        })
      ),
      examEvents: examEventRows.map(
        (r): ExamEvent => ({
          id: r.id,
          classroomId: r.classroomId,
          subject: r.subject,
          title: r.title,
          examDate: r.examDate,
          examTime: r.examTime,
          room: r.room,
          examType: r.examType as ExamEvent['examType'],
          notes: r.notes ?? undefined,
          createdBy: r.createdBy,
        })
      ),
      achievements: achievementRows.map(
        (r): StudentAchievement => ({
          id: r.id,
          studentId: r.studentId,
          title: r.title,
          category: r.category as StudentAchievement['category'],
          awardLevel: r.awardLevel as StudentAchievement['awardLevel'],
          date: r.date,
          description: r.description,
          verifiedBy: r.verifiedBy,
        })
      ),
      studyPlans: studyPlanRows.map(
        (r): PersonalStudyPlan => ({
          id: r.id,
          studentId: r.studentId,
          subject: r.subject,
          focusTopic: r.focusTopic,
          baselinePercent: r.baselinePercent,
          headline: r.headline,
          estimatedMinutes: r.estimatedMinutes,
          tasks: (r.tasks as PersonalStudyTask[]) ?? [],
          drillQuestions: (r.drillQuestions as StudyDrillQuestion[]) ?? [],
          createdAt: r.createdAt,
        })
      ),
      moodCheckins: moodCheckinRows.map(
        (r): MoodCheckin => ({
          id: r.id,
          studentId: r.studentId,
          classroomId: r.classroomId,
          weekKey: r.weekKey,
          mood: r.mood as MoodScore,
          note: r.note ?? undefined,
          createdAt: r.createdAt,
        })
      ),
      bsbChsbMigrated: Boolean(flags.bsbChsbMigrated),
      demoBsbChsbV2Seeded: Boolean(flags.demoBsbChsbV2Seeded),
      classChatMultiSeeded: Boolean(flags.classChatMultiSeeded),
      strictSameClassRestored: Boolean(flags.strictSameClassRestored),
      seedLibraryBooksV1Seeded: Boolean(flags.seedLibraryBooksV1Seeded),
      seedFictionBooksV2Seeded: Boolean(flags.seedFictionBooksV2Seeded),
      seedVideoLessonsV1Seeded: Boolean(flags.seedVideoLessonsV1Seeded),
      seedVideoLessonsV2TextSeeded: Boolean(flags.seedVideoLessonsV2TextSeeded),
      daily8amReportScheduleV1Seeded: Boolean(flags.daily8amReportScheduleV1Seeded),
    };
  } catch (error) {
    console.error('Failed to load store from Cloud SQL PostgreSQL:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function saveStoreToPostgres(state: PersistedStoreState): Promise<void> {
  try {
    await db.transaction(async (tx) => {
      await Promise.all([
        tx.delete(schools),
        tx.delete(schoolAccounts),
        tx.delete(teachers),
        tx.delete(subjects),
        tx.delete(classSubjects),
        tx.delete(classrooms),
        tx.delete(students),
        tx.delete(attendanceRecords),
        tx.delete(lessons),
        tx.delete(homeworks),
        tx.delete(grades),
        tx.delete(graphics),
        tx.delete(transfers),
        tx.delete(notifications),
        tx.delete(practiceTests),
        tx.delete(testAttempts),
        tx.delete(chatMessages),
        tx.delete(libraryBooks),
        tx.delete(videoLessons),
        tx.delete(videoStudyNotes),
        tx.delete(telegramLogs),
        tx.delete(auditLogs),
        tx.delete(substitutions),
        tx.delete(curriculumPlans),
        tx.delete(parentMessages),
        tx.delete(examEvents),
        tx.delete(achievements),
        tx.delete(studyPlans),
        tx.delete(moodCheckins),
      ]);

      const schoolList = state.schools ?? [];
      for (const batch of chunkArray(schoolList)) {
        await tx.insert(schools).values(
          batch.map((s) => ({
            id: s.id,
            name: s.name,
            district: s.district,
            address: s.address,
            director: s.director,
            isActive: s.isActive,
          }))
        );
      }

      for (const batch of chunkArray(state.users)) {
        await tx.insert(schoolAccounts).values(
          batch.map((u) => ({
            id: u.id,
            fullName: u.fullName,
            email: u.email,
            passwordHash: u.passwordHash,
            role: u.role,
            isActive: u.isActive,
            createdAt: u.createdAt,
            linkedStudentId: u.linkedStudentId ?? null,
            mustChangePassword: Boolean(u.mustChangePassword),
          }))
        );
      }

      for (const batch of chunkArray(state.teachers)) {
        await tx.insert(teachers).values(
          batch.map((t) => ({
            id: t.id,
            userId: t.userId,
            fullName: t.fullName,
            specialization: t.specialization,
          }))
        );
      }

      for (const batch of chunkArray(state.subjects)) {
        await tx.insert(subjects).values(
          batch.map((s) => ({
            id: s.id,
            name: s.name,
          }))
        );
      }

      for (const batch of chunkArray(state.classSubjects)) {
        await tx.insert(classSubjects).values(
          batch.map((cs) => ({
            id: cs.id,
            classId: cs.classId,
            subjectId: cs.subjectId,
            teacherId: cs.teacherId,
          }))
        );
      }

      for (const batch of chunkArray(state.classrooms)) {
        await tx.insert(classrooms).values(
          batch.map((c) => ({
            id: c.id,
            schoolId: c.schoolId ?? null,
            name: c.name,
            roomNumber: c.roomNumber,
            gradeLevel: c.gradeLevel,
            curator: c.curator,
            shift: c.shift,
            capacity: c.capacity,
            academicYear: c.academicYear,
            gradingScale: c.gradingScale ?? null,
            subjectTeachers: c.subjectTeachers ?? [],
          }))
        );
      }

      for (const batch of chunkArray(state.students)) {
        await tx.insert(students).values(
          batch.map((s) => ({
            id: s.id,
            userId: s.userId ?? null,
            classroomId: s.classroomId,
            fullName: s.fullName,
            studentCode: s.studentCode,
            birthYear: s.birthYear,
            status: s.status,
            parentPhone: s.parentPhone,
            attendance: s.attendance,
            averageGrade: s.averageGrade,
            seatRow: s.seatRow,
            seatCol: s.seatCol,
            notes: s.notes,
            historyPreserved: Boolean(s.historyPreserved),
          }))
        );
      }

      for (const batch of chunkArray(state.attendanceRecords)) {
        await tx.insert(attendanceRecords).values(
          batch.map((a) => ({
            id: a.id,
            studentId: a.studentId,
            classId: a.classId,
            lessonDate: a.lessonDate,
            status: a.status,
            markedBy: a.markedBy,
            updatedAt: a.updatedAt,
          }))
        );
      }

      for (const batch of chunkArray(state.lessons)) {
        await tx.insert(lessons).values(
          batch.map((l) => ({
            id: l.id,
            classroomId: l.classroomId,
            day: l.day,
            period: l.period,
            startTime: l.startTime,
            endTime: l.endTime,
            subject: l.subject,
            teacher: l.teacher,
            room: l.room,
            topic: l.topic ?? null,
            textbookPage: l.textbookPage ?? null,
            dailyHomework: l.dailyHomework ?? null,
          }))
        );
      }

      for (const batch of chunkArray(state.homeworks)) {
        await tx.insert(homeworks).values(
          batch.map((h) => ({
            id: h.id,
            classroomId: h.classroomId,
            subject: h.subject,
            title: h.title,
            description: h.description,
            dueDate: h.dueDate,
            maxScore: h.maxScore,
            createdAt: h.createdAt,
            submissions: h.submissions ?? {},
          }))
        );
      }

      for (const batch of chunkArray(state.grades)) {
        await tx.insert(grades).values(
          batch.map((g) => ({
            id: g.id,
            classroomId: g.classroomId,
            studentId: g.studentId,
            subject: g.subject,
            subjectId: g.subjectId ?? null,
            teacherId: g.teacherId ?? null,
            assessmentType: g.assessmentType,
            score: g.score,
            maxScore: g.maxScore,
            quarter: g.quarter ?? null,
            bsbNumber: g.bsbNumber ?? null,
            date: g.date,
            comment: g.comment ?? null,
            originClassroomName: g.originClassroomName ?? null,
          }))
        );
      }

      for (const batch of chunkArray(state.graphics)) {
        await tx.insert(graphics).values(
          batch.map((g) => ({
            id: g.id,
            classroomId: g.classroomId,
            title: g.title,
            svgContent: g.svgContent,
            previewUrl: g.previewUrl ?? null,
            createdAt: g.createdAt,
            source: g.source,
          }))
        );
      }

      for (const batch of chunkArray(state.transfers)) {
        await tx.insert(transfers).values(
          batch.map((t) => ({
            id: t.id,
            studentId: t.studentId,
            studentName: t.studentName,
            studentCode: t.studentCode,
            fromClassroomId: t.fromClassroomId,
            fromClassroomName: t.fromClassroomName,
            toClassroomId: t.toClassroomId,
            toClassroomName: t.toClassroomName,
            transferredAt: t.transferredAt,
            reason: t.reason,
            preserveHistory: t.preserveHistory,
            snapshot: t.snapshot as unknown as Record<string, unknown>,
          }))
        );
      }

      for (const batch of chunkArray(state.notifications)) {
        await tx.insert(notifications).values(
          batch.map((n) => ({
            id: n.id,
            studentId: n.studentId,
            studentName: n.studentName,
            classroomId: n.classroomId,
            classroomName: n.classroomName,
            type: n.type,
            title: n.title,
            message: n.message,
            createdAt: n.createdAt,
            read: n.read,
            alertKey: n.alertKey ?? null,
          }))
        );
      }

      for (const batch of chunkArray(state.practiceTests)) {
        await tx.insert(practiceTests).values(
          batch.map((t) => ({
            id: t.id,
            title: t.title,
            subject: t.subject,
            classroomId: t.classroomId,
            difficulty: t.difficulty,
            durationMinutes: t.durationMinutes,
            createdBy: t.createdBy,
            createdAt: t.createdAt,
            endsAt: t.endsAt ?? null,
            monthKey: t.monthKey ?? null,
            isAutoMonthly: t.isAutoMonthly ?? null,
            questions: t.questions ?? [],
          }))
        );
      }

      for (const batch of chunkArray(state.testAttempts)) {
        await tx.insert(testAttempts).values(
          batch.map((a) => ({
            id: a.id,
            testId: a.testId,
            studentId: a.studentId,
            studentName: a.studentName,
            classroomId: a.classroomId,
            answers: a.answers ?? [],
            score: a.score,
            total: a.total,
            percent: a.percent,
            submittedAt: a.submittedAt,
          }))
        );
      }

      for (const batch of chunkArray(state.chatMessages)) {
        await tx.insert(chatMessages).values(
          batch.map((m) => ({
            id: m.id,
            classroomId: m.classroomId,
            channelId: m.channelId,
            senderStudentId: m.senderStudentId,
            senderName: m.senderName,
            senderCode: m.senderCode ?? null,
            recipientStudentId: m.recipientStudentId ?? null,
            subjectTag: m.subjectTag ?? null,
            text: m.text,
            replyToId: m.replyToId ?? null,
            replyToPreview: m.replyToPreview ?? null,
            createdAt: m.createdAt,
          }))
        );
      }

      for (const batch of chunkArray(state.libraryBooks)) {
        await tx.insert(libraryBooks).values(
          batch.map((b) => ({
            id: b.id,
            title: b.title,
            author: b.author,
            subject: b.subject,
            gradeLevel: b.gradeLevel,
            description: b.description,
            originalFileName: b.originalFileName,
            storedFileName: b.storedFileName,
            mimeType: b.mimeType,
            fileSize: b.fileSize,
            uploadedByUserId: b.uploadedByUserId,
            uploadedByName: b.uploadedByName,
            uploadedByRole: b.uploadedByRole,
            createdAt: b.createdAt,
            downloadCount: b.downloadCount,
          }))
        );
      }

      for (const batch of chunkArray(state.videoLessons)) {
        await tx.insert(videoLessons).values(
          batch.map((v) => ({
            id: v.id,
            title: v.title,
            subject: v.subject,
            gradeLevel: v.gradeLevel,
            description: v.description,
            keyTakeaways: v.keyTakeaways ?? [],
            practicePrompt: v.practicePrompt,
            lessonScript: v.lessonScript ?? null,
            chapters: v.chapters ?? [],
            sourceType: v.sourceType,
            externalUrl: v.externalUrl ?? null,
            storedFileName: v.storedFileName ?? null,
            originalFileName: v.originalFileName ?? null,
            mimeType: v.mimeType,
            fileSize: v.fileSize,
            durationSeconds: v.durationSeconds,
            teacherName: v.teacherName,
            uploadedByUserId: v.uploadedByUserId,
            uploadedByName: v.uploadedByName,
            uploadedByRole: v.uploadedByRole,
            createdAt: v.createdAt,
            viewCount: v.viewCount,
          }))
        );
      }

      for (const batch of chunkArray(state.videoStudyNotes)) {
        await tx.insert(videoStudyNotes).values(
          batch.map((n) => ({
            id: `${n.userId}::${n.videoId}`,
            videoId: n.videoId,
            userId: n.userId,
            noteText: n.noteText,
            completed: n.completed,
            updatedAt: n.updatedAt,
          }))
        );
      }

      for (const batch of chunkArray(state.telegramLogs)) {
        await tx.insert(telegramLogs).values(
          batch.map((l) => ({
            id: l.id,
            groupLink: l.groupLink,
            message: l.message,
            sentAt: l.sentAt,
            status: l.status,
            trigger: l.trigger ?? null,
            errorReason: l.errorReason ?? null,
          }))
        );
      }

      for (const batch of chunkArray(state.auditLogs ?? [])) {
        await tx.insert(auditLogs).values(
          batch.map((a) => ({
            id: a.id,
            actorUserId: a.actorUserId,
            actorName: a.actorName,
            actorRole: a.actorRole,
            action: a.action,
            targetType: a.targetType,
            targetId: a.targetId,
            details: a.details,
            createdAt: a.createdAt,
            ip: a.ip ?? null,
          }))
        );
      }

      for (const batch of chunkArray(state.substitutions ?? [])) {
        await tx.insert(substitutions).values(
          batch.map((s) => ({
            id: s.id,
            classroomId: s.classroomId,
            lessonDate: s.lessonDate,
            period: s.period,
            subject: s.subject,
            originalTeacher: s.originalTeacher,
            substituteTeacher: s.substituteTeacher,
            reason: s.reason,
            createdAt: s.createdAt,
            createdBy: s.createdBy,
          }))
        );
      }

      for (const batch of chunkArray(state.curriculumPlans ?? [])) {
        await tx.insert(curriculumPlans).values(
          batch.map((p) => ({
            id: p.id,
            classroomId: p.classroomId,
            subject: p.subject,
            quarter: p.quarter,
            lessonNumber: p.lessonNumber,
            topic: p.topic,
            plannedDate: p.plannedDate,
            status: p.status,
            homework: p.homework ?? null,
          }))
        );
      }

      for (const batch of chunkArray(state.parentMessages ?? [])) {
        await tx.insert(parentMessages).values(
          batch.map((m) => ({
            id: m.id,
            studentId: m.studentId,
            studentName: m.studentName,
            classroomId: m.classroomId,
            senderUserId: m.senderUserId,
            senderName: m.senderName,
            senderRole: m.senderRole,
            recipientTeacherName: m.recipientTeacherName ?? null,
            text: m.text,
            createdAt: m.createdAt,
            read: m.read,
          }))
        );
      }

      for (const batch of chunkArray(state.examEvents ?? [])) {
        await tx.insert(examEvents).values(
          batch.map((e) => ({
            id: e.id,
            classroomId: e.classroomId,
            subject: e.subject,
            title: e.title,
            examDate: e.examDate,
            examTime: e.examTime,
            room: e.room,
            examType: e.examType,
            notes: e.notes ?? null,
            createdBy: e.createdBy,
          }))
        );
      }

      for (const batch of chunkArray(state.achievements ?? [])) {
        await tx.insert(achievements).values(
          batch.map((a) => ({
            id: a.id,
            studentId: a.studentId,
            title: a.title,
            category: a.category,
            awardLevel: a.awardLevel,
            date: a.date,
            description: a.description,
            verifiedBy: a.verifiedBy,
          }))
        );
      }

      for (const batch of chunkArray(state.studyPlans ?? [])) {
        await tx.insert(studyPlans).values(
          batch.map((p) => ({
            id: p.id,
            studentId: p.studentId,
            subject: p.subject,
            focusTopic: p.focusTopic,
            baselinePercent: p.baselinePercent,
            headline: p.headline,
            estimatedMinutes: p.estimatedMinutes,
            tasks: p.tasks ?? [],
            drillQuestions: p.drillQuestions ?? [],
            createdAt: p.createdAt,
          }))
        );
      }

      for (const batch of chunkArray(state.moodCheckins ?? [])) {
        await tx.insert(moodCheckins).values(
          batch.map((m) => ({
            id: m.id,
            studentId: m.studentId,
            classroomId: m.classroomId,
            weekKey: m.weekKey,
            mood: m.mood,
            note: m.note ?? null,
            createdAt: m.createdAt,
          }))
        );
      }

      const flags = {
        bsbChsbMigrated: Boolean(state.bsbChsbMigrated),
        demoBsbChsbV2Seeded: Boolean(state.demoBsbChsbV2Seeded),
        classChatMultiSeeded: Boolean(state.classChatMultiSeeded),
        strictSameClassRestored: Boolean(state.strictSameClassRestored),
        seedLibraryBooksV1Seeded: Boolean(state.seedLibraryBooksV1Seeded),
        seedFictionBooksV2Seeded: Boolean(state.seedFictionBooksV2Seeded),
        seedVideoLessonsV1Seeded: Boolean(state.seedVideoLessonsV1Seeded),
        seedVideoLessonsV2TextSeeded: Boolean(state.seedVideoLessonsV2TextSeeded),
        daily8amReportScheduleV1Seeded: Boolean(state.daily8amReportScheduleV1Seeded),
      };

      await tx
        .insert(schoolSettings)
        .values({
          key: SETTINGS_KEY,
          activeSchoolId: state.activeSchoolId ?? null,
          activeClassroomId: state.activeClassroomId,
          telegramConfig: (state.telegramConfig ?? {}) as unknown as Record<string, unknown>,
          monthlyTestConfig: (state.monthlyTestConfig ?? {}) as unknown as Record<string, unknown>,
          flags,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: schoolSettings.key,
          set: {
            activeSchoolId: state.activeSchoolId ?? null,
            activeClassroomId: state.activeClassroomId,
            telegramConfig: (state.telegramConfig ?? {}) as unknown as Record<string, unknown>,
            monthlyTestConfig: (state.monthlyTestConfig ?? {}) as unknown as Record<string, unknown>,
            flags,
            updatedAt: new Date(),
          },
        });
    });
  } catch (error) {
    console.error('Failed to save store to Cloud SQL PostgreSQL:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}
