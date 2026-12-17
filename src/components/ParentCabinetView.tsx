import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  Bell,
  BellRing,
  BookOpen,
  CalendarClock,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileText,
  MessageSquare,
  Phone,
  Plus,
  Send,
  Sparkles,
  Trophy,
  UserCheck,
} from 'lucide-react';
import {
  AttendanceRecord,
  AttendanceStatus,
  Classroom,
  ExamEvent,
  GradeRecord,
  Homework,
  ParentNotification,
  ParentTeacherMessage,
  PersonalStudyPlan,
  PracticeTest,
  Student,
  StudentAchievement,
  SubmissionStatus,
  TeacherProfile,
  TestAttempt,
} from '../types';
import {
  ACADEMIC_LEVEL_META,
  ASSESSMENT_TYPE_LABELS,
  compareGradesRealOrder,
  computeBsbChsbBreakdown,
  computeStudentPerformance,
  computeSubjectAnnualSummary,
  formatScoreInScale,
  getEffectiveHomeworksForStudent,
  getEmaktabGrade5Colors,
  normalizeAssessmentType,
} from '../utils/grading';
import { buildReadableWeeklyParentDigest } from '../utils/knowledgeMap';
import { KnowledgeMapPanel } from './KnowledgeMapPanel';
import { SchoolQaAssistant } from './SchoolQaAssistant';

interface ParentCabinetViewProps {
  classrooms: Classroom[];
  students: Student[];
  grades: GradeRecord[];
  homeworks: Homework[];
  attendanceRecords?: AttendanceRecord[];
  notifications: ParentNotification[];
  selectedStudentId: string;
  canSwitchStudent?: boolean;
  authToken?: string | null;
  teachers?: TeacherProfile[];
  parentMessages?: ParentTeacherMessage[];
  examEvents?: ExamEvent[];
  achievements?: StudentAchievement[];
  practiceTests?: PracticeTest[];
  testAttempts?: TestAttempt[];
  studyPlans?: PersonalStudyPlan[];
  onSelectStudentId: (studentId: string) => void;
  onMarkNotificationRead: (id: string) => void;
  onMarkAllRead: (studentId?: string) => void;
  onRemoteAction?: (
    url: string,
    method: 'POST' | 'PATCH' | 'DELETE',
    body?: unknown
  ) => Promise<{ ok: boolean; error?: string }>;
}

const ATTENDANCE_META: Record<
  AttendanceStatus,
  { label: string; color: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  keldi: { label: 'Keldi', color: 'text-emerald-700', Icon: CheckCircle2 },
  kechikdi: { label: 'Kechikdi', color: 'text-amber-700', Icon: Clock },
  sababli: { label: 'Sababli', color: 'text-blue-700', Icon: FileCheck2 },
  kelmadi: { label: 'Kelmadi', color: 'text-red-700', Icon: AlertCircle },
};

const SUBMISSION_LABELS: Record<SubmissionStatus, string> = {
  topshirdi: 'Topshirildi',
  tekshirilmoqda: 'Tekshirilmoqda',
  kutilmoqda: 'Kutilmoqda',
  topshirmadi: 'Topshirilmadi',
};

