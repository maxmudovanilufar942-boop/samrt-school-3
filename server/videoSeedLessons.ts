import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import PDFDocument from 'pdfkit';
import type { VideoChapterMark, VideoLesson } from '../src/types.ts';

interface SlideSpec {
  kicker: string;
  heading: string;
  bodyLines: string[];
  highlightTitle?: string;
  highlightLines?: string[];
}

interface VideoBlueprint {
  id: string;
  storedFileName: string;
  originalFileName: string;
  title: string;
  subject: string;
  gradeLevel: string;
  teacherName: string;
  uploadedByUserId: string;
  uploadedByName: string;
  uploadedByRole: 'admin' | 'teacher';
  accentHex: string;
  description: string;
  keyTakeaways: string[];
  practicePrompt: string;
  chapters: VideoChapterMark[];
  slides: SlideSpec[];
  viewCount: number;
}

const SECONDS_PER_SLIDE = 10;
const FONT_REGULAR = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';
const FONT_BOLD = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';
const FONT_MONO = '/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf';

export const VIDEO_BLUEPRINTS: VideoBlueprint[] = [
  {
    id: 'vid-math-quadratic',
    storedFileName: 'kvadrat-tenglamalar-diskriminant.mp4',
    originalFileName: 'Kvadrat_tenglamalar_va_Diskriminant_8-sinf.mp4',
    title: 'Kvadrat tenglamalar va Diskriminant usuli',
    subject: 'Matematika',
    gradeLevel: '8-sinf',
    teacherName: 'Olimjon Karimov',
    uploadedByUserId: 'usr-tch-1',
    uploadedByName: 'Olimjon Karimov',
    uploadedByRole: 'teacher',
    accentHex: '#1d4ed8',
    description:
      'To‘liq dars: ax² + bx + c = 0 ko‘rinishidagi to‘liq va chala kvadrat tenglamalarni diskriminant, Viyet teoremasi va koeffitsiyentlar xossasi (a+b+c=0) orqali xatosiz yechish, keng tarqalgan ishora xatolarini oldini olish.',
    keyTakeaways: [
      'Umumiy ko‘rinish: ax² + bx + c = 0 (bu yerda a ≠ 0 shart; a=1 bo‘lsa keltirilgan deyiladi).',
      'Diskriminant formulasi: D = b² - 4ac. D > 0 da 2 ta ildiz, D = 0 da 1 ta ildiz, D < 0 da haqiqiy ildiz yo‘q.',
      'Chala kvadrat tenglamalar (b = 0 yoki c = 0) diskriminantsiz, ildiz chiqarish yoki x ni qavsdan tashqariga chiqarish bilan yechiladi.',
      'Viyet teoremasi (x² + px + q = 0): x₁ + x₂ = -p va x₁ · x₂ = q.',
      'Tezkor qoida: agar a + b + c = 0 bo‘lsa x₁ = 1, x₂ = c/a; agar a - b + c = 0 bo‘lsa x₁ = -1, x₂ = -c/a.',
    ],
    practicePrompt:
      '1) 3x² - 11x + 6 = 0 tenglamani diskriminant usuli bilan yeching. 2) 5x² - 7x + 2 = 0 tenglamani a+b+c=0 tezkor qoidasi bilan tekshiring.',
    chapters: [
      { timeSeconds: 0, label: 'Kvadrat tenglama ta’rifi va turlari' },
      { timeSeconds: 10, label: 'Diskriminant formulasi va 3 holat' },
      { timeSeconds: 20, label: '1-misol: To‘liq kvadrat tenglama' },
      { timeSeconds: 30, label: '2-misol: Chala tenglamalar va D=0' },
      { timeSeconds: 40, label: 'Viyet teoremasi va koeffitsiyent qoidasi' },
      { timeSeconds: 50, label: 'Xatolar tahlili va uyga topshiriq' },
    ],
    slides: [
      {
        kicker: '1-QISM · MATEMATIKA · 8-SINF',
        heading: 'Kvadrat tenglama ta’rifi va koeffitsiyentlar',
        bodyLines: [
          'ax² + bx + c = 0 ko‘rinishidagi tenglama kvadrat tenglama deyiladi (bunda a ≠ 0).',
          'a — bosh koeffitsiyent, b — ikkinchi koeffitsiyent, c — ozod had deb ataladi.',
        ],
        highlightTitle: 'TO‘LIQ VA CHALA TENGLAMALAR',
        highlightLines: [
          'To‘liq: 2x² - 5x + 3 = 0     (a = 2,  b = -5,  c = 3)',
          'Chala:  x² - 16 = 0         (b = 0  ⇒  x = ±4)',
          'Chala:  3x² - 12x = 0       (c = 0  ⇒  3x(x - 4) = 0  ⇒  x₁ = 0, x₂ = 4)',
        ],
      },
      {
        kicker: '2-QISM · ASOSIY FORMULA',
        heading: 'Diskriminant va ildizlar soni',
        bodyLines: [
          'Tenglamaning nechta haqiqiy ildizi borligini D = b² - 4ac qiymati hal qiladi:',
        ],
        highlightTitle: '3 TA ASOSIY HOLAT',
        highlightLines: [
          '1) D > 0  ⇒  2 ta har xil ildiz:  x₁,₂ = (-b ± √D) / (2a)',
          '2) D = 0  ⇒  1 ta ildiz (takroriy): x = -b / (2a)',
          '3) D < 0  ⇒  Haqiqiy ildizlar mavjud emas (yechim bo‘sh to‘plam ∅)',
        ],
      },
      {
        kicker: '3-QISM · QADAM-BAQADAM MISOL',
        heading: '1-namuna: 2x² - 7x + 3 = 0 tenglamani yechamiz',
        bodyLines: [
          'Avval koeffitsiyentlarni ishoralari bilan ajratib olamiz: a = 2, b = -7, c = 3.',
        ],
        highlightTitle: 'YECHIM BOSQICHLARI',
        highlightLines: [
          '1-qadam: D = (-7)² - 4 · 2 · 3 = 49 - 24 = 25   (√D = 5)',
          '2-qadam: x₁ = (7 - 5) / (2 · 2) = 2 / 4 = 0.5',
          '3-qadam: x₂ = (7 + 5) / (2 · 2) = 12 / 4 = 3   ⇒   Javob: {0.5; 3}',
        ],
      },
      {
        kicker: '4-QISM · MAXSUS HOLATLAR',
        heading: '2-namuna: D = 0 va D < 0 holatlari',
        bodyLines: [
          'Agar D = 0 chiqsa, tenglama to‘liq kvadratga yig‘iladi; D < 0 da esa parabolaning uchi OX o‘qini kesmaydi.',
        ],
        highlightTitle: 'SOLISHTIRMA MISOLLAR',
        highlightLines: [
          'x² - 6x + 9 = 0   ⇒   D = 36 - 36 = 0   ⇒   (x - 3)² = 0   ⇒   x = 3',
          'x² + 2x + 5 = 0   ⇒   D = 4 - 20 = -16 < 0   ⇒   Haqiqiy ildiz yo‘q',
        ],
      },
      {
        kicker: '5-QISM · TEZKOR USULLAR',
        heading: 'Viyet teoremasi va koeffitsiyentlar xossasi',
        bodyLines: [
          'Keltirilgan x² + px + q = 0 tenglamada hamda a+b+c=0 holatida diskriminantsiz javob topish mumkin:',
        ],
        highlightTitle: 'OLTIN QOIDALAR',
        highlightLines: [
          'Viyet: x₁ + x₂ = -p,   x₁ · x₂ = q   (Misol: x² - 5x + 6 = 0 ⇒ 2 va 3)',
          'Agar a + b + c = 0  ⇒  x₁ = 1,   x₂ = c / a   (5x² - 7x + 2 = 0 ⇒ 1 va 0.4)',
          'Agar a - b + c = 0  ⇒  x₁ = -1,  x₂ = -c / a',
        ],
      },
      {
        kicker: '6-QISM · XATOLAR VA TOPSHIRIQ',
        heading: 'Ko‘p uchraydigan xatolar va mustaqil ish',
        bodyLines: [
          'Nazorat ishida eng ko‘p uchraydigan 2 ta xatodan ehtiyot bo‘ling:',
        ],
        highlightTitle: 'ESLATMA VA VAZIFA',
        highlightLines: [
          '✗ Xato: b = -7 bo‘lganda (-7)² ni -49 deb olish.  ✓ To‘g‘ri: (-7)² = +49!',
          '✗ Xato: -b o‘rniga b ni olish va maxrajda 2 ni unutib a ga bo‘lish (2a kerak!).',
          'Uyga vazifa: 3x² - 11x + 6 = 0 va 5x² - 7x + 2 = 0 tenglamalarni yeching.',
        ],
      },
    ],
    viewCount: 48,
  },
  {
    id: 'vid-phys-ohm',
    storedFileName: 'fizika-om-qonuni-elektr.mp4',
    originalFileName: 'Fizika_Om_qonuni_va_Elektr_zanjirlari_8-sinf.mp4',
    title: 'Om qonuni va elektr zanjirlarini hisoblash',
    subject: 'Fizika',
    gradeLevel: '8-sinf',
    teacherName: 'Malika Raximova',
    uploadedByUserId: 'usr-tch-2',
    uploadedByName: 'Malika Raximova',
    uploadedByRole: 'teacher',
    accentHex: '#0369a1',
    description:
      'To‘liq dars: Elektr tok kuchi (I), kuchlanish (U), qarshilik (R) va solishtirma qarshilik (ρ), zanjirning bir qismi uchun Om qonuni, rezistorlarni ketma-ket, parallel va aralash ulashda hisob-kitoblar.',
    keyTakeaways: [
      'Tok kuchi I = q / t [Amper]; kuchlanish U = A / q [Volt]; qarshilik R = ρ · l / S [Om].',
      'Zanjirning bir qismi uchun Om qonuni: I = U / R (yoki U = I · R, R = U / I).',
      'Ketma-ket ulash: I = I₁ = I₂, kuchlanish qo‘shiladi (U = U₁ + U₂), umumiy qarshilik R = R₁ + R₂.',
      'Parallel ulash: U = U₁ = U₂, toklar qo‘shiladi (I = I₁ + I₂), umumiy qarshilik R = (R₁·R₂)/(R₁+R₂).',
      'Elektr quvvati P = U · I = I² · R = U² / R [Vatt], Joul-Lens qonuni: Q = I² · R · t.',
    ],
    practicePrompt:
      '1) Qarshiliklari 8 Om va 24 Om bo‘lgan ikki rezistor 12 V ga parallel ulandi: umumiy R va I ni toping. 2) Ularni ketma-ket ulasak tok kuchi qanday o‘zgaradi?',
    chapters: [
      { timeSeconds: 0, label: 'Asosiy kattaliklar va birliklar' },
      { timeSeconds: 10, label: 'Om qonuni va qarshilik formulasi' },
      { timeSeconds: 20, label: 'Ketma-ket ulash qoidalari' },
      { timeSeconds: 30, label: 'Parallel ulash va teng qarshiliklar' },
      { timeSeconds: 40, label: 'Aralash zanjir masalasi yechimi' },
      { timeSeconds: 50, label: 'Quvvat, xatolar va amaliy topshiriq' },
    ],
    slides: [
      {
        kicker: '1-QISM · FIZIKA · 8-SINF',
        heading: 'Elektr toki va asosiy fizik kattaliklar',
        bodyLines: [
          'Elektr zaryadlarining elektr maydon ta’siridagi tartibli (yo‘nalgan) harakati elektr toki deyiladi.',
          'Ampermetr zanjirga ketma-ket, voltmetr esa o‘lchanayotgan qismga parallel ulanadi.',
        ],
        highlightTitle: 'XALQARO BIRLIKLAR TIZIMI (SI)',
        highlightLines: [
          'I = q / t   — Tok kuchi [Amper, A]        U = A / q   — Kuchlanish [Volt, V]',
          'R = ρ · l / S — Qarshilik [Om, Ω]         1 kΩ = 1000 Ω,   1 mA = 0.001 A',
        ],
      },
      {
        kicker: '2-QISM · ASOSIY QONUN',
        heading: 'Zanjirning bir qismi uchun Om qonuni',
        bodyLines: [
          'O‘tkazgichdagi tok kuchi uning uchlaridagi kuchlanishga to‘g‘ri, o‘tkazgich qarshiligiga teskari proporsionaldir.',
          'Eslab qoling: R o‘tkazgichning o‘ziga (material, uzunlik, kesim) bog‘liq, I va U ga bog‘liq emas!',
        ],
        highlightTitle: 'OM QONUNI FORMULALARI',
        highlightLines: [
          'I = U / R   ⇒  Tok kuchini topish',
          'U = I · R   ⇒  Kuchlanish pasayishini topish',
          'R = U / I   ⇒  Qarshilikni tajribada aniqlash',
        ],
      },
      {
        kicker: '3-QISM · KETMA-KET ULASH',
        heading: 'Ketma-ket ulangan zanjir xossalari',
        bodyLines: [
          'Ketma-ket ulashda tok o‘tishi uchun faqat bitta yo‘l bo‘ladi, shuning uchun barcha qismlarda tok bir xil:',
        ],
        highlightTitle: 'ASOSIY TENGLIKLAR',
        highlightLines: [
          'Tok kuchi:      I = I₁ = I₂ = ... = Iₙ',
          'Kuchlanish:     U = U₁ + U₂ + ... + Uₙ',
          'Qarshilik:      R_um = R₁ + R₂ + ... + Rₙ  (har doim eng kattasidan ham katta!)',
        ],
      },
      {
        kicker: '4-QISM · PARALLEL ULASH',
        heading: 'Parallel ulangan zanjir xossalari',
        bodyLines: [
          'Parallel ulashda barcha tarmoqlar bir xil ikki tugun orasiga ulanadi, demak kuchlanishlar teng:',
        ],
        highlightTitle: 'TEZKOR FORMULALAR',
        highlightLines: [
          'Kuchlanish: U = U₁ = U₂       Tok kuchi: I = I₁ + I₂',
          '2 ta rezistor: R_um = (R₁ · R₂) / (R₁ + R₂)  (masalan, 6 va 12 Ω ⇒ 4 Ω)',
          'n ta teng rezistor: R_um = R / n  (masalan, 3 ta 12 Ω parallel ⇒ 4 Ω)',
        ],
      },
      {
        kicker: '5-QISM · ARALASH ZANJIR MISOLI',
        heading: 'Namuna: R₁ = 6 Ω, R₂ = 12 Ω parallel va R₃ = 2 Ω ketma-ket',
        bodyLines: [
          'Umumiy kuchlanish U = 18 V bo‘lsa, zanjirdagi tok kuchi va kuchlanishlarni hisoblaymiz:',
        ],
        highlightTitle: 'QADAM-BAQADAM YECHIM',
        highlightLines: [
          '1) Parallel qism: R₁₂ = (6 · 12) / (6 + 12) = 72 / 18 = 4 Ω',
          '2) Umumiy qarshilik: R_um = R₁₂ + R₃ = 4 + 2 = 6 Ω',
          '3) Umumiy tok: I = U / R_um = 18 / 6 = 3 A   ⇒   U₃ = 3·2 = 6 V,  U₁₂ = 12 V',
        ],
      },
      {
        kicker: '6-QISM · QUVVAT VA VAZIFA',
        heading: 'Elektr quvvati, issiqlik va uyga topshiriq',
        bodyLines: [
          'Zanjirda ajraladigan quvvat va issiqlik miqdorini ham Om qonuni orqali topamiz:',
        ],
        highlightTitle: 'FORMULALAR VA TOPSHIRIQ',
        highlightLines: [
          'Quvvat: P = U · I = I² · R = U² / R [Vt]     Issiqlik: Q = I² · R · t [J]',
          'Xato qilmang: 1/R = 1/R₁ + 1/R₂ ni topgach, oxirida kasrni ag‘darishni unutmang!',
          'Vazifa: 8 Ω va 24 Ω ni 12 V ga parallel va ketma-ket ulab taqqoslang.',
        ],
      },
    ],
    viewCount: 39,
  },
  {
    id: 'vid-eng-tenses',
    storedFileName: 'ingliz-tili-present-perfect-past-simple.mp4',
    originalFileName: 'English_Present_Perfect_vs_Past_Simple_8-9.mp4',
    title: 'Present Perfect vs Past Simple: Farq va Misollar',
    subject: 'Ingliz tili',
    gradeLevel: '8–9-sinflar',
    teacherName: 'Dilnoza Tursunova',
    uploadedByUserId: 'usr-admin',
    uploadedByName: 'Nilufar Maxmudova',
    uploadedByRole: 'admin',
    accentHex: '#4338ca',
    description:
      'To‘liq dars (o‘zbekcha izoh + inglizcha misollar): Past Simple va Present Perfect zamonlarining ma’no farqi, formulalari, signal so‘zlari, been/gone farqi hamda imtihon mashqlari.',
    keyTakeaways: [
      'Past Simple (V₂ / did): ish-harakat o‘tgan zamonda tugallangan va vaqti ANIQ (yesterday, in 2022, ago).',
      'Present Perfect (have/has + V₃): vaqti emas, HOZIRGI NATIJA yoki tajriba muhim (already, just, yet, ever, since, for).',
      'have been to = borib qaytgan; have gone to = ketgan va hali qaytmagan.',
      'since + boshlanish nuqtasi (since 2020, since Monday); for + davomiylik (for 3 years, for two hours).',
      'So‘roq va inkorda: Past Simple — Did + S + V₁?; Present Perfect — Have/Has + S + V₃?.',
    ],
    practicePrompt:
      'Gaplarni to‘g‘ri zamon bilan yozing: 1) I ___ (finish) my project two hours ago. 2) She ___ (never / see) snow before. 3) Where is Ali? — He ___ (go) to the library.',
    chapters: [
      { timeSeconds: 0, label: 'Asosiy ma’no va formula farqi' },
      { timeSeconds: 10, label: 'Signal so‘zlar (vaqt ko‘rsatkichlari)' },
      { timeSeconds: 20, label: 'Since vs For va Been vs Gone' },
      { timeSeconds: 30, label: 'Qiyosiy hayotiy misollar' },
      { timeSeconds: 40, label: 'Keng tarqalgan grammatik xatolar' },
      { timeSeconds: 50, label: 'Imtihon mashqlari va javoblari' },
    ],
    slides: [
      {
        kicker: '1-QISM · INGLIZ TILI · 8–9-SINF',
        heading: 'Asosiy farq: Tugallangan vaqt vs Hozirgi natija',
        bodyLines: [
          'Ikkala zamon ham o‘tgan ish-harakat haqida gapiradi, lekin diqqat markazi butunlay boshqa:',
        ],
        highlightTitle: 'FORMULA VA MA’NO',
        highlightLines: [
          'Past Simple:     S + V₂ (yoki did not + V₁)  →  Qachon bo‘ldi? (Vaqti aniq va yopiq)',
          'Present Perfect: S + have/has + V₃           →  Natijasi hozir bormi? (Vaqti muhim emas)',
          'Misol: "I broke my pen yesterday."  vs  "I have broken my pen — I cannot write now!"',
        ],
      },
      {
        kicker: '2-QISM · SIGNAL SO‘ZLAR',
        heading: 'Qaysi vaqt so‘zlari qaysi zamonni talab qiladi?',
        bodyLines: [
          'Gapdagi vaqt ko‘rsatkichiga qarab to‘g‘ri zamonni darhol aniqlashingiz mumkin:',
        ],
        highlightTitle: 'TAQQOSLASH JADVALI',
        highlightLines: [
          'Past Simple:     yesterday, last week/year, in 2019, 2 hours ago, when I was 7',
          'Present Perfect: just (hozirgina), already (allaqachon), yet (hali, ?/-), ever, never',
          'Diqqat: "today / this week" — agar kun/hafta hali tugamagan bo‘lsa Present Perfect!',
        ],
      },
      {
        kicker: '3-QISM · SINCE, FOR VA BEEN / GONE',
        heading: 'Ko‘p adashtiriladigan muhim iboralar',
        bodyLines: [
          'Testlarda eng ko‘p ball olib qo‘yadigan ikki juftlikni yodda tuting:',
        ],
        highlightTitle: 'MUHIM QOIDALAR',
        highlightLines: [
          'SINCE (dan beri + aniq nuqta): since 2021, since Monday, since I met you',
          'FOR (davomida + muddat):       for 5 years, for two weeks, for a long time',
          'been to (borib qaytgan) vs gone to (ketgan, hozir o‘sha yerda): "Ali has gone to school."',
        ],
      },
      {
        kicker: '4-QISM · HAYOTIY DIALOGLAR',
        heading: 'Suhbatda ikkala zamonni birga ishlatish',
        bodyLines: [
          'Odatda savol Present Perfect da beriladi (tajriba), tafsilot esa Past Simple da aytiladi:',
        ],
        highlightTitle: 'DIALOG NAMUNASI',
        highlightLines: [
          '— Have you ever visited Bukhara? (Hozirgacha bo‘lganmisiz — tajriba)',
          '— Yes, I have. I went there with my class last autumn. (Qachon? O‘tgan kuzda = Past Simple)',
          '— Did you like Poi Kalon? — Yes, it was amazing!',
        ],
      },
      {
        kicker: '5-QISM · XATOLAR TAHLILI',
        heading: 'O‘quvchilar yo‘l qo‘yadigan 3 ta asosiy xato',
        bodyLines: [
          'Insho va test yozishda quyidagi noto‘g‘ri birikmalardan saqlaning:',
        ],
        highlightTitle: 'XATO VA TO‘G‘RI SHAKL',
        highlightLines: [
          '✗ "I have seen him yesterday."     ✓ "I saw him yesterday." (yesterday = Past Simple)',
          '✗ "Did you finished your homework?" ✓ "Did you finish..." (did dan keyin V₁ keladi!)',
          '✗ "She has went home."              ✓ "She has gone home." (V₃ shakli = gone)',
        ],
      },
      {
        kicker: '6-QISM · AMALIY TEKSHIRUV',
        heading: 'Bilimingizni hoziroq tekshiring',
        bodyLines: [
          'Quyidagi 3 ta gapni mustaqil bajarib, pastdagi javoblar bilan solishtiring:',
        ],
        highlightTitle: 'MASHQ VA JAVOBLAR',
        highlightLines: [
          '1) Look! Someone ___ (leave) the door open.',
          '2) Alisher Navoi ___ (write) "Khamsa" in the 15th century.',
          '3) We ___ (know) each other since 5th grade.',
          'Javoblar: 1) has left (natija ko‘rinib turibdi)  2) wrote (XV asr)  3) have known (since)',
        ],
      },
    ],
    viewCount: 54,
  },
  {
    id: 'vid-inf-python',
    storedFileName: 'informatika-python-sikllar-tub-son.mp4',
    originalFileName: 'Informatika_Python_Sikllar_va_Tub_sonlar.mp4',
    title: 'Python: Sikllar (for/while) va Tub sonlar algoritmi',
    subject: 'Informatika',
    gradeLevel: '8–9-sinflar',
    teacherName: 'Olimjon Karimov',
    uploadedByUserId: 'usr-tch-1',
    uploadedByName: 'Olimjon Karimov',
    uploadedByRole: 'teacher',
    accentHex: '#059669',
    description:
      'To‘liq dars: Pythonda for va while sikllari, break/continue boshqaruvlari, sonning tubligini O(√n) tezlikda tekshirish va Eratosfen g‘alviri (Sieve) bilan minglab tub sonlarni bir soniyada topish.',
    keyTakeaways: [
      'for sikli range(start, stop, step) yoki ro‘yxat elementlari ustida aniq marta aylanadi.',
      'while sikli shart rost (True) bo‘lguncha ishlaydi; cheksiz sikl bo‘lmasligi uchun hisoblagich yangilanishi shart.',
      'break siklni darhol to‘xtatadi; continue esa joriy qadamni tashlab keyingisiga o‘tadi.',
      'n tubligini tekshirishda bo‘luvchilarni 2 dan √n gacha tekshirish O(n) dan O(√n) gacha tezlashtiradi.',
      'Ko‘p tub son kerak bo‘lganda Eratosfen g‘alviri algoritmi eng samarali usul hisoblanadi.',
    ],
    practicePrompt:
      '1) 1 dan 1000 gacha bo‘lgan barcha tub sonlar soni va yig‘indisini topuvchi Python dastur yozing. 2) Juft sonlarni 2 dan tashqari birdaniga o‘tkazib yuborish bilan tezlashtiring.',
    chapters: [
      { timeSeconds: 0, label: 'for va range() ishlash prinsipi' },
      { timeSeconds: 10, label: 'while, break va continue operatorlari' },
      { timeSeconds: 20, label: 'Nima uchun √n gacha tekshirish yetarli?' },
      { timeSeconds: 30, label: 'Optimal tubmi(n) Python funksiyasi' },
      { timeSeconds: 40, label: 'Eratosfen g‘alviri (tezkor usul)' },
      { timeSeconds: 50, label: 'Xatolar tahlili va amaliy topshiriq' },
    ],
    slides: [
      {
        kicker: '1-QISM · INFORMATIKA · PYTHON',
        heading: 'for sikli va range() funksiyasi',
        bodyLines: [
          'Takrorlanishlar soni oldindan ma’lum bo‘lsa for siklidan foydalanamiz.',
          'Eslab qoling: range(a, b) da a kiritiladi, b esa kiritilmaydi (b - 1 gacha boradi)!',
        ],
        highlightTitle: 'RANGE VARIANTLARI',
        highlightLines: [
          'range(5)          →  0, 1, 2, 3, 4',
          'range(1, 6)       →  1, 2, 3, 4, 5',
          'range(2, 11, 2)   →  2, 4, 6, 8, 10  (qadam = 2)',
        ],
      },
      {
        kicker: '2-QISM · WHILE VA BOSHQARUV',
        heading: 'while sikli, break va continue',
        bodyLines: [
          'while sikli qachon to‘xtash sharti dinamik bo‘lganda ishlatiladi.',
        ],
        highlightTitle: 'OPERATORLAR FARQI',
        highlightLines: [
          'break     →  Siklni butunlay to‘xtatib chiqib ketadi',
          'continue  →  Joriy qadamning qolgan qismini tashlab, keyingi qadamga o‘tadi',
          'Misol: while n > 0: raqam = n % 10; n //= 10  (son raqamlarini ajratish)',
        ],
      },
      {
        kicker: '3-QISM · MATEMATIK ASOS',
        heading: 'Nima uchun 2 dan √n gacha tekshirish kifoya?',
        bodyLines: [
          'Agar n murakkab son bo‘lib n = a · b ko‘rinishida yozilsa, a va b dan kamida bittasi ≤ √n bo‘ladi.',
          'Demak, √n gacha bo‘luvchi topilmasa, undan kattasida ham juft ko‘paytuvchi bo‘lmaydi!',
        ],
        highlightTitle: 'TEZLIK TAQQOSLASH',
        highlightLines: [
          'n = 1 000 000 uchun:  Oddiy usul = 999 998 qadam',
          '                      √n usuli   =     999 qadam  (1000 baravar tez!)',
        ],
      },
      {
        kicker: '4-QISM · TAYYOR FUNKSIYA',
        heading: 'Optimal Python funksiyasi: tubmi(n)',
        bodyLines: [
          '1 tub son emas, 2 esa yagona juft tub son. Qolgan juft sonlarni darhol rad etish mumkin:',
        ],
        highlightTitle: 'PYTHON 3 KODI',
        highlightLines: [
          'def tubmi(n: int) -> bool:',
          '    if n < 2: return False',
          '    if n == 2: return True',
          '    if n % 2 == 0: return False',
          '    i = 3',
          '    while i * i <= n:',
          '        if n % i == 0: return False',
          '        i += 2',
          '    return True',
        ],
      },
      {
        kicker: '5-QISM · ERATOSFEN G‘ALVIRI',
        heading: '1 dan N gacha barcha tub sonlarni bir zumda topish',
        bodyLines: [
          'Har bir tub p ning karralarini (p², p²+p, ...) o‘chirib borish orqali N=100 000 ni 0.02s da topamiz:',
        ],
        highlightTitle: 'ERATOSFEN ALGORITMI',
        highlightLines: [
          'tub = [True] * (N + 1);  tub[0] = tub[1] = False',
          'for p in range(2, int(N ** 0.5) + 1):',
          '    if tub[p]:',
          '        for k in range(p * p, N + 1, p): tub[k] = False',
        ],
      },
      {
        kicker: '6-QISM · XATOLAR VA TOPSHIRIQ',
        heading: 'Keng tarqalgan xatolar va mustaqil vazifa',
        bodyLines: [
          'Olimpiada va nazorat masalalarida e’tibor beriladigan nuqtalar:',
        ],
        highlightTitle: 'TEKSHIRUV VA VAZIFA',
        highlightLines: [
          '✗ Xato: 1 ni tub son deb olish (1 tub ham, murakkab ham emas!).',
          '✗ Xato: while siklida i += 1 yozishni unutish (cheksiz sikl!).',
          'Topshiriq: [x for x in range(1, 1001) if tubmi(x)] yig‘indisini hisoblang.',
        ],
      },
    ],
    viewCount: 62,
  },
  {
    id: 'vid-uzb-syntax',
    storedFileName: 'ona-tili-qoshma-gap-punktuatsiya.mp4',
    originalFileName: 'Ona_tili_Qoshma_gaplar_va_Tinish_belgilari.mp4',
    title: 'Qo‘shma gaplar va tinish belgilari qoidalari',
    subject: 'Ona tili va adabiyot',
    gradeLevel: '8–9-sinflar',
    teacherName: 'Gulnora Sadullayeva',
    uploadedByUserId: 'usr-admin',
    uploadedByName: 'Nilufar Maxmudova',
    uploadedByRole: 'admin',
    accentHex: '#b45309',
    description:
      'To‘liq dars: Sodda va qo‘shma gapni farqlash, bog‘langan, ergashgan va bog‘lovchisiz qo‘shma gap turlari, ergash gapning ma’no turlari hamda vergul, tire, ikki nuqta va nuqtali vergul qoidalari.',
    keyTakeaways: [
      'Sodda gapda 1 ta grammatik asos (ega+kesim), qo‘shma gapda kamida 2 ta mustaqil kesim bo‘ladi.',
      'Bog‘langan qo‘shma gap: teng bog‘lovchilar (va, hamda, ammo, lekin, biroq, yo, goh) orqali birikadi.',
      'Ergashgan qo‘shma gap: bosh gap va tobe ergash gapdan iborat (-sa, chunki, garchi, shuning uchun, toki).',
      'Bog‘lovchisiz qo‘shma gapda qismlar ohang bilan bog‘lanib, orasiga vergul, nuqtali vergul, ikki nuqta yoki tire qo‘yiladi.',
      'Uyushiq kesimli sodda gapni ikkita kesimli qo‘shma gap bilan adashtirmang (bitta ega vs har xil egalar).',
    ],
    practicePrompt:
      'Bog‘langan, ergashgan va bog‘lovchisiz qo‘shma gaplarga 2 tadan misol yozib, har birining kesimlari va tinish belgisi sababini izohlang.',
    chapters: [
      { timeSeconds: 0, label: 'Sodda va qo‘shma gap farqi' },
      { timeSeconds: 10, label: 'Bog‘langan qo‘shma gaplar' },
      { timeSeconds: 20, label: 'Ergashgan qo‘shma gap turlari' },
      { timeSeconds: 30, label: 'Bog‘lovchisiz qo‘shma gaplar' },
      { timeSeconds: 40, label: 'Vergul, tire, ikki nuqta qoidalari' },
      { timeSeconds: 50, label: 'Sintaktik tahlil va topshiriq' },
    ],
    slides: [
      {
        kicker: '1-QISM · ONA TILI · 8–9-SINF',
        heading: 'Sodda va qo‘shma gapni qanday ajratamiz?',
        bodyLines: [
          'Gap turini aniqlashning eng ishonchli yo‘li — undagi kesimlar va egalar sonini sanashdir.',
          'Diqqat: Bitta egaga tegishli ikkita kesim — uyushiq kesimli SODDA gap bo‘ladi!',
        ],
        highlightTitle: 'TAQQOSLASH',
        highlightLines: [
          'Sodda:   "Anvar kitobni o‘qidi va do‘stiga qaytardi." (1 ta ega = Anvar)',
          'Qo‘shma: "Anvar kitobni o‘qidi, do‘sti esa daftariga ko‘chirdi." (2 ta ega = qo‘shma)',
        ],
      },
      {
        kicker: '2-QISM · BOG‘LANGAN QO‘SHMA GAP',
        heading: 'Teng bog‘lovchili qo‘shma gaplar',
        bodyLines: [
          'Qismlari grammatik jihatdan teng bo‘lib, bog‘lovchilar orqali mantiqan bog‘lanadi:',
        ],
        highlightTitle: '3 TA MA’NO GURUHI',
        highlightLines: [
          '1) Biriktiruv (va, hamda, ham): "Shamol tindi va yomg‘ir boshlandi."',
          '2) Zidlov (ammo, lekin, biroq): "U shoshildi, lekin avtobus ketib bo‘lgan edi."',
          '3) Ayiruv (yo, yoki, goh...goh): "Goh quyosh chiqardi, goh bulut qoplardi."',
        ],
      },
      {
        kicker: '3-QISM · ERGASHGAN QO‘SHMA GAP',
        heading: 'Bosh gap va Ergash gap munosabati',
        bodyLines: [
          'Bir qismi ikkinchisiga mazmunan va grammatik jihatdan tobe bo‘lgan qo‘shma gap:',
        ],
        highlightTitle: 'ASOSIY TURLARI',
        highlightLines: [
          'Sabab (chunki, shuning uchun): "Havo sovudi, chunki qish yaqinlashdi."',
          'Shart (-sa, agar):             "Agar ko‘p mashq qilsangiz, muvaffaqiyatga erishasiz."',
          'To‘siqsiz (garchi, -sa ham):   "Garchi kech bo‘lsa ham, u darsini tugatdi."',
        ],
      },
      {
        kicker: '4-QISM · BOG‘LOVCHISIZ QO‘SHMA GAP',
        heading: 'Ohang orqali bog‘lanuvchi qo‘shma gaplar',
        bodyLines: [
          'Qismlar orasida maxsus bog‘lovchi bo‘lmasa-da, ma’noga qarab aniq tinish belgisi tanlanadi:',
        ],
        highlightTitle: 'TINISH BELGISINI TANLASH',
        highlightLines: [
          'Vergul (,):       Ketma-ket voqealar — "Tong otdi, qushlar sayray boshladi."',
          'Ikki nuqta (:):   Sabab yoki izoh — "U xursand edi: hamma misol to‘g‘ri chiqdi."',
          'Tire (—):         Tez almashinuv/shart — "Mehnat qilsang — rohat ko‘rasan."',
        ],
      },
      {
        kicker: '5-QISM · PUNKTUATSIYA QOIDALARI',
        heading: 'Vergul, Tire va Nuqtali vergul qachon qo‘yiladi?',
        bodyLines: [
          'Diktant va insholarda tinish belgilarini xatosiz qo‘yish uchun ushbu qoidalarni eslab qoling:',
        ],
        highlightTitle: 'MUHIM QOIDALAR',
        highlightLines: [
          '• "ammo, lekin, biroq" dan OLDIN har doim vergul qo‘yiladi.',
          '• "chunki, shuning uchun, toki" dan OLDIN vergul qo‘yiladi.',
          '• Nuqtali vergul (;) — qismlar ichida o‘z vergullari ko‘p bo‘lganda ajratish uchun.',
        ],
      },
      {
        kicker: '6-QISM · SINTAKTIK TAHLIL VA VAZIFA',
        heading: 'Namuna tahlil va mustaqil topshiriq',
        bodyLines: [
          'Gapni tahlil qilish tartibi: 1) Kesimlarni topish  2) Bog‘lovchi vositani aniqlash  3) Turini aytish.',
        ],
        highlightTitle: 'NAMUNA VA UYGA VAZIFA',
        highlightLines: [
          '"Ilm insonni yuksaltiradi, chunki u tafakkurni kengaytiradi."',
          'Tahlil: 2 ta grammatik asos + "chunki" ⇒ Sabab ergash gapli qo‘shma gap.',
          'Topshiriq: Har bir qo‘shma gap turiga 2 tadan gap tuzib, belgilarini izohlang.',
        ],
      },
    ],
    viewCount: 31,
  },
  {
    id: 'vid-study-feynman',
    storedFileName: 'samarali-oqish-feynman-pomodoro.mp4',
    originalFileName: 'Samarali_oqish_Feynman_va_Pomodoro_usuli.mp4',
    title: 'Darslarni tez va samarali o‘rganish: Feynman va Pomodoro',
    subject: 'Umumiy',
    gradeLevel: 'Barcha sinflar',
    teacherName: 'Nilufar Maxmudova',
    uploadedByUserId: 'usr-admin',
    uploadedByName: 'Nilufar Maxmudova',
    uploadedByRole: 'admin',
    accentHex: '#6d28d9',
    description:
      'To‘liq qo‘llanma: Charchamasdan chuqur o‘rganishning ilmiy tasdiqlangan 4 ta tizimi — Faol eslash (Active Recall), Interval takrorlash (Spaced Repetition), Pomodoro (25/5) hamda Feynman usuli.',
    keyTakeaways: [
      'Passiv qayta o‘qish o‘rniga «Faol eslash» (kitobni yopib xotiradan qaytarish) 3 baravar samarali.',
      'Pomodoro usuli: 25 daqiqa chalg‘imasdan diqqat + 5 daqiqa haqiqiy tanaffus; 4 sikldan so‘ng 20 daqiqa dam.',
      'Feynman usuli: mavzuni 10 yoshli bolaga tushuntirgandek oddiy tilda yozing — tutilgan joyingiz bo‘shliqni ko‘rsatadi.',
      'Ebbinghaus egri chizig‘i: 1-kun, 3-kun, 7-kun va 21-kuni qisqa takrorlash uzoq muddatli xotiraga muhrlaydi.',
      'SinfRejada eng yaxshi zanjir: Video dars → Shaxsiy konspekt → Kutubxona kitobi → Mahorat testi.',
    ],
    practicePrompt:
      'Bugun o‘rgangan bitta murakkab mavzungizni kitobga qaramasdan 5 ta oddiy jumlada daftarga (yoki o‘ngdagi konspektga) yozing va takrorlash kunlarini belgilang.',
    chapters: [
      { timeSeconds: 0, label: 'Passiv o‘qish tuzog‘i' },
      { timeSeconds: 10, label: 'Faol eslash (Active Recall)' },
      { timeSeconds: 20, label: 'Pomodoro diqqat ritmi (25/5)' },
      { timeSeconds: 30, label: 'Feynman usuli (4 qadam)' },
      { timeSeconds: 40, label: 'Interval takrorlash (1-3-7-21)' },
      { timeSeconds: 50, label: 'BSB/CHSB kunlik tayyorgarlik rejasi' },
    ],
    slides: [
      {
        kicker: '1-QISM · O‘QISH METODIKASI',
        heading: 'Nima uchun shunchaki o‘qib chiqish kam samara beradi?',
        bodyLines: [
          'Matnni ketma-ket 3–4 marta o‘qish yoki marker bilan chizish miyada «men buni bilaman» degan yolg‘on his uyg‘otadi.',
          'Imtihonda esa kitob bo‘lmagani uchun ma’lumotni xotiradan mustaqil chiqarish qiyinlashadi.',
        ],
        highlightTitle: 'ASOSIY FARQ',
        highlightLines: [
          'Passiv o‘qish (ko‘z bilan ko‘rish)     →   15–20% esda qoladi',
          'Faol eslash + amaliyot (sinab ko‘rish) →   80%+ uzoq muddatda saqlanadi!',
        ],
      },
      {
        kicker: '2-QISM · FAOL ESLASH',
        heading: 'Active Recall: Kitobni yopib qayta tiklash',
        bodyLines: [
          'Har bir paragraf yoki video darsni tugatgach, darhol ekranga/kitobga qaramay o‘zingizni sinang:',
        ],
        highlightTitle: '3 TA ODDIY QOIDA',
        highlightLines: [
          '1) Mavzu tugagach bo‘sh qog‘ozga asosiy 3 ta formula yoki g‘oyani yozing.',
          '2) So‘ng kitobni ochib nimalarni unutganingizni qizil qalamda to‘ldiring.',
          '3) Xuddi shu mavzu bo‘yicha kamida 3–5 ta test yoki masala yeching.',
        ],
      },
      {
        kicker: '3-QISM · VAQT VA DIQQAT',
        heading: 'Pomodoro texnikasi: 25 + 5 daqiqa ritmi',
        bodyLines: [
          'Miya 25–30 daqiqadan keyin charchay boshlaydi. Qisqa intervallar bilan 3 soat bemalol ishlash mumkin:',
        ],
        highlightTitle: '4 BOSQICHLI SIKL',
        highlightLines: [
          '1) Aniq maqsad qo‘ying ("Diskriminantdan 5 ta masala yechaman") va telefonsiz 25 daqiqa ishlang.',
          '2) 5 daqiqa tanaffus: o‘rningizdan turing, suv iching (telefonga kirmang!).',
          '3) 4 ta Pomodorodan keyin 20–25 daqiqalik katta dam oling.',
        ],
      },
      {
        kicker: '4-QISM · FEYNMAN USULI',
        heading: 'Chuqur tushunishning 4 qadami',
        bodyLines: [
          'Mashhur fizik Richard Feynman tavsiya qilgan va dunyo miqyosida eng samarali tan olingan usul:',
        ],
        highlightTitle: '4 QADAM',
        highlightLines: [
          '1. Mavzu nomini varaq tepasiga yozing.',
          '2. Uni 10 yoshli ukangizga tushuntirgandek oddiy so‘zlar bilan yozib chiqing.',
          '3. Tushuntirishda tutilib qolgan joyingiz — siz tushunmagan joy; darslikka qayting.',
          '4. Murakkab atamalarni hayotiy misollar bilan almashtiring.',
        ],
      },
      {
        kicker: '5-QISM · INTERVAL TAKRORLASH',
        heading: 'Unutmaslik formulasi: 1 — 3 — 7 — 21 kuni',
        bodyLines: [
          'Bir kunda 5 soat yodlagandan ko‘ra, bo‘lib-bo‘lib 15 daqiqadan takrorlash 4 baravar kuchliroq:',
        ],
        highlightTitle: 'TAKRORLASH JADVALI',
        highlightLines: [
          '1-kun (bugun):  Mavzuni o‘rganish + shaxsiy konspekt yozish',
          '3-kun:          5 daqiqa konspektni ko‘zdan kechirish va 2 ta test',
          '7-kun va 21-kun: BSB/CHSB oldidan qisqa qayta eslash — xotiraga to‘liq muhrlanadi!',
        ],
      },
      {
        kicker: '6-QISM · KUNLIK TIZIM',
        heading: 'SinfReja bilan mukammal o‘quv zanjiri',
        bodyLines: [
          'Barcha bo‘limlarni bitta tizim sifatida ishlatsangiz natijangiz tezda ko‘tariladi:',
        ],
        highlightTitle: '4 QADAMLI MUVAFFAQIYAT ZANJIRI',
        highlightLines: [
          '1) «Video darslar» da mavzuni 10 daqiqada tushunib oling va konspekt yozing.',
          '2) «Kutubxona» dagi to‘liq kitobdan chuqur qoidalarni mustahkamlang.',
          '3) «Mahorat testlari» da bilimingizni tekshirib, «O‘zlashtirildi» tugmasini bosing!',
        ],
      },
    ],
    viewCount: 71,
  },
];

