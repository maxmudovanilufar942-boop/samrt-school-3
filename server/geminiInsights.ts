import { GoogleGenAI } from '@google/genai';
import type {
  AttendanceRecord,
  Classroom,
  ClassroomStoreState,
  GradeRecord,
  Homework,
  PersonalStudyPlan,
  Student,
} from '../src/types.ts';
import {
  computeStudentPerformance,
  getEffectiveHomeworksForStudent,
} from '../src/utils/grading.ts';
import {
  buildReadableWeeklyParentDigest,
  type TopicMasteryItem,
} from '../src/utils/knowledgeMap.ts';

export interface AtRiskMetricItem {
  studentId: string;
  studentName: string;
  classroomId: string;
  classroomName: string;
  academicPercent: number;
  attendancePercent: number;
  missedAssignments: number;
  riskScore: number;
  riskReasons: string[];
}

export interface EarlyWarningInsight {
  studentId: string;
  studentName: string;
  riskLevel: 'yuqori' | 'orta' | 'past';
  summary: string;
  recommendedActions: string[];
}

export function computeDeterministicAtRiskMetrics(
  db: ClassroomStoreState,
  classroomId?: string
): AtRiskMetricItem[] {
  const classMap = new Map(db.classrooms.map((c) => [c.id, c]));
  const targetStudents = db.students.filter(
    (s) => s.status !== 'archived' && (!classroomId || s.classroomId === classroomId)
  );

  const items: AtRiskMetricItem[] = [];

  for (const stu of targetStudents) {
    const cls = classMap.get(stu.classroomId);
    const stuGrades = db.grades.filter((g) => g.studentId === stu.id);
    const effHws = getEffectiveHomeworksForStudent(stu, db.homeworks);
    const perf = computeStudentPerformance(
      stu,
      stuGrades,
      effHws,
      cls?.gradingScale ?? 'bsb-chsb'
    );

    const stuAtt = db.attendanceRecords.filter((a) => a.studentId === stu.id);
    const attended = stuAtt.filter(
      (a) => a.status === 'keldi' || a.status === 'kechikdi'
    ).length;
    const attendancePercent =
      stuAtt.length > 0
        ? Math.round((attended / stuAtt.length) * 100)
        : stu.attendance === 'kelmadi'
          ? 70
          : 100;

    const missedAssignments = effHws.filter((hw) => {
      const sub = hw.submissions[stu.id];
      return !sub || sub.status === 'topshirmadi' || sub.status === 'kutilmoqda';
    }).length;

    const reasons: string[] = [];
    let riskScore = 0;

    if (perf.percent < 55) {
      reasons.push(`Past o‘zlashtirish (${perf.percent}%)`);
      riskScore += 45;
    } else if (perf.percent < 70) {
      reasons.push(`O‘zlashtirish pasayish xavfi (${perf.percent}%)`);
      riskScore += 25;
    }

    if (attendancePercent < 80 || stu.attendance === 'kelmadi') {
      reasons.push(`Davomat pastligi (${attendancePercent}%)`);
      riskScore += 35;
    }

    if (missedAssignments >= 2) {
      reasons.push(`${missedAssignments} ta bajarilmagan uy vazifasi`);
      riskScore += 20;
    }

    if (riskScore > 0) {
      items.push({
        studentId: stu.id,
        studentName: stu.fullName,
        classroomId: stu.classroomId,
        classroomName: cls?.name ?? stu.classroomId,
        academicPercent: perf.percent,
        attendancePercent,
        missedAssignments,
        riskScore,
        riskReasons: reasons,
      });
    }
  }

  return items.sort((a, b) => b.riskScore - a.riskScore).slice(0, 12);
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY sozlanmagan. AI tahlili uchun Settings > Secrets bo‘limida GEMINI_API_KEY kiriting.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: 20_000,
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function analyzeAtRiskStudentsWithGemini(
  db: ClassroomStoreState,
  classroomId?: string
): Promise<{
  metrics: AtRiskMetricItem[];
  aiSummary: string;
  studentRecommendations: EarlyWarningInsight[];
}> {
  const metrics = computeDeterministicAtRiskMetrics(db, classroomId);
  const ai = getGeminiClient();

  const prompt = `Siz O'zbekiston maktabi pedagog-psixologi va akademik tahlilchisisiz.
Quyidagi o'quvchilarning haqiqiy o'zlashtirish (BSB/CHSB %), davomat (%) va uy vazifasi ko'rsatkichlari berilgan:
${JSON.stringify(metrics, null, 2)}

Agar ro'yxat bo'sh bo'lsa ham umumiy profilaktika tavsiyasini bering. Har bir xavf ostidagi o'quvchi uchun aniq, amaliy va o'zbek tilida tushunarli tavsiyalar yozing.`;

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: prompt,
    store: false,
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          aiSummary: { type: 'string' },
          studentRecommendations: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                studentId: { type: 'string' },
                studentName: { type: 'string' },
                riskLevel: { type: 'string', enum: ['yuqori', 'orta', 'past'] },
                summary: { type: 'string' },
                recommendedActions: { type: 'array', items: { type: 'string' } },
              },
              required: ['studentId', 'studentName', 'riskLevel', 'summary', 'recommendedActions'],
            },
          },
        },
        required: ['aiSummary', 'studentRecommendations'],
      },
    },
  });

  const textOut = interaction.output_text ?? '';
  const parsed = JSON.parse(textOut) as {
    aiSummary: string;
    studentRecommendations: EarlyWarningInsight[];
  };

  return {
    metrics,
    aiSummary: parsed.aiSummary,
    studentRecommendations: parsed.studentRecommendations,
  };
}

