export type WeekDay = 'Du' | 'Se' | 'Ch' | 'Pa' | 'Ju' | 'Sha';

export type AttendanceStatus = 'keldi' | 'kechikdi' | 'sababli' | 'kelmadi';

export type SubmissionStatus = 'topshirdi' | 'tekshirilmoqda' | 'kutilmoqda' | 'topshirmadi';

export type ActiveTab =
  | 'overview'
  | 'classes'
  | 'students'
  | 'attendance'
  | 'timetable'
  | 'homework'
  | 'grades'
  | 'tests'
  | 'test_answers'
  | 'reports'
  | 'student_cabinet'
  | 'parent'
  | 'chat'
  | 'library'
  | 'videos'
  | 'layers'
  | 'audit';

export type UserRole = 'admin' | 'teacher' | 'student' | 'parent';

export type StudentStatus = 'active' | 'archived';

export type GradingScale = 'bsb-chsb' | '5-ballik' | '100-ballik' | 'harfli';

export type AssessmentType = 'fb' | 'bsb' | 'chsb';

export type AcademicLevel = 'alochi' | 'yaxshi' | 'qoniqarli' | 'yordam-kerak';

export interface UserAccount {
  id: string;
  fullName: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  linkedStudentId?: string;
  mustChangePassword?: boolean;
}

export interface TeacherProfile {
  id: string;
  userId: string;
  fullName: string;
  specialization: string;
}

export interface SubjectItem {
  id: string;
  name: string;
}

export interface ClassSubjectAssignment {
  id: string;
  classId: string;
  subjectId: string;
  teacherId: string;
}

export interface SubjectTeacher {
  id: string;
  subject: string;
  teacher: string;
  subjectId?: string;
  teacherId?: string;
}

export interface Classroom {
  id: string;
  schoolId?: string;
  name: string;
  roomNumber: string;
  gradeLevel: string;
  curator: string;
  shift: '1-smena' | '2-smena';
  capacity: number;
  academicYear: string;
  gradingScale?: GradingScale;
  subjectTeachers?: SubjectTeacher[];
}

export interface Student {
  id: string;
  userId?: string;
  classroomId: string;
  fullName: string;
  studentCode: string;
  birthYear: number;
  status: StudentStatus;
  parentPhone: string;
  attendance: AttendanceStatus;
  averageGrade: number;
  seatRow: number;
  seatCol: number;
  notes: string;
  historyPreserved?: boolean;
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  classId: string;
  lessonDate: string;
  status: AttendanceStatus;
  markedBy: string;
  updatedAt: string;
}

export interface StudentTransferRecord {
  id: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  fromClassroomId: string;
  fromClassroomName: string;
  toClassroomId: string;
  toClassroomName: string;
  transferredAt: string;
  reason: string;
  preserveHistory: boolean;
  snapshot: {
    percent: number;
    formattedScore: string;
    levelLabel: string;
    gradesCount: number;
    homeworksCompleted: number;
    attendance: AttendanceStatus;
  };
}

export interface LessonSlot {
  id: string;
  classroomId: string;
  day: WeekDay;
  period: number;
  startTime: string;
  endTime: string;
  subject: string;
  teacher: string;
  room: string;
  topic?: string;
  textbookPage?: string;
  dailyHomework?: string;
}

export interface HomeworkSubmission {
  status: SubmissionStatus;
  score?: number;
  feedback?: string;
  updatedAt?: string;
}

export interface Homework {
  id: string;
  classroomId: string;
  subject: string;
  title: string;
  description: string;
  dueDate: string;
  maxScore: number;
  createdAt: string;
  submissions: Record<string, HomeworkSubmission>;
}

export interface GradeRecord {
  id: string;
  classroomId: string;
  studentId: string;
  subject: string;
  subjectId?: string;
  teacherId?: string;
  assessmentType: AssessmentType;
  score: number;
  maxScore: number;
  quarter?: 1 | 2 | 3 | 4;
  bsbNumber?: number;
  date: string;
  comment?: string;
  originClassroomName?: string;
}

