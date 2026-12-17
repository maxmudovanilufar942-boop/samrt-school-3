import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  Layers,
  Lock,
  Mail,
  Moon,
  Send,
  ShieldCheck,
  Sun,
  Users,
} from 'lucide-react';
import { signInWithGoogle } from '../lib/firebase';
import { Classroom, Student, TeacherProfile, UserAccount } from '../types';
import { LANG_LABELS, LangCode, t } from '../utils/i18n';

export interface LoginResult {
  user: UserAccount;
  token: string | null;
  offlineFallback?: boolean;
  isFirebase?: boolean;
}

interface LoginViewProps {
  users: UserAccount[];
  classrooms: Classroom[];
  students: Student[];
  teachers: TeacherProfile[];
  lang: LangCode;
  darkMode: boolean;
  onChangeLang: (lang: LangCode) => void;
  onToggleDarkMode: () => void;
  onLoginSuccess: (result: LoginResult) => void;
}

const ROLE_LABELS: Record<UserAccount['role'], string> = {
  admin: 'Administrator',
  teacher: 'O‘qituvchi',
  student: 'O‘quvchi',
  parent: 'Ota-ona',
};

const DEMO_PASSWORDS: Record<string, string> = {
  'admin@sinfreja.uz': 'admin123',
  'olimjon@sinfreja.uz': 'teacher123',
  'azizbek@sinfreja.uz': 'student123',
  'madina@sinfreja.uz': 'student123',
  'jasur@sinfreja.uz': 'student123',
  'sardor@sinfreja.uz': 'student123',
  'kamron@sinfreja.uz': 'student123',
  'otaona@sinfreja.uz': 'parent123',
};

const WEBSITE_FEATURES = [
  {
    title: 'Elektron davomat jurnali',
    description:
      'Har bir dars kuni uchun keldi, kechikdi, sababli va kelmadi holatlarini bir bosishda qayd eting.',
    Icon: CalendarCheck,
    accent: 'text-blue-700 bg-blue-50 border-blue-100',
  },
  {
    title: 'BSB, CHSB va FB baholash',
    description:
      'Kunlik formativ (FB), bob (BSB) va choraklik (CHSB) baholar asosida o‘zlashtirish foizini avtomatik hisoblang.',
    Icon: Award,
    accent: 'text-emerald-700 bg-emerald-50 border-emerald-100',
  },
  {
    title: 'Dars jadvali va uy vazifalari',
    description:
      'Haftalik dars jadvali, dars mavzulari, darslik sahifalari va uy vazifasi topshirilishini nazorat qiling.',
    Icon: CalendarDays,
    accent: 'text-indigo-700 bg-indigo-50 border-indigo-100',
  },
  {
    title: 'Mahorat testlari va javoblar',
    description:
      'Fanlar kesimida tezkor testlar yarating, o‘quvchilar natijalarini avtomatik tekshiring va izohli tahlil oling.',
    Icon: ClipboardCheck,
    accent: 'text-violet-700 bg-violet-50 border-violet-100',
  },
  {
    title: 'Ota-ona va Telegram hisobotlari',
    description:
      'Ota-onalar shaxsiy kabinet va Telegram guruhlariga yuboriladigan kunlik hisobotlar orqali xabardor bo‘ladi.',
    Icon: Send,
    accent: 'text-sky-700 bg-sky-50 border-sky-100',
  },
  {
    title: 'Ko‘rgazmali o‘quv qatlamlari',
    description:
      'Darslarni tushuntirish uchun qatlamli sxemalar va ko‘rgazmali grafik materiallarni bir joyda saqlang.',
    Icon: Layers,
    accent: 'text-amber-700 bg-amber-50 border-amber-100',
  },
];

