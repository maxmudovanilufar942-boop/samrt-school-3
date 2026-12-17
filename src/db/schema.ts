import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const schools = pgTable('schools', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  district: text('district').notNull(),
  address: text('address').notNull(),
  director: text('director').notNull(),
  isActive: boolean('is_active').notNull().default(true),
});

export const schoolAccounts = pgTable('school_accounts', {
  id: text('id').primaryKey(),
  fullName: text('full_name').notNull(),
  email: text('email').notNull(),
  passwordHash: text('password_hash').notNull(),
  role: text('role').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: text('created_at').notNull(),
  linkedStudentId: text('linked_student_id'),
  mustChangePassword: boolean('must_change_password').default(false),
});

export const teachers = pgTable('teachers', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  fullName: text('full_name').notNull(),
  specialization: text('specialization').notNull(),
});

export const subjects = pgTable('subjects', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
});

export const classSubjects = pgTable('class_subjects', {
  id: text('id').primaryKey(),
  classId: text('class_id').notNull(),
  subjectId: text('subject_id').notNull(),
  teacherId: text('teacher_id').notNull(),
});

export const classrooms = pgTable('classrooms', {
  id: text('id').primaryKey(),
  schoolId: text('school_id'),
  name: text('name').notNull(),
  roomNumber: text('room_number').notNull(),
  gradeLevel: text('grade_level').notNull(),
  curator: text('curator').notNull(),
  shift: text('shift').notNull(),
  capacity: integer('capacity').notNull(),
  academicYear: text('academic_year').notNull(),
  gradingScale: text('grading_scale'),
  subjectTeachers: jsonb('subject_teachers').$type<unknown[]>().default([]),
});

export const students = pgTable('students', {
  id: text('id').primaryKey(),
  userId: text('user_id'),
  classroomId: text('classroom_id').notNull(),
  fullName: text('full_name').notNull(),
  studentCode: text('student_code').notNull(),
  birthYear: integer('birth_year').notNull(),
  status: text('status').notNull(),
  parentPhone: text('parent_phone').notNull(),
  attendance: text('attendance').notNull(),
  averageGrade: doublePrecision('average_grade').notNull(),
  seatRow: integer('seat_row').notNull(),
  seatCol: integer('seat_col').notNull(),
  notes: text('notes').notNull(),
  historyPreserved: boolean('history_preserved').default(false),
});

