import type {
  AttendanceRecord,
  Classroom,
  GradeRecord,
  Homework,
  MoodScore,
  PracticeTest,
  PracticeTestQuestion,
  Student,
  TestAttempt,
} from '../types';
import { compareGradesRealOrder, computeStudentPerformance, getEffectiveHomeworksForStudent } from './grading';

export interface TopicMasteryItem {
  subject: string;
  topic: string;
  correct: number;
  total: number;
  percent: number;
  status: 'kuchli' | 'ortacha' | 'zaif';
}

export interface EarlyWarningAlertCandidate {
  alertKey: string;
  studentId: string;
  studentName: string;
  classroomId: string;
  classroomName: string;
  severity: 'yuqori' | 'orta';
  title: string;
  message: string;
}

export interface WeeklyDigestFacts {
  studentId: string;
  studentName: string;
  classroomName: string;
  plainSummarySentence: string;
  gradeTransitions: Array<{ subject: string; prevGrade5: number; currGrade5: number }>;
  lateWeekdays: string[];
  absentWeekdays: string[];
  overallPercent: number;
  overallGrade5: number;
}

const WEEKDAY_NAMES_UZ = [
  'yakshanba',
  'dushanba',
  'seshanba',
  'chorshanba',
  'payshanba',
  'juma',
  'shanba',
];

const KEYWORD_TOPIC_RULES: Array<{ pattern: RegExp; topic: string }> = [
  { pattern: /kasr|ulush|foiz|nisbat|proporsiya/i, topic: 'Kasrlar va foizlar' },
  { pattern: /tenglama|diskriminant|viyet|tengsizlik|ildiz/i, topic: 'Tenglamalar va tengsizliklar' },
  { pattern: /funksiya|parabola|grafik|chiziqli/i, topic: 'Funksiyalar va grafiklar' },
  { pattern: /progressiya|had|yig‘indi/i, topic: 'Progressiyalar' },
  { pattern: /uchburchak|aylana|geometri|perimetr|yuza|burchak|sinus|kosinus/i, topic: 'Geometriya' },
  { pattern: /elektr|tok|kuchlanish|qarshilik|om qonuni|zanjir/i, topic: 'Elektr toki va Om qonuni' },
  { pattern: /nyuton|kuch|tezlik|tezlanish|massa|mexanika|energiya/i, topic: 'Mexanika va dinamika' },
  { pattern: /kislota|asos|reaksiya|atom|molekula|oksid|valentlik/i, topic: 'Kimyoviy reaksiyalar' },
  { pattern: /hujayra|mitoz|dnk|genetika|fotosintez|organizm/i, topic: 'Sitologiya va genetika' },
  { pattern: /present|past|tense|grammar|modal|passive|essay|vocabulary/i, topic: 'Grammatika va zamonlar' },
  { pattern: /qo‘shma gap|ergash|tinish|imlo|uslub|fe’l|so‘z turkum/i, topic: 'Sintaksis va imlo' },
  { pattern: /massiv|sikl|algoritm|dastur|html|python|kod/i, topic: 'Algoritmlar va dasturlash' },
];

export function inferQuestionTopic(
  subject: string,
  question: Pick<PracticeTestQuestion, 'question' | 'topic'>,
  testTitle?: string
): string {
  if (question.topic && question.topic.trim()) {
    return question.topic.trim();
  }
  const combined = `${question.question} ${testTitle ?? ''}`;
  for (const rule of KEYWORD_TOPIC_RULES) {
    if (rule.pattern.test(combined)) {
      return rule.topic;
    }
  }
  if (testTitle) {
    const cleaned = testTitle
      .replace(/^Oylik\s*·\s*/i, '')
      .replace(/\(\d{4}-yil.*?\)/gi, '')
      .trim();
    const parts = cleaned.split(/[—·–-]/).map((s) => s.trim()).filter(Boolean);
    if (parts.length > 1) {
      return parts[parts.length - 1];
    }
    if (parts[0] && parts[0].toLowerCase() !== subject.trim().toLowerCase()) {
      return parts[0];
    }
  }
  return `${subject} (umumiy)`;
}