function renderSlidesPdf(slides: SlideSpec[], accentHex: string, outPdfPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: [1280, 720],
      margins: { top: 0, bottom: 0, left: 0, right: 0 },
    });
    const stream = fs.createWriteStream(outPdfPath);
    doc.pipe(stream);

    const fReg = fs.existsSync(FONT_REGULAR) ? FONT_REGULAR : 'Helvetica';
    const fBold = fs.existsSync(FONT_BOLD) ? FONT_BOLD : 'Helvetica-Bold';
    const fMono = fs.existsSync(FONT_MONO) ? FONT_MONO : fReg;

    slides.forEach((slide, idx) => {
      if (idx > 0) doc.addPage({ size: [1280, 720], margins: { top: 0, bottom: 0, left: 0, right: 0 } });

      // Clean dark-slate academic stage background
      doc.rect(0, 0, 1280, 720).fill('#0f172a');
      // Subtle top accent band
      doc.rect(0, 0, 1280, 10).fill(accentHex);

      // Slide header bar
      doc.rect(64, 48, 1152, 44).fill('#1e293b');
      doc
        .font(fBold)
        .fontSize(15)
        .fillColor('#93c5fd')
        .text(slide.kicker, 88, 61, { width: 920 });
      doc
        .font(fMono)
        .fontSize(15)
        .fillColor('#94a3b8')
        .text(`Slayd ${idx + 1} / ${slides.length}`, 1020, 61, { width: 172, align: 'right' });

      // Main heading
      doc
        .font(fBold)
        .fontSize(34)
        .fillColor('#ffffff')
        .text(slide.heading, 64, 120, { width: 1152, lineGap: 5 });

      let cursorY = doc.y + 18;

      // Body paragraphs
      for (const line of slide.bodyLines) {
        doc
          .font(fReg)
          .fontSize(21)
          .fillColor('#cbd5e1')
          .text(line, 64, cursorY, { width: 1152, lineGap: 5 });
        cursorY = doc.y + 10;
      }

      if (slide.highlightTitle && slide.highlightLines && slide.highlightLines.length > 0) {
        const boxY = Math.min(Math.max(cursorY + 6, 250), 360);
        const boxH = Math.max(200, 668 - boxY - 36);
        doc.roundedRect(64, boxY, 1152, boxH, 14).fillAndStroke('#1e293b', '#334155');
        doc.rect(64, boxY, 8, boxH).fill(accentHex);

        doc
          .font(fBold)
          .fontSize(15)
          .fillColor('#60a5fa')
          .text(slide.highlightTitle, 94, boxY + 20, { width: 1090 });

        let ly = boxY + 52;
        const lineCount = slide.highlightLines.length;
        const fontSize = lineCount >= 7 ? 17 : lineCount >= 4 ? 19 : 20;
        const lineGap = lineCount >= 7 ? 3 : 5;
        const gapAfter = lineCount >= 7 ? 5 : 10;
        for (const hl of slide.highlightLines) {
          doc
            .font(fMono)
            .fontSize(fontSize)
            .fillColor('#f8fafc')
            .text(hl, 94, ly, { width: 1090, lineGap });
          ly = doc.y + gapAfter;
        }
      }

      // Bottom bar
      doc
        .font(fReg)
        .fontSize(14)
        .fillColor('#64748b')
        .text('SinfReja Video Darslar Studiyasi', 64, 682, { width: 600 });
    });

    doc.end();
    stream.on('finish', resolve);
    stream.on('error', reject);
  });
}