export interface LayeredGraphic {
  id: string;
  classroomId: string;
  title: string;
  svgContent: string;
  previewUrl?: string;
  createdAt: string;
  source: 'nano-banana-3' | 'shablon' | 'yuklangan';
}

export interface ParentNotification {
  id: string;
  studentId: string;
  studentName: string;
  classroomId: string;
  classroomName: string;
  type: 'davomat' | 'baho' | 'ogohlantirish' | 'haftalik_xulosa';
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  alertKey?: string;
}

export type TestDifficulty = 'boshlangich' | 'orta' | 'yuqori';

export interface PracticeTestQuestion {
  id: string;
  topic?: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}

export interface PracticeTest {
  id: string;
  title: string;
  subject: string;
  classroomId: string;
  difficulty: TestDifficulty;
  durationMinutes: number;
  createdBy: string;
  createdAt: string;
  endsAt?: string;
  monthKey?: string;
  isAutoMonthly?: boolean;
  questions: PracticeTestQuestion[];
}

export interface MonthlyTestConfig {
  autoRefreshEnabled: boolean;
  lastGeneratedMonth: string;
  dayOfMonth: number;
  testsPerSubjectCount: number;
}

export interface TestAttempt {
  id: string;
  testId: string;
  studentId: string;
  studentName: string;
  classroomId: string;
  answers: number[];
  score: number;
  total: number;
  percent: number;
  submittedAt: string;
}

export interface ChatMessage {
  id: string;
  classroomId: string;
  channelId: string;
  senderStudentId: string;
  senderName: string;
  senderCode?: string;
  recipientStudentId?: string;
  subjectTag?: string;
  text: string;
  replyToId?: string;
  replyToPreview?: {
    senderName: string;
    text: string;
  };
  createdAt: string;
}

export interface TelegramBroadcastLog {
  id: string;
  groupLink: string;
  message: string;
  sentAt: string;
  status: 'sent' | 'pending';
  trigger?: 'auto' | 'manual';
  errorReason?: string;
}

export interface TelegramConfig {
  botToken: string;
  chatId: string;
  groupLink: string;
  autoDispatchEnabled: boolean;
  dispatchTime: string;
  timezone?: string;
  dispatchMode?: 'per_class' | 'single';
  includeAttendance: boolean;
  includeGrades: boolean;
  includeAbsentees: boolean;
  lastDispatchedDate?: string;
}

export interface LibraryBook {
  id: string;
  title: string;
  author: string;
  subject: string;
  gradeLevel: string;
  description: string;
  originalFileName: string;
  storedFileName: string;
  mimeType: string;
  fileSize: number;
  uploadedByUserId: string;
  uploadedByName: string;
  uploadedByRole: UserRole;
  createdAt: string;
  downloadCount: number;
}

export interface VideoChapterMark {
  timeSeconds: number;
  label: string;
  explanation?: string;
  highlights?: string[];
}

export interface VideoLesson {
  id: string;
  title: string;
  subject: string;
  gradeLevel: string;
  description: string;
  keyTakeaways: string[];
  practicePrompt: string;
  lessonScript?: string;
  chapters: VideoChapterMark[];
  sourceType: 'upload' | 'external';
  externalUrl?: string;
  storedFileName?: string;
  originalFileName?: string;
  mimeType: string;
  fileSize: number;
  durationSeconds: number;
  teacherName: string;
  uploadedByUserId: string;
  uploadedByName: string;
  uploadedByRole: UserRole;
  createdAt: string;
  viewCount: number;
}

export interface VideoStudyNote {
  videoId: string;
  userId: string;
  noteText: string;
  completed: boolean;
  updatedAt: string;
}

export interface SchoolProfile {
  id: string;
  name: string;
  district: string;
  address: string;
  director: string;
  isActive: boolean;
}

