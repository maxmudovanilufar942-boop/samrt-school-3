import {
  AttendanceRecord,
  AttendanceStatus,
  Classroom,
  GradeRecord,
  Homework,
  Student,
  TelegramConfig,
} from '../types';
import {
  compareGradesRealOrder,
  computeBsbChsbBreakdown,
  percentToBsbGrade5,
} from './grading';

export interface ClassroomTelegramReportItem {
  classroomId: string;
  classroomName: string;
  text: string;
}

const ATTENDANCE_LABELS: Record<AttendanceStatus, string> = {
  keldi: 'Keldi',
  kechikdi: 'Kechikdi',
  sababli: 'Sababli',
  kelmadi: 'Kelmadi',
};

function escapeMdText(value: string): string {
  return value.replace(/([_*`\[])/g, '\\$1');
}

function getLatestAttendanceSnapshot(params: {
  classStudents: Student[];
  attendanceRecords: AttendanceRecord[];
  classroomId?: string;
  dateLabel: string;
  startDate?: string;
  endDate?: string;
}) {
  const { classStudents, attendanceRecords, classroomId, dateLabel, startDate, endDate } = params;
  const studentById = new Map(classStudents.map((s) => [s.id, s]));

  const rangeRecords = attendanceRecords.filter((r) => {
    if (classroomId && r.classId !== classroomId) return false;
    if (!studentById.has(r.studentId)) return false;
    if (startDate && r.lessonDate < startDate) return false;
    if (endDate && r.lessonDate > endDate) return false;
    return true;
  });

  // Latest single date snapshot for accurate per-student status
  let snapshotDate = dateLabel;
  let snapshotRecords = rangeRecords.filter((r) => r.lessonDate === dateLabel);
  if (snapshotRecords.length === 0 && rangeRecords.length > 0) {
    snapshotDate = rangeRecords.reduce(
      (max, r) => (r.lessonDate > max ? r.lessonDate : max),
      rangeRecords[0].lessonDate
    );
    snapshotRecords = rangeRecords.filter((r) => r.lessonDate === snapshotDate);
  }

  const statusByStudent = new Map<string, AttendanceStatus>();
  if (snapshotRecords.length > 0) {
    for (const r of snapshotRecords) {
      if (!statusByStudent.has(r.studentId)) {
        statusByStudent.set(r.studentId, r.status);
      }
    }
  }
  for (const st of classStudents) {
    if (!statusByStudent.has(st.id)) {
      statusByStudent.set(st.id, st.attendance);
    }
  }

  let keldi = 0;
  let kechikdi = 0;
  let sababli = 0;
  let kelmadi = 0;
  const absentLines: string[] = [];
  const lateLines: string[] = [];

  for (const st of classStudents) {
    const status = statusByStudent.get(st.id) ?? st.attendance;
    if (status === 'keldi') keldi += 1;
    else if (status === 'kechikdi') {
      kechikdi += 1;
      lateLines.push(`• ${escapeMdText(st.fullName)} — Kechikdi`);
    } else if (status === 'sababli') {
      sababli += 1;
      absentLines.push(`• ${escapeMdText(st.fullName)} — Sababli`);
    } else {
      kelmadi += 1;
      absentLines.push(`• ${escapeMdText(st.fullName)} — Sababsiz`);
    }
  }

  const totalSnapshot = keldi + kechikdi + sababli + kelmadi;
  const presentPercent =
    totalSnapshot > 0 ? Math.round(((keldi + kechikdi) / totalSnapshot) * 100) : 0;

  let rangePresentPercent = presentPercent;
  if (rangeRecords.length > 0) {
    const rangePresentCount = rangeRecords.filter(
      (r) => r.status === 'keldi' || r.status === 'kechikdi'
    ).length;
    rangePresentPercent = Math.round((rangePresentCount / rangeRecords.length) * 100);
  }

  return {
    snapshotDate,
    hasDatedRecords: snapshotRecords.length > 0,
    rangeRecordsCount: rangeRecords.length,
    rangePresentPercent,
    keldi,
    kechikdi,
    sababli,
    kelmadi,
    presentPercent,
    statusByStudent,
    absentLines,
    lateLines,
  };
}

function computeSubjectBreakdownLines(params: {
  grades: GradeRecord[];
  quarter?: 'all' | 1 | 2 | 3 | 4;
}): string[] {
  const { grades, quarter = 'all' } = params;
  const subjectNames = Array.from(
    new Set(grades.filter((g) => g.maxScore > 0).map((g) => g.subject.trim()).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b));

  const lines: string[] = [];
  for (const subName of subjectNames) {
    const subGrades = grades.filter(
      (g) => g.maxScore > 0 && g.subject.trim().toLowerCase() === subName.toLowerCase()
    );
    const b = computeBsbChsbBreakdown(
      subGrades,
      [],
      undefined,
      subName,
      quarter === 'all' ? undefined : quarter
    );
    const pct =
      b.possibleBall > 0
        ? b.percent
        : Math.round(
            subGrades.reduce((sum, g) => sum + (g.score / g.maxScore) * 100, 0) / subGrades.length
          );
    const g5 = percentToBsbGrade5(pct);
    const parts: string[] = [];
    if (b.fbScore !== null) parts.push(`FB ${b.fbScore}/10`);
    if (b.bsbScore !== null) parts.push(`BSB ${b.bsbScore}/50`);
    if (b.chsbScore !== null) parts.push(`CHSB ${b.chsbScore}/40`);
    const partsStr = parts.length > 0 ? ` (${parts.join(', ')})` : '';
    lines.push(
      `• ${escapeMdText(subName)}: ${pct}% (${g5} baho)${partsStr} · ${subGrades.length} ta qayd`
    );
  }
  return lines;
}

export function splitTelegramMessage(text: string, maxLen = 3800): string[] {
  const clean = text.trim();
  if (clean.length <= maxLen) {
    return [clean];
  }

  const lines = clean.split('\n');
  const chunks: string[] = [];
  let current = '';

  for (const line of lines) {
    const nextCandidate = current ? `${current}\n${line}` : line;
    if (nextCandidate.length <= maxLen) {
      current = nextCandidate;
      continue;
    }

    if (current) {
      chunks.push(current);
      current = '';
    }

    if (line.length <= maxLen) {
      current = line;
    } else {
      let remaining = line;
      while (remaining.length > maxLen) {
        chunks.push(remaining.slice(0, maxLen));
        remaining = remaining.slice(maxLen);
      }
      current = remaining;
    }
  }

  if (current) {
    chunks.push(current);
  }

  if (chunks.length <= 1) return chunks;
  return chunks.map((chunk, idx) => `${chunk}\n\n_(Qism ${idx + 1}/${chunks.length})_`);
}

export function buildClassroomTelegramReport(params: {
  classroom: Classroom;
  students: Student[];
  attendanceRecords: AttendanceRecord[];
  grades: GradeRecord[];
  homeworks: Homework[];
  config: Pick<
    TelegramConfig,
    'includeAttendance' | 'includeGrades' | 'includeAbsentees'
  >;
  dateLabel: string;
  startDate?: string;
  endDate?: string;
  quarter?: 'all' | 1 | 2 | 3 | 4;
  subject?: string;
}): ClassroomTelegramReportItem {
  const {
    classroom,
    students,
    attendanceRecords,
    grades,
    homeworks,
    config,
    dateLabel,
    startDate,
    endDate,
    quarter = 'all',
    subject = 'all',
  } = params;

  const classStudents = students.filter(
    (s) => s.classroomId === classroom.id && s.status !== 'archived'
  );

  const att = getLatestAttendanceSnapshot({
    classStudents,
    attendanceRecords,
    classroomId: classroom.id,
    dateLabel,
    startDate,
    endDate,
  });

  // BSB / CHSB grades for this classroom
  const classGrades = grades
    .filter((g) => {
      if (g.classroomId !== classroom.id || g.maxScore <= 0) return false;
      if (
        subject !== 'all' &&
        g.subject.trim().toLowerCase() !== subject.trim().toLowerCase()
      ) {
        return false;
      }
      if (quarter !== 'all' && (g.quarter ?? 2) !== quarter) return false;
      if (startDate && g.date < startDate) return false;
      if (endDate && g.date > endDate) return false;
      return true;
    })
    .sort(compareGradesRealOrder);

  let gradePercent = 0;
  if (classGrades.length > 0) {
    const breakdown = computeBsbChsbBreakdown(
      classGrades,
      [],
      undefined,
      undefined,
      quarter === 'all' ? undefined : quarter
    );
    gradePercent =
      breakdown.possibleBall > 0
        ? breakdown.percent
        : Math.round(
            classGrades.reduce((sum, g) => sum + (g.score / g.maxScore) * 100, 0) /
              classGrades.length
          );
  }
  const grade5 = classGrades.length > 0 ? `${percentToBsbGrade5(gradePercent)} baho` : '—';
  const subjectLines = computeSubjectBreakdownLines({ grades: classGrades, quarter });

  // Homework stats for this classroom
  const classHomeworks = homeworks.filter((hw) => {
    if (hw.classroomId !== classroom.id) return false;
    if (
      subject !== 'all' &&
      hw.subject.trim().toLowerCase() !== subject.trim().toLowerCase()
    ) {
      return false;
    }
    return true;
  });

  let hwExpected = 0;
  let hwDone = 0;
  const homeworkDetailLines: string[] = [];
  for (const hw of classHomeworks) {
    let singleDone = 0;
    const notDoneNames: string[] = [];
    for (const st of classStudents) {
      hwExpected += 1;
      const sub = hw.submissions?.[st.id];
      if (sub && (sub.status === 'topshirdi' || sub.status === 'tekshirilmoqda')) {
        hwDone += 1;
        singleDone += 1;
      } else {
        notDoneNames.push(escapeMdText(st.fullName));
      }
    }
    const missingStr =
      notDoneNames.length > 0
        ? ` | Topshirmagan: ${notDoneNames.join(', ')}`
        : ' | Hammasi topshirgan';
    homeworkDetailLines.push(
      `• ${escapeMdText(hw.subject)} — ${escapeMdText(hw.title)} (muddat: ${hw.dueDate}): ${singleDone}/${classStudents.length}${missingStr}`
    );
  }
  const hwPercent = hwExpected > 0 ? Math.round((hwDone / hwExpected) * 100) : 0;

  const scopeMeta: string[] = [];
  if (startDate || endDate) {
    scopeMeta.push(`Davr: ${startDate || '...'} – ${endDate || '...'}`);
  }
  if (quarter !== 'all') scopeMeta.push(`${quarter}-chorak`);
  if (subject !== 'all') scopeMeta.push(`Fan: ${escapeMdText(subject)}`);

  const lines: string[] = [
    `🏫 *Smart School — ${escapeMdText(classroom.name)} to‘liq hisoboti*`,
    `📅 Sana: ${dateLabel} · 🚪 ${escapeMdText(classroom.roomNumber)}-xona`,
    `👩‍🏫 Sinf rahbari: ${escapeMdText(classroom.curator)} · 👥 O‘quvchilar: ${classStudents.length} nafar`,
  ];
  if (scopeMeta.length > 0) {
    lines.push(`🔎 Filtr: ${scopeMeta.join(' · ')}`);
  }
  lines.push('');

  if (config.includeAttendance) {
    lines.push(
      `✅ *Davomat (${att.hasDatedRecords ? att.snapshotDate : dateLabel}):* ${att.presentPercent}% qatnashish`
    );
    lines.push(
      `• Keldi: ${att.keldi} | Kechikdi: ${att.kechikdi} | Sababli: ${att.sababli} | Kelmadi: ${att.kelmadi}`
    );
    if (att.rangeRecordsCount > classStudents.length) {
      lines.push(
        `• Davr bo‘yicha umumiy davomat: ${att.rangePresentPercent}% (${att.rangeRecordsCount} ta dars qaydi)`
      );
    }
    lines.push('');
  }

  if (config.includeAbsentees) {
    if (att.absentLines.length > 0) {
      lines.push(`⚠️ *Darsga kelmaganlar (${att.absentLines.length} nafar):*`);
      lines.push(...att.absentLines);
      lines.push('');
    }
    if (att.lateLines.length > 0) {
      lines.push(`⏰ *Kechikkanlar (${att.lateLines.length} nafar):*`);
      lines.push(...att.lateLines);
      lines.push('');
    }
    if (att.absentLines.length === 0 && att.lateLines.length === 0 && config.includeAttendance) {
      lines.push(`✨ *Kelmagan va kechikkanlar:* Yo‘q (100% qatnashish)`);
      lines.push('');
    }
  }

  if (config.includeGrades) {
    lines.push(`📚 *BSB / CHSB O‘zlashtirish:* ${gradePercent}% (${grade5}) · ${classGrades.length} ta baho`);
    if (subjectLines.length > 0) {
      lines.push(...subjectLines);
    } else {
      lines.push('• Tanlangan davr uchun baholar kiritilmagan.');
    }
    lines.push('');
  }

  if (classHomeworks.length > 0) {
    lines.push(`📝 *Uyga vazifalar (${classHomeworks.length} ta topshiriq):* ${hwPercent}% (${hwDone}/${hwExpected})`);
    lines.push(...homeworkDetailLines);
    lines.push('');
  }

  if (classStudents.length > 0) {
    lines.push(`👥 *O‘quvchilar kesimida to‘liq natija (${classStudents.length} nafar):*`);
    classStudents.forEach((st, idx) => {
      const status = att.statusByStudent.get(st.id) ?? st.attendance;
      const stuGrades = classGrades.filter((g) => g.studentId === st.id);
      let stuPctText = '—';
      if (stuGrades.length > 0) {
        const b = computeBsbChsbBreakdown(
          stuGrades,
          [],
          st.id,
          undefined,
          quarter === 'all' ? undefined : quarter
        );
        const pct =
          b.possibleBall > 0
            ? b.percent
            : Math.round(
                stuGrades.reduce((sum, g) => sum + (g.score / g.maxScore) * 100, 0) /
                  stuGrades.length
              );
        stuPctText = `${pct}% (${percentToBsbGrade5(pct)} baho)`;
      }
      const latestGrade = stuGrades.length > 0 ? stuGrades[stuGrades.length - 1] : null;
      const latestGradeStr = latestGrade
        ? ` | So‘nggi: ${escapeMdText(latestGrade.subject)} ${latestGrade.score}/${latestGrade.maxScore}`
        : '';

      let stuHwDone = 0;
      for (const hw of classHomeworks) {
        const sub = hw.submissions?.[st.id];
        if (sub && (sub.status === 'topshirdi' || sub.status === 'tekshirilmoqda')) {
          stuHwDone += 1;
        }
      }
      const hwStr = classHomeworks.length > 0 ? ` | Vazifa: ${stuHwDone}/${classHomeworks.length}` : '';

      lines.push(
        `${idx + 1}. *${escapeMdText(st.fullName)}* — ${ATTENDANCE_LABELS[status]} | Ball: ${stuPctText}${hwStr}${latestGradeStr}`
      );
    });
    lines.push('');
  }

  lines.push(`— _Smart School (${escapeMdText(classroom.name)})_`);

  return {
    classroomId: classroom.id,
    classroomName: classroom.name,
    text: lines.join('\n'),
  };
}

export function buildPerClassroomTelegramReports(params: {
  classrooms: Classroom[];
  students: Student[];
  attendanceRecords: AttendanceRecord[];
  grades: GradeRecord[];
  homeworks: Homework[];
  config: Pick<
    TelegramConfig,
    'includeAttendance' | 'includeGrades' | 'includeAbsentees'
  >;
  dateLabel: string;
  startDate?: string;
  endDate?: string;
  quarter?: 'all' | 1 | 2 | 3 | 4;
  subject?: string;
}): ClassroomTelegramReportItem[] {
  return params.classrooms.map((classroom) =>
    buildClassroomTelegramReport({
      classroom,
      students: params.students,
      attendanceRecords: params.attendanceRecords,
      grades: params.grades,
      homeworks: params.homeworks,
      config: params.config,
      dateLabel: params.dateLabel,
      startDate: params.startDate,
      endDate: params.endDate,
      quarter: params.quarter,
      subject: params.subject,
    })
  );
}

export function buildSchoolSummaryTelegramReport(params: {
  classrooms: Classroom[];
  students: Student[];
  attendanceRecords: AttendanceRecord[];
  grades: GradeRecord[];
  homeworks: Homework[];
  config: Pick<
    TelegramConfig,
    'includeAttendance' | 'includeGrades' | 'includeAbsentees'
  >;
  dateLabel: string;
  startDate?: string;
  endDate?: string;
  quarter?: 'all' | 1 | 2 | 3 | 4;
  subject?: string;
}): string {
  const {
    classrooms,
    students,
    attendanceRecords,
    grades,
    homeworks,
    config,
    dateLabel,
    startDate,
    endDate,
    quarter = 'all',
    subject = 'all',
  } = params;
  const activeStudents = students.filter((s) => s.status !== 'archived');

  const schoolAtt = getLatestAttendanceSnapshot({
    classStudents: activeStudents,
    attendanceRecords,
    dateLabel,
    startDate,
    endDate,
  });

  const validGrades = grades
    .filter((g) => {
      if (g.maxScore <= 0) return false;
      if (
        subject !== 'all' &&
        g.subject.trim().toLowerCase() !== subject.trim().toLowerCase()
      ) {
        return false;
      }
      if (quarter !== 'all' && (g.quarter ?? 2) !== quarter) return false;
      if (startDate && g.date < startDate) return false;
      if (endDate && g.date > endDate) return false;
      return true;
    })
    .sort(compareGradesRealOrder);

  const breakdown =
    validGrades.length > 0
      ? computeBsbChsbBreakdown(
          validGrades,
          [],
          undefined,
          undefined,
          quarter === 'all' ? undefined : quarter
        )
      : { possibleBall: 0, percent: 0 };
  const gradePct =
    breakdown.possibleBall > 0
      ? breakdown.percent
      : validGrades.length > 0
        ? Math.round(
            validGrades.reduce((sum, g) => sum + (g.score / g.maxScore) * 100, 0) /
              validGrades.length
          )
        : 0;
  const grade5 = validGrades.length > 0 ? `${percentToBsbGrade5(gradePct)} baho` : '—';

  const scopedHomeworks = homeworks.filter((hw) => {
    if (
      subject !== 'all' &&
      hw.subject.trim().toLowerCase() !== subject.trim().toLowerCase()
    ) {
      return false;
    }
    return true;
  });

  let hwExpected = 0;
  let hwDone = 0;
  for (const hw of scopedHomeworks) {
    const clsStudents = activeStudents.filter((s) => s.classroomId === hw.classroomId);
    for (const st of clsStudents) {
      hwExpected += 1;
      const sub = hw.submissions?.[st.id];
      if (sub && (sub.status === 'topshirdi' || sub.status === 'tekshirilmoqda')) {
        hwDone += 1;
      }
    }
  }
  const hwPct = hwExpected > 0 ? Math.round((hwDone / hwExpected) * 100) : 0;

  const scopeMeta: string[] = [];
  if (startDate || endDate) {
    scopeMeta.push(`Davr: ${startDate || '...'} – ${endDate || '...'}`);
  }
  if (quarter !== 'all') scopeMeta.push(`${quarter}-chorak`);
  if (subject !== 'all') scopeMeta.push(`Fan: ${escapeMdText(subject)}`);

  const lines: string[] = [
    `🏫 *Smart School: Umumiy Maktab To‘liq Hisoboti* 📊`,
    `📅 Sana: ${dateLabel} · Sinflar: ${classrooms.length} ta · Faol o‘quvchilar: ${activeStudents.length} nafar`,
  ];
  if (scopeMeta.length > 0) {
    lines.push(`🔎 Filtr: ${scopeMeta.join(' · ')}`);
  }
  lines.push('');

  if (config.includeAttendance) {
    lines.push(
      `✅ *Umumiy davomat (${schoolAtt.hasDatedRecords ? schoolAtt.snapshotDate : dateLabel}):* ${schoolAtt.presentPercent}% qatnashish`
    );
    lines.push(
      `• Keldi: ${schoolAtt.keldi} | Kechikdi: ${schoolAtt.kechikdi} | Sababli: ${schoolAtt.sababli} | Kelmadi: ${schoolAtt.kelmadi}`
    );
    if (schoolAtt.rangeRecordsCount > activeStudents.length) {
      lines.push(
        `• Davr bo‘yicha umumiy davomat: ${schoolAtt.rangePresentPercent}% (${schoolAtt.rangeRecordsCount} ta dars qaydi)`
      );
    }
    lines.push('');
  }

  if (config.includeGrades) {
    lines.push(`📚 *Umumiy BSB / CHSB O‘zlashtirish:* ${gradePct}% (${grade5}) · ${validGrades.length} ta baho`);
    const schoolSubjectLines = computeSubjectBreakdownLines({ grades: validGrades, quarter });
    if (schoolSubjectLines.length > 0) {
      lines.push(...schoolSubjectLines);
    }
    lines.push('');
  }

  if (scopedHomeworks.length > 0) {
    lines.push(`📝 *Uyga vazifalar:* ${hwPct}% topshirildi (${hwDone}/${hwExpected})`);
    lines.push('');
  }

  // Per-classroom detailed breakdown
  if (classrooms.length > 0) {
    lines.push(`🏛️ *Sinflar kesimida to‘liq ma’lumot:*`);
    for (const cls of classrooms) {
      const clsStudents = activeStudents.filter((s) => s.classroomId === cls.id);
      const clsAtt = getLatestAttendanceSnapshot({
        classStudents: clsStudents,
        attendanceRecords,
        classroomId: cls.id,
        dateLabel,
        startDate,
        endDate,
      });
      const clsGrades = validGrades.filter((g) => g.classroomId === cls.id);
      let clsGradePct = 0;
      if (clsGrades.length > 0) {
        const cb = computeBsbChsbBreakdown(
          clsGrades,
          [],
          undefined,
          undefined,
          quarter === 'all' ? undefined : quarter
        );
        clsGradePct =
          cb.possibleBall > 0
            ? cb.percent
            : Math.round(
                clsGrades.reduce((sum, g) => sum + (g.score / g.maxScore) * 100, 0) /
                  clsGrades.length
              );
      }
      const clsGrade5 = clsGrades.length > 0 ? `${percentToBsbGrade5(clsGradePct)} baho` : '—';

      const clsHomeworks = scopedHomeworks.filter((hw) => hw.classroomId === cls.id);
      let clsHwExpected = 0;
      let clsHwDone = 0;
      for (const hw of clsHomeworks) {
        for (const st of clsStudents) {
          clsHwExpected += 1;
          const sub = hw.submissions?.[st.id];
          if (sub && (sub.status === 'topshirdi' || sub.status === 'tekshirilmoqda')) {
            clsHwDone += 1;
          }
        }
      }
      const clsHwPct = clsHwExpected > 0 ? Math.round((clsHwDone / clsHwExpected) * 100) : 0;

      lines.push('');
      lines.push(
        `🔹 *${escapeMdText(cls.name)}* (${escapeMdText(cls.roomNumber)}-xona · Rahbar: ${escapeMdText(cls.curator)} · ${clsStudents.length} nafar)`
      );
      if (config.includeAttendance) {
        lines.push(
          `• Davomat: ${clsAtt.presentPercent}% (Keldi: ${clsAtt.keldi}, Kechikdi: ${clsAtt.kechikdi}, Sababli: ${clsAtt.sababli}, Kelmadi: ${clsAtt.kelmadi})`
        );
      }
      if (config.includeAbsentees) {
        if (clsAtt.absentLines.length > 0) {
          lines.push(
            `• Kelmaganlar: ${clsAtt.absentLines.map((l) => l.replace(/^•\s*/, '')).join('; ')}`
          );
        }
        if (clsAtt.lateLines.length > 0) {
          lines.push(
            `• Kechikkanlar: ${clsAtt.lateLines.map((l) => l.replace(/^•\s*/, '')).join('; ')}`
          );
        }
      }
      if (config.includeGrades) {
        lines.push(
          `• O‘zlashtirish: ${clsGradePct}% (${clsGrade5}) · ${clsGrades.length} ta baho`
        );
      }
      if (clsHomeworks.length > 0) {
        lines.push(`• Vazifalar: ${clsHwPct}% (${clsHwDone}/${clsHwExpected})`);
      }

      if (clsStudents.length > 0) {
        clsStudents.forEach((st, idx) => {
          const stStatus = clsAtt.statusByStudent.get(st.id) ?? st.attendance;
          const stuGrades = clsGrades.filter((g) => g.studentId === st.id);
          let stuPctStr = '—';
          if (stuGrades.length > 0) {
            const sb = computeBsbChsbBreakdown(
              stuGrades,
              [],
              st.id,
              undefined,
              quarter === 'all' ? undefined : quarter
            );
            const pct =
              sb.possibleBall > 0
                ? sb.percent
                : Math.round(
                    stuGrades.reduce((sum, g) => sum + (g.score / g.maxScore) * 100, 0) /
                      stuGrades.length
                  );
            stuPctStr = `${pct}% (${percentToBsbGrade5(pct)} baho)`;
          }
          let stuHwDone = 0;
          for (const hw of clsHomeworks) {
            const sub = hw.submissions?.[st.id];
            if (sub && (sub.status === 'topshirdi' || sub.status === 'tekshirilmoqda')) {
              stuHwDone += 1;
            }
          }
          const hwPart = clsHomeworks.length > 0 ? ` | Vazifa: ${stuHwDone}/${clsHomeworks.length}` : '';
          lines.push(
            `  ${idx + 1}. ${escapeMdText(st.fullName)} — ${ATTENDANCE_LABELS[stStatus]} | Ball: ${stuPctStr}${hwPart}`
          );
        });
      }
    }
    lines.push('');
  }

  lines.push(`— _Smart School Maktab Tizimi_`);
  return lines.join('\n');
}