export function classifyTopicStatus(percent: number): 'kuchli' | 'ortacha' | 'zaif' {
  if (percent >= 80) return 'kuchli';
  if (percent >= 60) return 'ortacha';
  return 'zaif';
}

export function computeStudentKnowledgeMap(
  studentId: string,
  practiceTests: PracticeTest[],
  testAttempts: TestAttempt[]
): TopicMasteryItem[] {
  const testMap = new Map(practiceTests.map((t) => [t.id, t]));
  const buckets = new Map<string, { subject: string; topic: string; correct: number; total: number }>();

  for (const attempt of testAttempts) {
    if (attempt.studentId !== studentId) continue;
    const test = testMap.get(attempt.testId);
    if (!test || !Array.isArray(test.questions)) continue;

    test.questions.forEach((q, idx) => {
      const topic = inferQuestionTopic(test.subject, q, test.title);
      const key = `${test.subject.trim().toLowerCase()}::${topic.toLowerCase()}`;
      const existing = buckets.get(key) ?? {
        subject: test.subject.trim(),
        topic,
        correct: 0,
        total: 0,
      };
      existing.total += 1;
      if (attempt.answers[idx] === q.correctIndex) {
        existing.correct += 1;
      }
      buckets.set(key, existing);
    });
  }

  return Array.from(buckets.values())
    .map((b) => {
      const percent = b.total > 0 ? Math.round((b.correct / b.total) * 100) : 0;
      return {
        subject: b.subject,
        topic: b.topic,
        correct: b.correct,
        total: b.total,
        percent,
        status: classifyTopicStatus(percent),
      };
    })
    .sort((a, b) => a.percent - b.percent || a.subject.localeCompare(b.subject));
}

export function computeClassKnowledgeMap(
  classroomId: string,
  students: Student[],
  practiceTests: PracticeTest[],
  testAttempts: TestAttempt[]
): TopicMasteryItem[] {
  const classStudentIds = new Set(
    students.filter((s) => s.classroomId === classroomId && s.status !== 'archived').map((s) => s.id)
  );
  const testMap = new Map(practiceTests.map((t) => [t.id, t]));
  const buckets = new Map<string, { subject: string; topic: string; correct: number; total: number }>();

  for (const attempt of testAttempts) {
    if (!classStudentIds.has(attempt.studentId)) continue;
    const test = testMap.get(attempt.testId);
    if (!test || !Array.isArray(test.questions)) continue;

    test.questions.forEach((q, idx) => {
      const topic = inferQuestionTopic(test.subject, q, test.title);
      const key = `${test.subject.trim().toLowerCase()}::${topic.toLowerCase()}`;
      const existing = buckets.get(key) ?? {
        subject: test.subject.trim(),
        topic,
        correct: 0,
        total: 0,
      };
      existing.total += 1;
      if (attempt.answers[idx] === q.correctIndex) {
        existing.correct += 1;
      }
      buckets.set(key, existing);
    });
  }

  return Array.from(buckets.values())
    .map((b) => {
      const percent = b.total > 0 ? Math.round((b.correct / b.total) * 100) : 0;
      return {
        subject: b.subject,
        topic: b.topic,
        correct: b.correct,
        total: b.total,
        percent,
        status: classifyTopicStatus(percent),
      };
    })
    .sort((a, b) => a.percent - b.percent || a.subject.localeCompare(b.subject));
}