export const attendanceRecords = pgTable('attendance_records', {
  id: text('id').primaryKey(),
  studentId: text('student_id').notNull(),
  classId: text('class_id').notNull(),
  lessonDate: text('lesson_date').notNull(),
  status: text('status').notNull(),
  markedBy: text('marked_by').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const lessons = pgTable('lessons', {
  id: text('id').primaryKey(),
  classroomId: text('classroom_id').notNull(),
  day: text('day').notNull(),
  period: integer('period').notNull(),
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  subject: text('subject').notNull(),
  teacher: text('teacher').notNull(),
  room: text('room').notNull(),
  topic: text('topic'),
  textbookPage: text('textbook_page'),
  dailyHomework: text('daily_homework'),
});

export const homeworks = pgTable('homeworks', {
  id: text('id').primaryKey(),
  classroomId: text('classroom_id').notNull(),
  subject: text('subject').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  dueDate: text('due_date').notNull(),
  maxScore: integer('max_score').notNull(),
  createdAt: text('created_at').notNull(),
  submissions: jsonb('submissions').$type<Record<string, unknown>>().notNull().default({}),
});

export const grades = pgTable('grades', {
  id: text('id').primaryKey(),
  classroomId: text('classroom_id').notNull(),
  studentId: text('student_id').notNull(),
  subject: text('subject').notNull(),
  subjectId: text('subject_id'),
  teacherId: text('teacher_id'),
  assessmentType: text('assessment_type').notNull(),
  score: doublePrecision('score').notNull(),
  maxScore: doublePrecision('max_score').notNull(),
  quarter: integer('quarter'),
  bsbNumber: integer('bsb_number'),
  date: text('date').notNull(),
  comment: text('comment'),
  originClassroomName: text('origin_classroom_name'),
});

export const graphics = pgTable('graphics', {
  id: text('id').primaryKey(),
  classroomId: text('classroom_id').notNull(),
  title: text('title').notNull(),
  svgContent: text('svg_content').notNull(),
  previewUrl: text('preview_url'),
  createdAt: text('created_at').notNull(),
  source: text('source').notNull(),
});

export const transfers = pgTable('transfers', {
  id: text('id').primaryKey(),
  studentId: text('student_id').notNull(),
  studentName: text('student_name').notNull(),
  studentCode: text('student_code').notNull(),
  fromClassroomId: text('from_classroom_id').notNull(),
  fromClassroomName: text('from_classroom_name').notNull(),
  toClassroomId: text('to_classroom_id').notNull(),
  toClassroomName: text('to_classroom_name').notNull(),
  transferredAt: text('transferred_at').notNull(),
  reason: text('reason').notNull(),
  preserveHistory: boolean('preserve_history').notNull(),
  snapshot: jsonb('snapshot').$type<Record<string, unknown>>().notNull(),
});

export const notifications = pgTable('notifications', {
  id: text('id').primaryKey(),
  studentId: text('student_id').notNull(),
  studentName: text('student_name').notNull(),
  classroomId: text('classroom_id').notNull(),
  classroomName: text('classroom_name').notNull(),
  type: text('type').notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  createdAt: text('created_at').notNull(),
  read: boolean('read').notNull().default(false),
  alertKey: text('alert_key'),
});

export const practiceTests = pgTable('practice_tests', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  subject: text('subject').notNull(),
  classroomId: text('classroom_id').notNull(),
  difficulty: text('difficulty').notNull(),
  durationMinutes: integer('duration_minutes').notNull(),
  createdBy: text('created_by').notNull(),
  createdAt: text('created_at').notNull(),
  endsAt: text('ends_at'),
  monthKey: text('month_key'),
  isAutoMonthly: boolean('is_auto_monthly'),
  questions: jsonb('questions').$type<unknown[]>().notNull().default([]),
});

export const testAttempts = pgTable('test_attempts', {
  id: text('id').primaryKey(),
  testId: text('test_id').notNull(),
  studentId: text('student_id').notNull(),
  studentName: text('student_name').notNull(),
  classroomId: text('classroom_id').notNull(),
  answers: jsonb('answers').$type<number[]>().notNull().default([]),
  score: integer('score').notNull(),
  total: integer('total').notNull(),
  percent: integer('percent').notNull(),
  submittedAt: text('submitted_at').notNull(),
});

export const chatMessages = pgTable('chat_messages', {
  id: text('id').primaryKey(),
  classroomId: text('classroom_id').notNull(),
  channelId: text('channel_id').notNull(),
  senderStudentId: text('sender_student_id').notNull(),
  senderName: text('sender_name').notNull(),
  senderCode: text('sender_code'),
  recipientStudentId: text('recipient_student_id'),
  subjectTag: text('subject_tag'),
  text: text('text').notNull(),
  replyToId: text('reply_to_id'),
  replyToPreview: jsonb('reply_to_preview').$type<{ senderName: string; text: string } | null>(),
  createdAt: text('created_at').notNull(),
});

export const libraryBooks = pgTable('library_books', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  author: text('author').notNull(),
  subject: text('subject').notNull(),
  gradeLevel: text('grade_level').notNull(),
  description: text('description').notNull(),
  originalFileName: text('original_file_name').notNull(),
  storedFileName: text('stored_file_name').notNull(),
  mimeType: text('mime_type').notNull(),
  fileSize: integer('file_size').notNull(),
  uploadedByUserId: text('uploaded_by_user_id').notNull(),
  uploadedByName: text('uploaded_by_name').notNull(),
  uploadedByRole: text('uploaded_by_role').notNull(),
  createdAt: text('created_at').notNull(),
  downloadCount: integer('download_count').notNull().default(0),
});

export const videoLessons = pgTable('video_lessons', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  subject: text('subject').notNull(),
  gradeLevel: text('grade_level').notNull(),
  description: text('description').notNull(),
  keyTakeaways: jsonb('key_takeaways').$type<string[]>().notNull().default([]),
  practicePrompt: text('practice_prompt').notNull(),
  lessonScript: text('lesson_script'),
  chapters: jsonb('chapters').$type<unknown[]>().notNull().default([]),
  sourceType: text('source_type').notNull(),
  externalUrl: text('external_url'),
  storedFileName: text('stored_file_name'),
  originalFileName: text('original_file_name'),
  mimeType: text('mime_type').notNull(),
  fileSize: integer('file_size').notNull(),
  durationSeconds: integer('duration_seconds').notNull(),
  teacherName: text('teacher_name').notNull(),
  uploadedByUserId: text('uploaded_by_user_id').notNull(),
  uploadedByName: text('uploaded_by_name').notNull(),
  uploadedByRole: text('uploaded_by_role').notNull(),
  createdAt: text('created_at').notNull(),
  viewCount: integer('view_count').notNull().default(0),
});

export const videoStudyNotes = pgTable('video_study_notes', {
  id: text('id').primaryKey(),
  videoId: text('video_id').notNull(),
  userId: text('user_id').notNull(),
  noteText: text('note_text').notNull(),
  completed: boolean('completed').notNull().default(false),
  updatedAt: text('updated_at').notNull(),
});

