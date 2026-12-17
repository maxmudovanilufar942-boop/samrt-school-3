import type { BookBlueprint } from './libraryPdfBuilder.ts';

export const LIBRARY_CATALOG_PART_2: BookBlueprint[] = [
  {
    id: 'book-ona-tili-8-9',
    storedFileName: 'ona-tili-8-9-sintaksis-qollanma.pdf',
    originalFileName: 'Ona_tili_8-9-sinf_Sintaksis_va_Punktuatsiya.pdf',
    title: 'Ona tili 8–9-sinf: Sintaksis, Gap bo‘laklari va Punktuatsiya',
    subtitle: 'So‘z birikmasi, sodda va qo‘shma gaplar tahlili hamda imlo qoidalari',
    author: 'Gulnora Sadullayeva',
    subject: 'Ona tili va adabiyot',
    gradeLevel: '8–9-sinflar',
    description:
      '8–9-sinflar uchun ona tili sintaksisi va punktuatsiya bo‘yicha tizimli o‘quv qo‘llanma. So‘z birikmalarining bog‘lanish usullari, bosh va ikkinchi darajali bo‘laklar, ergashgan va bog‘langan qo‘shma gaplar hamda tinish belgilari qoidalari misollar bilan yoritilgan.',
    accentHex: '#b45309',
    chapters: [
      {
        numberLabel: '1-bob',
        title: 'So‘z birikmasi va sintaktik aloqa turlari',
        summary: 'Tobe va hokim so‘z munosabati, moslashuv, boshqaruv va bitishuv aloqalari.',
        blocks: [
          { type: 'heading', text: '1.1. So‘z birikmasining tuzilishi' },
          {
            type: 'paragraph',
            text: 'Ikki yoki undan ortiq mustaqil so‘zning ma’no va grammatik jihatdan tobelanish asosida birikishi so‘z birikmasi deyiladi. So‘z birikmasi ikki qismdan iborat bo‘ladi: tobe so‘z (izohlovchi qism) va hokim so‘z (izohlanuvchi qism). Masalan, "qiziqarli kitob" birikmasida "kitob" — hokim so‘z, "qiziqarli" — tobe so‘zdir. Ega va kesim munosabati so‘z birikmasi emas, balki gap (predikativ qo‘shilma) hisoblanadi.',
          },
          {
            type: 'table',
            headers: ['Aloqa turi', 'Grammatik vositasi', 'Misollar', 'Izoh'],
            rows: [
              ['Moslashuv', 'Qaratqich (-ning) va egalik (-i, -si) qo‘shimchalari', 'maktabning kutubxonasi, mening daftarim', 'Hokim va tobe so‘z shaxs-sonda moslashadi'],
              ['Boshqaruv', 'Tushum, jo‘nalish, o‘rin-payt, chiqish kelishiklari yoki ko‘makchilar', 'kitobni o‘qimoq, maktabga bormoq, qalam bilan yozmoq', 'Hokim so‘z tobe so‘zdan ma’lum kelishikni talab qiladi'],
              ['Bitishuv', 'Qo‘shimchasiz, faqat ohang va tartib orqali', 'tez yugurmoq, baland bino, o‘qib chiqmoq', 'Tobe so‘z ko‘pincha sifat, ravish yoki ravishdosh bo‘ladi'],
            ],
          },
        ],
      },
      {
        numberLabel: '2-bob',
        title: 'Gap bo‘laklari: Bosh va ikkinchi darajali bo‘laklar',
        summary: 'Ega va kesim (ot kesim, fe’l kesim), to‘ldiruvchi, aniqlovchi va hol turlari.',
        blocks: [
          { type: 'heading', text: '2.1. Gapning bosh bo‘laklari' },
          {
            type: 'paragraph',
            text: 'Ega va kesim gapning grammatik asosini tashkil etadi. Ega kim? nima? qayer? so‘roqlariga javob berib, ish-harakat yoki holatning bajaruvchisini bildiradi. Kesim esa eganing harakati, holati yoki belgisini tasdiqlaydi (nima qildi? qanday? kimdir?).',
          },
          {
            type: 'callout',
            variant: 'rule',
            title: 'IKKINCHI DARAJALI BO‘LAKLAR TASNIFI',
            lines: [
              '1. To‘ldiruvchi: vositasiz (kimni? nimani? — tushum kelishigi) va vositali (kimga? nimadan? kim haqida?).',
              '2. Aniqlovchi: sifatlovchi (qanday? qaysi?), qaratqich (kimning? nimaning?) va izohlovchi.',
              '3. Hol: o‘rin (qayerda?), payt (qachon?), ravish (qanday?), miqdor-daraja (qancha?), sabab (nima sababdan?), maqsad (nima maqsadda?).',
            ],
          },
        ],
      },
      {
        numberLabel: '3-bob',
        title: 'Gapning uyushiq va ajratilgan bo‘laklari, undalma va kirish so‘zlar',
        summary: 'Gapda bir xil so‘roqqa javob bo‘ladigan uyushiq bo‘laklar, umumlashtiruvchi so‘zlar hamda tinish belgilari.',
        blocks: [
          { type: 'heading', text: '3.1. Uyushiq bo‘laklarda tinish belgilari' },
          {
            type: 'paragraph',
            text: 'Gapda bir xil sintaktik vazifada kelib, bir xil so‘roqqa javob bo‘luvchi va teng bog‘lovchilar yoki sanash ohangi bilan bog‘lanuvchi bo‘laklar uyushiq bo‘laklar deyiladi. Agar umumlashtiruvchi so‘z uyushiq bo‘laklardan oldin kelsa, undan keyin ikki nuqta (:), agar keyin kelsa, undan oldin tire (—) qo‘yiladi.',
          },
          {
            type: 'callout',
            variant: 'example',
            title: 'NAMUNA TAHLIL',
            lines: [
              'Gap: "Kutubxonada hamma fanlar: matematika, fizika, ona tili va informatika darsliklari jamlangan."',
              'Izoh: "hamma fanlar" — umumlashtiruvchi so‘z; undan keyin ikki nuqta qo‘yilgan.',
              'Undalma misoli: "Aziz o‘quvchilar, har kuni kamida o‘ttiz daqiqa badiiy kitob o‘qing!"',
            ],
          },
        ],
      },
      {
        numberLabel: '4-bob',
        title: 'Qo‘shma gaplar sintaksisi',
        summary: 'Bog‘langan, ergashgan va bog‘lovchisiz qo‘shma gaplarning turlari va tahlili.',
        blocks: [
          { type: 'heading', text: '4.1. Qo‘shma gaplarning uch asosiy turi' },
          {
            type: 'bullets',
            items: [
              'Bog‘langan qo‘shma gap: teng huquqli sodda gaplarning teng bog‘lovchilar (va, hamda, ammo, lekin, biroq, yo, yoki) yordamida birikishi. Masalan: "Qo‘ng‘iroq chalindi va dars boshlandi."',
              'Ergashgan qo‘shma gap: bir sodda gapning (ergash gap) boshqa bir sodda gapga (bosh gap) tobe bo‘lib, uni izohlashi. Ergash gap turlari: ega, kesim, to‘ldiruvchi, aniqlovchi, payt, o‘rin, sabab, maqsad, shart, to‘siqsiz, o‘xshatish, natija.',
              'Bog‘lovchisiz qo‘shma gap: qismlar bog‘lovchilarsiz, faqat ohang va tinish belgilari (vergul, nuqtali vergul, ikki nuqta, tire) orqali birikadi.',
            ],
          },
        ],
      },
      {
        numberLabel: '5-bob',
        title: 'Punktuatsiya qoidalari va amaliy mashqlar',
        summary: 'Tire, ikki nuqta, vergul va qo‘shtirnoq ishlatilishi hamda tahlil topshiriqlari.',
        blocks: [
          {
            type: 'exercises',
            title: 'Sintaktik tahlil va imlo topshiriqlari',
            items: [
              '"O‘quvchining bilimi — uning eng katta boyligidir" gapida nima uchun tire qo‘yilganini izohlang va gap bo‘laklariga ajrating.',
              '"Ilm izlagan kishi cho‘qqiga chiqadi" gapidagi so‘z birikmalarini ajratib, ularning aloqa turini (moslashuv, boshqaruv, bitishuv) aniqlang.',
              '"Agar har kuni muntazam mashq qilsangiz, natijangiz albatta yaxshilanadi" qo‘shma gapining turini aniqlang.',
              'Quyidagi so‘zlardan imloviy jihatdan to‘g‘rilarini tanlang: (mas’uliyat / masuliyat), (ma’naviyat / manaviyat), (taassurot / tasurot).',
            ],
          },
        ],
      },
    ],
    answerKey: {
      title: 'Ona tili 8–9-sinf topshiriqlari javoblari',
      items: [
        '1) Ega ("bilimi") va ot kesim ("boyligidir") bog‘lamasiz kelgani uchun orasiga tire qo‘yilgan.',
        '2) "o‘quvchining bilimi" — moslashuv; "ilm izlagan" — boshqaruv (belgisiz tushum); "cho‘qqiga chiqadi" — boshqaruv.',
        '3) Shart ergash gapli qo‘shma gap ("agar ... -sangiz").',
        '4) To‘g‘ri shakllar: mas’uliyat, ma’naviyat, taassurot.',
      ],
    },
  },
  {
    id: 'book-adabiyot-8-9',
    storedFileName: 'ozbek-adabiyoti-xrestomatiya-8-9.pdf',
    originalFileName: 'Ozbek_Adabiyoti_Xrestomatiya_8-9-sinf.pdf',
    title: 'O‘zbek adabiyoti xrestomatiyasi (8–9-sinflar)',
    subtitle: 'Xalq og‘zaki ijodi, mumtoz adabiyot namunalari va XX asr o‘zbek nasri',
    author: 'Gulnora Sadullayeva',
    subject: 'Ona tili va adabiyot',
    gradeLevel: '8–9-sinflar',
    description:
      'O‘zbek adabiyotining eng sara namunalarini jamlagan to‘liq xrestomatiya va tahlil qo‘llanmasi. «Alpomish» dostoni, Alisher Navoiy g‘azallari va «Farhod va Shirin», Bobur ruboiylari, Abdulla Qodiriy, Cho‘lpon va Oybek asarlaridan parchalar hamda adabiy nazariya keltirilgan.',
    accentHex: '#be185d',
    chapters: [
      {
        numberLabel: '1-bob',
        title: 'Xalq og‘zaki ijodi va «Alpomish» dostoni',
        summary: 'O‘zbek xalq dostonchiligi, «Alpomish» dostonining g‘oyaviy-badiiy xususiyatlari va qahramonlik timsollari.',
        blocks: [
          { type: 'heading', text: '1.1. «Alpomish» — xalq qahramonlik eposi' },
          {
            type: 'paragraph',
            text: '«Alpomish» dostoni o‘zbek xalq og‘zaki ijodining shoh asarlaridan biridir. Asarda Qo‘ng‘irot elining mard o‘g‘loni Hakimbek (Alpomish)ning jasorati, Barchinoyning sadoqati, el-yurt birligi, do‘stlik va vatanparvarlik g‘oyalari yuksak badiiy mahorat bilan kuylangan. Dostonning eng mashhur nusxasi Fozil Yo‘ldosh o‘g‘lidan yozib olingan.',
          },
          {
            type: 'callout',
            variant: 'tip',
            title: 'DOSTONDAGI ASOSIY TIMSOLLAR VA G‘OYALAR',
            lines: [
              '• Alpomish (Hakimbek) — mardlik, adolat, el-yurt himoyachisi timsoli.',
              '• Barchinoy — oqila, matonatli va sadoqatli o‘zbek ayoli timsoli.',
              '• Qorajon — chin do‘stlik va birodarlik ramzi.',
              '• Asosiy g‘oya: tarqoq elni birlashtirish, adolatni qaror toptirish va vatanga sadoqat.',
            ],
          },
        ],
      },
      {
        numberLabel: '2-bob',
        title: 'Alisher Navoiy — so‘z mulkining sultoni',
        summary: 'Navoiyning hayot yo‘li, g‘azaliyot olami, aruz vazni va «Xamsa» dostonlari tahlili.',
        blocks: [
          { type: 'heading', text: '2.1. «Kecha kelgumdur debon...» va ma’rifiy g‘azallar' },
          {
            type: 'paragraph',
            text: 'Buyuk mutafakkir va shoir Alisher Navoiy (1441–1501) turkiy tilning cheksiz imkoniyatlarini o‘zining «Xazoyin ul-maoniy» devonlari hamda besh dostondan iborat «Xamsa» asari orqali butun dunyoga isbotladi. Uning «Hayrat ul-abror», «Farhod va Shirin», «Layli va Majnun», «Sab’ai sayyor» va «Saddi Iskandariy» dostonlari insonparvarlik, ilm-ma’rifat va halol mehnatni ulug‘laydi.',
          },
          {
            type: 'callout',
            variant: 'example',
            title: 'HIKMATLI BAYTLAR VA SHARHI',
            lines: [
              '«Kamol et kasb kim, olam uyidin / Sanga farz o‘lmag‘ay g‘amnok chiqmoq.»',
              'Sharhi: Inson bu dunyoda ilmu hunar va kamolot kasb etmog‘i lozim, toki hayotdan armon va nadomat bilan ketmasin.',
              '',
              '«Oz-oz o‘rganib dono bo‘lur, / Qatra-qatra yig‘ilib daryo bo‘lur.»',
              'Sharhi: Bilim sabr va muntazam mehnat bilan egallanadi.',
            ],
          },
        ],
      },
      {
        numberLabel: '3-bob',
        title: 'Zahiriddin Muhammad Bobur va Mumtoz she’riyat',
        summary: 'Bobur ruboiylari, «Boburnoma»ning tarixiy-badiiy qiymati hamda Nodira va Uvaysiy ijodi.',
        blocks: [
          { type: 'heading', text: '3.1. Bobur lirikasi va Vatan sog‘inchi' },
          {
            type: 'paragraph',
            text: 'Zahiriddin Muhammad Bobur (1483–1530) nafaqat yirik davlat arbobi va sarkarda, balki nozikta’b shoir va nasr ustasi hamdir. Uning «Boburnoma» asari jahon adabiyotida memuar janrining noyob durdonasi sanaladi. Bobur ruboiylarida vatan sog‘inchi, g‘urbatdagi kechinmalar va insoniy kamolot teran ifodalangan.',
          },
          {
            type: 'callout',
            variant: 'example',
            title: 'BOBUR RUBOIYSI',
            lines: [
              'Tole’ yo‘qi jonimg‘a balolig‘ bo‘ldi,',
              'Har ishniki ayladim, xatolig‘ bo‘ldi.',
              'O‘z yerni qo‘yib, Hind sori yuzlandim,',
              'Yo Rab, netayin, ne yuz qarolig‘ bo‘ldi.',
            ],
          },
        ],
      },
      {
        numberLabel: '4-bob',
        title: 'Jadid adabiyoti va XX asr o‘zbek romanchiligi',
        summary: 'Abdulla Qodiriy («O‘tkan kunlar»), Cho‘lpon («Kecha va kunduz»), Oybek («Qutlug‘ qon») va G‘afur G‘ulom ijodi.',
        blocks: [
          { type: 'heading', text: '4.1. Abdulla Qodiriy — o‘zbek romanchiligi asoschisi' },
          {
            type: 'paragraph',
            text: 'XX asr boshlarida jadid ma’rifatparvarlari millatni uyg‘otish va zamonaviy adabiyotni shakllantirish yo‘lida ulkan xizmat qildilar. Abdulla Qodiriyning «O‘tkan kunlar» romani o‘zbek adabiyotidagi ilk realistik roman bo‘lib, unda Otabek va Kumush muhabbati fonida XIX asr o‘rtalaridagi ijtimoiy-siyosiy tanazzul, yurt tinchligi va ma’naviy poklik masalalari yoritilgan.',
          },
          {
            type: 'table',
            headers: ['Adib', 'Asosiy asarlari', 'Adabiy o‘rni'],
            rows: [
              ['Abdulla Qodiriy', '«O‘tkan kunlar», «Mehrobdan chayon»', 'O‘zbek romanchiligi maktabi asoschisi'],
              ['Abdulhamid Cho‘lpon', '«Kecha va kunduz», «Uyg‘onish»', 'Yangicha she’riyat va erk kuychisi'],
              ['Oybek (Muso Toshmuhammad)', '«Navoiy», «Qutlug‘ qon»', 'Tarixiy-biografik roman ustasi'],
              ['G‘afur G‘ulom', '«Shum bola», «Sen yetim emassan»', 'Xalqona yumor va insonparvarlik kuychisi'],
            ],
          },
        ],
      },
      {
        numberLabel: '5-bob',
        title: 'Adabiyot nazariyasi va tahlil savollari',
        summary: 'She’riy san’atlar (tashbeh, istiora, mubolag‘a, tazod), janrlar va nazorat savollari.',
        blocks: [
          { type: 'heading', text: '5.1. Asosiy badiiy tasvir vositalari' },
          {
            type: 'bullets',
            items: [
              'Tashbeh (o‘xshatish): bir narsani boshqa bir narsaga o‘xshatish (yuzni oyga, qomatni sarvga).',
              'Tazod (qarshilantirish): baytda zid ma’noli so‘zlarni yonma-yon keltirish (kecha — kunduz, gul — tikan).',
              'Mubolag‘a (bo‘rttirish): voqea yoki belgini kuchaytirib tasvirlash («Alpomish»da yoy tortilishi).',
              'Talmeh: mashhur tarixiy yoki afsonaviy voqea va shaxslarga ishora qilish.',
            ],
          },
          {
            type: 'exercises',
            title: 'Adabiy tahlil savollari',
            items: [
              'Alisher Navoiy «Xamsa»siga kirgan beshta dostonning nomini tartib bilan sanang.',
              '«O‘tkan kunlar» romanida Yusufbek hoji obrazi orqali qanday ijtimoiy g‘oyalar ilgari suriladi?',
              'G‘azal bilan ruboiyning qofiyalanish tartibi va hajmi jihatidan farqini tushuntiring.',
            ],
          },
        ],
      },
    ],
    answerKey: {
      title: 'Adabiyot tahlil savollariga qisqa javoblar',
      items: [
        '1) «Hayrat ul-abror», «Farhod va Shirin», «Layli va Majnun», «Sab’ai sayyor», «Saddi Iskandariy».',
        '2) Yusufbek hoji — yurt birligi, ichki nizolarga barham berish, adolatli boshqaruv va halollik tarafdori bo‘lgan dono ota timsoli.',
        '3) G‘azal 3 baytdan 19 baytgacha bo‘lib aa, ba, ca... shaklida; ruboiy esa aniq 4 misradan (2 bayt) iborat bo‘lib, ko‘pincha a-a-b-a shaklida qofiyalanadi.',
      ],
    },
  },
  {
    id: 'book-informatika-8-9',
    storedFileName: 'informatika-python-dasturlash-8-9.pdf',
    originalFileName: 'Informatika_Python_va_Web_8-9-sinf.pdf',
    title: 'Informatika va Python dasturlash (8–9-sinflar)',
    subtitle: 'Sanoq sistemalari, mantiqiy amallar, Python algoritmlari va HTML/CSS asoslari',
    author: 'Olimjon Karimov',
    subject: 'Informatika',
    gradeLevel: '8–9-sinflar',
    description:
      '8–9-sinflar uchun informatika va dasturlash asoslari bo‘yicha to‘liq amaliy qo‘llanma. Ikkilik sanoq sistemasi, Bul algebrasi, Python dasturlash tilida shart va sikl operatorlari, ro‘yxatlar, funksiyalar hamda zamonaviy web sahifa yaratish misollar bilan yoritilgan.',
    accentHex: '#059669',
    chapters: [
      {
        numberLabel: '1-bob',
        title: 'Axborot o‘lchovi, sanoq sistemalari va mantiq asoslari',
        summary: 'Bit, bayt, ikkilik–o‘nlik–o‘n oltilik o‘tkazishlar va AND, OR, NOT mantiqiy amallari.',
        blocks: [
          { type: 'heading', text: '1.1. Sanoq sistemalari orasida o‘tish' },
          {
            type: 'paragraph',
            text: 'Kompyuter xotirasidagi barcha ma’lumotlar ikkilik sanoq sistemasida (0 va 1 bitlar ketma-ketligi ko‘rinishida) saqlanadi. O‘nlik sonni ikkilikka o‘tkazish uchun son 2 ga ketma-ket bo‘linadi va qoldiqlar oxiridan boshiga qarab yozib olinadi. 1 Bayt = 8 bit, 1 KB = 1024 bayt, 1 MB = 1024 KB.',
          },
          {
            type: 'table',
            headers: ['O‘nlik (10)', 'Ikkilik (2)', 'Sakkizlik (8)', 'O‘n oltilik (16)'],
            rows: [
              ['10', '1010', '12', 'A'],
              ['15', '1111', '17', 'F'],
              ['25', '11001', '31', '19'],
              ['255', '11111111', '377', 'FF'],
            ],
          },
          {
            type: 'callout',
            variant: 'formula',
            title: 'BUL ALGEBRASI (MANTIQIY AMALLAR)',
            lines: [
              '• AND (Kon’yunksiya, ∧): ikkala qiymat ham 1 bo‘lgandagina 1 qaytaradi.',
              '• OR  (Diz’yunksiya, ∨): kamida bittasi 1 bo‘lsa 1 qaytaradi.',
              '• NOT (Inkor, ¬):        0 ni 1 ga, 1 ni 0 ga aylantiradi.',
            ],
          },
        ],
      },
      {
        numberLabel: '2-bob',
        title: 'Python dasturlash asoslari va shart operatorlari',
        summary: 'O‘zgaruvchilar, ma’lumot turlari (int, float, str, bool), input/print va if-elif-else konstruksiyasi.',
        blocks: [
          { type: 'heading', text: '2.1. O‘zgaruvchilar va arifmetik amallar' },
          {
            type: 'paragraph',
            text: 'Python — o‘rganishga qulay, lekin sanoat va sun’iy intellektda eng keng qo‘llaniladigan zamonaviy dasturlash tilidir. Pythonda butun bo‘lish "//", qoldiq topish "%", darajaga ko‘tarish esa "**" operatori bilan bajariladi.',
          },
          {
            type: 'callout',
            variant: 'code',
            title: 'PYTHON KODI: BSB/CHSB NATIJASINI BAHOLASH DASTURI',
            lines: [
              'fb = int(input("Kunlik ball (0-10): "))',
              'bsb = int(input("BSB balli (0-50): "))',
              'chsb = int(input("CHSB balli (0-40): "))',
              'jami = fb + bsb + chsb',
              '',
              'if jami >= 86:',
              '    daraja = "5 (A’lo)"',
              'elif jami >= 71:',
              '    daraja = "4 (Yaxshi)"',
              'elif jami >= 56:',
              '    daraja = "3 (Qoniqarli)"',
              'else:',
              '    daraja = "2 (Qoniqarsiz)"',
              '',
              'print(f"Jami ball: {jami}/100 -> Baho: {daraja}")',
            ],
          },
        ],
      },
      {
        numberLabel: '3-bob',
        title: 'Takrorlanish operatorlari (for, while) va Funksiyalar',
        summary: 'Range funksiyasi, sonlar yig‘indisini hisoblash, tub sonlarni tekshirish va def funksiyalari.',
        blocks: [
          { type: 'heading', text: '3.1. Sikllar va rekursiv/oddiy funksiyalar' },
          {
            type: 'callout',
            variant: 'code',
            title: 'PYTHON KODI: TUB SONNI ANIQLASH FUNKSIYASI',
            lines: [
              'def tubmi(n: int) -> bool:',
              '    if n < 2:',
              '        return False',
              '    i = 2',
              '    while i * i <= n:',
              '        if n % i == 0:',
              '            return False',
              '        i += 1',
              '    return True',
              '',
              'tub_sonlar = [x for x in range(1, 51) if tubmi(x)]',
              'print("1 dan 50 gacha tub sonlar:", tub_sonlar)',
            ],
          },
        ],
      },
      {
        numberLabel: '4-bob',
        title: 'Ma’lumotlar tuzilmasi: Ro‘yxatlar, Satrlar va Lug‘atlar',
        summary: 'List metodlari (append, sort, slice), satrlar ustida amallar va dict (kalit-qiymat) tuzilmasi.',
        blocks: [
          { type: 'heading', text: '4.1. List va Dict bilan ishlash' },
          {
            type: 'paragraph',
            text: 'Ro‘yxat (list) tartiblangan va o‘zgaruvchan elementlar to‘plamidir: ballar = [45, 48, 39]. Lug‘at (dict) esa kalit-qiymat juftliklarini saqlaydi va tezkor qidiruv uchun juda qulay: student = {"ism": "Azizbek", "sinf": "8-A", "ball": 94}.',
          },
          {
            type: 'callout',
            variant: 'code',
            title: 'PYTHON KODI: SINF O‘RTACHA BALLINI HISOBLASH',
            lines: [
              'natijalar = {"Azizbek": 92, "Madina": 88, "Jasur": 79, "Sardor": 85}',
              'ortacha = sum(natijalar.values()) / len(natijalar)',
              'eng_yuqori = max(natijalar, key=natijalar.get)',
              'print(f"O‘rtacha ball: {ortacha:.1f}, Yetakchi: {eng_yuqori}")',
            ],
          },
        ],
      },
      {
        numberLabel: '5-bob',
        title: 'Web dasturlash (HTML5 va CSS3) va amaliy mashqlar',
        summary: 'HTML teglari, semantik tuzilma, CSS stillari va algoritmik masalalar to‘plami.',
        blocks: [
          { type: 'heading', text: '5.1. HTML5 sahifa skeleti' },
          {
            type: 'callout',
            variant: 'code',
            title: 'ODDIY HTML5 + CSS3 NAMUNASI',
            lines: [
              '<!DOCTYPE html>',
              '<html lang="uz">',
              '  <head><meta charset="UTF-8"><title>Maktab Kutubxonasi</title></head>',
              '  <body>',
              '    <header><h1>Elektron Kutubxona</h1></header>',
              '    <main><p>Barcha darsliklar bir joyda.</p></main>',
              '  </body>',
              '</html>',
            ],
          },
          {
            type: 'exercises',
            title: 'Amaliy topshiriqlar',
            items: [
              'O‘nlikdagi 45 sonini ikkilik sanoq sistemasiga o‘tkazing.',
              '100 ta belgidan iborat matn ASCII kodlashda (har bir belgi 1 bayt) necha bit xotira egallaydi?',
              'Pythonda `for i in range(2, 11, 2): print(i, end=" ")` kodi ekranga nimani chiqaradi?',
              'A = True, B = False bo‘lganda `(A and not B) or (not A)` mantiqiy ifodaning qiymatini toping.',
            ],
          },
        ],
      },
    ],
    answerKey: {
      title: 'Informatika va Python mashqlari javoblari',
      items: [
        '1) 45₁₀ = 101101₂ (32 + 8 + 4 + 1).',
        '2) 100 bayt · 8 = 800 bit.',
        '3) 2 4 6 8 10.',
        '4) (True and True) or False = True.',
      ],
    },
  },
  {
    id: 'book-tarix-8-9',
    storedFileName: 'tarix-8-9-sinf-toliq-konspekt.pdf',
    originalFileName: 'Tarix_8-9-sinf_Ozbekiston_va_Jahon_Tarixi.pdf',
    title: 'O‘zbekiston va Jahon tarixi (8–9-sinflar uchun to‘liq konspekt)',
    subtitle: 'Temuriylar Renessansi, O‘zbek xonliklari, Jadidchilik, Jahon tarixi va Mustaqillik',
    author: 'Gulnora Sadullayeva',
    subject: 'Tarix',
    gradeLevel: '8–9-sinflar',
    description:
      '8–9-sinf O‘zbekiston tarixi va Jahon tarixining eng muhim davrlarini qamrab olgan tizimli konspekt. Xronologik sanalar, tarixiy shaxslar, davlat tuzilmalari, madaniy yuksalish hamda nazorat savollari javoblari bilan berilgan.',
    accentHex: '#7c2d12',
    chapters: [
      {
        numberLabel: '1-bob',
        title: 'Amir Temur va Temuriylar Renessansi',
        summary: 'Markazlashgan davlat barpo etilishi, «Temur tuzuklari», Samarqand va Hirotdagi ilm-fan yuksalishi.',
        blocks: [
          { type: 'heading', text: '1.1. Amir Temur saltanati va davlat boshqaruvi' },
          {
            type: 'paragraph',
            text: '1370-yilda Amir Temur Movarounnahrda tarqoqlikka barham berib, qudratli markazlashgan davlat barpo etdi va Samarqandni poytaxt qildi. «Kuch — adolatdadir» shiori davlat siyosatining bosh tamoyiliga aylandi. Amir Temurning harbiy, huquqiy va boshqaruv qarashlari «Temur tuzuklari» asarida o‘z aksini topgan.',
          },
          {
            type: 'callout',
            variant: 'tip',
            title: 'TEMURIYLAR DAVRI BUYUK ALLOMALARI',
            lines: [
              '• Mirzo Ulug‘bek (1394–1449): Samarqand madrasasi va rasadxonasi asoschisi, «Ziji jadidi Ko‘ragoniy» muallifi.',
              '• Qozizoda Rumiy, Ali Qushchi, G‘iyosiddin Jamshid Koshiy: astronomiya va matematika maktabi.',
              '• Alisher Navoiy (1441–1501) va Kamoliddin Behzod: Hirot adabiy va miniatyura maktabi.',
            ],
          },
        ],
      },
      {
        numberLabel: '2-bob',
        title: 'O‘zbek xonliklari davri (XVI–XIX asrlar)',
        summary: 'Shayboniylar, Buxoro amirligi, Xiva va Qo‘qon xonliklarining siyosiy, iqtisodiy va madaniy hayoti.',
        blocks: [
          { type: 'heading', text: '2.1. Uch o‘zbek xonligining shakllanishi' },
          {
            type: 'paragraph',
            text: 'XVI asr boshlarida Shayboniyxon boshchiligida Movarounnahrda yangi davlat barpo etildi. Keyinchalik XVII–XVIII asrlarga kelib mintaqada uchta mustaqil davlat — Buxoro amirligi (Mang‘itlar sulolasi, 1756-yildan), Xiva xonligi (Qo‘ng‘irotlar sulolasi) hamda Qo‘qon xonligi (Minglar sulolasi, 1709-yildan) faoliyat yuritdi.',
          },
          {
            type: 'table',
            headers: ['Davlat nomi', 'Poytaxti', 'Asosiy sulolalar', 'Mashhur hukmdorlari'],
            rows: [
              ['Buxoro xonligi / amirligi', 'Buxoro', 'Shayboniylar, Ashtarxoniylar, Mang‘itlar', 'Abdullaxon II, Amir Shohmurod'],
              ['Xiva xonligi', 'Urganch, Xiva', 'Arabshohiylar, Qo‘ng‘irotlar', 'Abulg‘oziy Bahodirxon, Muhammad Rahimxon II (Feruz)'],
              ['Qo‘qon xonligi', 'Qo‘qon', 'Minglar sulolasi', 'Norbo‘tabiy, Olimxon, Umarxon'],
            ],
          },
        ],
      },
      {
        numberLabel: '3-bob',
        title: 'Jadidchilik harakati va Milliy uyg‘onish',
        summary: 'Usuli jadid maktablari, matbuot, teatr va jadid ma’rifatparvarlarining xizmatlari.',
        blocks: [
          { type: 'heading', text: '3.1. Ma’rifat va taraqqiyot g‘oyalari' },
          {
            type: 'paragraph',
            text: 'XIX asr oxiri – XX asr boshlarida Turkistonda jadidchilik harakati vujudga keldi. Mahmudxo‘ja Behbudiy, Munavvarqori Abdurashidxonov, Abdulla Avloniy, Fitrat va Cho‘lpon yangi usuldagi maktablar ochdilar, «Oyina», «Taraqqiy», «Sadoi Turkiston» kabi gazeta va jurnallar chop etdilar hamda iqtidorli yoshlarni chet elga o‘qishga yubordilar.',
          },
        ],
      },
      {
        numberLabel: '4-bob',
        title: 'Jahon tarixining asosiy bosqichlari',
        summary: 'Buyuk geografik kashfiyotlar, Sanoat inqilobi, XIX–XX asrlar xalqaro munosabatlari.',
        blocks: [
          { type: 'heading', text: '4.1. Yangi va Eng yangi davr voqealari' },
          {
            type: 'bullets',
            items: [
              '1492-yil: Xristofor Kolumb ekspeditsiyasi Amerika qit’asiga yetib bordi (Buyuk geografik kashfiyotlar davri).',
              'XVIII asr ikkinchi yarmi: Angliyada Sanoat inqilobi boshlandi (bug‘ mashinasi, fabrika ishlab chiqarishi).',
              '1945-yil 24-oktabr: Birlashgan Millatlar Tashkiloti (BMT) tuzildi.',
            ],
          },
        ],
      },
      {
        numberLabel: '5-bob',
        title: 'Mustaqil O‘zbekiston tarixi va xronologik test',
        summary: '1991-yil Mustaqillik deklaratsiyasi, Konstitutsiya va yangi taraqqiyot bosqichlari.',
        blocks: [
          { type: 'heading', text: '5.1. Mustaqillikning bosh sanalari' },
          {
            type: 'table',
            headers: ['Sana', 'Tarixiy voqea'],
            rows: [
              ['1989-yil 21-oktabr', 'O‘zbek tiliga davlat tili maqomi berildi'],
              ['1991-yil 31-avgust / 1-sentabr', 'O‘zbekiston Respublikasining Davlat mustaqilligi e’lon qilindi'],
              ['1991-yil 18-noyabr', 'Davlat bayrog‘i qabul qilindi'],
              ['1992-yil 2-mart', 'O‘zbekiston BMTga teng huquqli a’zo bo‘ldi'],
              ['1992-yil 8-dekabr', 'O‘zbekiston Respublikasi Konstitutsiyasi qabul qilindi'],
            ],
          },
          {
            type: 'exercises',
            title: 'Tarixdan nazorat savollari',
            items: [
              'Amir Temur qaysi yili Movarounnahrda markazlashgan davlatga asos soldi?',
              '«Padarkush» pyesasi va «Oyina» jurnalining muallifi/noshiri bo‘lgan buyuk jadid allomasi kim?',
              'O‘zbekiston BMTga qachon a’zo bo‘lgan?',
            ],
          },
        ],
      },
    ],
    answerKey: {
      title: 'Tarix nazorat savollari javoblari',
      items: [
        '1) 1370-yilda.',
        '2) Mahmudxo‘ja Behbudiy.',
        '3) 1992-yil 2-martda.',
      ],
    },
  },
  {
    id: 'book-bsb-chsb-guide',
    storedFileName: 'bsb-chsb-tayyorgarlik-va-metodika.pdf',
    originalFileName: 'BSB_va_CHSB_Tayyorgarlik_Qollanmasi.pdf',
    title: 'BSB va CHSBga tayyorgarlik: Samarali o‘qish metodikasi',
    subtitle: '100 ballik mezonlar, o‘quv strategiyalari va fanlararo namunaviy topshiriqlar',
    author: 'Nilufar Maxmudova',
    subject: 'Umumiy',
    gradeLevel: 'Barcha sinflar',
    description:
      'Maktab o‘quvchilari, ustozlar va ota-onalar uchun mo‘ljallangan metodik qo‘llanma. BSB (50 ball), CHSB (40 ball) va kundalik FB (10 ball) baholash tizimi, Feynman va Pomodoro usullari hamda imtihon oldi psixologik tayyorgarlik tavsiyalari jamlangan.',
    accentHex: '#1e293b',
    chapters: [
      {
        numberLabel: '1-bob',
        title: 'BSB va CHSB baholash tizimi tuzilmasi',
        summary: 'Choraklik 100 ballik tizimning tarkibiy qismlari va yakuniy 5 ballik bahoga konvertatsiya jadvali.',
        blocks: [
          { type: 'heading', text: '1.1. Choraklik ballar taqsimoti' },
          {
            type: 'paragraph',
            text: 'Zamonaviy maktab baholash tizimida o‘quvchining chorak davomidagi o‘zlashtirishi uchta tarkibiy qism asosida 100 ballik shkalada baholanadi: Formatik baholash (FB — 10 ballgacha), Bob bo‘yicha summativ baholash (BSB — 50 ballgacha) va Choraklik summativ baholash (CHSB — 40 ballgacha).',
          },
          {
            type: 'table',
            headers: ['Choraklik foiz / ball', '5 ballik ekvivalent', 'Akademik daraja'],
            rows: [
              ['86 – 100 ball', '5 (A’lo)', 'Yuqori o‘zlashtirish'],
              ['71 – 85 ball', '4 (Yaxshi)', 'Barqaror yaxshi natija'],
              ['56 – 70 ball', '3 (Qoniqarli)', 'Bazaviy o‘zlashtirish'],
              ['0 – 55 ball', '2 (Qoniqarsiz)', 'Qo‘shimcha mashg‘ulot zarur'],
            ],
          },
        ],
      },
      {
        numberLabel: '2-bob',
        title: 'Samarali o‘qish va xotirani mustahkamlash usullari',
        summary: 'Pomodoro texnikasi, Feynman usuli, Faol eslash (Active Recall) va Interval takrorlash.',
        blocks: [
          { type: 'heading', text: '2.1. Ilmiy asoslangan 4 ta o‘qish texnikasi' },
          {
            type: 'bullets',
            items: [
              'Pomodoro texnikasi: 25 daqiqa chalg‘imasdan dars qilish + 5 daqiqa tanaffus. 4 sikldan so‘ng 20 daqiqa dam olish.',
              'Feynman usuli: Mavzuni o‘zingizdan kichik sinf o‘quvchisiga tushuntirayotgandek oddiy tilda bayon qilib ko‘ring — tutilgan joyingiz aynan qayta o‘qish kerak bo‘lgan nuqtadir.',
              'Faol eslash (Active Recall): Konspektni shunchaki qayta o‘qish o‘rniga, kitobni yopib savollarga javob yozing yoki SinfReja testlarini ishlang.',
              'Interval takrorlash (Spaced Repetition): Yangi mavzuni 1-kun, 3-kun, 7-kun va 21-kunlarda qisqa takrorlash uzoq muddatli xotirani 3 barobar kuchaytiradi.',
            ],
          },
        ],
      },
      {
        numberLabel: '3-bob',
        title: 'Nazorat ishlari vaqtida vaqtni boshqarish',
        summary: 'BSB va CHSB imtihonlarida savollarni saralash, xatolarni tekshirish va stressni kamaytirish.',
        blocks: [
          { type: 'heading', text: '3.1. Imtihon strategiyasi: 3 bosqichli yondashuv' },
          {
            type: 'callout',
            variant: 'rule',
            title: '45 DAQIQALIK NAZORAT ISHIDA VAQT TAQSIMOTI',
            lines: [
              '• 1-bosqich (0–15 daqiqa): Barcha savollarni tez ko‘zdan kechirib, aniq biladigan oson va o‘rta savollarni ishlang.',
              '• 2-bosqich (15–38 daqiqa): Ko‘proq hisob-kitob yoki mulohaza talab qiladigan murakkab masalalarga o‘ting.',
              '• 3-bosqich (38–45 daqiqa): Ishoralar (+ / -), o‘lchov birliklari va javob varaqasini qayta tekshirib chiqing.',
            ],
          },
        ],
      },
      {
        numberLabel: '4-bob',
        title: 'Fanlararo tezkor takrorlash varaqasi',
        summary: 'Matematika, Fizika, Ona tili, Ingliz tili va Informatika fanlaridan eng ko‘p tushadigan formulalar va qoidalar.',
        blocks: [
          {
            type: 'callout',
            variant: 'formula',
            title: 'ENG MUHIM FORMULALAR JAMOASI',
            lines: [
              'Matematika: (a ± b)² = a² ± 2ab + b²;   a² - b² = (a - b)(a + b);   D = b² - 4ac',
              'Fizika:     v = S/t;   F = ma;   I = U/R;   Q = cmΔt;   A = F·S',
              'Informatika: 1 KB = 1024 B = 8192 bit;   O(n) chiziqli qidiruv vs O(log n) ikkilik qidiruv',
            ],
          },
        ],
      },
      {
        numberLabel: '5-bob',
        title: 'O‘quvchilar va ota-onalar uchun haftalik reja namunasi',
        summary: 'Uy vazifalari, kutubxona mutolaasi va test mashg‘ulotlarini muvozanatlash jadvali.',
        blocks: [
          {
            type: 'exercises',
            title: 'O‘z-o‘zini baholash savollari',
            items: [
              'Agar o‘quvchi chorak davomida FB dan 9 ball, BSB dan 42 ball va CHSB dan 35 ball to‘plasa, uning jami choraklik bali va 5 ballik bahosi qancha bo‘ladi?',
              'Nima uchun shunchaki konspekt o‘qishdan ko‘ra yopiq kitob bilan test ishlash (Active Recall) samaraliroq?',
            ],
          },
        ],
      },
    ],
    answerKey: {
      title: 'Metodik qo‘llanma savollariga javoblar',
      items: [
        '1) Jami = 9 + 42 + 35 = 86 ball ⇒ 5 (A’lo).',
        '2) Miya ma’lumotni xotiradan faol qidirib topganida neyron bog‘lanishlar mustahkamlanadi va haqiqiy bilim bo‘shliqlari darhol ko‘rinadi.',
      ],
    },
  },
];