export async function generateWeeklyParentReportWithGemini(params: {
  student: Student;
  classroom: Classroom;
  grades: GradeRecord[];
  homeworks: Homework[];
  attendanceRecords: AttendanceRecord[];
}): Promise<{
  headline: string;
  weeklyReportText: string;
  strengths: string[];
  focusAreas: string[];
  homeTips: string[];
}> {
  const { student, classroom, grades, homeworks, attendanceRecords } = params;
  const ai = getGeminiClient();

  const stuGrades = grades.filter((g) => g.studentId === student.id).slice(0, 12);
  const effHws = getEffectiveHomeworksForStudent(student, homeworks);
  const perf = computeStudentPerformance(
    student,
    stuGrades,
    effHws,
    classroom.gradingScale ?? 'bsb-chsb'
  );
  const stuAtt = attendanceRecords.filter((a) => a.studentId === student.id).slice(0, 14);
  const digestFacts = buildReadableWeeklyParentDigest(
    student,
    classroom,
    grades,
    attendanceRecords,
    homeworks
  );

  const prompt = `Ota-ona uchun farzandining haftalik qisqa, tushunarli va samimiy xulosasini o'zbek tilida tuzing.
Asosiy faktik jumla: "${digestFacts.plainSummarySentence}"
O'quvchi: ${student.fullName} (${classroom.name} sinf)
Umumiy o'zlashtirish: ${perf.percent}% (${perf.formattedScore}, 5 ballik baho: ${digestFacts.overallGrade5})
Fanlar o'zgarishi: ${JSON.stringify(digestFacts.gradeTransitions)}
Kechikkan kunlar: ${JSON.stringify(digestFacts.lateWeekdays)}
Dars qoldirgan kunlar: ${JSON.stringify(digestFacts.absentWeekdays)}
So'nggi baholar: ${JSON.stringify(stuGrades.map((g) => ({ fan: g.subject, tur: g.assessmentType, ball: `${g.score}/${g.maxScore}`, sana: g.date })))}
So'nggi davomat: ${JSON.stringify(stuAtt.map((a) => ({ sana: a.lessonDate, holat: a.status })))}
Uy vazifalari soni: ${effHws.length}

Qoida: Ota-onalarning aksari murakkab foiz va raqamlarni tushunmaydi, shuning uchun headline va weeklyReportText da aniq insoniy jumla yozing (masalan: "Aziz bu hafta matematikadan yaxshilandi (3→4), lekin dushanba va chorshanba kech qoldi"). Faqat berilgan faktlarga tayaning.`;

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: prompt,
    store: false,
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          headline: { type: 'string' },
          weeklyReportText: { type: 'string' },
          strengths: { type: 'array', items: { type: 'string' } },
          focusAreas: { type: 'array', items: { type: 'string' } },
          homeTips: { type: 'array', items: { type: 'string' } },
        },
        required: ['headline', 'weeklyReportText', 'strengths', 'focusAreas', 'homeTips'],
      },
    },
  });

  const textOut = interaction.output_text ?? '';
  return JSON.parse(textOut) as {
    headline: string;
    weeklyReportText: string;
    strengths: string[];
    focusAreas: string[];
    homeTips: string[];
  };
}