const WEBSITE_ROLES = [
  {
    role: 'Administrator',
    summary: 'Butun maktab tizimi, sinflar, fanlar va hisob rollarini markazlashgan boshqaruv.',
    points: [
      'Yangi sinflar va xona raqamlarini yaratish',
      'O‘qituvchi va o‘quvchi akkauntlarini boshqarish',
      'Oylik testlar va Telegram hisobotlarini sozlash',
    ],
  },
  {
    role: 'O‘qituvchi',
    summary: 'Faqat o‘ziga biriktirilgan sinf va fanlar bo‘yicha jurnal va dars materiallari.',
    points: [
      'Kunlik davomat va FB / BSB / CHSB baholar kiritish',
      'Uy vazifalari va mahorat testlarini tayinlash',
      'Sinf bo‘yicha tahliliy hisobotlarni yuklab olish',
    ],
  },
  {
    role: 'O‘quvchi',
    summary: 'Shaxsiy kabinetda jadval, uy vazifalari, baholar, testlar va sinfdoshlar chati.',
    points: [
      'Bugungi dars jadvali va uy vazifalarini ko‘rish',
      'Onlayn mahorat testlarini yechish va javob tahlili',
      'Sinfdoshlar bilan xavfsiz sinf chatida muloqot',
    ],
  },
  {
    role: 'Ota-ona',
    summary: 'Farzandining davomati, baholari va haftalik o‘zlashtirish ko‘rsatkichlari nazorati.',
    points: [
      'Davomat va baholar bo‘yicha tezkor bildirishnomalar',
      'Choraklik natijalar va fanlar kesimidagi tahlil',
      'Test natijalari va o‘qituvchi izohlarini kuzatish',
    ],
  },
];

const FAQ_ITEMS = [
  {
    q: 'Smart School saytidan kimlar foydalana oladi?',
    a: 'Saytdan maktab ma’muriyati (administrator), fan o‘qituvchilari, o‘quvchilar va ota-onalar o‘zlariga ajratilgan alohida kabinet orqali foydalanishi mumkin.',
  },
  {
    q: 'Baholash tizimi qanday ishlaydi?',
    a: 'Tizim kunlik formativ baho (FB), bob bo‘yicha summativ baho (BSB) va choraklik summativ baho (CHSB) mezonlari asosida o‘quvchining o‘zlashtirish foizini avtomatik hisoblaydi.',
  },
  {
    q: 'Ota-onalar farzandining natijalarini qanday kuzatadi?',
    a: 'Ota-onalar shaxsiy kabinet va Telegram hisobotlari orqali farzandining kunlik davomati, dars jadvali va baholarini real vaqtda kuzatib borishi mumkin.',
  },
  {
    q: 'Sayt telefon va kompyuterda ishlaydimi?',
    a: 'Ha, Smart School veb-sayti barcha zamonaviy brauzerlarda hamda mobil telefon, planshet va kompyuter ekranlarida to‘liq moslashuvchan ishlaydi.',
  },
];