async function generateMp4FromSlides(bp: VideoBlueprint, outMp4Path: string): Promise<number> {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `vid-${bp.id}-`));
  try {
    const pdfPath = path.join(tmpDir, 'slides.pdf');
    await renderSlidesPdf(bp.slides, bp.accentHex, pdfPath);

    // Render PDF pages to 1280x720 PNGs using Ghostscript
    execFileSync('gs', [
      '-dSAFER',
      '-dBATCH',
      '-dNOPAUSE',
      '-sDEVICE=png16m',
      '-r72',
      `-sOutputFile=${path.join(tmpDir, 'slide-%02d.png')}`,
      pdfPath,
    ]);

    // Concatenate 10-second segments per slide into a 60s H.264 Main MP4 with 1s keyframes and faststart
    const slideFiles = bp.slides.map((_, idx) =>
      path.join(tmpDir, `slide-${String(idx + 1).padStart(2, '0')}.png`)
    );
    const args: string[] = ['-y'];
    for (const sf of slideFiles) {
      args.push('-loop', '1', '-t', String(SECONDS_PER_SLIDE), '-i', sf);
    }
    const concatPins = slideFiles.map((_, idx) => `[v${idx}]`).join('');
    const taggedInputs = slideFiles
      .map((_, idx) => `[${idx}:v]scale=1280:720:flags=lanczos,setsar=1[v${idx}]`)
      .join(';');

    args.push(
      '-filter_complex',
      `${taggedInputs};${concatPins}concat=n=${slideFiles.length}:v=1:a=0,format=yuv420p[outv]`,
      '-map',
      '[outv]',
      '-c:v',
      'libx264',
      '-profile:v',
      'main',
      '-level',
      '3.1',
      '-preset',
      'veryfast',
      '-crf',
      '23',
      '-r',
      '24',
      '-g',
      '24',
      '-keyint_min',
      '24',
      '-movflags',
      '+faststart',
      outMp4Path
    );

    execFileSync('ffmpeg', args, { stdio: 'pipe' });
    return fs.statSync(outMp4Path).size;
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

export async function ensureSeedVideoLessons(videoDir: string): Promise<VideoLesson[]> {
  fs.mkdirSync(videoDir, { recursive: true });
  const createdAt = '2026-09-05T09:00:00.000Z';
  const result: VideoLesson[] = [];

  for (const bp of VIDEO_BLUEPRINTS) {
    const targetPath = path.resolve(videoDir, bp.storedFileName);
    if (!targetPath.startsWith(videoDir + path.sep)) {
      throw new Error(`Invalid seed video path: ${bp.storedFileName}`);
    }

    let fileSize = 0;
    if (fs.existsSync(targetPath)) {
      fileSize = fs.statSync(targetPath).size;
    }
    if (fileSize < 1024) {
      fileSize = await generateMp4FromSlides(bp, targetPath);
    }

    const enrichedChapters: VideoChapterMark[] = bp.chapters.map((ch, idx) => {
      const slide = bp.slides[idx];
      if (!slide) return ch;
      const bodyText = slide.bodyLines.join(' ').trim();
      const highlightLines = [
        ...(slide.highlightTitle ? [`${slide.highlightTitle}:`] : []),
        ...(slide.highlightLines ?? []),
      ];
      return {
        ...ch,
        explanation: bodyText ? `${slide.heading}. ${bodyText}` : slide.heading,
        highlights: highlightLines,
      };
    });

    result.push({
      id: bp.id,
      title: bp.title,
      subject: bp.subject,
      gradeLevel: bp.gradeLevel,
      description: bp.description,
      keyTakeaways: bp.keyTakeaways,
      practicePrompt: bp.practicePrompt,
      chapters: enrichedChapters,
      sourceType: 'upload',
      storedFileName: bp.storedFileName,
      originalFileName: bp.originalFileName,
      mimeType: 'video/mp4',
      fileSize,
      durationSeconds: bp.slides.length * SECONDS_PER_SLIDE,
      teacherName: bp.teacherName,
      uploadedByUserId: bp.uploadedByUserId,
      uploadedByName: bp.uploadedByName,
      uploadedByRole: bp.uploadedByRole,
      createdAt,
      viewCount: bp.viewCount,
    });
  }

  return result;
}