export function getIsoWeekKey(dateInput: Date | string = new Date()): string {
  const date = typeof dateInput === 'string' ? new Date(`${dateInput.slice(0, 10)}T12:00:00Z`) : new Date(dateInput.getTime());
  if (Number.isNaN(date.getTime())) return '2026-W01';
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function percentToGrade5(pct: number): 5 | 4 | 3 | 2 {
  if (pct >= 86) return 5;
  if (pct >= 66) return 4;
  if (pct >= 30) return 3;
  return 2;
}

export function detectEarlyWarningTriggers(
  student: Student,
  classroom: Classroom,
  grades: GradeRecord[],
  attendanceRecords: AttendanceRecord[]
): EarlyWarningAlertCandidate[] {
  const alerts: EarlyWarningAlertCandidate[] = [];
  if (student.status === 'archived') return alerts;

  const stuGrades = grades
    .filter((g) => g.studentId === student.id && g.maxScore > 0)
    .sort(compareGradesRealOrder);

  // 1) Consecutive grade drop per subject (at least 3 grades with last 2 steps strictly dropping or dropping >= 15%)
  const bySubject = new Map<string, GradeRecord[]>();
  for (const g of stuGrades) {
    const arr = bySubject.get(g.subject) ?? [];
    arr.push(g);
    bySubject.set(g.subject, arr);
  }

  for (const [subject, list] of bySubject.entries()) {
    if (list.length >= 3) {
      const last3 = list.slice(-3);
      const p1 = Math.round((last3[0].score / last3[0].maxScore) * 100);
      const p2 = Math.round((last3[1].score / last3[1].maxScore) * 100);
      const p3 = Math.round((last3[2].score / last3[2].maxScore) * 100);
      if (p1 > p2 && p2 > p3 && p1 - p3 >= 15) {
        const g1 = percentToGrade5(p1);
        const g3 = percentToGrade5(p3);
        alerts.push({
          alertKey: `ew:grade-drop:${student.id}:${subject.toLowerCase()}:${last3[2].date}`,
          studentId: student.id,
          studentName: student.fullName,
          classroomId: classroom.id,
          classroomName: classroom.name,
          severity: p3 < 55 ? 'yuqori' : 'orta',
          title: `Erta ogohlantirish: ${subject} baholari pasaymoqda`,
          message: `${student.fullName} ${subject} fanidan ketma-ket 3 ta bahoda pasayish kuzatildi (${p1}% → ${p2}% → ${p3}%, taxminan ${g1}→${g3} baho). Sinf rahbari va ota-ona e’tibori zarur.`,
        });
      }
    }
  }

  // 2) Attendance lateness/absence across 3+ distinct ISO weeks or >= 3 recent infractions
  const stuAtt = attendanceRecords
    .filter((a) => a.studentId === student.id && (a.status === 'kechikdi' || a.status === 'kelmadi'))
    .sort((a, b) => a.lessonDate.localeCompare(b.lessonDate));

  const distinctWeeks = Array.from(new Set(stuAtt.map((a) => getIsoWeekKey(a.lessonDate))));
  const lateCount = stuAtt.filter((a) => a.status === 'kechikdi').length;
  const absentCount = stuAtt.filter((a) => a.status === 'kelmadi').length;

  if (distinctWeeks.length >= 3) {
    alerts.push({
      alertKey: `ew:att-3weeks:${student.id}:${distinctWeeks[distinctWeeks.length - 1]}`,
      studentId: student.id,
      studentName: student.fullName,
      classroomId: classroom.id,
      classroomName: classroom.name,
      severity: absentCount >= 2 ? 'yuqori' : 'orta',
      title: `Erta ogohlantirish: ${distinctWeeks.length} hafta davomida davomat intizomi`,
      message: `${student.fullName}da ${distinctWeeks.length} hafta davomida kechikish/qoldirish ko‘paygan (${lateCount} marta kechikdi, ${absentCount} marta sababsiz kelmadi).`,
    });
  } else if (stuAtt.length >= 3) {
    alerts.push({
      alertKey: `ew:att-streak:${student.id}:${stuAtt[stuAtt.length - 1].lessonDate}`,
      studentId: student.id,
      studentName: student.fullName,
      classroomId: classroom.id,
      classroomName: classroom.name,
      severity: 'orta',
      title: 'Erta ogohlantirish: Kechikish va qoldirishlar soni oshdi',
      message: `${student.fullName} oxirgi darslarda ${lateCount} marta kechikdi va ${absentCount} marta dars qoldirdi.`,
    });
  }

  return alerts;
}

export function buildReadableWeeklyParentDigest(
  student: Student,
  classroom: Classroom,
  grades: GradeRecord[],
  attendanceRecords: AttendanceRecord[],
  homeworks: Homework[]
): WeeklyDigestFacts {
  const firstName = student.fullName.split(' ')[0] || student.fullName;
  const stuGrades = grades
    .filter((g) => g.studentId === student.id && g.maxScore > 0)
    .sort(compareGradesRealOrder);

  const effHws = getEffectiveHomeworksForStudent(student, homeworks);
  const perf = computeStudentPerformance(student, stuGrades, effHws, classroom.gradingScale ?? 'bsb-chsb');

  const bySubject = new Map<string, GradeRecord[]>();
  for (const g of stuGrades) {
    const arr = bySubject.get(g.subject) ?? [];
    arr.push(g);
    bySubject.set(g.subject, arr);
  }

  const gradeTransitions: Array<{ subject: string; prevGrade5: number; currGrade5: number }> = [];
  for (const [subject, list] of bySubject.entries()) {
    if (list.length >= 2) {
      const prevPct = Math.round((list[list.length - 2].score / list[list.length - 2].maxScore) * 100);
      const currPct = Math.round((list[list.length - 1].score / list[list.length - 1].maxScore) * 100);
      const prevGrade5 = percentToGrade5(prevPct);
      const currGrade5 = percentToGrade5(currPct);
      gradeTransitions.push({ subject, prevGrade5, currGrade5 });
    }
  }

  const recentAtt = attendanceRecords
    .filter((a) => a.studentId === student.id)
    .sort((a, b) => b.lessonDate.localeCompare(a.lessonDate))
    .slice(0, 7);

  const lateWeekdays: string[] = [];
  const absentWeekdays: string[] = [];
  for (const att of recentAtt) {
    const dt = new Date(`${att.lessonDate.slice(0, 10)}T12:00:00Z`);
    const dayName = Number.isNaN(dt.getTime()) ? att.lessonDate : WEEKDAY_NAMES_UZ[dt.getUTCDay()] ?? att.lessonDate;
    if (att.status === 'kechikdi' && !lateWeekdays.includes(dayName)) {
      lateWeekdays.push(dayName);
    }
    if (att.status === 'kelmadi' && !absentWeekdays.includes(dayName)) {
      absentWeekdays.push(dayName);
    }
  }

  const improved = gradeTransitions.find((t) => t.currGrade5 > t.prevGrade5);
  const dropped = gradeTransitions.find((t) => t.currGrade5 < t.prevGrade5);

  const parts: string[] = [];
  if (improved) {
    parts.push(`${firstName} bu hafta ${improved.subject.toLowerCase()} fanidan yaxshilandi (${improved.prevGrade5}→${improved.currGrade5})`);
  } else if (dropped) {
    parts.push(`${firstName} bu hafta ${dropped.subject.toLowerCase()} fanidan biroz pasaydi (${dropped.prevGrade5}→${dropped.currGrade5})`);
  } else {
    parts.push(`${firstName}ning bu haftalik umumiy o‘zlashtirishi ${perf.percent}% (${percentToGrade5(perf.percent)}-baho darajasi)`);
  }

  if (lateWeekdays.length > 0 && absentWeekdays.length > 0) {
    parts.push(`lekin ${lateWeekdays.join(' va ')} kuni kech qoldi hamda ${absentWeekdays.join(', ')} dars qoldirdi.`);
  } else if (lateWeekdays.length > 0) {
    parts.push(`lekin ${lateWeekdays.join(' va ')} kech qoldi.`);
  } else if (absentWeekdays.length > 0) {
    parts.push(`lekin ${absentWeekdays.join(' va ')} darsga kelmadi.`);
  } else {
    parts.push(`va barcha darslarga o‘z vaqtida qatnashdi.`);
  }

  return {
    studentId: student.id,
    studentName: student.fullName,
    classroomName: classroom.name,
    plainSummarySentence: parts.join(', ').replace(/, lekin/g, ', lekin'),
    gradeTransitions,
    lateWeekdays,
    absentWeekdays,
    overallPercent: perf.percent,
    overallGrade5: percentToGrade5(perf.percent),
  };
}