export function ParentCabinetView({
  classrooms,
  students,
  grades,
  homeworks,
  attendanceRecords = [],
  notifications,
  selectedStudentId,
  canSwitchStudent = false,
  authToken = null,
  teachers = [],
  parentMessages = [],
  examEvents = [],
  achievements = [],
  practiceTests = [],
  testAttempts = [],
  studyPlans = [],
  onSelectStudentId,
  onMarkNotificationRead,
  onMarkAllRead,
  onRemoteAction,
}: ParentCabinetViewProps) {
  const [notifFilter, setNotifFilter] = useState<'all' | 'unread' | 'baho' | 'davomat' | 'ogohlantirish'>('all');
  const [notifScope, setNotifScope] = useState<'child' | 'all'>('child');
  const [pushPerm, setPushPerm] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? window.Notification.permission
      : 'unsupported'
  );
  const [msgText, setMsgText] = useState('');
  const [msgRecipient, setMsgRecipient] = useState('');
  const [msgBusy, setMsgBusy] = useState(false);
  const [msgNotice, setMsgNotice] = useState<string | null>(null);

  const [aiReportLoading, setAiReportLoading] = useState(false);
  const [aiReportError, setAiReportError] = useState<string | null>(null);
  const [aiReport, setAiReport] = useState<{
    headline: string;
    weeklyReportText: string;
    strengths: string[];
    focusAreas: string[];
    homeTips: string[];
  } | null>(null);
  const [digestDispatchBusy, setDigestDispatchBusy] = useState(false);
  const [digestDispatchMsg, setDigestDispatchMsg] = useState<string | null>(null);

  const [achTitle, setAchTitle] = useState('');
  const [achCategory, setAchCategory] = useState<StudentAchievement['category']>('fan');
  const [achLevel, setAchLevel] = useState<StudentAchievement['awardLevel']>('maktab');
  const [achDesc, setAchDesc] = useState('');

  const effectiveNotifScope = canSwitchStudent ? notifScope : 'child';

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId) ?? students[0] ?? null,
    [students, selectedStudentId]
  );

  const classroomMap = useMemo(() => {
    const map = new Map<string, Classroom>();
    for (const c of classrooms) map.set(c.id, c);
    return map;
  }, [classrooms]);

  const unreadCountByStudent = useMemo(() => {
    const map = new Map<string, number>();
    for (const n of notifications) {
      if (!n.read) {
        map.set(n.studentId, (map.get(n.studentId) ?? 0) + 1);
      }
    }
    return map;
  }, [notifications]);

  const totalUnreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const childGrades = useMemo(() => {
    if (!selectedStudent) return [];
    return grades
      .filter((g) => g.studentId === selectedStudent.id)
      .sort(compareGradesRealOrder);
  }, [grades, selectedStudent]);

  const childHomeworks = useMemo(() => {
    if (!selectedStudent) return [];
    return getEffectiveHomeworksForStudent(selectedStudent, homeworks);
  }, [selectedStudent, homeworks]);

  const studentClassroom = selectedStudent
    ? classroomMap.get(selectedStudent.classroomId)
    : undefined;

  const activeScale = studentClassroom?.gradingScale ?? 'bsb-chsb';

  const performance = useMemo(() => {
    if (!selectedStudent) return null;
    return computeStudentPerformance(selectedStudent, childGrades, childHomeworks, activeScale);
  }, [selectedStudent, childGrades, childHomeworks, activeScale]);

  const subjectAverages = useMemo(() => {
    const subjectSet = new Set<string>();
    for (const g of childGrades) subjectSet.add(g.subject);
    return Array.from(subjectSet).map((subject) => {
      const bsb = computeBsbChsbBreakdown(childGrades, childHomeworks, selectedStudent?.id, subject);
      const annual = selectedStudent
        ? computeSubjectAnnualSummary(childGrades, childHomeworks, selectedStudent.id, subject)
        : null;
      const count = childGrades.filter(
        (g) => g.subject.trim().toLowerCase() === subject.trim().toLowerCase() && g.maxScore > 0
      ).length;
      return {
        subject,
        avgPct: bsb.percent,
        count,
        bsb,
        annual,
        formatted: formatScoreInScale(bsb.percent, activeScale),
      };
    });
  }, [childGrades, childHomeworks, selectedStudent, activeScale]);

  const weeklyDigest = useMemo(() => {
    if (!selectedStudent || !studentClassroom) return null;
    return buildReadableWeeklyParentDigest(
      selectedStudent,
      studentClassroom,
      grades,
      attendanceRecords,
      homeworks
    );
  }, [selectedStudent, studentClassroom, grades, attendanceRecords, homeworks]);

  const scopedNotifications = useMemo(() => {
    return notifications.filter((n) => {
      if (effectiveNotifScope === 'child' && selectedStudent && n.studentId !== selectedStudent.id) {
        return false;
      }
      if (notifFilter === 'unread' && n.read) return false;
      if (notifFilter === 'baho' && n.type !== 'baho') return false;
      if (notifFilter === 'davomat' && n.type !== 'davomat') return false;
      if (
        notifFilter === 'ogohlantirish' &&
        n.type !== 'ogohlantirish' &&
        n.type !== 'haftalik_xulosa'
      ) {
        return false;
      }
      return true;
    });
  }, [notifications, effectiveNotifScope, selectedStudent, notifFilter]);

  const scopedUnreadCount = useMemo(() => {
    return notifications.filter(
      (n) =>
        !n.read &&
        (effectiveNotifScope === 'all' || !selectedStudent || n.studentId === selectedStudent.id)
    ).length;
  }, [notifications, effectiveNotifScope, selectedStudent]);

  const childMessages = useMemo(
    () =>
      selectedStudent
        ? parentMessages.filter((m) => m.studentId === selectedStudent.id)
        : [],
    [parentMessages, selectedStudent]
  );

  const childExams = useMemo(
    () =>
      selectedStudent
        ? examEvents
            .filter((e) => e.classroomId === selectedStudent.classroomId)
            .sort((a, b) => a.examDate.localeCompare(b.examDate))
        : [],
    [examEvents, selectedStudent]
  );

  const childAchievements = useMemo(
    () =>
      selectedStudent
        ? achievements.filter((a) => a.studentId === selectedStudent.id)
        : [],
    [achievements, selectedStudent]
  );

  const handleEnableWebPush = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const perm = await window.Notification.requestPermission();
      setPushPerm(perm);
    } catch {
      // ignore
    }
  };

  const handleDownloadCertificate = async () => {
    if (!authToken || !selectedStudent) return;
    const res = await fetch(`/api/certificates/${encodeURIComponent(selectedStudent.id)}/pdf`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `guvohnoma-${selectedStudent.studentCode}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleGenerateWeeklyAiReport = async () => {
    if (!authToken || !selectedStudent || aiReportLoading) return;
    setAiReportLoading(true);
    setAiReportError(null);
    try {
      const res = await fetch('/api/ai/weekly-parent-report', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ studentId: selectedStudent.id }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        headline?: string;
        weeklyReportText?: string;
        strengths?: string[];
        focusAreas?: string[];
        homeTips?: string[];
      };
      if (!res.ok) {
        setAiReportError(data.error || 'Gemini haftalik hisobotni tayyorlab bo‘lmadi.');
        return;
      }
      if (data.headline && data.weeklyReportText) {
        setAiReport({
          headline: data.headline,
          weeklyReportText: data.weeklyReportText,
          strengths: data.strengths ?? [],
          focusAreas: data.focusAreas ?? [],
          homeTips: data.homeTips ?? [],
        });
      }
    } catch {
      setAiReportError('Server bilan bog‘lanib bo‘lmadi.');
    } finally {
      setAiReportLoading(false);
    }
  };

  const handleSendParentMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onRemoteAction || !selectedStudent || !msgText.trim() || msgBusy) return;
    setMsgBusy(true);
    setMsgNotice(null);
    const res = await onRemoteAction('/api/parent-messages', 'POST', {
      studentId: selectedStudent.id,
      recipientTeacherName: msgRecipient || studentClassroom?.curator || '',
      text: msgText.trim(),
    });
    setMsgBusy(false);
    if (res.ok) {
      setMsgText('');
      setMsgNotice('Xabar o‘qituvchiga yuborildi.');
    } else {
      setMsgNotice(res.error || 'Xabar yuborishda xatolik.');
    }
  };

  const handleAddAchievement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onRemoteAction || !selectedStudent || !achTitle.trim()) return;
    const res = await onRemoteAction('/api/achievements', 'POST', {
      studentId: selectedStudent.id,
      title: achTitle.trim(),
      category: achCategory,
      awardLevel: achLevel,
      description: achDesc.trim(),
    });
    if (res.ok) {
      setAchTitle('');
      setAchDesc('');
    }
  };

  if (!selectedStudent) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        Ota-ona kabinetini ko‘rish uchun avval o‘quvchi qo‘shing.
      </div>
    );
  }

  const attMeta = ATTENDANCE_META[selectedStudent.attendance];
  const AttIcon = attMeta.Icon;

  return (
    <div className="space-y-6">
      {/* Header & Student Selector */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Ota-ona kabineti — Farzand nazorati va bildirishnomalar
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Davomat o‘zgarganda yoki yangi baho kiritilganda bu yerda avtomatik xabar ko‘rsatiladi
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {authToken && (
            <button
              type="button"
              onClick={() => void handleDownloadCertificate()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <FileText className="h-3.5 w-3.5 text-blue-700" />
              PDF Guvohnoma
            </button>
          )}
          {pushPerm !== 'unsupported' && (
            <button
              type="button"
              onClick={() => void handleEnableWebPush()}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium whitespace-nowrap ${
                pushPerm === 'granted'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <BellRing className="h-3.5 w-3.5" />
              {pushPerm === 'granted' ? 'Push bildirishnoma yoqilgan' : 'Web Push yoqish'}
            </button>
          )}
          {canSwitchStudent && (
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-xs font-medium text-slate-600 whitespace-nowrap">
                Farzandni tanlash:
              </label>
              <select
                value={selectedStudent.id}
                onChange={(e) => onSelectStudentId(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {students.map((st) => {
                  const cls = classroomMap.get(st.classroomId);
                  const unread = unreadCountByStudent.get(st.id) ?? 0;
                  return (
                    <option key={st.id} value={st.id}>
                      {st.fullName} · {cls?.name ?? ''}
                      {unread > 0 ? ` (${unread} yangi)` : ''}
                    </option>
                  );
                })}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Selected Student Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>O‘quvchi va sinf</span>
            <UserCheck className="h-4 w-4 text-blue-700" />
          </div>
          <div className="mt-2.5 text-base font-semibold text-slate-900">
            {selectedStudent.fullName}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {studentClassroom?.name ?? 'Sinf'} ({studentClassroom?.roomNumber ?? ''}) · Rahbar:{' '}
            {studentClassroom?.curator ?? '—'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Bugungi davomat</span>
            <AttIcon className={`h-4 w-4 ${attMeta.color}`} />
          </div>
          <div className={`mt-2.5 text-xl font-semibold ${attMeta.color}`}>{attMeta.label}</div>
          <p className="mt-1 flex items-center gap-1.5 font-mono text-xs tabular-nums text-slate-500">
            <Phone className="h-3 w-3" />
            {selectedStudent.parentPhone}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>O‘zlashtirish darajasi</span>
            <Award className="h-4 w-4 text-emerald-700" />
          </div>
          {performance && (
            <>
              <div className="mt-2.5 flex items-baseline gap-2">
                <span className="font-mono text-xl font-semibold tabular-nums text-slate-900">
                  {performance.formattedScore}
                </span>
                <span className="font-mono text-xs tabular-nums text-slate-500">
                  ({performance.percent}%)
                </span>
              </div>
              <p
                className={`mt-1 text-xs font-semibold ${ACADEMIC_LEVEL_META[performance.level].textColor}`}
              >
                {ACADEMIC_LEVEL_META[performance.level].label}
              </p>
            </>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Yangi xabarlar</span>
            <Bell className="h-4 w-4 text-blue-700" />
          </div>
          <div className="mt-2.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {unreadCountByStudent.get(selectedStudent.id) ?? 0}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Tizim bo‘yicha jami o‘qilmagan: {totalUnreadCount} ta
          </p>
        </div>
      </div>

      {/* Scoped Q&A Assistant */}
      <SchoolQaAssistant
        mode="parent"
        authToken={authToken}
        studentId={selectedStudent.id}
        studentName={selectedStudent.fullName}
      />

      {/* Notifications Center */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Bildirishnomalar lentalari
            </h2>
            <p className="text-xs text-slate-500">
              O‘qilmagan xabarlar: <span className="font-mono font-semibold tabular-nums text-slate-900">{scopedUnreadCount}</span> ta
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canSwitchStudent && (
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setNotifScope('child')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    effectiveNotifScope === 'child'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Tanlangan o‘quvchi
                </button>
                <button
                  type="button"
                  onClick={() => setNotifScope('all')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    effectiveNotifScope === 'all'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Barcha o‘quvchilar ({totalUnreadCount})
                </button>
              </div>
            )}

            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(
                [
                  ['all', 'Barchasi'],
                  ['unread', 'O‘qilmagan'],
                  ['baho', 'Baholar'],
                  ['davomat', 'Davomat'],
                  ['ogohlantirish', 'Ogohlantirish & Xulosa'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setNotifFilter(key)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    notifFilter === key
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={scopedUnreadCount === 0}
              onClick={() =>
                onMarkAllRead(effectiveNotifScope === 'child' ? selectedStudent.id : undefined)
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Barchasini o‘qilgan deb belgilash
            </button>
          </div>
        </div>

        {scopedNotifications.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            Tanlangan filtr bo‘yicha bildirishnomalar topilmadi.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {scopedNotifications.map((item) => {
              const isGrade = item.type === 'baho';
              const isAlert = item.type === 'ogohlantirish';
              const isDigest = item.type === 'haftalik_xulosa';
              const badgeBox = isAlert
                ? 'border-red-200 bg-red-50 text-red-700'
                : isDigest
                  ? 'border-violet-200 bg-violet-50 text-violet-700'
                  : isGrade
                    ? 'border-blue-200 bg-blue-50 text-blue-700'
                    : 'border-amber-200 bg-amber-50 text-amber-700';
              return (
                <div
                  key={item.id}
                  className={`flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:justify-between ${
                    item.read ? 'bg-white' : isAlert ? 'bg-red-50/40' : 'bg-blue-50/35'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${badgeBox}`}
                    >
                      {isAlert ? (
                        <AlertCircle className="h-4 w-4" />
                      ) : isDigest ? (
                        <Sparkles className="h-4 w-4" />
                      ) : isGrade ? (
                        <Award className="h-4 w-4" />
                      ) : (
                        <Clock className="h-4 w-4" />
                      )}
                    </div>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        {!item.read && (
                          <span
                            className="h-2 w-2 rounded-full bg-blue-700"
                            aria-label="O‘qilmagan"
                          />
                        )}
                        <span className="font-semibold text-slate-900">{item.title}</span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-600">
                          {item.studentName} ({item.classroomName})
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="font-mono text-[11px] tabular-nums text-slate-500">
                          {item.createdAt}
                        </span>
                      </div>
                      <p className="text-sm text-slate-700">{item.message}</p>
                    </div>
                  </div>

                  {!item.read ? (
                    <button
                      type="button"
                      onClick={() => onMarkNotificationRead(item.id)}
                      className="inline-flex shrink-0 items-center gap-1 self-start rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      <Check className="h-3 w-3" />
                      O‘qilgan
                    </button>
                  ) : (
                    <span className="shrink-0 self-start text-[11px] text-slate-400 whitespace-nowrap">
                      O‘qilgan
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Child Academic Results & Homework */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 p-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Fanlar bo‘yicha o‘rtacha va so‘nggi baholar
              </h2>
              <p className="text-xs text-slate-500">{selectedStudent.fullName} natijalari</p>
            </div>
            <span className="font-mono text-xs tabular-nums text-slate-500">
              {childGrades.length} ta baho
            </span>
          </div>

          {subjectAverages.length > 0 && (
            <div className="grid grid-cols-1 gap-3 border-b border-slate-100 p-5 sm:grid-cols-2">
              {subjectAverages.map((sub) => (
                <div key={sub.subject} className="rounded-lg border border-slate-200 p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-slate-700">{sub.subject}</span>
                    {sub.annual?.annualGrade5 ? (
                      <span
                        className={`inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[11px] font-bold ${getEmaktabGrade5Colors(
                          sub.annual.annualGrade5
                        )}`}
                      >
                        Yillik: {sub.annual.annualGrade5}
                      </span>
                    ) : (
                      <span className={`font-mono text-xs font-semibold ${ACADEMIC_LEVEL_META[sub.bsb.level].textColor}`}>
                        {sub.bsb.grade5}-baho
                      </span>
                    )}
                  </div>
                  <div className="font-mono text-sm font-semibold tabular-nums text-slate-900">
                    {sub.formatted}
                  </div>
                  <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums text-slate-500">
                    <span>FB: {sub.bsb.fbScore !== null ? `${sub.bsb.fbScore}/10` : '—'}</span>
                    <span>BSB: {sub.bsb.bsbScore !== null ? `${sub.bsb.bsbScore}/50` : '—'}</span>
                    <span>CHSB: {sub.bsb.chsbScore !== null ? `${sub.bsb.chsbScore}/40` : '—'}</span>
                  </div>
                  <div className="flex items-center gap-2 border-t border-slate-100 pt-1.5 font-mono text-[10px] tabular-nums text-slate-500">
                    {([1, 2, 3, 4] as const).map((qNum) => {
                      const qData = sub.annual?.quarters[qNum];
                      const has = Boolean(qData && qData.hasAnyRecord && qData.breakdown.possibleBall > 0);
                      return (
                        <span key={qNum}>
                          {qNum}-ch:{' '}
                          <strong className="text-slate-800">
                            {has && qData ? qData.breakdown.grade5 : '—'}
                          </strong>
                        </span>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {childGrades.length === 0 ? (
            <div className="px-6 py-10 text-center text-xs text-slate-500">
              Hozircha baholar kiritilmagan.
            </div>
          ) : (
            <div className="max-h-[480px] divide-y divide-slate-100 overflow-y-auto">
              {childGrades.map((g) => {
                const pct = g.maxScore > 0 ? Math.round((g.score / g.maxScore) * 100) : 0;
                const normType = normalizeAssessmentType(g.assessmentType);
                const typeLabel =
                  normType === 'bsb' && g.bsbNumber
                    ? `${g.bsbNumber}-BSB`
                    : ASSESSMENT_TYPE_LABELS[normType];
                return (
                  <div key={g.id} className="flex items-start justify-between gap-4 px-5 py-3">
                    <div>
                      <div className="text-sm font-medium text-slate-900">
                        {g.subject}{' '}
                        <span className="text-xs font-normal text-slate-500">
                          · {typeLabel}
                          {g.quarter ? ` · ${g.quarter}-chorak` : ''}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        <span className="font-mono tabular-nums">{g.date}</span>
                        {g.comment ? ` · ${g.comment}` : ''}
                      </div>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <div className="text-sm font-semibold text-slate-900">
                        {g.score} / {g.maxScore}
                      </div>
                      <div className="text-[11px] text-slate-500">{pct}%</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 p-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Uy vazifalari holati</h2>
              <p className="text-xs text-slate-500">Topshiriqlar muddati va natijalar</p>
            </div>
            <BookOpen className="h-4 w-4 text-slate-500" />
          </div>

          {childHomeworks.length === 0 ? (
            <div className="px-6 py-10 text-center text-xs text-slate-500">
              Hozircha uy vazifalari biriktirilmagan.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {childHomeworks.map((hw) => {
                const sub = hw.submissions[selectedStudent.id] ?? { status: 'kutilmoqda' as const };
                return (
                  <div key={hw.id} className="flex items-start justify-between gap-4 px-5 py-3.5">
                    <div>
                      <div className="text-xs font-semibold text-blue-700">{hw.subject}</div>
                      <div className="mt-0.5 text-sm font-medium text-slate-900">{hw.title}</div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        Muddat: <span className="font-mono tabular-nums">{hw.dueDate}</span>
                        {sub.feedback ? ` · ${sub.feedback}` : ''}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div
                        className={`text-xs font-semibold ${
                          sub.status === 'topshirdi'
                            ? 'text-emerald-700'
                            : sub.status === 'tekshirilmoqda'
                              ? 'text-blue-700'
                              : sub.status === 'topshirmadi'
                                ? 'text-red-700'
                                : 'text-amber-700'
                        }`}
                      >
                        {SUBMISSION_LABELS[sub.status]}
                      </div>
                      {typeof sub.score === 'number' && (
                        <div className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-slate-900">
                          {sub.score} / {hw.maxScore}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Child Topic Knowledge Map */}
      {selectedStudent && (
        <KnowledgeMapPanel
          mode="parent"
          studentId={selectedStudent.id}
          studentName={selectedStudent.fullName}
          classroomId={selectedStudent.classroomId}
          classroomName={studentClassroom?.name ?? ''}
          practiceTests={practiceTests}
          testAttempts={testAttempts}
          studyPlans={studyPlans}
          canGeneratePlan={false}
        />
      )}

      {/* Gemini Weekly Report + Parent-Teacher Messaging */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-violet-700" />
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Haftalik tushunarli xulosa (Ota-ona uchun)
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedStudent.fullName} bo‘yicha qisqa jumla, baho o‘zgarishi va davomat
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {authToken && (
                <button
                  type="button"
                  disabled={aiReportLoading}
                  onClick={() => void handleGenerateWeeklyAiReport()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-violet-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-800 disabled:opacity-60"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {aiReportLoading ? 'Tayyorlanmoqda...' : 'Gemini AI tahlil'}
                </button>
              )}
              {canSwitchStudent && onRemoteAction && (
                <button
                  type="button"
                  disabled={digestDispatchBusy}
                  onClick={async () => {
                    if (!selectedStudent) return;
                    setDigestDispatchBusy(true);
                    setDigestDispatchMsg(null);
                    const res = await onRemoteAction('/api/parent-reports/dispatch', 'POST', {
                      studentId: selectedStudent.id,
                      ...(aiReport ? { customHeadline: aiReport.headline, customText: aiReport.weeklyReportText } : {}),
                    });
                    setDigestDispatchBusy(false);
                    setDigestDispatchMsg(
                      res.ok
                        ? 'Haftalik xulosa ota-onaga (Push / Telegram) yuborildi.'
                        : res.error || 'Xulosa yuborishda xatolik.'
                    );
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" />
                  {digestDispatchBusy ? 'Yuborilmoqda...' : 'Ota-onaga yuborish'}
                </button>
              )}
            </div>
          </div>

          {weeklyDigest && (
            <div className="rounded-lg border border-blue-200 bg-blue-50/50 px-3.5 py-3 text-xs space-y-1">
              <div className="font-semibold text-blue-900">Haftalik qisqa xulosa:</div>
              <p className="text-sm font-medium text-slate-900 leading-relaxed">
                “{weeklyDigest.plainSummarySentence}”
              </p>
            </div>
          )}

          {digestDispatchMsg && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
              {digestDispatchMsg}
            </div>
          )}

          {aiReportError && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              {aiReportError}
            </div>
          )}

          {aiReport ? (
            <div className="space-y-3 text-xs">
              <div className="rounded-lg border border-violet-200 bg-violet-50/60 p-3">
                <div className="font-semibold text-slate-900">{aiReport.headline}</div>
                <p className="mt-1.5 leading-relaxed text-slate-700">{aiReport.weeklyReportText}</p>
              </div>
              {aiReport.strengths.length > 0 && (
                <div>
                  <div className="font-semibold text-emerald-700">Kuchli tomonlar:</div>
                  <ul className="mt-1 list-disc pl-4 space-y-0.5 text-slate-700">
                    {aiReport.strengths.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                </div>
              )}
              {aiReport.focusAreas.length > 0 && (
                <div>
                  <div className="font-semibold text-amber-700">E’tibor beriladigan jihatlar:</div>
                  <ul className="mt-1 list-disc pl-4 space-y-0.5 text-slate-700">
                    {aiReport.focusAreas.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                </div>
              )}
              {aiReport.homeTips.length > 0 && (
                <div>
                  <div className="font-semibold text-blue-700">Uy sharoitida tavsiyalar:</div>
                  <ul className="mt-1 list-disc pl-4 space-y-0.5 text-slate-700">
                    {aiReport.homeTips.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              AI yordamida yanada batafsil tavsiyalar olish uchun “Gemini AI tahlil” tugmasini bosing.
            </p>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-blue-700" />
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  O‘qituvchi bilan to‘g‘ridan-to‘g‘ri xabarlashuv
                </h2>
                <p className="text-xs text-slate-500">
                  Sinf rahbari va fan o‘qituvchilariga murojaat yuborish
                </p>
              </div>
            </div>
          </div>

          <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
            {childMessages.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-500">
                Hozircha o‘qituvchi bilan yozishmalar yo‘q.
              </p>
            ) : (
              childMessages.map((pm) => (
                <div
                  key={pm.id}
                  className={`rounded-lg border px-3 py-2 text-xs ${
                    pm.senderRole === 'parent'
                      ? 'border-blue-200 bg-blue-50/50'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="font-semibold text-slate-900">
                      {pm.senderName} ({pm.senderRole === 'parent' ? 'Ota-ona' : 'O‘qituvchi'})
                    </span>
                    <span className="font-mono">{pm.createdAt}</span>
                  </div>
                  {pm.recipientTeacherName && (
                    <div className="text-[11px] text-blue-700">Kimga: {pm.recipientTeacherName}</div>
                  )}
                  <p className="mt-1 text-slate-800">{pm.text}</p>
                </div>
              ))
            )}
          </div>

          {onRemoteAction && (
            <form onSubmit={(e) => void handleSendParentMessage(e)} className="space-y-2 border-t border-slate-100 pt-3">
              <div className="flex flex-wrap gap-2">
                <select
                  value={msgRecipient}
                  onChange={(e) => setMsgRecipient(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                >
                  <option value="">
                    Sinf rahbari ({studentClassroom?.curator ?? 'Rahbar'})
                  </option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.fullName}>
                      {t.fullName} ({t.specialization || 'O‘qituvchi'})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={msgText}
                  onChange={(e) => setMsgText(e.target.value)}
                  placeholder="O‘qituvchiga savol yoki murojaat yozing..."
                  className="min-w-[200px] flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-blue-600 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={msgBusy || !msgText.trim()}
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  Yuborish
                </button>
              </div>
              {msgNotice && <div className="text-[11px] text-emerald-700">{msgNotice}</div>}
            </form>
          )}
        </section>
      </div>

      {/* Exam Calendar & Achievements Portfolio */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <CalendarClock className="h-4 w-4 text-amber-700" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Imtihonlar kalendari va eslatmalar
              </h2>
              <p className="text-xs text-slate-500">
                {studentClassroom?.name ?? ''} sinfi uchun yaqinlashayotgan nazorat ishlari
              </p>
            </div>
          </div>
          {childExams.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-500">
              Yaqin kunlarda rejalashtirilgan imtihonlar yo‘q.
            </p>
          ) : (
            <div className="space-y-2">
              {childExams.map((ex) => (
                <div key={ex.id} className="rounded-lg border border-slate-200 px-3.5 py-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">
                      {ex.subject} · {ex.title}
                    </span>
                    <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-amber-800">
                      {ex.examType}
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-slate-500">
                    {ex.examDate} · {ex.examTime} · {ex.room}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Trophy className="h-4 w-4 text-emerald-700" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Yutuqlar va sertifikatlar portfoliosi
              </h2>
              <p className="text-xs text-slate-500">
                Olimpiada, tanlov va sport yutuqlari ({childAchievements.length} ta)
              </p>
            </div>
          </div>
          {childAchievements.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-500">
              Hozircha tasdiqlangan yutuqlar kiritilmagan.
            </p>
          ) : (
            <div className="space-y-2">
              {childAchievements.map((ach) => (
                <div key={ach.id} className="rounded-lg border border-emerald-200 bg-emerald-50/40 px-3.5 py-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{ach.title}</span>
                    <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-800">
                      {ach.awardLevel}
                    </span>
                  </div>
                  {ach.description && <p className="mt-1 text-slate-600">{ach.description}</p>}
                  <div className="mt-1 text-[11px] text-slate-500">
                    {ach.date} · Tasdiqladi: {ach.verifiedBy}
                  </div>
                </div>
              ))}
            </div>
          )}

          {canSwitchStudent && onRemoteAction && (
            <form onSubmit={(e) => void handleAddAchievement(e)} className="grid grid-cols-1 gap-2 border-t border-slate-100 pt-3 sm:grid-cols-2 text-xs">
              <input
                type="text"
                value={achTitle}
                onChange={(e) => setAchTitle(e.target.value)}
                placeholder="Yutuq nomi (masalan: Matematika olimpiadasi 1-o‘rin)"
                className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-1.5"
              />
              <select
                value={achCategory}
                onChange={(e) => setAchCategory(e.target.value as StudentAchievement['category'])}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5"
              >
                <option value="olimpiada">Olimpiada</option>
                <option value="fan">Fan</option>
                <option value="sport">Sport</option>
                <option value="ijod">Ijod</option>
                <option value="jamoat">Jamoat</option>
              </select>
              <select
                value={achLevel}
                onChange={(e) => setAchLevel(e.target.value as StudentAchievement['awardLevel'])}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5"
              >
                <option value="maktab">Maktab bosqichi</option>
                <option value="tuman">Tuman bosqichi</option>
                <option value="viloyat">Viloyat bosqichi</option>
                <option value="respublika">Respublika bosqichi</option>
              </select>
              <input
                type="text"
                value={achDesc}
                onChange={(e) => setAchDesc(e.target.value)}
                placeholder="Qisqa izoh"
                className="rounded-lg border border-slate-300 px-3 py-1.5"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 font-medium text-white hover:bg-emerald-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Yutuq qo‘shish
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
