import PDFDocument from 'pdfkit';
import type {
  AttendanceRecord,
  Classroom,
  GradeRecord,
  Homework,
  SchoolProfile,
  Student,
  StudentAchievement,
} from '../src/types.ts';
import {
  ACADEMIC_LEVEL_META,
  computeStudentPerformance,
  getEffectiveHomeworksForStudent,
} from '../src/utils/grading.ts';

export function generateStudentCertificatePdf(params: {
  student: Student;
  classroom: Classroom;
  school?: SchoolProfile;
  grades: GradeRecord[];
  homeworks: Homework[];
  attendanceRecords: AttendanceRecord[];
  achievements: StudentAchievement[];
  issuedBy: string;
}): Promise<Buffer> {
  const {
    student,
    classroom,
    school,
    grades,
    homeworks,
    attendanceRecords,
    achievements,
    issuedBy,
  } = params;

  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 48,
        info: {
          Title: `Guvohnoma - ${student.fullName}`,
          Author: school?.name || 'Smart School',
        },
      });

      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const schoolName = school?.name || 'Smart School Akademik Litsey / Maktab';
      const schoolDistrict = school?.district || 'Toshkent shahri';
      const schoolAddress = school?.address || 'O‘zbekiston Respublikasi';
      const todayStr = new Date().toISOString().slice(0, 10);
      const certSerial = `SS-${student.studentCode.replace(/[^A-Za-z0-9]/g, '')}-${todayStr.replace(/-/g, '')}`;

      // Outer decorative border
      doc
        .rect(28, 28, doc.page.width - 56, doc.page.height - 56)
        .lineWidth(2)
        .strokeColor('#1e293b')
        .stroke();
      doc
        .rect(34, 34, doc.page.width - 68, doc.page.height - 68)
        .lineWidth(0.75)
        .strokeColor('#94a3b8')
        .stroke();

      // Header Banner
      doc.rect(48, 48, doc.page.width - 96, 78).fill('#0f172a');
      doc
        .fillColor('#f8fafc')
        .font('Helvetica-Bold')
        .fontSize(17)
        .text('O‘ZBEKISTON RESPUBLIKASI TA’LIM TIZIMI', 64, 62, {
          align: 'center',
          width: doc.page.width - 128,
        });
      doc
        .font('Helvetica')
        .fontSize(11)
        .fillColor('#cbd5e1')
        .text(`${schoolName} · ${schoolDistrict}`, 64, 88, {
          align: 'center',
          width: doc.page.width - 128,
        });
      doc
        .fontSize(9)
        .text(schoolAddress, 64, 104, {
          align: 'center',
          width: doc.page.width - 128,
        });

      // Document Title
      doc.moveDown(3);
      doc
        .fillColor('#0f172a')
        .font('Helvetica-Bold')
        .fontSize(18)
        .text('O‘QISH JOYIDAN MA’LUMOTNOMA VA GUVOHNOMA', 48, 152, {
          align: 'center',
          width: doc.page.width - 96,
        });
      doc
        .font('Helvetica')
        .fontSize(10)
        .fillColor('#475569')
        .text(`Ro‘yxat raqami: ${certSerial}   |   Sana: ${todayStr}`, 48, 178, {
          align: 'center',
          width: doc.page.width - 96,
        });

      // Student Identity Box
      doc.rect(48, 206, doc.page.width - 96, 126).fill('#f8fafc').strokeColor('#cbd5e1').stroke();
      doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(12).text('O‘QUVCHI MA’LUMOTLARI', 64, 220);

      const leftX = 64;
      const valX = 210;
      const rows: Array<[string, string]> = [
        ['F.I.Sh.:', student.fullName],
        ['O‘quvchi ID kodi:', student.studentCode],
        ['Tug‘ilgan yili:', String(student.birthYear)],
        ['Sinf va o‘quv yili:', `${classroom.name} (${classroom.gradeLevel}) · ${classroom.academicYear}`],
        ['Sinf rahbari:', classroom.curator],
      ];

      let y = 244;
      doc.fontSize(10.5);
      for (const [label, value] of rows) {
        doc.font('Helvetica').fillColor('#475569').text(label, leftX, y);
        doc.font('Helvetica-Bold').fillColor('#0f172a').text(value, valX, y);
        y += 17;
      }

      // Academic & Attendance Metrics
      const stuGrades = grades.filter((g) => g.studentId === student.id);
      const effHws = getEffectiveHomeworksForStudent(student, homeworks);
      const perf = computeStudentPerformance(
        student,
        stuGrades,
        effHws,
        classroom.gradingScale ?? 'bsb-chsb'
      );
      const levelMeta = ACADEMIC_LEVEL_META[perf.level];
      const stuAtt = attendanceRecords.filter((a) => a.studentId === student.id);
      const presentCount = stuAtt.filter((a) => a.status === 'keldi' || a.status === 'kechikdi').length;
      const attPct = stuAtt.length > 0 ? Math.round((presentCount / stuAtt.length) * 100) : 100;

      doc
        .fillColor('#0f172a')
        .font('Helvetica-Bold')
        .fontSize(12)
        .text('AKADEMIK O‘ZLASHTIRISH VA DAVOMAT KO‘RSATKICHLARI', 48, 354);

      const cardW = (doc.page.width - 120) / 3;
      const metricCards: Array<[string, string, string]> = [
        ['Umumiy o‘zlashtirish', `${perf.percent}% (${perf.formattedScore})`, levelMeta.label],
        ['Davomat ko‘rsatkichi', `${attPct}%`, `${presentCount} / ${stuAtt.length || 1} dars kuni`],
        ['Baholar va vazifalar', `${stuGrades.length} ta baho`, `${effHws.length} ta vazifa`],
      ];

      metricCards.forEach(([title, mainVal, subVal], idx) => {
        const cx = 48 + idx * (cardW + 12);
        doc.rect(cx, 378, cardW, 72).fill('#ffffff').strokeColor('#cbd5e1').stroke();
        doc.fillColor('#64748b').font('Helvetica').fontSize(9.5).text(title, cx + 12, 390, { width: cardW - 24 });
        doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(13).text(mainVal, cx + 12, 408, { width: cardW - 24 });
        doc.fillColor('#1d4ed8').font('Helvetica').fontSize(9).text(subVal, cx + 12, 428, { width: cardW - 24 });
      });

      // Official confirmation text
      doc
        .fillColor('#1e293b')
        .font('Helvetica')
        .fontSize(10.5)
        .text(
          `Ushbu ma’lumotnoma ${student.fullName} haqiqatan ham ${schoolName}ning ${classroom.name} sinfida tahsil olayotganligini tasdiqlaydi va talab qilingan tashkilotlarga taqdim etish uchun elektron jurnal tizimi orqali rasmiylashtirildi.`,
          48,
          472,
          { width: doc.page.width - 96, align: 'justify', lineGap: 4 }
        );

      // Achievements list if present
      let footerTop = 550;
      const stuAchievements = achievements.filter((a) => a.studentId === student.id);
      if (stuAchievements.length > 0) {
        doc
          .fillColor('#0f172a')
          .font('Helvetica-Bold')
          .fontSize(11)
          .text('TASDIQLANGAN YUTUQLAR VA MUVAFFAQIYATLAR', 48, 536);
        let ay = 556;
        for (const ach of stuAchievements.slice(0, 4)) {
          doc
            .fillColor('#1e293b')
            .font('Helvetica-Bold')
            .fontSize(9.5)
            .text(`• ${ach.title} (${ach.date})`, 56, ay, { width: doc.page.width - 112 });
          ay += 15;
          doc
            .fillColor('#475569')
            .font('Helvetica')
            .fontSize(9)
            .text(`  Daraja: ${ach.awardLevel.toUpperCase()} · ${ach.description}`, 56, ay, {
              width: doc.page.width - 112,
            });
          ay += 18;
        }
        footerTop = Math.max(footerTop, ay + 16);
      }

      // Signature & Verification block
      const signY = Math.max(footerTop + 20, 675);
      doc
        .moveTo(48, signY)
        .lineTo(doc.page.width - 48, signY)
        .strokeColor('#cbd5e1')
        .lineWidth(1)
        .stroke();

      doc
        .fillColor('#0f172a')
        .font('Helvetica-Bold')
        .fontSize(10)
        .text('Maktab direktori:', 48, signY + 16);
      doc
        .font('Helvetica')
        .text(school?.director || 'Nilufar Maxmudova', 170, signY + 16);

      doc
        .font('Helvetica-Bold')
        .text('Rasmiylashtirdi:', 48, signY + 34);
      doc
        .font('Helvetica')
        .text(issuedBy, 170, signY + 34);

      // Stamp Seal Box
      doc
        .circle(doc.page.width - 108, signY + 38, 34)
        .lineWidth(1.5)
        .strokeColor('#1d4ed8')
        .stroke();
      doc
        .fillColor('#1d4ed8')
        .font('Helvetica-Bold')
        .fontSize(7.5)
        .text('SMART SCHOOL', doc.page.width - 140, signY + 28, { width: 64, align: 'center' })
        .fontSize(6.5)
        .text('TASDIQLANGAN', doc.page.width - 140, signY + 40, { width: 64, align: 'center' });

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}