export async function generatePersonalStudyPlanWithGemini(params: {
  student: Student;
  classroom: Classroom;
  weakTopics: TopicMasteryItem[];
}): Promise<Omit<PersonalStudyPlan, 'id' | 'studentId' | 'createdAt'>> {
  const { student, classroom, weakTopics } = params;
  const ai = getGeminiClient();

  const focusList =
    weakTopics.length > 0
      ? weakTopics.slice(0, 4)
      : [
          {
            subject: 'Matematika',
            topic: 'Asosiy formulalar va masalalar yechish',
            correct: 3,
            total: 5,
            percent: 60,
            status: 'ortacha' as const,
          },
        ];

  const prompt = `Siz o'zbek maktab o'quvchisi uchun shaxsiy 10 daqiqalik tayyorgarlik repetitorisiz.
O'quvchi: ${student.fullName} (${classroom.name} sinf)
Zaif yoki mustahkamlash kerak bo'lgan mavzular (Bilim xaritasi natijasi):
${JSON.stringify(focusList, null, 2)}

Vazifa:
1. O'quvchi uchun aynan bugun 10 daqiqada bajariladigan aniq mini-reja tuzing ("Bugun tenglamalardan 5 ta masala yech" uslubida aniq son va daqiqa bilan).
2. 3-4 ta qisqa amaliy topshiriq (tasks) bering (har biri 2-3 daqiqalik).
3. Shu zaif mavzular bo'yicha 3 ta o'zini-o'zi tekshirish mini-test savoli (drillQuestions) yarating, har birida aynan 4 ta variant (options), to'g'ri javob indeksi (0..3) va qisqa tushuntirish (explanation) bo'lsin. Barcha matn sof o'zbek tilida bo'lsin.`;

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: prompt,
    store: false,
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          headline: { type: 'string' },
          estimatedMinutes: { type: 'number' },
          tasks: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                subject: { type: 'string' },
                topic: { type: 'string' },
                instruction: { type: 'string' },
                durationMinutes: { type: 'number' },
              },
              required: ['id', 'subject', 'topic', 'instruction', 'durationMinutes'],
            },
          },
          drillQuestions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                subject: { type: 'string' },
                topic: { type: 'string' },
                question: { type: 'string' },
                options: { type: 'array', items: { type: 'string' } },
                correctIndex: { type: 'number' },
                explanation: { type: 'string' },
              },
              required: ['id', 'subject', 'topic', 'question', 'options', 'correctIndex', 'explanation'],
            },
          },
        },
        required: ['headline', 'estimatedMinutes', 'tasks', 'drillQuestions'],
      },
    },
  });

  const rawText = interaction.output_text ?? '';
  const parsed = JSON.parse(rawText) as {
    headline: string;
    estimatedMinutes: number;
    tasks: Array<{
      id: string;
      subject: string;
      topic: string;
      instruction: string;
      durationMinutes: number;
    }>;
    drillQuestions: Array<{
      id: string;
      subject: string;
      topic: string;
      question: string;
      options: string[];
      correctIndex: number;
      explanation: string;
    }>;
  };

  const primaryTopic = focusList[0];

  return {
    subject: primaryTopic.subject,
    focusTopic: primaryTopic.topic,
    baselinePercent: primaryTopic.percent,
    headline: parsed.headline || 'Bugungi 10 daqiqalik shaxsiy mashq rejasi',
    estimatedMinutes: Math.max(5, Math.min(20, Math.round(Number(parsed.estimatedMinutes) || 10))),
    tasks: (Array.isArray(parsed.tasks) ? parsed.tasks : []).slice(0, 5).map((t, idx) => ({
      id: `tsk-${idx + 1}-${Date.now().toString(36)}`,
      title: `${String(t.subject || primaryTopic.subject)} · ${String(t.topic || primaryTopic.topic)}`,
      instruction: String(t.instruction || ''),
      durationMinutes: Math.max(1, Math.min(10, Math.round(Number(t.durationMinutes) || 3))),
      completed: false,
    })),
    drillQuestions: (Array.isArray(parsed.drillQuestions) ? parsed.drillQuestions : [])
      .slice(0, 4)
      .map((dq, idx) => {
        const rawOpts = Array.isArray(dq.options) ? dq.options.slice(0, 4).map(String) : [];
        while (rawOpts.length < 4) rawOpts.push(`Variant ${rawOpts.length + 1}`);
        const tupleOpts: [string, string, string, string] = [
          rawOpts[0],
          rawOpts[1],
          rawOpts[2],
          rawOpts[3],
        ];
        const cIdx = Math.max(0, Math.min(3, Math.round(Number(dq.correctIndex) || 0)));
        return {
          id: `drq-${idx + 1}-${Date.now().toString(36)}`,
          question: String(dq.question || ''),
          options: tupleOpts,
          correctIndex: cIdx,
          explanation: String(dq.explanation || ''),
        };
      }),
  };
}

