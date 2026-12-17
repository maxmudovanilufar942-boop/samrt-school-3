export type LangCode = 'uz' | 'ru' | 'en';

export const LANG_LABELS: Record<LangCode, string> = {
  uz: "O'zb",
  ru: 'Рус',
  en: 'Eng',
};

const DICTIONARY: Record<string, Record<LangCode, string>> = {
  appName: {
    uz: 'Smart School',
    ru: 'Smart School',
    en: 'Smart School',
  },
  offlineBadge: {
    uz: 'Oflayn rejim — keshdagi ma’lumotlar bilan ishlamoqda',
    ru: 'Офлайн-режим — используются кэшированные данные',
    en: 'Offline mode — using cached data',
  },
  installApp: {
    uz: 'Ilovani o‘rnatish',
    ru: 'Установить приложение',
    en: 'Install App',
  },
  installIOS: {
    uz: 'iPhone/iPad ga o‘rnatish',
    ru: 'Установить на iOS',
    en: 'Install on iOS',
  },
  darkMode: {
    uz: 'Qorong‘i rejim',
    ru: 'Тёмная тема',
    en: 'Dark mode',
  },
  lightMode: {
    uz: 'Yorug‘ rejim',
    ru: 'Светлая тема',
    en: 'Light mode',
  },
  changePassword: {
    uz: 'Parolni yangilash',
    ru: 'Сменить пароль',
    en: 'Change password',
  },
  logout: {
    uz: 'Chiqish',
    ru: 'Выйти',
    en: 'Sign out',
  },
  schoolMode: {
    uz: 'Maktab',
    ru: 'Школа',
    en: 'School',
  },
  navOverview: { uz: 'Umumiy ko‘rinish', ru: 'Обзор', en: 'Overview' },
  navStudents: { uz: 'O‘quvchilar', ru: 'Ученики', en: 'Students' },
  navSubjects: { uz: 'Sinf fanlari', ru: 'Предметы класса', en: 'Class Subjects' },
  navAttendance: { uz: 'Davomat', ru: 'Посещаемость', en: 'Attendance' },
  navTimetable: { uz: 'Dars jadvali', ru: 'Расписание', en: 'Timetable' },
  navGrades: { uz: 'Baholar (BSB/CHSB)', ru: 'Оценки (BSB/CHSB)', en: 'Grades' },
  navHomework: { uz: 'Uy vazifalari', ru: 'Домашние задания', en: 'Homework' },
  navReports: { uz: 'Hisobotlar', ru: 'Отчёты', en: 'Reports' },
  navSkillTests: { uz: 'Mahorat testlari', ru: 'Тесты навыков', en: 'Skill Tests' },
  navTestAnswers: { uz: 'Test javoblari', ru: 'Результаты тестов', en: 'Test Results' },
  navLibrary: { uz: 'Kutubxona', ru: 'Библиотека', en: 'Library' },
  navVideos: { uz: 'Video darslar', ru: 'Видеоуроки', en: 'Video Lessons' },
  navLayers: { uz: 'O‘quv plakatlar', ru: 'Учебные плакаты', en: 'Study Visuals' },
  navChat: { uz: 'Sinf chati', ru: 'Чат класса', en: 'Class Chat' },
  navAudit: { uz: 'Boshqaruv va Audit', ru: 'Управление и Аудит', en: 'Governance & Audit' },
  navStudentCabinet: { uz: 'O‘quvchi kabineti', ru: 'Кабинет ученика', en: 'Student Portal' },
  navParentCabinet: { uz: 'Ota-ona kabineti', ru: 'Кабинет родителей', en: 'Parent Portal' },
  loginTitle: {
    uz: 'Maktab boshqaruv tizimiga kirish',
    ru: 'Вход в школьную систему',
    en: 'Sign in to Smart School',
  },
  loginSubtitle: {
    uz: 'Administrator, o‘qituvchi, o‘quvchi va ota-onalar uchun yagona himoyalangan kirish',
    ru: 'Единый защищённый вход для администрации, учителей, учеников и родителей',
    en: 'Unified secure portal for administrators, teachers, students, and parents',
  },
  emailLabel: { uz: 'Elektron pochta', ru: 'Электронная почта', en: 'Email address' },
  passwordLabel: { uz: 'Parol', ru: 'Пароль', en: 'Password' },
  loginBtn: { uz: 'Tizimga kirish', ru: 'Войти', en: 'Sign In' },
  markAllPresent: { uz: 'Hamma keldi', ru: 'Все присутствуют', en: 'Mark all present' },
  quickGrading: { uz: 'Tezkor baho kiritish', ru: 'Быстрое оценивание', en: 'Quick batch grading' },
  downloadCertificatePdf: {
    uz: 'PDF Guvohnoma',
    ru: 'Справка PDF',
    en: 'PDF Certificate',
  },
  importExcel: {
    uz: 'Excel / CSV import',
    ru: 'Импорт Excel / CSV',
    en: 'Import Excel / CSV',
  },
  exportExcel: {
    uz: 'Excel eksport',
    ru: 'Экспорт Excel',
    en: 'Export Excel',
  },
  curatorPanel: {
    uz: 'Sinf rahbari paneli',
    ru: 'Панель классного руководителя',
    en: 'Homeroom Curator Panel',
  },
  earlyWarningTitle: {
    uz: 'Xavf ostidagi o‘quvchilarni erta aniqlash (Gemini AI)',
    ru: 'Раннее выявление рисков успеваемости (Gemini AI)',
    en: 'Early-Warning Student Risk Analysis (Gemini AI)',
  },
  weeklyParentReportTitle: {
    uz: 'Haftalik ota-ona hisoboti (Gemini AI)',
    ru: 'Еженедельный отчёт для родителей (Gemini AI)',
    en: 'Weekly Parent Report (Gemini AI)',
  },
  zamenaTitle: {
    uz: 'Dars almashtirish (Zamena)',
    ru: 'Замена уроков',
    en: 'Lesson Substitutions',
  },
  ktpTitle: {
    uz: 'Mavzu-kalendar reja (KTP)',
    ru: 'Календарно-тематический план (КТП)',
    en: 'Curriculum Calendar Plan',
  },
  parentMessagesTitle: {
    uz: 'Ota-ona va o‘qituvchi xabarlari',
    ru: 'Сообщения родителей и учителей',
    en: 'Parent-Teacher Messages',
  },
  examCalendarTitle: {
    uz: 'Imtihon kalendari va eslatmalar',
    ru: 'Календарь экзаменов и напоминания',
    en: 'Exam Calendar & Reminders',
  },
  achievementsTitle: {
    uz: 'Yutuqlar portfoliosi',
    ru: 'Портфолио достижений',
    en: 'Achievements Portfolio',
  },
  enableNotifications: {
    uz: 'Brauzer bildirishnomalarini yoqish',
    ru: 'Включить push-уведомления',
    en: 'Enable browser notifications',
  },
};

export function t(key: keyof typeof DICTIONARY | string, lang: LangCode, fallback?: string): string {
  const entry = DICTIONARY[key];
  if (entry) return entry[lang] || entry.uz;
  return fallback || key;
}