export function LoginView({
  users,
  classrooms,
  students,
  teachers,
  lang,
  darkMode,
  onChangeLang,
  onToggleDarkMode,
  onLoginSuccess,
}: LoginViewProps) {
  const [demoLoginEnabled, setDemoLoginEnabled] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { demoLoginEnabled?: boolean } | null) => {
        if (!active || !data) return;
        setDemoLoginEnabled(Boolean(data.demoLoginEnabled));
      })
      .catch(() => {
        if (active) setDemoLoginEnabled(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const currentUrl = window.location.origin + window.location.pathname;
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!(canonical instanceof HTMLLinkElement)) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    (canonical as HTMLLinkElement).href = currentUrl;
    const ogUrl = document.getElementById('og-url-meta');
    if (ogUrl instanceof HTMLMetaElement) {
      ogUrl.content = currentUrl;
    }
  }, []);

  const teacherUsers = users.filter((u) => u.role === 'teacher' && u.isActive);
  const studentUsers = users.filter((u) => u.role === 'student' && u.isActive);
  const [selectedTeacherId, setSelectedTeacherId] = useState(
    () =>
      teacherUsers.find((u) => u.email === 'olimjon@sinfreja.uz')?.id ??
      teacherUsers[0]?.id ??
      ''
  );
  const [selectedStudentUserId, setSelectedStudentUserId] = useState(
    () =>
      studentUsers.find((u) => u.email === 'azizbek@sinfreja.uz')?.id ??
      studentUsers[0]?.id ??
      ''
  );

  const activeStudentsCount = students.filter((s) => s.status !== 'archived').length;

  const selectedTeacherUser =
    teacherUsers.find((u) => u.id === selectedTeacherId) ?? teacherUsers[0];
  const selectedStudentUser =
    studentUsers.find((u) => u.id === selectedStudentUserId) ?? studentUsers[0];

  const quickAccounts = [
    users.find((u) => u.role === 'admin'),
    selectedTeacherUser,
    selectedStudentUser,
    users.find((u) => u.role === 'parent'),
  ].filter((u): u is UserAccount => Boolean(u));

  const authenticateWithServer = async (loginEmail: string, loginPassword: string) => {
    setError('');
    setIsSubmitting(true);
    const cleanEmail = loginEmail.trim().toLowerCase();

    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 20000);
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password: loginPassword }),
        signal: controller.signal,
      });
      window.clearTimeout(timer);

      if (res.ok) {
        const data = (await res.json()) as { token: string; user: UserAccount };
        onLoginSuccess({ user: data.user, token: data.token, offlineFallback: false });
        return;
      }

      const errBody = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.status === 429) {
        setError(
          errBody.error || 'Juda ko‘p muvaffaqiyatsiz urinish. Iltimos, birozdan so‘ng qayta urining.'
        );
      } else if (res.status === 403) {
        setError(errBody.error || 'Ushbu foydalanuvchi akkaunti faol emas.');
      } else {
        setError(errBody.error || 'Elektron pochta yoki parol noto‘g‘ri.');
      }
    } catch {
      setError('Server bilan aloqa o‘rnatilmadi. Internet yoki server holatini tekshiring.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await authenticateWithServer(email, password);
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setIsSubmitting(true);
    try {
      const cred = await signInWithGoogle();
      const idToken = await cred.user.getIdToken();
      const res = await fetch('/api/auth/firebase-session', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        setError(errBody.error || 'Google orqali kirishda xatolik yuz berdi.');
        return;
      }
      const data = (await res.json()) as { user: UserAccount };
      onLoginSuccess({
        user: data.user,
        token: idToken,
        offlineFallback: false,
        isFirebase: true,
      });
    } catch (err: unknown) {
      const code = typeof err === 'object' && err && 'code' in err ? String((err as { code?: unknown }).code) : '';
      if (code === 'auth/popup-closed-by-user') {
        setError('Google kirish oynasi yopildi.');
      } else {
        setError('Google orqali kirishda xatolik yuz berdi. Qayta urinib ko‘ring.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickLogin = async (user: UserAccount) => {
    if (!demoLoginEnabled) return;
    if (!user.isActive) {
      setError('Ushbu foydalanuvchi akkaunti faol emas.');
      return;
    }
    const demoPass =
      DEMO_PASSWORDS[user.email.toLowerCase()] ??
      (user.role === 'student' ? 'student123' : 'teacher123');
    setEmail(user.email);
    setPassword(demoPass);
    await authenticateWithServer(user.email, demoPass);
  };

  const scrollToLogin = () => {
    document.getElementById('kirish')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.setTimeout(() => {
      document.getElementById('login-email-input')?.focus();
    }, 300);
  };

  return (
    <div className={`min-h-screen ${darkMode ? 'bg-black text-slate-100' : 'bg-slate-50 text-slate-900'} flex flex-col`}>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm px-6 py-3.5">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-6">
          <a href="#kirish" className="flex items-center gap-3 shrink-0">
            <img
              src="/assets/aistudio/download_33c849a7.webp"
              alt="Smart School logotipi"
              width={55}
              height={44}
              className="h-11 w-auto rounded-lg bg-[#28192E] object-contain shadow-sm ring-1 ring-slate-200"
            />
            <div className="flex flex-col">
              <span className="text-lg font-bold leading-tight tracking-tight text-slate-900 whitespace-nowrap">
                Smart School
              </span>
              <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap">
                Maktab boshqaruv tizimi
              </span>
            </div>
          </a>

          <nav aria-label="Asosiy sayt bo‘limlari" className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#imkoniyatlar" className="hover:text-slate-900 transition-colors whitespace-nowrap">
              Imkoniyatlar
            </a>
            <a href="#rollar" className="hover:text-slate-900 transition-colors whitespace-nowrap">
              Kimlar uchun
            </a>
            <a href="#savol-javob" className="hover:text-slate-900 transition-colors whitespace-nowrap">
              Savol-javob
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-semibold">
              {(['uz', 'ru', 'en'] as LangCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => onChangeLang(code)}
                  className={`rounded-md px-2 py-1 transition-colors ${
                    lang === code
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {LANG_LABELS[code]}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-label={darkMode ? t('lightMode', lang) : t('darkMode', lang)}
              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              {darkMode ? <Sun className="h-4 w-4 text-amber-500" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={scrollToLogin}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#28192E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3a2542] transition-colors whitespace-nowrap"
            >
              {t('loginBtn', lang)}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1200px] flex-1 px-6 py-10 space-y-16">
        <section
          id="kirish"
          aria-labelledby="hero-heading"
          className="grid w-full grid-cols-1 items-stretch gap-8 lg:grid-cols-12"
        >
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-8 lg:col-span-7">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-700">
                <span>Smart School · Yagona o‘quv boshqaruv sayti</span>
              </div>
              <h1
                id="hero-heading"
                className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl"
              >
                Sinflar, davomat va baholar jurnalini yagona tizimda boshqaring
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-slate-600">
                Administratorlar sinflar va o‘qituvchilarni biriktiradi, o‘qituvchilar faqat
                o‘zlariga tegishli sinf va fanlar bo‘yicha davomat hamda baholarni kiritadi,
                o‘quvchi va ota-onalar esa faqat o‘z natijalarini shaxsiy kabinetda kuzatib boradi.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="#imkoniyatlar"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  Sayt imkoniyatlari
                </a>
                <a
                  href="#rollar"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  Kabinet rollari
                </a>
              </div>
            </div>

            <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Sinflar</span>
                  <BookOpen className="h-3.5 w-3.5 text-blue-700" />
                </div>
                <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                  {classrooms.length}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Faol o‘quvchilar</span>
                  <Users className="h-3.5 w-3.5 text-emerald-700" />
                </div>
                <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                  {activeStudentsCount}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>O‘qituvchilar</span>
                  <GraduationCap className="h-3.5 w-3.5 text-blue-700" />
                </div>
                <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                  {teachers.length}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Hisob rollari</span>
                  <ShieldCheck className="h-3.5 w-3.5 text-slate-600" />
                </div>
                <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                  4
                </div>
              </div>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-3 border-t border-slate-100 pt-6 text-xs text-slate-600 sm:grid-cols-3">
              <div className="flex items-start gap-2">
                <CalendarCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
                <span>Har bir sana va o‘quvchi uchun takrorlanmas davomat qaydi</span>
              </div>
              <div className="flex items-start gap-2">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
                <span>Har bir rol faqat o‘ziga ruxsat etilgan ma’lumotlarga kira oladi</span>
              </div>
              <div className="flex items-start gap-2">
                <Award className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
                <span>Arxivlangan o‘quvchilar tarixiy hisobotlarda to‘liq saqlanadi</span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-8 lg:col-span-5">
            <div className="mb-6">
              <h2 className="text-xl font-semibold text-slate-900">{t('loginTitle', lang)}</h2>
              <p className="mt-1 text-xs text-slate-500">
                {t('loginSubtitle', lang)}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="login-email-input"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Elektron pochta
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="login-email-input"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@sinfreja.uz"
                    className="w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password-input"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Parol
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="login-password-input"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60 transition-colors"
              >
                {isSubmitting ? 'Tekshirilmoqda...' : 'Kirish'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="mt-4">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleGoogleSignIn}
                className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition-colors"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                <span>Google orqali kirish</span>
              </button>
            </div>

            {demoLoginEnabled && (
              <div className="mt-6 border-t border-slate-200 pt-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-500">
                    Tezkor kirish (demo rejimi)
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {teacherUsers.length > 1 && (
                      <select
                        value={selectedTeacherUser?.id ?? ''}
                        onChange={(e) => setSelectedTeacherId(e.target.value)}
                        aria-label="O‘qituvchini tanlash"
                        className="max-w-[140px] rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
                      >
                        {teacherUsers.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.fullName}
                          </option>
                        ))}
                      </select>
                    )}
                    {studentUsers.length > 1 && (
                      <select
                        value={selectedStudentUser?.id ?? ''}
                        onChange={(e) => setSelectedStudentUserId(e.target.value)}
                        aria-label="O‘quvchini tanlash"
                        className="max-w-[140px] rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
                      >
                        {studentUsers.map((s) => {
                          const stu = students.find((st) => st.id === s.linkedStudentId);
                          const clsName = stu
                            ? classrooms.find((c) => c.id === stu.classroomId)?.name
                            : undefined;
                          return (
                            <option key={s.id} value={s.id}>
                              {clsName ? `${s.fullName} (${clsName})` : s.fullName}
                            </option>
                          );
                        })}
                      </select>
                    )}
                  </div>
                </div>
                <div className="space-y-2">
                  {quickAccounts.map((acc) => (
                    <button
                      key={acc.id}
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => handleQuickLogin(acc)}
                      className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-left transition-colors hover:border-blue-300 hover:bg-blue-50/40 disabled:opacity-60"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-slate-900">
                          {ROLE_LABELS[acc.role]} · {acc.fullName}
                        </div>
                        <div className="truncate font-mono text-[11px] text-slate-500">
                          {acc.email}
                        </div>
                      </div>
                      <span className="ml-2 shrink-0 text-xs font-medium text-blue-700">
                        Kirish
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        <section id="imkoniyatlar" aria-labelledby="features-heading" className="scroll-mt-24 space-y-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
                Asosiy imkoniyatlar
              </p>
              <h2 id="features-heading" className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
                Smart School ekotizimining barcha vositalari
              </h2>
            </div>
            <p className="max-w-md text-xs leading-relaxed text-slate-600">
              Maktabning kundalik o‘quv jarayonini tez, shaffof va qog‘ozsiz boshqarish uchun barcha bo‘limlar bir joyga jamlangan.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {WEBSITE_FEATURES.map(({ title, description, Icon, accent }) => (
              <article
                key={title}
                className="rounded-xl border border-slate-200 bg-white p-6 transition-shadow hover:shadow-sm"
              >
                <div className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border ${accent}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-slate-900">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{description}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="rollar" aria-labelledby="roles-heading" className="scroll-mt-24 space-y-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
                Foydalanuvchi kabinetlari
              </p>
              <h2 id="roles-heading" className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
                Har bir ishtirokchi uchun qulay shaxsiy muhit
              </h2>
            </div>
            <button
              type="button"
              onClick={scrollToLogin}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap"
            >
              Kabinetga kirish
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
            {WEBSITE_ROLES.map((item) => (
              <article
                key={item.role}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-semibold text-slate-900">{item.role}</h3>
                    <BarChart3 className="h-4 w-4 text-slate-400" />
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.summary}</p>
                  <ul className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-700">
                    {item.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="savol-javob" aria-labelledby="faq-heading" className="scroll-mt-24 space-y-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
              Ko‘p beriladigan savollar
            </p>
            <h2 id="faq-heading" className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              Platforma haqida qisqacha ma’lumot
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {FAQ_ITEMS.map((faq) => (
              <article
                key={faq.q}
                className="rounded-xl border border-slate-200 bg-white p-6 space-y-2"
              >
                <h3 className="text-sm font-semibold text-slate-900">{faq.q}</h3>
                <p className="text-xs leading-relaxed text-slate-600">{faq.a}</p>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white px-6 py-8">
        <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/download_33c849a7.webp"
              alt="Smart School logotipi"
              width={45}
              height={36}
              className="h-9 w-auto rounded-lg bg-[#28192E] object-contain ring-1 ring-slate-200"
            />
            <div>
              <div className="text-sm font-bold text-slate-900">Smart School</div>
              <div className="text-xs text-slate-500">
                Maktab sinflari, elektron davomat va baholar boshqaruvi
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs text-slate-600">
            <a href="#imkoniyatlar" className="hover:text-slate-900">
              Imkoniyatlar
            </a>
            <a href="#rollar" className="hover:text-slate-900">
              Kabinetlar
            </a>
            <a href="#savol-javob" className="hover:text-slate-900">
              Savol-javob
            </a>
            <a href="/sitemap.xml" className="hover:text-slate-900">
              Sitemap
            </a>
            <span className="text-slate-400">© {new Date().getFullYear()} Smart School</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