export async function answerScopedSchoolQuestionWithGemini(params: {
  question: string;
  role: string;
  actorName: string;
  scopedState: ClassroomStoreState;
  focusStudentId?: string;
  dateContext: {
    todayIso: string;
    todayWeekDayLabel: string;
    todayWeekDayCode: string;
    tomorrowWeekDayLabel: string;
    tomorrowWeekDayCode: string;
    isTomorrowSunday: boolean;
  };
}): Promise<{
  answer: string;
  matchedFacts: string[];
}> {
  const { question, role, actorName, scopedState, focusStudentId, dateContext } = params;
  const ai = getGeminiClient();

  const targetStudents = focusStudentId
    ? scopedState.students.filter((s) => s.id === focusStudentId)
    : scopedState.students;
  const studentsForContext = targetStudents.length > 0 ? targetStudents : scopedState.students;
  const studentIds = new Set(studentsForContext.map((s) => s.id));
  const classroomIds = new Set(studentsForContext.map((s) => s.classroomId));

  const contextPayload = {
    viewerRole: role,
    viewerName: actorName,
    today: dateContext,
    students: studentsForContext.map((s) => ({
      id: s.id,
      fullName: s.fullName,
      studentCode: s.studentCode,
      classroomId: s.classroomId,
      attendance: s.attendance,
    })),
    classrooms: scopedState.classrooms
      .filter((c) => classroomIds.size === 0 || classroomIds.has(c.id))
      .map((c) => ({
        id: c.id,
        name: c.name,
        roomNumber: c.roomNumber,
        curator: c.curator,
        shift: c.shift,
        gradingScale: c.gradingScale ?? 'bsb-chsb',
      })),
    lessons: scopedState.lessons
      .filter((l) => classroomIds.size === 0 || classroomIds.has(l.classroomId))
      .map((l) => ({
        classroomId: l.classroomId,
        day: l.day,
        period: l.period,
        startTime: l.startTime,
        endTime: l.endTime,
        subject: l.subject,
        teacher: l.teacher,
        room: l.room,
        topic: l.topic,
        dailyHomework: l.dailyHomework,
      })),
    substitutions: (scopedState.substitutions ?? []).filter(
      (sub) => classroomIds.size === 0 || classroomIds.has(sub.classroomId)
    ),
    grades: scopedState.grades
      .filter((g) => studentIds.size === 0 || studentIds.has(g.studentId))
      .slice(0, 80)
      .map((g) => ({
        studentId: g.studentId,
        subject: g.subject,
        type: g.assessmentType,
        score: g.score,
        maxScore: g.maxScore,
        quarter: g.quarter,
        date: g.date,
        comment: g.comment,
      })),
    homeworks: scopedState.homeworks
      .filter((h) => classroomIds.size === 0 || classroomIds.has(h.classroomId))
      .slice(0, 40)
      .map((h) => ({
        subject: h.subject,
        title: h.title,
        dueDate: h.dueDate,
        maxScore: h.maxScore,
        submissions: h.submissions,
      })),
    attendanceRecords: scopedState.attendanceRecords
      .filter((a) => studentIds.size === 0 || studentIds.has(a.studentId))
      .slice(0, 50)
      .map((a) => ({
        studentId: a.studentId,
        date: a.lessonDate,
        status: a.status,
      })),
    examEvents: (scopedState.examEvents ?? []).filter(
      (e) => classroomIds.size === 0 || classroomIds.has(e.classroomId)
    ),
  };

  const systemInstruction = `Siz Smart School tizimining rasmiy savol-javob yordamchisisiz.
QOIDALAR (QAT'IY):
1. Faqat quyida berilgan JSON ma'lumotlariga asoslanib o'zbek tilida aniq, sodda va tushunarli javob bering.
2. Hech qachon ma'lumot to'qib chiqarmang. Agar so'ralgan ma'lumot berilgan kontekstda bo'lmasa, buni ochiq ayting.
3. Agar foydalanuvchi kontekstda yo'q boshqa o'quvchi yoki boshqa sinf haqida so'rasa: "Sizga faqat o'zingizga ruxsat etilgan ma'lumotlarni ko'rsatish mumkin" deb javob bering.
4. "Ertaga" deganda today.tomorrowWeekDayLabel (${dateContext.tomorrowWeekDayLabel}, kodi: "${dateContext.tomorrowWeekDayCode}") nazarda tutiladi. Agar today.isTomorrowSunday=true bo'lsa, ertaga yakshanba (dam olish kuni) ekanini ayting va xohlasa dushanba (Du) darslarini ham eslatib o'ting.
5. Baholarni aytganda fan nomi, ball (masalan, 9/10 yoki 42/50) va sanasini aniq keltiring.`;

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    system_instruction: systemInstruction,
    input: `Foydalanuvchi savoli: "${question}"\n\nRuxsat etilgan maktab ma'lumotlari:\n${JSON.stringify(contextPayload)}`,
    store: false,
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          answer: { type: 'string', description: 'Savolga aniq va tushunarli javob' },
          matchedFacts: {
            type: 'array',
            items: { type: 'string' },
            description: 'Javobda ishlatilgan 1-4 ta qisqa fakt',
          },
        },
        required: ['answer', 'matchedFacts'],
      },
    },
  });

  const parsed = JSON.parse(interaction.output_text ?? '{}') as {
    answer?: string;
    matchedFacts?: string[];
  };

  return {
    answer: String(parsed.answer || 'Ma’lumot topilmadi.'),
    matchedFacts: Array.isArray(parsed.matchedFacts)
      ? parsed.matchedFacts.slice(0, 5).map(String)
      : [],
  };
}