export const telegramLogs = pgTable('telegram_logs', {
  id: text('id').primaryKey(),
  groupLink: text('group_link').notNull(),
  message: text('message').notNull(),
  sentAt: text('sent_at').notNull(),
  status: text('status').notNull(),
  trigger: text('trigger'),
  errorReason: text('error_reason'),
});

export const auditLogs = pgTable('audit_logs', {
  id: text('id').primaryKey(),
  actorUserId: text('actor_user_id').notNull(),
  actorName: text('actor_name').notNull(),
  actorRole: text('actor_role').notNull(),
  action: text('action').notNull(),
  targetType: text('target_type').notNull(),
  targetId: text('target_id').notNull(),
  details: text('details').notNull(),
  createdAt: text('created_at').notNull(),
  ip: text('ip'),
});

export const substitutions = pgTable('substitutions', {
  id: text('id').primaryKey(),
  classroomId: text('classroom_id').notNull(),
  lessonDate: text('lesson_date').notNull(),
  period: integer('period').notNull(),
  subject: text('subject').notNull(),
  originalTeacher: text('original_teacher').notNull(),
  substituteTeacher: text('substitute_teacher').notNull(),
  reason: text('reason').notNull(),
  createdAt: text('created_at').notNull(),
  createdBy: text('created_by').notNull(),
});

export const curriculumPlans = pgTable('curriculum_plans', {
  id: text('id').primaryKey(),
  classroomId: text('classroom_id').notNull(),
  subject: text('subject').notNull(),
  quarter: integer('quarter').notNull(),
  lessonNumber: integer('lesson_number').notNull(),
  topic: text('topic').notNull(),
  plannedDate: text('planned_date').notNull(),
  status: text('status').notNull(),
  homework: text('homework'),
});

export const parentMessages = pgTable('parent_messages', {
  id: text('id').primaryKey(),
  studentId: text('student_id').notNull(),
  studentName: text('student_name').notNull(),
  classroomId: text('classroom_id').notNull(),
  senderUserId: text('sender_user_id').notNull(),
  senderName: text('sender_name').notNull(),
  senderRole: text('sender_role').notNull(),
  recipientTeacherName: text('recipient_teacher_name'),
  text: text('text').notNull(),
  createdAt: text('created_at').notNull(),
  read: boolean('read').notNull().default(false),
});

export const examEvents = pgTable('exam_events', {
  id: text('id').primaryKey(),
  classroomId: text('classroom_id').notNull(),
  subject: text('subject').notNull(),
  title: text('title').notNull(),
  examDate: text('exam_date').notNull(),
  examTime: text('exam_time').notNull(),
  room: text('room').notNull(),
  examType: text('exam_type').notNull(),
  notes: text('notes'),
  createdBy: text('created_by').notNull(),
});

export const achievements = pgTable('achievements', {
  id: text('id').primaryKey(),
  studentId: text('student_id').notNull(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  awardLevel: text('award_level').notNull(),
  date: text('date').notNull(),
  description: text('description').notNull(),
  verifiedBy: text('verified_by').notNull(),
});

export const studyPlans = pgTable('study_plans', {
  id: text('id').primaryKey(),
  studentId: text('student_id').notNull(),
  subject: text('subject').notNull(),
  focusTopic: text('focus_topic').notNull(),
  baselinePercent: integer('baseline_percent').notNull(),
  headline: text('headline').notNull(),
  estimatedMinutes: integer('estimated_minutes').notNull(),
  tasks: jsonb('tasks').$type<unknown[]>().notNull().default([]),
  drillQuestions: jsonb('drill_questions').$type<unknown[]>().notNull().default([]),
  createdAt: text('created_at').notNull(),
});

export const moodCheckins = pgTable('mood_checkins', {
  id: text('id').primaryKey(),
  studentId: text('student_id').notNull(),
  classroomId: text('classroom_id').notNull(),
  weekKey: text('week_key').notNull(),
  mood: integer('mood').notNull(),
  note: text('note'),
  createdAt: text('created_at').notNull(),
});

export const schoolSettings = pgTable('school_settings', {
  key: text('key').primaryKey(),
  activeSchoolId: text('active_school_id'),
  activeClassroomId: text('active_classroom_id').notNull(),
  telegramConfig: jsonb('telegram_config').$type<Record<string, unknown>>().notNull(),
  monthlyTestConfig: jsonb('monthly_test_config').$type<Record<string, unknown>>().notNull(),
  flags: jsonb('flags').$type<Record<string, boolean>>().notNull().default({}),
  updatedAt: timestamp('updated_at').defaultNow(),
});
