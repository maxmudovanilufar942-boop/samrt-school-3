import type { BookBlueprint } from './libraryPdfBuilder.ts';

export const LIBRARY_CATALOG_PART_1: BookBlueprint[] = [
  {
    id: 'book-algebra-8',
    storedFileName: 'algebra-8-sinf-toliq-qollanma.pdf',
    originalFileName: 'Algebra_8-sinf_Toliq_Qollanma.pdf',
    title: 'Algebra 8-sinf: To‘liq nazariya va masalalar to‘plami',
    subtitle: 'Haqiqiy sonlar, kvadrat tenglamalar, funksiyalar va tengsizliklar kursi',
    author: 'Olimjon Karimov',
    subject: 'Matematika',
    gradeLevel: '8-sinf',
    description:
      '8-sinf algebra kursining barcha asosiy boblarini qamrab oluvchi to‘liq o‘quv qo‘llanma. Har bir mavzu bo‘yicha ta’riflar, asosiy formulalar, bosqichma-bosqich yechilgan namuna masalalar, BSB va CHSBga tayyorgarlik mashqlari hamda javoblar kaliti keltirilgan.',
    accentHex: '#1d4ed8',
    chapters: [
      {
        numberLabel: '1-bob',
        title: 'Haqiqiy sonlar va arifmetik kvadrat ildiz',
        summary:
          'Ratsional va irratsional sonlar, kvadrat ildizning ta’rifi, asosiy xossalari hamda ildizli ifodalarni soddalashtirish usullari.',
        blocks: [
          { type: 'heading', text: '1.1. Ratsional va irratsional sonlar to‘plami' },
          {
            type: 'paragraph',
            text: 'Natural sonlar (N = {1, 2, 3, ...}), butun sonlar (Z = {..., -2, -1, 0, 1, 2, ...}) va kasr sonlar birgalikda ratsional sonlar to‘plamini (Q) tashkil etadi. Har qanday ratsional sonni m/n ko‘rinishida yozish mumkin, bunda m ∈ Z va n ∈ N. Cheksiz davriy bo‘lmagan o‘nli kasrlar esa irratsional sonlar deb ataladi (masalan: √2 ≈ 1.41421..., π ≈ 3.14159...). Ratsional va irratsional sonlarning birlashmasi haqiqiy sonlar to‘plamini (R) beradi.',
          },
          { type: 'heading', text: '1.2. Arifmetik kvadrat ildiz va uning xossalari' },
          {
            type: 'paragraph',
            text: 'Manfiy bo‘lmagan a sonining arifmetik kvadrat ildizi deb kvadrati a ga teng bo‘lgan manfiy bo‘lmagan b soniga aytiladi va √a kabi belgilanadi. Demak, √a = b tenglik faqat b ≥ 0 va b² = a shartlar bajarilganda o‘rinli bo‘ladi.',
          },
          {
            type: 'callout',
            variant: 'formula',
            title: 'ARIFMETIK KVADRAT ILDIZNING ASOSIY XOSSALARI',
            lines: [
              '1. (√a)² = a               (a ≥ 0 bo‘lganda)',
              '2. √(a²) = |a|             (har qanday haqiqiy a uchun)',
              '3. √(a · b) = √a · √b      (a ≥ 0, b ≥ 0)',
              '4. √(a / b) = √a / √b      (a ≥ 0, b > 0)',
              '5. √(a²ⁿ) = |a|ⁿ           (n — natural son)',
            ],
          },
          {
            type: 'callout',
            variant: 'example',
            title: 'NAMUNA MASALA VA YECHIM',
            lines: [
              'Masala: √75 + √48 - √108 ifodaning qiymatini hisoblang.',
              'Yechish:',
              '  √75 = √(25 · 3) = 5√3',
              '  √48 = √(16 · 3) = 4√3',
              '  √108 = √(36 · 3) = 6√3',
              '  Endi o‘xshash qo‘shiluvchilarni ixchamlaymiz: 5√3 + 4√3 - 6√3 = (5 + 4 - 6)√3 = 3√3.',
              'Javob: 3√3.',
            ],
          },
          {
            type: 'exercises',
            title: '1-bob yuzasidan mustaqil mashqlar',
            items: [
              'Hisoblang: √196 - √0.64 + √(9/25).',
              'Soddalashtiring: 2√50 - 3√18 + √8.',
              'Kasr maxrajini irratsionallikdan qutqaring: 12 / (√5 - √2).',
              'Taqqoslang: 4√3 va 3√5.',
            ],
          },
        ],
      },
      {
        numberLabel: '2-bob',
        title: 'Kvadrat tenglamalar va Viyet teoremasi',
        summary:
          'To‘la va chala kvadrat tenglamalar, diskriminant formulasi, Viyet teoremasi hamda ikkinchi darajali tenglamalarni tez yechish usullari.',
        blocks: [
          { type: 'heading', text: '2.1. Kvadrat tenglama tushunchasi va turlari' },
          {
            type: 'paragraph',
            text: 'ax² + bx + c = 0 ko‘rinishidagi tenglama kvadrat tenglama deyiladi, bunda x — noma’lum, a, b, c — berilgan haqiqiy sonlar (koeffitsiyentlar) va a ≠ 0. Agar b = 0 yoki c = 0 bo‘lsa, tenglama chala kvadrat tenglama deb ataladi. Masalan, 3x² - 27 = 0 tenglamada b = 0; 5x² + 15x = 0 tenglamada esa c = 0.',
          },
          {
            type: 'callout',
            variant: 'formula',
            title: 'DISKRIMINANT VA ILDIZLAR FORMULALARI',
            lines: [
              'D = b² - 4ac',
              '• Agar D > 0 bo‘lsa, tenglama 2 ta turli haqiqiy ildizga ega:',
              '  x₁ = (-b - √D) / (2a),    x₂ = (-b + √D) / (2a)',
              '• Agar D = 0 bo‘lsa, tenglama 1 ta (karrali) ildizga ega:  x = -b / (2a)',
              '• Agar D < 0 bo‘lsa, tenglamaning haqiqiy ildizlari mavjud emas.',
            ],
          },
          { type: 'heading', text: '2.2. Keltirilgan kvadrat tenglama va Viyet teoremasi' },
          {
            type: 'paragraph',
            text: 'Birinchi koeffitsiyenti a = 1 bo‘lgan x² + px + q = 0 ko‘rinishidagi tenglama keltirilgan kvadrat tenglama deyiladi. Viyet teoremasiga ko‘ra, agar x₁ va x₂ sonlari keltirilgan kvadrat tenglamaning ildizlari bo‘lsa, u holda ildizlarning yig‘indisi qarama-qarshi ishora bilan olingan ikkinchi koeffitsiyentga (x₁ + x₂ = -p), ko‘paytmasi esa ozod hadga (x₁ · x₂ = q) teng bo‘ladi.',
          },
          {
            type: 'table',
            headers: ['Tenglama turi', 'Umumiy ko‘rinishi', 'Yechish usuli', 'Misol'],
            rows: [
              ['Chala (c = 0)', 'ax² + bx = 0', 'x(ax + b) = 0 ko‘paytuvchiga ajratish', '2x² - 8x = 0 → x₁=0, x₂=4'],
              ['Chala (b = 0)', 'ax² + c = 0', 'x² = -c/a (agar -c/a ≥ 0)', 'x² - 49 = 0 → x₁=-7, x₂=7'],
              ['To‘la kvadrat', 'ax² + bx + c = 0', 'D = b² - 4ac diskriminant orqali', 'x² - 5x + 6 = 0 → x₁=2, x₂=3'],
              ['Keltirilgan', 'x² + px + q = 0', 'Viyet: x₁+x₂=-p, x₁·x₂=q', 'x² - 7x + 12 = 0 → 3 va 4'],
            ],
          },
          {
            type: 'callout',
            variant: 'example',
            title: 'NAMUNA MASALA: VIYET TEOREMASINI QO‘LLASH',
            lines: [
              'Masala: x² - 8x + 11 = 0 tenglamaning ildizlari x₁ va x₂ bo‘lsa, x₁² + x₂² qiymatini toping.',
              'Yechish: D = 64 - 44 = 20 > 0, ildizlar mavjud.',
              'Viyet teoremasidan: x₁ + x₂ = 8 va x₁ · x₂ = 11.',
              'Qisqa ko‘paytirish formulasidan: x₁² + x₂² = (x₁ + x₂)² - 2x₁x₂ = 8² - 2·11 = 64 - 22 = 42.',
              'Javob: 42.',
            ],
          },
          {
            type: 'exercises',
            title: '2-bob yuzasidan mashqlar',
            items: [
              'Tenglamani yeching: 2x² - 7x + 3 = 0.',
              'x² + 5x - 14 = 0 tenglama ildizlarining yig‘indisi va ko‘paytmasini toping.',
              'k ning qanday qiymatida x² + kx + 16 = 0 tenglama yagona ildizga ega bo‘ladi?',
              'Ildizlari x₁ = -3 va x₂ = 7 bo‘lgan keltirilgan kvadrat tenglama tuzing.',
            ],
          },
        ],
      },
      {
        numberLabel: '3-bob',
        title: 'Kvadratik funksiya va uning grafigi',
        summary:
          'y = ax² + bx + c funksiyaning xossalari, parabola uchining koordinatalari, simmetriya o‘qi va grafik yasash algoritmi.',
        blocks: [
          { type: 'heading', text: '3.1. Parabola grafigining asosiy elementlari' },
          {
            type: 'paragraph',
            text: 'y = ax² + bx + c (a ≠ 0) ko‘rinishida berilgan funksiya kvadratik funksiya deyiladi. Uning grafigi parabola deb ataladigan egri chiziqdir. Agar a > 0 bo‘lsa, parabolaning shoxlari yuqoriga, a < 0 bo‘lsa, pastga yo‘nalgan bo‘ladi. Parabolaning eng muhim nuqtasi — uning uchi (x₀; y₀) koordinatalaridir.',
          },
          {
            type: 'callout',
            variant: 'formula',
            title: 'PARABOLA UCHI VA SIMMETRIYA O‘QI',
            lines: [
              'Parabola uchining abssissasi:  x₀ = -b / (2a)',
              'Parabola uchining ordinatasi:  y₀ = a·x₀² + b·x₀ + c = -D / (4a)',
              'Simmetriya o‘qi tenglamasi:    x = -b / (2a)',
              'Oy o‘qi bilan kesishish nuqtasi: (0; c)',
            ],
          },
          { type: 'heading', text: '3.2. Grafik yasash bosqichlari' },
          {
            type: 'bullets',
            items: [
              '1-qadam: a koeffitsiyent ishorasiga qarab parabola shoxlari yo‘nalishini aniqlang.',
              '2-qadam: x₀ = -b/(2a) va y₀ = y(x₀) yordamida parabola uchining koordinatalarini toping.',
              '3-qadam: ax² + bx + c = 0 tenglamani yechib, Ox o‘qi bilan kesishish nuqtalarini (nollarni) aniqlang.',
              '4-qadam: (0; c) nuqtani va unga x = x₀ ga nisbatan simmetrik bo‘lgan (2x₀; c) nuqtani belgilang.',
              '5-qadam: Nuqtalarni ravon egri chiziq bilan tutashtiring.',
            ],
          },
          {
            type: 'callout',
            variant: 'example',
            title: 'NAMUNA: y = x² - 4x + 3 FUNKSIYASINI TEKSHIRISH',
            lines: [
              'a = 1 > 0 → shoxlari yuqoriga qaragan.',
              'x₀ = -(-4)/(2·1) = 2;   y₀ = 2² - 4·2 + 3 = -1. Uchi: (2; -1).',
              'Nollari: x² - 4x + 3 = 0 → x₁ = 1, x₂ = 3.',
              'Oy o‘qi bilan kesishishi: (0; 3), simmetrik nuqtasi: (4; 3).',
              'Funksiya (-∞; 2] oraliqda kamayadi, [2; +∞) oraliqda o‘sadi. Eng kichik qiymati y_min = -1.',
            ],
          },
        ],
      },
      {
        numberLabel: '4-bob',
        title: 'Kvadrat tengsizliklar va ratsional tenglamalar',
        summary:
          'Intervallar usuli va parabola grafigi yordamida kvadrat tengsizliklarni yechish hamda kasr-ratsional tenglamalarda chet ildizlarni tekshirish.',
        blocks: [
          { type: 'heading', text: '4.1. Intervallar usuli bilan tengsizlik yechish' },
          {
            type: 'paragraph',
            text: 'ax² + bx + c > 0 (yoki <, ≤, ≥) ko‘rinishidagi tengsizliklar kvadrat tengsizliklar deyiladi. Ularni yechishda eng ishonchli usul — intervallar usulidir. Buning uchun avval mos kvadrat uchhadning ildizlari topiladi, son o‘qida belgilanadi va har bir oraliqdagi ifoda ishorasi aniqlanadi.',
          },
          {
            type: 'callout',
            variant: 'rule',
            title: 'INTERVALLAR USULI ALGORITMI',
            lines: [
              '1) ax² + bx + c = 0 tenglamani yechib, x₁ va x₂ ildizlarni toping.',
              '2) Ildizlarni son o‘qida joylashtiring (qat’iy tengsizlikda bo‘sh nuqta, noqat’iyda to‘la nuqta).',
              '3) O‘ng chetki oraliqdan boshlab +, -, + ishoralarni qo‘ying (a > 0 bo‘lganda).',
              '4) Tengsizlik ishorasiga mos oraliqlarni javob sifatida yozib oling.',
            ],
          },
          { type: 'heading', text: '4.2. Kasr-ratsional tenglamalar' },
          {
            type: 'paragraph',
            text: 'Noma’lum maxrajda ham qatnashadigan tenglamalar kasr-ratsional tenglamalar deyiladi. Bunday tenglamalarni yechishda albatta aniqlanish sohasi (maxraj ≠ 0) tekshirilishi shart, aks holda chet ildizlar javobga kirib qolishi mumkin.',
          },
          {
            type: 'exercises',
            title: '4-bob yuzasidan mashqlar',
            items: [
              'Tengsizlikni yeching: x² - 5x - 6 < 0.',
              'Tengsizlikni yeching: x² - 9 ≥ 0.',
              'Kasr-ratsional tenglamani yeching: (x² - 4) / (x - 2) = 5.',
            ],
          },
        ],
      },
      {
        numberLabel: '5-bob',
        title: 'Matnli masalalar va yakuniy nazorat to‘plami',
        summary:
          'Harakat, ish unumi va geometrik mazmundagi matnli masalalarni kvadrat tenglamalar tuzib yechish hamda BSB/CHSB namunaviy testlari.',
        blocks: [
          { type: 'heading', text: '5.1. Matnli masalalarni modellashtirish' },
          {
            type: 'paragraph',
            text: 'Matnli masalalarni yechishda asosiy bosqich — noma’lum kattalikni x deb belgilab, masala sharti bo‘yicha tenglama tuzishdir. Tenglamaning ikkita ildizidan masala mazmuniga mos kelmaydigan (masalan, manfiy uzunlik yoki manfiy tezlik) ildiz chiqarib tashlanadi.',
          },
          {
            type: 'callout',
            variant: 'example',
            title: 'NAMUNA MATNLI MASALA',
            lines: [
              'Masala: To‘g‘ri to‘rtburchakning bo‘yi enidan 5 sm uzun, yuzi esa 84 sm² ga teng. Tomonlarini toping.',
              'Yechish: Enini x sm desak, bo‘yi (x + 5) sm bo‘ladi.',
              'Tenglama: x(x + 5) = 84  ⇒  x² + 5x - 84 = 0.',
              'D = 25 + 336 = 361 = 19².  x₁ = (-5 + 19)/2 = 7,   x₂ = (-5 - 19)/2 = -12 (yaroqsiz).',
              'Demak, eni = 7 sm, bo‘yi = 7 + 5 = 12 sm. Javob: 7 sm va 12 sm.',
            ],
          },
          {
            type: 'exercises',
            title: 'Yakuniy BSB / CHSB tayyorgarlik mashqlari',
            items: [
              'Ikki ketma-ket natural sonning ko‘paytmasi 132 ga teng. Shu sonlarni toping.',
              'Motorli qayiq daryo oqimi bo‘ylab 36 km va oqimga qarshi 24 km suzib, jami 5 soat sarfladi. Daryo oqimining tezligi 3 km/soat bo‘lsa, qayiqning turg‘un suvdagi tezligini toping.',
              'y = -x² + 6x - 5 funksiyaning eng katta qiymatini va Ox o‘qi bilan kesishish nuqtalarini toping.',
            ],
          },
        ],
      },
    ],
    answerKey: {
      title: 'Algebra 8-sinf mashqlarining javoblari',
      items: [
        '1-bob: 1) 14 - 0.8 + 0.6 = 13.8;   2) 10√2 - 9√2 + 2√2 = 3√2;   3) 4(√5 + √2);   4) √48 > √45, demak 4√3 > 3√5.',
        '2-bob: 1) x₁ = 0.5, x₂ = 3;   2) x₁ + x₂ = -5, x₁·x₂ = -14;   3) k = ±8;   4) x² - 4x - 21 = 0.',
        '4-bob: 1) (-1; 6);   2) (-∞; -3] ∪ [3; +∞);   3) x ≠ 2 bo‘lgani uchun x + 2 = 5 ⇒ x = 3.',
        '5-bob: 1) 11 va 12;   2) v = 12 km/soat (tenglama: 36/(v+3) + 24/(v-3) = 5);   3) y_max = 4 (x₀ = 3 da), nollari: x = 1 va x = 5.',
      ],
    },
  },
  {
    id: 'book-geometry-8-9',
    storedFileName: 'geometriya-8-9-sinf-darslik.pdf',
    originalFileName: 'Geometriya_8-9-sinf_Toliq_Darslik.pdf',
    title: 'Geometriya 8–9-sinf: To‘rtburchaklar, Pifagor va Aylana',
    subtitle: 'Planimetriyaning barcha teoremalari, isbotlari va olimpiada usullari',
    author: 'Olimjon Karimov',
    subject: 'Matematika',
    gradeLevel: '8–9-sinflar',
    description:
      '8 va 9-sinf geometriya kurslarini birlashtiruvchi mukammal qo‘llanma. Ko‘pburchaklar, Fales va Pifagor teoremalari, uchburchaklar o‘xshashligi, to‘g‘ri burchakli uchburchak trigonometriyasi, shakllar yuzasi hamda aylana mavzulari to‘liq yoritilgan.',
    accentHex: '#0f766e',
    chapters: [
      {
        numberLabel: '1-bob',
        title: 'To‘rtburchaklar va ularning xossalari',
        summary:
          'Qavariq ko‘pburchaklarning ichki burchaklari yig‘indisi, parallelogramm, romb, to‘g‘ri to‘rtburchak, kvadrat va trapetsiyaning asosiy teoremalari.',
        blocks: [
          { type: 'heading', text: '1.1. Ko‘pburchak burchaklari va parallelogramm' },
          {
            type: 'paragraph',
            text: 'n ta tomonga ega bo‘lgan har qanday qavariq ko‘pburchakning ichki burchaklari yig‘indisi 180°(n - 2) ga, tashqi burchaklari yig‘indisi esa doimo 360° ga teng. Xususan, to‘rtburchakning ichki burchaklari yig‘indisi 360° dir. Qarama-qarshi tomonlari juft-juft bo‘lib parallel bo‘lgan to‘rtburchak parallelogramm deyiladi.',
          },
          {
            type: 'table',
            headers: ['Shakl nomi', 'Tomonlari va burchaklari', 'Diagonallari xossasi', 'Yuzasi formulasi'],
            rows: [
              ['Parallelogramm', 'Qarama-qarshi tomon va burchaklari teng', 'Kesishish nuqtasida teng ikkiga bo‘linadi', 'S = a · h_a = a·b·sin(α)'],
              ['To‘g‘ri to‘rtburchak', 'Barcha burchaklari 90°', 'Teng va kesishganda teng ikkiga bo‘linadi', 'S = a · b'],
              ['Romb', 'Barcha tomonlari teng (a = b = c = d)', 'Perpendikulyar va burchak bissektrisasi', 'S = (d₁ · d₂) / 2'],
              ['Kvadrat', 'Tomonlari teng, burchaklari 90°', 'Teng, perpendikulyar, bissektrisa', 'S = a² = d² / 2'],
              ['Trapetsiya', 'Ikki tomoni parallel (asoslar)', 'O‘rta chizig‘i m = (a + b) / 2', 'S = ((a + b) / 2) · h'],
            ],
          },
          {
            type: 'callout',
            variant: 'example',
            title: 'NAMUNA MASALA: ROMB DIAGONALLARI',
            lines: [
              'Masala: Rombning diagonallari 12 sm va 16 sm. Rombning tomonini va yuzasini toping.',
              'Yechish: Romb diagonallari perpendikulyar bo‘lib, kesishish nuqtasida teng ikkiga bo‘linadi.',
              'Hosil bo‘lgan to‘g‘ri burchakli uchburchakning katetlari: d₁/2 = 6 sm va d₂/2 = 8 sm.',
              'Pifagor teoremasiga ko‘ra tomoni: a = √(6² + 8²) = √(36 + 64) = 10 sm.',
              'Yuzasi: S = (12 · 16) / 2 = 96 sm². Javob: a = 10 sm, S = 96 sm².',
            ],
          },
        ],
      },
      {
        numberLabel: '2-bob',
        title: 'Fales teoremasi va uchburchaklar o‘xshashligi',
        summary:
          'Proporsional kesmalar, uchburchaklar o‘xshashligining 3 ta alomati, bissektrisa xossasi va o‘xshash shakllar yuzalari nisbati.',
        blocks: [
          { type: 'heading', text: '2.1. Falesning umumlashtirilgan teoremasi' },
          {
            type: 'paragraph',
            text: 'Burchak tomonlarini kesuvchi parallel to‘g‘ri chiziqlar uning tomonlarida proporsional kesmalar ajratadi. Uchburchakning o‘rta chizig‘i uning ikki tomoni o‘rtalarini tutashtiruvchi kesma bo‘lib, uchinchi tomonga parallel va uning yarmiga tengdir.',
          },
          {
            type: 'callout',
            variant: 'rule',
            title: 'UCHBURCHAKLAR O‘XSHASHLIGINING 3 ALOMATI',
            lines: [
              '1-alomat (BB): Agar bir uchburchakning ikki burchagi ikkinchi uchburchakning ikki burchagiga teng bo‘lsa, ular o‘xshashdir.',
              '2-alomat (TBT): Ikki tomoni proporsional va ular orasidagi burchaklari teng bo‘lsa, uchburchaklar o‘xshash.',
              '3-alomat (TTT): Uchala tomoni mos ravishda proporsional bo‘lsa, uchburchaklar o‘xshash.',
              'Muhim xossa: O‘xshashlik koeffitsiyenti k bo‘lsa, perimetrlar nisbati k ga, yuzalar nisbati k² ga teng!',
            ],
          },
          {
            type: 'exercises',
            title: '2-bob mashqlari',
            items: [
              'O‘xshash ikki uchburchakning mos tomonlari 4 sm va 12 sm. Kichik uchburchakning yuzasi 15 sm² bo‘lsa, katta uchburchak yuzasini toping.',
              'ABC uchburchakda AB = 10, BC = 15, BD — burchak bissektrisasi. Agar AC = 20 bo‘lsa, AD va DC kesmalarni toping.',
            ],
          },
        ],
      },
      {
        numberLabel: '3-bob',
        title: 'Pifagor teoremasi va trigonometriya asoslari',
        summary:
          'To‘g‘ri burchakli uchburchakdagi metrik munosabatlar, sin, cos, tg, ctg ta’riflari va asosiy trigonometrik ayniyatlar.',
        blocks: [
          { type: 'heading', text: '3.1. Pifagor teoremasi va uning qo‘llanilishi' },
          {
            type: 'paragraph',
            text: 'To‘g‘ri burchakli uchburchakda gipotenuzaning kvadrati katetlar kvadratlarining yig‘indisiga teng: c² = a² + b². Shuningdek, to‘g‘ri burchak uchidan gipotenuzaga tushirilgan balandlik h uchun h² = a_c · b_c (katetlar proyeksiyalari ko‘paytmasi) munosabati o‘rinli.',
          },
          {
            type: 'table',
            headers: ['Burchak α', '0°', '30°', '45°', '60°', '90°'],
            rows: [
              ['sin α', '0', '1/2', '√2 / 2', '√3 / 2', '1'],
              ['cos α', '1', '√3 / 2', '√2 / 2', '1/2', '0'],
              ['tg α', '0', '√3 / 3', '1', '√3', 'mavjud emas'],
              ['ctg α', 'mavjud emas', '√3', '1', '√3 / 3', '0'],
            ],
          },
          {
            type: 'callout',
            variant: 'formula',
            title: 'ASOSIY TRIGONOMETRIK AYNIYATLAR',
            lines: [
              'sin²α + cos²α = 1',
              'tg α = sin α / cos α,    ctg α = cos α / sin α,    tg α · ctg α = 1',
              'Kosinuslar teoremasi: c² = a² + b² - 2ab·cos(γ)',
              'Sinuslar teoremasi:  a / sin(α) = b / sin(β) = c / sin(γ) = 2R',
            ],
          },
        ],
      },
      {
        numberLabel: '4-bob',
        title: 'Aylana, urinma va ichki/tashqi chizilgan burchaklar',
        summary:
          'Markaziy va ichki chizilgan burchaklar, kesishuvchi vatarlar va urunma-kesuvchi teoremalari hamda aylana uzunligi.',
        blocks: [
          { type: 'heading', text: '4.1. Aylanadagi burchaklar va kesmalar' },
          {
            type: 'bullets',
            items: [
              'Markaziy burchak o‘zi tiralgan yoyning gradus o‘lchoviga teng.',
              'Ichki chizilgan burchak o‘zi tiralgan yoyning yarmiga teng; diametrga tiralgan ichki burchak doimo 90° dir.',
              'Urinma urinish nuqtasiga o‘tkazilgan radiusga perpendikulyar bo‘ladi.',
              'Aylana uzunligi C = 2πR, doira yuzasi S = πR².',
            ],
          },
          {
            type: 'callout',
            variant: 'formula',
            title: 'VATAR VA URINMA METRIK TEOREMALARI',
            lines: [
              'Kesishuvchi ikki vatar: AE · EB = CE · ED',
              'Urinma va kesuvchi:    AK² = AB · AC  (K — urinish nuqtasi)',
              'Uchburchakka ichki chizilgan aylana radiusi: r = S / p  (p — yarim perimetr)',
              'To‘g‘ri burchakli uchburchakda: r = (a + b - c) / 2,   R = c / 2',
            ],
          },
        ],
      },
      {
        numberLabel: '5-bob',
        title: 'Yakuniy geometrik masalalar to‘plami',
        summary: '8–9-sinf o‘quvchilari uchun murakkablik darajasi ortib boruvchi 5 ta saralangan masala.',
        blocks: [
          {
            type: 'exercises',
            title: 'Mustaqil yechish uchun masalalar',
            items: [
              'Teng yonli trapetsiyaning asoslari 10 sm va 22 sm, yon tomoni 10 sm. Trapetsiyaning balandligi va yuzasini toping.',
              'Katetlari 9 sm va 12 sm bo‘lgan to‘g‘ri burchakli uchburchakka tashqi va ichki chizilgan aylanalar radiuslarini toping.',
              'Uchburchakning tomonlari 13, 14 va 15 sm. Geron formulasidan foydalanib uning yuzasini va eng kichik balandligini toping.',
              'Doira radiusi 6 sm, markaziy burchagi 60° bo‘lgan sektor yuzasini toping.',
            ],
          },
        ],
      },
    ],
    answerKey: {
      title: 'Geometriya 8–9-sinf mashqlarining javoblari',
      items: [
        '2-bob: 1) k = 12/4 = 3, S_katta = 15 · 3² = 135 sm²;   2) AD : DC = 10 : 15 = 2 : 3 ⇒ AD = 8, DC = 12.',
        '5-bob: 1) h = √(10² - 6²) = 8 sm, S = 128 sm²;   2) c = 15 sm, R = 7.5 sm, r = (9+12-15)/2 = 3 sm;   3) p = 21, S = 84 sm², eng kichik h = 2·84/15 = 11.2 sm;   4) S = π·36·60/360 = 6π sm².',
      ],
    },
  },
  {
    id: 'book-physics-8',
    storedFileName: 'fizika-8-sinf-toliq-darslik.pdf',
    originalFileName: 'Fizika_8-sinf_Issiqlik_va_Elektr.pdf',
    title: 'Fizika 8-sinf: Issiqlik hodisalari va Elektr toki',
    subtitle: 'Termodinamika, elektrostatika, o‘zgarmas tok va elektromagnetizm kursi',
    author: 'Malika Raximova',
    subject: 'Fizika',
    gradeLevel: '8-sinf',
    description:
      '8-sinf fizika fanining to‘liq nazariy va amaliy qo‘llanmasi. Issiqlik miqdori, agregat o‘zgarishlar, elektr maydon, Om va Joul-Lens qonunlari, elektr zanjirlarini hisoblash hamda magnit hodisalari laboratoriya misollari bilan tushuntirilgan.',
    accentHex: '#0369a1',
    chapters: [
      {
        numberLabel: '1-bob',
        title: 'Issiqlik harakati, ichki energiya va issiqlik miqdori',
        summary:
          'Harorat, issiqlik o‘tkazuvchanlik, konveksiya, nurlanish va jismni isitishda sarflanadigan issiqlik miqdori formulasi.',
        blocks: [
          { type: 'heading', text: '1.1. Ichki energiya va uni o‘zgartirish usullari' },
          {
            type: 'paragraph',
            text: 'Jismni tashkil etuvchi barcha zarralarning tartibsiz (issiqlik) harakatining kinetik energiyasi hamda ularning o‘zaro ta’sirlashish potensial energiyasining yig‘indisi jismning ichki energiyasi deyiladi. Ichki energiyani ikki xil usulda o‘zgartirish mumkin: mexanik ish bajarish orqali va issiqlik almashinuv (issiqlik o‘tkazuvchanlik, konveksiya, nurlanish) yo‘li bilan.',
          },
          {
            type: 'callout',
            variant: 'formula',
            title: 'ISSIQLIK MIQDORI FORMULALARI',
            lines: [
              'Isitish / sovutish:   Q = c · m · (t₂ - t₁) = c · m · Δt   [J]',
              'Yoqilg‘i yonishi:     Q = q · m     (q — solishtirma yonish issiqligi)',
              'Eritish / qotish:     Q = λ · m     (λ — solishtirma erish issiqligi)',
              'Bug‘lanish / kondensatsiya: Q = r · m   (r — solishtirma bug‘lanish issiqligi)',
              'Issiqlik balansi tenglamasi: Q_olingan = Q_berilgan',
            ],
          },
          {
            type: 'table',
            headers: ['Modda', 'Solishtirma issiqlik sig‘imi c (J/kg·°C)', 'Erish harorati (°C)', 'Solishtirma erish issiqligi λ (kJ/kg)'],
            rows: [
              ['Suv', '4200', '0 (muz)', '334'],
              ['Muz', '2100', '0', '334'],
              ['Alyuminiy', '920', '660', '390'],
              ['Temir / Po‘lat', '460', '1538', '270'],
              ['Mis', '400', '1085', '210'],
            ],
          },
          {
            type: 'callout',
            variant: 'example',
            title: 'NAMUNA MASALA: ISSIQLIK MIQDORI',
            lines: [
              'Masala: Massasi 2 kg bo‘lgan suvni 20 °C dan 100 °C gacha isitish uchun qancha issiqlik miqdori kerak?',
              'Berilgan: m = 2 kg,  t₁ = 20 °C,  t₂ = 100 °C,  c = 4200 J/(kg·°C).',
              'Yechish: Q = c · m · (t₂ - t₁) = 4200 · 2 · (100 - 20) = 8400 · 80 = 672 000 J = 672 kJ.',
              'Javob: 672 kJ.',
            ],
          },
        ],
      },
      {
        numberLabel: '2-bob',
        title: 'Termodinamika asoslari va issiqlik dvigatellari',
        summary: 'Termodinamikaning birinchi qonuni, gazning kengayishda bajargan ishi va issiqlik mashinasining FIK.',
        blocks: [
          { type: 'heading', text: '2.1. Termodinamikaning birinchi qonuni' },
          {
            type: 'paragraph',
            text: 'Sistemaga berilgan issiqlik miqdori Q uning ichki energiyasining o‘zgarishiga (ΔU) va tashqi kuchlarga qarshi ish bajarishiga (A) sarflanadi: Q = ΔU + A. Issiqlik dvigatelida isitgichdan olingan Q₁ issiqlikning bir qismi foydali mexanik ishga (A = Q₁ - Q₂) aylanadi, qolgan Q₂ qismi esa sovutgichga uzatiladi.',
          },
          {
            type: 'callout',
            variant: 'formula',
            title: 'ISSIQLIK MASHINASINING FOYDALI ISH KOEFFITSIYENTI (FIK)',
            lines: [
              'η = (A / Q₁) · 100% = ((Q₁ - Q₂) / Q₁) · 100%',
              'Ideal Karno mashinasi uchun maksimal FIK:  η_max = ((T₁ - T₂) / T₁) · 100%',
              'Bunda T₁ va T₂ — isitgich va sovutgichning Kelvin shkalasidagi mutlaq haroratlari (T = t°C + 273).',
            ],
          },
        ],
      },
      {
        numberLabel: '3-bob',
        title: 'Elektrostatika: Elektr zaryadi va Kulon qonuni',
        summary: 'Zaryadning saqlanish qonuni, elementar zaryad, Kulon qonuni va elektr maydon kuchlanganligi.',
        blocks: [
          { type: 'heading', text: '3.1. Elektr zaryadi va o‘zaro ta’sir kuchi' },
          {
            type: 'paragraph',
            text: 'Tabiatda ikki xil elektr zaryadi mavjud: musbat (+) va manfiy (-). Bir xil ishorali zaryadlar o‘zaro itarishadi, har xil ishorali zaryadlar tortishadi. Eng kichik bo‘linmas elektr zaryad elektron zaryadi bo‘lib, |e| = 1.6 · 10⁻¹⁹ Kl (Kulon) ga teng. Yopiq sistemada barcha jismlar zaryadlarining algebraik yig‘indisi o‘zgarmas saqlanadi.',
          },
          {
            type: 'callout',
            variant: 'formula',
            title: 'KULON QONUNI VA MAYDON KUCHLANGANLIGI',
            lines: [
              'F = k · |q₁ · q₂| / r²     (k = 9 · 10⁹ N·m²/Kl²)',
              'Elektr maydon kuchlanganligi:  E = F / q = k · |Q| / r²   [N/Kl yoki V/m]',
              'Elektr kuchlanishi (potensiallar farqi):  U = A / q   [Volt, V]',
            ],
          },
        ],
      },
      {
        numberLabel: '4-bob',
        title: 'O‘zgarmas elektr toki. Om va Joul-Lens qonunlari',
        summary: 'Tok kuchi, kuchlanish, qarshilik, o‘tkazgichlarni ketma-ket va parallel ulash hamda tokning ishi va quvvati.',
        blocks: [
          { type: 'heading', text: '4.1. Zanjirning bir qismi uchun Om qonuni' },
          {
            type: 'paragraph',
            text: 'Zanjirning bir qismidagi tok kuchi (I) shu qism uchlaridagi kuchlanishga (U) to‘g‘ri proporsional, uning elektr qarshiligiga (R) esa teskari proporsionaldir: I = U / R. O‘tkazgichning qarshiligi uning uzunligiga (l) to‘g‘ri, ko‘ndalang kesim yuzasiga (S) teskari proporsional bo‘lib, materialning solishtirma qarshiligiga (ρ) bog‘liq: R = ρ · l / S.',
          },
          {
            type: 'table',
            headers: ['Parametr', 'Ketma-ket ulash', 'Parallel ulash'],
            rows: [
              ['Tok kuchi (I)', 'I = I₁ = I₂ = ... (bir xil)', 'I = I₁ + I₂ + ... (taqsimlanadi)'],
              ['Kuchlanish (U)', 'U = U₁ + U₂ + ... (qo‘shiladi)', 'U = U₁ = U₂ = ... (bir xil)'],
              ['Umumiy qarshilik (R)', 'R = R₁ + R₂ + ...', '1/R = 1/R₁ + 1/R₂ + ...'],
            ],
          },
          {
            type: 'callout',
            variant: 'formula',
            title: 'TOKNING ISHI, QUVVATI VA JOUL-LENS QONUNI',
            lines: [
              'Elektr tokining ishi:   A = U · I · t = I² · R · t = (U² / R) · t   [Joul]',
              'Elektr tokining quvvati: P = U · I = I² · R = U² / R   [Vatt, W]',
              'Joul-Lens qonuni:       Q = I² · R · t   (o‘tkazgichda ajralgan issiqlik)',
            ],
          },
          {
            type: 'callout',
            variant: 'example',
            title: 'NAMUNA MASALA: PARALLEL ULASH',
            lines: [
              'Masala: Qarshiliklari R₁ = 6 Om va R₂ = 12 Om bo‘lgan ikki rezistor 24 V kuchlanishli tarmoqqa parallel ulandi. Umumiy qarshilikni va zanjirdagi umumiy tok kuchini toping.',
              'Yechish: 1/R = 1/6 + 1/12 = 3/12 = 1/4  ⇒  R = 4 Om.',
              'Umumiy tok kuchi: I = U / R = 24 / 4 = 6 A (bunda I₁ = 4 A, I₂ = 2 A).',
              'Javob: R = 4 Om, I = 6 A.',
            ],
          },
        ],
      },
      {
        numberLabel: '5-bob',
        title: 'Magnit maydon va yakuniy amaliy masalalar',
        summary: 'Doimiy magnitlar, tokli o‘tkazgichning magnit maydoni, Amper kuchi va nazorat savollari.',
        blocks: [
          { type: 'heading', text: '5.1. Amper kuchi va elektromagnit induksiya' },
          {
            type: 'paragraph',
            text: 'Magnit maydon harakatlanayotgan elektr zaryadlariga (tokli o‘tkazgichga) kuch bilan ta’sir ko‘rsatadi. Magnit maydon tomondan tokli o‘tkazgichga ta’sir etuvchi kuch Amper kuchi deyiladi: F_A = B · I · l · sin(α). Bu yerda B — magnit induksiya vektori (birligi Tesla, Tl).',
          },
          {
            type: 'exercises',
            title: 'Yakuniy test va masalalar',
            items: [
              'Massasi 500 g bo‘lgan alyuminiy idishni 20 °C dan 120 °C gacha qizdirish uchun qancha issiqlik kerak (c = 920 J/kg·°C)?',
              'Qarshiligi 20 Om bo‘lgan dazmoldan 5 A tok o‘tmoqda. 10 daqiqada qancha issiqlik ajraladi?',
              'Qarshiliklari 10 Om, 15 Om va 30 Om bo‘lgan uchta rezistor parallel ulanganda umumiy qarshilik qancha bo‘ladi?',
              'Mis simning uzunligi 100 m, kesim yuzasi 0.5 mm², solishtirma qarshiligi ρ = 0.017 Om·mm²/m. Sim qarshiligini toping.',
            ],
          },
        ],
      },
    ],
    answerKey: {
      title: 'Fizika 8-sinf masalalari javoblari',
      items: [
        '1) Q = 920 · 0.5 · 100 = 46 000 J = 46 kJ.',
        '2) t = 600 s; Q = I²·R·t = 25 · 20 · 600 = 300 000 J = 300 kJ.',
        '3) 1/R = 1/10 + 1/15 + 1/30 = 6/30 = 1/5 ⇒ R = 5 Om.',
        '4) R = 0.017 · 100 / 0.5 = 3.4 Om.',
      ],
    },
  },
  {
    id: 'book-physics-9',
    storedFileName: 'fizika-9-sinf-mexanika-va-optika.pdf',
    originalFileName: 'Fizika_9-sinf_Mexanika_Optika_Atom.pdf',
    title: 'Fizika 9-sinf: Mexanika, To‘lqinlar, Optika va Atom',
    subtitle: 'Kinematika, dinamika, saqlanish qonunlari, geometrik optika va yadro fizikasi',
    author: 'Malika Raximova',
    subject: 'Fizika',
    gradeLevel: '9-sinf',
    description:
      '9-sinf fizikasining barcha bo‘limlarini o‘z ichiga olgan akademik qo‘llanma. Grafik tahlillar, Nyuton qonunlari, impuls va energiyaning saqlanish qonunlari, linzalar formulasi hamda yadro reaksiyalari misollar bilan berilgan.',
    accentHex: '#0284c7',
    chapters: [
      {
        numberLabel: '1-bob',
        title: 'Kinematika: Harakat turlari va tenglamalari',
        summary: 'To‘g‘ri chiziqli tekis harakat, tekis tezlanuvchan harakat, erkin tushish va aylana bo‘ylab harakat.',
        blocks: [
          { type: 'heading', text: '1.1. Tekis va tekis tezlanuvchan harakat' },
          {
            type: 'paragraph',
            text: 'Kinematika jismlarning harakatini uni yuzaga keltiruvchi sabablarni (kuchlarni) hisobga olmasdan o‘rganadi. Agar jism teng vaqt oraliqlarida bir xil masofa bosib o‘tsa, bunday harakat tekis harakat deyiladi. Tezlikning vaqt birligi ichidagi o‘zgarishiga tezlanish (a) deyiladi.',
          },
          {
            type: 'callout',
            variant: 'formula',
            title: 'KINEMATIKANING ASOSIY TENGLAMALARI',
            lines: [
              'Tekis harakat:            x = x₀ + v · t',
              'Tezlanish:                a = (v - v₀) / t   [m/s²]',
              'Tezlik tenglamasi:        v = v₀ + a · t',
              'Ko‘chish formulalari:     S = v₀·t + (a·t²)/2   va   S = (v² - v₀²) / (2a)',
              'Aylana bo‘ylab harakat:   a_m = v² / R = ω² · R,    v = 2πR / T = 2πRν',
            ],
          },
        ],
      },
      {
        numberLabel: '2-bob',
        title: 'Dinamika: Nyuton qonunlari va tortishish',
        summary: 'Inersiya, massa, kuchlarning qo‘shilishi, Butun olam tortishish qonuni va ishqalanish kuchi.',
        blocks: [
          { type: 'heading', text: '2.1. Nyutonning uchta qonuni' },
          {
            type: 'bullets',
            items: [
              'Nyutonning 1-qonuni: Agar jismga boshqa jismlar ta’sir etmasa yoki ta’sirlar muvozanatlashgan bo‘lsa, jism tinch holatini yoki to‘g‘ri chiziqli tekis harakatini saqlaydi.',
              'Nyutonning 2-qonuni: Jismning olgan tezlanishi unga ta’sir etuvchi natijaviy kuchga to‘g‘ri, massasiga teskari proporsionaldir: F = m · a.',
              'Nyutonning 3-qonuni: Ikki jism bir-biriga miqdor jihatdan teng, yo‘nalish jihatdan qarama-qarshi kuchlar bilan ta’sir qiladi: F₁ = -F₂.',
            ],
          },
          {
            type: 'callout',
            variant: 'formula',
            title: 'TABIATDAGI ASOSIY KUCHLAR',
            lines: [
              'Butun olam tortishish kuchi:  F = G · (m₁ · m₂) / r²   (G = 6.67 · 10⁻¹¹ N·m²/kg²)',
              'Og‘irlik kuchi:               F_og‘ = m · g   (g ≈ 9.8 m/s²)',
              'Elastiklik kuchi (Guk qonuni): F_el = -k · Δx',
              'Sirpanish ishqalanish kuchi:  F_ishq = μ · N',
            ],
          },
        ],
      },
      {
        numberLabel: '3-bob',
        title: 'Saqlanish qonunlari: Impuls va Mexanik energiya',
        summary: 'Jism impulsi, impulsning saqlanish qonuni, mexanik ish, kinetik va potensial energiya.',
        blocks: [
          { type: 'heading', text: '3.1. Impuls va energiya' },
          {
            type: 'paragraph',
            text: 'Jism massasi bilan tezligining ko‘paytmasi jismning impulsi (harakat miqdori) deyiladi: p = m · v. Tashqi kuchlar ta’sir etmaydigan yopiq sistemada jismlar impulslarining vektor yig‘indisi o‘zgarmas saqlanadi (reaktiv harakat va to‘qnashuvlar asosi).',
          },
          {
            type: 'callout',
            variant: 'formula',
            title: 'ISH VA ENERGIYA FORMULALARI',
            lines: [
              'Mexanik ish:       A = F · S · cos(α)   [J]',
              'Quvvat:            N = A / t = F · v    [W]',
              'Kinetik energiya:  E_k = (m · v²) / 2',
              'Potensial energiya: E_p = m · g · h   (yoki prujina uchun: E_p = (k·x²)/2)',
              'To‘liq mexanik energiyaning saqlanishi: E_k1 + E_p1 = E_k2 + E_p2',
            ],
          },
        ],
      },
      {
        numberLabel: '4-bob',
        title: 'Tebranishlar, to‘lqinlar va geometrik optika',
        summary: 'Matematik va prujinali mayatniklar, to‘lqin uzunligi, yorug‘likning qaytishi, sinishi va yupqa linza formulasi.',
        blocks: [
          { type: 'heading', text: '4.1. Tebranma harakat va to‘lqinlar' },
          {
            type: 'paragraph',
            text: 'Matematik mayatnikning tebranish davri uning uzunligiga bog‘liq: T = 2π√(l/g). To‘lqin tezligi (v), to‘lqin uzunligi (λ) va chastota (ν) o‘zaro v = λ · ν formula bilan bog‘langan. Tovush to‘lqinlari havoda taxminan 340 m/s tezlik bilan tarqaladi.',
          },
          {
            type: 'callout',
            variant: 'formula',
            title: 'GEOMETRIK OPTIKA VA LINZALAR',
            lines: [
              'Yorug‘likning sinish qonuni (Snellius):  sin(α) / sin(γ) = n₂ / n₁',
              'Yupqa linza formulasi:   1/F = 1/d + 1/f',
              'Linzaning optik kuchi:   D = 1 / F   [dioptriya, dptr]',
              'Chiziqli kattalashtirish: Γ = f / d = H / h',
            ],
          },
        ],
      },
      {
        numberLabel: '5-bob',
        title: 'Atom tuzilishi, yadro fizikasi va yakuniy test',
        summary: 'Rezerford tajribasi, atom yadrosi tarkibi, izotoplar, radioaktiv yemirilish va yadro reaksiyalari.',
        blocks: [
          { type: 'heading', text: '5.1. Atom yadrosi va bog‘lanish energiyasi' },
          {
            type: 'paragraph',
            text: 'Atom yadrosi musbat zaryadli protonlar (Z) va elektr jihatdan neytral neytronlardan (N) tashkil topgan. Nuklonlarning umumiy soni massa soni deyiladi: A = Z + N. Alfa-yemirilishda yadro massasi 4 ga, zaryadi 2 ga kamayadi; beta-yemirilishda massa o‘zgarmaydi, zaryadi 1 ga ortadi.',
          },
          {
            type: 'exercises',
            title: '9-sinf yakuniy masalalari',
            items: [
              'Tinch holatdan 2 m/s² tezlanish bilan harakat boshlagan avtomobil 10 sekundda qancha masofa bosib o‘tadi va qanday tezlikka erishadi?',
              'Massasi 4 kg bo‘lgan jism 20 m balandlikdan erkin tushmoqda (g = 10 m/s²). Yerga urilish paytidagi kinetik energiyasi va tezligini toping.',
              'Fokus masofasi F = 20 sm bo‘lgan yig‘uvchi linzadan 30 sm masofada buyum joylashgan. Tasvir masofasini (f) va optik kuchni (D) toping.',
              '²³⁸₉₂U yadrosi bitta alfa-zarra chiqarib yemirilganda qanday yangi yadro (massa va zaryad soni) hosil bo‘ladi?',
            ],
          },
        ],
      },
    ],
    answerKey: {
      title: 'Fizika 9-sinf masalalari javoblari',
      items: [
        '1) S = (2 · 10²)/2 = 100 m;   v = 2 · 10 = 20 m/s.',
        '2) E_k = E_p = mgh = 4 · 10 · 20 = 800 J;   v = √(2gh) = √400 = 20 m/s.',
        '3) D = 1 / 0.2 = 5 dptr;   1/f = 1/20 - 1/30 = 1/60 ⇒ f = 60 sm.',
        '4) Massa soni A = 238 - 4 = 234, zaryad soni Z = 92 - 2 = 90 (²³⁴₉₀Th, Toriy).',
      ],
    },
  },
  {
    id: 'book-english-8-9',
    storedFileName: 'ingliz-tili-8-9-sinf-toliq-qollanma.pdf',
    originalFileName: 'English_Grammar_Reading_8-9_Complete.pdf',
    title: 'English Grammar & Reading (8–9-sinflar uchun to‘liq qo‘llanma)',
    subtitle: 'Tenses, Passive Voice, Conditionals, Reported Speech & Academic Reading',
    author: 'Dilnoza Tursunova',
    subject: 'Ingliz tili',
    gradeLevel: '8–9-sinflar',
    description:
      '8–9-sinf o‘quvchilari uchun ingliz tili grammatikasi va o‘qib tushunish (Reading Comprehension) ko‘nikmalarini rivojlantiruvchi to‘liq darslik. Har bir qoida o‘zbekcha izohlar, qiyosiy jadvallar, matnlar va javoblar bilan berilgan.',
    accentHex: '#4338ca',
    chapters: [
      {
        numberLabel: 'Chapter 1',
        title: 'Mastering the English Tense System',
        summary: 'Complete comparison of Present, Past, and Future tenses with time markers, formulas, and common pitfalls.',
        blocks: [
          { type: 'heading', text: '1.1. Present, Past, and Future Core Tenses' },
          {
            type: 'paragraph',
            text: 'Ingliz tilida zamonlar tizimi harakatning vaqtini (Present, Past, Future) hamda uning xarakterini (Simple, Continuous, Perfect) birlashtiradi. To‘g‘ri zamonni tanlashda gapdagi vaqt ko‘rsatkichlariga (signal words) hamda kontekstga e’tibor berish zarur.',
          },
          {
            type: 'table',
            headers: ['Zamon nomi', 'Formula (S + ...)', 'Asosiy qo‘llanilishi', 'Misol'],
            rows: [
              ['Present Simple', 'V₁ / V₁+s(es)', 'Odatiy ish-harakat, umumiy haqiqat', 'Water boils at 100°C.'],
              ['Present Continuous', 'am/is/are + V-ing', 'Hozir ayni damda davom etayotgan ish', 'She is solving a math problem now.'],
              ['Present Perfect', 'have/has + V₃', 'Natijasi hozir bilan bog‘liq tugallangan ish', 'We have already finished the test.'],
              ['Past Simple', 'V₂ / V-ed', 'O‘tgan aniq vaqtda sodir bo‘lgan harakat', 'They visited Samarkand last week.'],
              ['Past Continuous', 'was/were + V-ing', 'O‘tgan ma’lum bir paytda davom etgan ish', 'I was reading when you called.'],
              ['Future Simple', 'will + V₁', 'Kelajakdagi qaror, taxmin yoki va’da', 'I will help you with homework.'],
            ],
          },
          {
            type: 'callout',
            variant: 'tip',
            title: 'PRESENT PERFECT vs PAST SIMPLE FARQI',
            lines: [
              '• Past Simple aniq o‘tgan vaqt bilan ishlatiladi: yesterday, in 2022, two days ago, last month.',
              '• Present Perfect aniq vaqt ko‘rsatilmaganda yoki hozirgi natija muhim bo‘lganda ishlatiladi: already, yet, just, ever, never, since, for.',
              'Misol: "I lost my key yesterday." (qachonligi aniq) vs "I have lost my key!" (hozir eshikni ocholmayapman).',
            ],
          },
        ],
      },
      {
        numberLabel: 'Chapter 2',
        title: 'Passive Voice & Reported Speech',
        summary: 'Transformations from Active to Passive Voice across all tenses, plus rules of Indirect/Reported Speech.',
        blocks: [
          { type: 'heading', text: '2.1. Majhul nisbat (The Passive Voice)' },
          {
            type: 'paragraph',
            text: 'Majhul nisbatda (be + V₃) ish-harakatni bajaruvchi shaxs emas, balki harakatning o‘zi yoki uning obyekti muhim bo‘ladi. Agar bajaruvchini ko‘rsatish zarur bo‘lsa, "by" predlogidan foydalaniladi.',
          },
          {
            type: 'callout',
            variant: 'formula',
            title: 'PASSIVE VOICE FORMULAS',
            lines: [
              'Present Simple Passive:   am / is / are + V₃     → "Books are kept in the library."',
              'Past Simple Passive:      was / were + V₃        → "The school was built in 2018."',
              'Future Simple Passive:    will be + V₃           → "The results will be announced tomorrow."',
              'Present Perfect Passive:  have / has been + V₃   → "The homework has been checked."',
            ],
          },
          { type: 'heading', text: '2.2. Ko‘chirma va o‘zlashtirma gap (Reported Speech)' },
          {
            type: 'paragraph',
            text: 'Birovning gapini o‘zlashtirib aytganda bosh gap o‘tgan zamonda bo‘lsa (He said that...), ergash gapdagi zamon bir pog‘ona orqaga suriladi (Sequence of Tenses): Present Simple → Past Simple, Present Continuous → Past Continuous, Past Simple / Present Perfect → Past Perfect, will → would, can → could.',
          },
        ],
      },
      {
        numberLabel: 'Chapter 3',
        title: 'Conditionals & Modal Verbs',
        summary: 'Zero, First, Second, and Third Conditional sentences with modal verbs for obligation, advice, and deduction.',
        blocks: [
          { type: 'heading', text: '3.1. Shart ergash gaplar (Conditionals 0, 1, 2, 3)' },
          {
            type: 'table',
            headers: ['Turi', 'Tuzilishi (If-clause + Main clause)', 'Ma’nosi', 'Misol'],
            rows: [
              ['Zero (0)', 'If + Present Simple, Present Simple', 'Doimiy haqiqat, tabiat qonuni', 'If you heat ice, it melts.'],
              ['First (1)', 'If + Present Simple, will + V₁', 'Kelajakdagi real ehtimol', 'If you study hard, you will pass.'],
              ['Second (2)', 'If + Past Simple, would + V₁', 'Hozir/kelajakdagi xayoliy holat', 'If I had a million, I would build a lab.'],
              ['Third (3)', 'If + Past Perfect, would have + V₃', 'O‘tmishdagi amalga oshmagan shart', 'If she had left earlier, she would have caught the bus.'],
            ],
          },
          {
            type: 'callout',
            variant: 'rule',
            title: 'ASOSIY MODAL FE’LLAR',
            lines: [
              'must / have to — majburiyat (must: ichki zarurat, have to: tashqi qoida)',
              'should / ought to — maslahat va tavsiya ("You should review your notes.")',
              'may / might / could — ehtimollik ("It might rain this afternoon.")',
              'mustn’t vs don’t have to — mustn’t = taqiqlangan, don’t have to = shart emas.',
            ],
          },
        ],
      },
      {
        numberLabel: 'Chapter 4',
        title: 'Academic Reading Passages & Vocabulary',
        summary: 'Three full academic reading texts on science, technology, and Uzbek heritage with comprehension questions.',
        blocks: [
          { type: 'heading', text: 'Text 1: The Legacy of Mirzo Ulugbek’s Observatory' },
          {
            type: 'paragraph',
            text: 'In the 15th century, Samarkand became one of the greatest centers of astronomy and mathematics in the world. Mirzo Ulugbek, a scholar and ruler, built a monumental three-story observatory equipped with a gigantic marble sextant measuring over 40 meters in radius. Using this precision instrument, Ulugbek and his team calculated the length of the sidereal year with an error of less than one minute compared to modern atomic measurements. His famous astronomical catalog, "Zij-i-Sultani," listed the exact positions of 992 stars and served as a standard reference across Europe and Asia for centuries.',
          },
          { type: 'heading', text: 'Text 2: How Artificial Intelligence Assists Modern Education' },
          {
            type: 'paragraph',
            text: 'Digital classrooms are transforming how students practice complex subjects. Rather than replacing teachers, adaptive software analyzes which topics a learner finds challenging and suggests targeted exercises. For instance, if a student struggles with quadratic equations or English passive structures, an intelligent platform provides step-by-step explanations and immediate feedback. However, educators emphasize that critical thinking, creativity, and collaborative discussion among classmates remain irreplaceable human skills.',
          },
          {
            type: 'exercises',
            title: 'Reading Comprehension & Grammar Exercises',
            items: [
              'According to Text 1, what was the approximate error of Ulugbek’s calculation of the sidereal year?',
              'In Text 2, what role does adaptive software play in modern classrooms?',
              'Choose the correct form: By the time we arrived at the station, the train ___ (already / leave).',
              'Rewrite in Passive Voice: "Olimjon Karimov wrote a comprehensive algebra textbook."',
              'Complete the 2nd Conditional: "If I ___ (know) the answer, I ___ (tell) you right away."',
            ],
          },
        ],
      },
      {
        numberLabel: 'Chapter 5',
        title: 'Structured Essay Writing Guide',
        summary: 'How to write a clear 4-paragraph opinion or problem-solution essay with academic linking words.',
        blocks: [
          { type: 'heading', text: '5.1. 4-qismli insho tuzilishi (Essay Blueprint)' },
          {
            type: 'bullets',
            items: [
              '1. Introduction: Mavzuni umumiy gap bilan ochish + shaxsiy pozitsiyani (Thesis statement) aniq bayon etish.',
              '2. Body Paragraph 1: Birinchi asosiy argument + aniq hayotiy misol (For example / For instance).',
              '3. Body Paragraph 2: Ikkinchi argument yoki qarshi fikrni tahlil qilish (On the other hand / Furthermore).',
              '4. Conclusion: Asosiy fikrlarni yangicha so‘zlar bilan umumlashtirish (In conclusion / To sum up).',
            ],
          },
        ],
      },
    ],
    answerKey: {
      title: 'English Grammar & Reading Answer Key',
      items: [
        '1) Less than one minute compared to modern measurements.',
        '2) It analyzes challenging topics and provides targeted practice with immediate feedback, supporting (not replacing) teachers.',
        '3) had already left (Past Perfect).',
        '4) A comprehensive algebra textbook was written by Olimjon Karimov.',
        '5) If I knew the answer, I would tell you right away.',
      ],
    },
  },
];