export async function runStudentTutorWithGemini(params: {
  subject: string;
  topic?: string;
  studentName: string;
  gradeLevel: string;
  messages: Array<{ role: 'user' | 'assistant'; text: string }>;
}): Promise<{
  reply: string;
  guidingHint: string;
  nextCheckQuestion: string;
}> {
  const { subject, topic, studentName, gradeLevel, messages } = params;
  const ai = getGeminiClient();

  const systemInstruction = `Siz O'zbekiston maktab o'quvchisi (${studentName}, ${gradeLevel}) uchun xushmuomala va maktab qoidalariga amal qiluvchi AI repetitorsiz.
Fan: ${subject}${topic ? `. Mavzu: ${topic}` : ''}.

ENG MUHIM QOIDALAR (BUZISH MUMKIN EMAS):
1. HECH QACHON tayyor yakuniy javobni, oxirgi sonni, to'liq yechimni yoki tayyor inshoni yozib bermang!
2. Agar o'quvchi "tayyor javobni ayt", "o'zing yechib ber" desa ham, muloyimlik bilan rad eting va faqat birinchi yoki navbatdagi kichik qadamni ko'rsating (masalan: "Avval tenglamani soddalashtirib ko'r", "Qavsni ochishdan boshlaylik").
3. Sokratik usulda ishlang: o'quvchining fikrini maqtang, xatosini yumshoq ko'rsating va o'zi o'ylab topishi uchun aniq yo'naltiruvchi savol bering.
4. Maktab odobi va akademik halollikka rioya qiling; haqoratli, zararli yoki darsdan chalg'ituvchi mavzularga kirmang.
5. Barcha matn sof, samimiy va tushunarli o'zbek tilida bo'lsin.`;

  const conversationText = messages
    .slice(-10)
    .map((m) => `${m.role === 'user' ? "O'quvchi" : 'Repetitor'}: ${m.text}`)
    .join('\n\n');

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    system_instruction: systemInstruction,
    input: `Suhbat tarixi:\n${conversationText}\n\nO'quvchiga tayyor javob bermasdan navbatdagi yo'naltiruvchi yordamni bering.`,
    store: false,
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          reply: {
            type: 'string',
            description: 'Oquvchiga muloyim javob va tushuntirish (yakuniy javobsiz)',
          },
          guidingHint: {
            type: 'string',
            description: 'Bitta qisqa amaliy maslahat yoki qoida (masalan: Avval tenglamani soddalashtirib ko‘r)',
          },
          nextCheckQuestion: {
            type: 'string',
            description: 'Oquvchi keyingi xabarida javob berishi uchun bitta yo‘naltiruvchi savol',
          },
        },
        required: ['reply', 'guidingHint', 'nextCheckQuestion'],
      },
    },
  });

  const parsed = JSON.parse(interaction.output_text ?? '{}') as {
    reply?: string;
    guidingHint?: string;
    nextCheckQuestion?: string;
  };

  return {
    reply: String(parsed.reply || 'Keling, birgalikda qadam-baqadam ko‘rib chiqamiz.'),
    guidingHint: String(parsed.guidingHint || 'Masalani kichik qismlarga ajratib ko‘ring.'),
    nextCheckQuestion: String(parsed.nextCheckQuestion || 'Birinchi qadamda nimani aniqlash kerak deb o‘ylaysiz?'),
  };
}