export interface AuditLogEntry {
  id: string;
  actorUserId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt: string;
  ip?: string;
}

export interface LessonSubstitution {
  id: string;
  classroomId: string;
  lessonDate: string;
  period: number;
  subject: string;
  originalTeacher: string;
  substituteTeacher: string;
  reason: string;
  createdAt: string;
  createdBy: string;
}

export interface CurriculumPlanItem {
  id: string;
  classroomId: string;
  subject: string;
  quarter: 1 | 2 | 3 | 4;
  lessonNumber: number;
  topic: string;
  plannedDate: string;
  status: 'planned' | 'completed';
  homework?: string;
}

export interface ParentTeacherMessage {
  id: string;
  studentId: string;
  studentName: string;
  classroomId: string;
  senderUserId: string;
  senderName: string;
  senderRole: UserRole;
  recipientTeacherName?: string;
  text: string;
  createdAt: string;
  read: boolean;
}

export interface ExamEvent {
  id: string;
  classroomId: string;
  subject: string;
  title: string;
  examDate: string;
  examTime: string;
  room: string;
  examType: 'bsb' | 'chsb' | 'imtihon' | 'olimpiada';
  notes?: string;
  createdBy: string;
}

export interface StudentAchievement {
  id: string;
  studentId: string;
  title: string;
  category: 'olimpiada' | 'sport' | 'ijod' | 'fan' | 'jamoat';
  awardLevel: 'maktab' | 'tuman' | 'viloyat' | 'respublika';
  date: string;
  description: string;
  verifiedBy: string;
}

export interface BackupSnapshotMeta {
  filename: string;
  createdAt: string;
  sizeBytes: number;
  studentsCount: number;
  gradesCount: number;
}

export interface PersonalStudyTask {
  id: string;
  title: string;
  durationMinutes: number;
  instruction: string;
  completed: boolean;
}

export interface StudyDrillQuestion {
  id: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}

export interface PersonalStudyPlan {
  id: string;
  studentId: string;
  subject: string;
  focusTopic: string;
  baselinePercent: number;
  headline: string;
  estimatedMinutes: number;
  tasks: PersonalStudyTask[];
  drillQuestions: StudyDrillQuestion[];
  createdAt: string;
}

export type MoodScore = 1 | 2 | 3 | 4 | 5;

export interface MoodCheckin {
  id: string;
  studentId: string;
  classroomId: string;
  weekKey: string;
  mood: MoodScore;
  note?: string;
  createdAt: string;
}

export interface ClassroomStoreState {
  schools?: SchoolProfile[];
  activeSchoolId?: string;
  users: UserAccount[];
  teachers: TeacherProfile[];
  subjects: SubjectItem[];
  classSubjects: ClassSubjectAssignment[];
  classrooms: Classroom[];
  students: Student[];
  attendanceRecords: AttendanceRecord[];
  lessons: LessonSlot[];
  homeworks: Homework[];
  grades: GradeRecord[];
  graphics: LayeredGraphic[];
  transfers: StudentTransferRecord[];
  notifications: ParentNotification[];
  practiceTests: PracticeTest[];
  testAttempts: TestAttempt[];
  chatMessages: ChatMessage[];
  libraryBooks: LibraryBook[];
  videoLessons: VideoLesson[];
  videoStudyNotes: VideoStudyNote[];
  telegramLogs: TelegramBroadcastLog[];
  telegramConfig: TelegramConfig;
  monthlyTestConfig: MonthlyTestConfig;
  auditLogs?: AuditLogEntry[];
  substitutions?: LessonSubstitution[];
  curriculumPlans?: CurriculumPlanItem[];
  parentMessages?: ParentTeacherMessage[];
  examEvents?: ExamEvent[];
  achievements?: StudentAchievement[];
  studyPlans?: PersonalStudyPlan[];
  moodCheckins?: MoodCheckin[];
  activeClassroomId: string;
}