export async function draftEssayEvaluationWithGemini(params: {
  teacherName: string;
  studentName: string;
  subject: string;
  assignmentTitle: string;
  maxScore: number;
  rubric?: string;
  workText: string;
}): Promise<{
  suggestedScore: number;
  maxScore: number;
  strengths: string[];
  improvements: string[];
  rubricSummary: string;
  draftComment: string;
}> {
  const { teacherName, studentName, subject, assignmentTitle, maxScore, rubric, workText } = params;
  const ai = getGeminiClient();

  const systemInstruction = `Siz maktab o'qituvchisi (${teacherName}) uchun insho va yozma ishlarni tekshirishda yordam beruvchi pedagogik yordamchisiz.
QOIDALAR:
1. O'quvchining yozma ishini mazmun, mantiqiy tuzilish, imlo/grammatika va mavzuga moslik bo'yicha xolis tahlil qiling.
2. Maksimal ball ${maxScore} dan kelib chiqib adolatli QORALAMA ball (0 dan ${maxScore} gacha butun son) va o'qituvchi tahrirlashi mumkin bo'lgan iliq, konstruktiv izoh (draftComment) taklif qiling.
3. Har doim bu faqat qoralama taklif ekanini yodda tuting — yakuniy qarorni o'qituvchi qabul qiladi.
4. Barcha matn sof o'zbek tilida bo'lsin.`;

  const prompt = `O'quvchi: ${studentName}
Fan: ${subject}
Topshiriq mavzusi: ${assignmentTitle || 'Yozma ish / insho'}
Maksimal ball: ${maxScore}
${rubric ? `Baholash mezoni: ${rubric}\n` : ''}
O'quvchining yozma ishi:
"""
${workText}
"""`;

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    system_instruction: systemInstruction,
    input: prompt,
    store: false,
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          suggestedScore: { type: 'integer', description: `0 dan ${maxScore} gacha taklif qilingan qoralama ball` },
          strengths: {
            type: 'array',
            items: { type: 'string' },
            description: 'Ishning 2-3 ta kuchli tomoni',
          },
          improvements: {
            type: 'array',
            items: { type: 'string' },
            description: 'Yaxshilash uchun 2-3 ta tavsiya',
          },
          rubricSummary: {
            type: 'string',
            description: 'Mazmun, tuzilish va imlo bo‘yicha qisqa tahlil',
          },
          draftComment: {
            type: 'string',
            description: 'O‘qituvchi kundaligiga yozish uchun qoralama izoh',
          },
        },
        required: ['suggestedScore', 'strengths', 'improvements', 'rubricSummary', 'draftComment'],
      },
    },
  });

  const parsed = JSON.parse(interaction.output_text ?? '{}') as {
    suggestedScore?: number;
    strengths?: string[];
    improvements?: string[];
    rubricSummary?: string;
    draftComment?: string;
  };

  const clampedScore = Math.max(
    0,
    Math.min(maxScore, Math.round(Number(parsed.suggestedScore) || 0))
  );

  return {
    suggestedScore: clampedScore,
    maxScore,
    strengths: Array.isArray(parsed.strengths) ? parsed.strengths.slice(0, 4).map(String) : [],
    improvements: Array.isArray(parsed.improvements)
      ? parsed.improvements.slice(0, 4).map(String)
      : [],
    rubricSummary: String(parsed.rubricSummary || ''),
    draftComment: String(parsed.draftComment || ''),
  };
}

export async function explainConceptSimplyWithGemini(params: {
  query: string;
  contextLabel?: string;
  role?: string;
  classroomName?: string;
}): Promise<{
  simpleExplanation: string;
  keyPoints: string[];
  example: string;
}> {
  const { query, contextLabel, role, classroomName } = params;
  const ai = getGeminiClient();

  const roleUz =
    role === 'student'
      ? "o'quvchi"
      : role === 'parent'
        ? 'ota-ona'
        : role === 'teacher'
          ? "o'qituvchi"
          : 'maktab rahbari/foydalanuvchi';

  const systemInstruction = `Siz Smart School platformasidagi "Kichik tushuntiruvchi AI" yordamchisisiz.
VAZIFANGIZ:
1. Foydalanuvchi (${roleUz}) so'ragan mavzu, tushuncha, formula, grammatik qoida, maktab atamasi (masalan BSB, CHSB, reyting, formativ baho) yoki matnni juda sodda, tushunarli va ravon O'ZBEK TILIDA tushuntirib berish.
2. Javob lo'nda bo'lsin:
   - simpleExplanation: 2-4 ta oddiy gapdan iborat asosiy izoh.
   - keyPoints: 2-3 ta eng muhim esda qolarli qisqa nuqta.
   - example: 1 ta hayotiy yoki maktab darsidan aniq, tushunarli misol.
3. Agar foydalanuvchi uy vazifasi/test tayyor javobini emas, tushunchani so'rasa — mohiyatini ochib bering. Agar tayyor yechim talab qiladigan masala bo'lsa, qisqa tushuntirish va yechish usulini misol bilan ko'rsating.
4. Faqat o'zbek tilida, do'stona va hurmatli ohangda yozing.`;

  const contextParts: string[] = [];
  if (contextLabel) contextParts.push(`Bo'lim: ${contextLabel}`);
  if (classroomName) contextParts.push(`Sinf: ${classroomName}`);

  const prompt = `${contextParts.length > 0 ? `[Kontekst: ${contextParts.join(', ')}]\n` : ''}Tushuntirish kerak bo'lgan savol yoki matn:
"""
${query}
"""`;

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    system_instruction: systemInstruction,
    input: prompt,
    store: false,
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          simpleExplanation: {
            type: 'string',
            description: "2-4 ta oddiy gapdan iborat sodda va tushunarli izoh (o'zbek tilida)",
          },
          keyPoints: {
            type: 'array',
            items: { type: 'string' },
            description: "2-3 ta qisqa muhim nuqta",
          },
          example: {
            type: 'string',
            description: "1 ta aniq hayotiy yoki darsdan misol",
          },
        },
        required: ['simpleExplanation', 'keyPoints', 'example'],
      },
    },
  });

  const parsed = JSON.parse(interaction.output_text ?? '{}') as {
    simpleExplanation?: string;
    keyPoints?: string[];
    example?: string;
  };

  const simpleExplanation = String(parsed.simpleExplanation || '').trim();
  if (!simpleExplanation) {
    throw new Error('AI tushuntirish matnini qaytarmadi.');
  }

  return {
    simpleExplanation,
    keyPoints: Array.isArray(parsed.keyPoints)
      ? parsed.keyPoints.map((x) => String(x).trim()).filter(Boolean).slice(0, 4)
      : [],
    example: String(parsed.example || '').trim(),
  };
}


