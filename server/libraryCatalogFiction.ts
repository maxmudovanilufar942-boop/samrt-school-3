import type { BookBlueprint } from './libraryPdfBuilder.ts';

export const LIBRARY_CATALOG_FICTION: BookBlueprint[] = [
  {
    id: 'book-shum-bola',
    kind: 'fiction',
    storedFileName: 'shum-bola-gafur-gulom.pdf',
    originalFileName: 'Shum_bola_Gafur_Gulom.pdf',
    title: 'Shum bola',
    subtitle: 'O‘zbek xalqining sevimli hajviy va sarguzasht qissasi',
    author: 'G‘afur G‘ulom',
    subject: 'Badiiy adabiyot',
    gradeLevel: '5–9-sinflar',
    description:
      'G‘afur G‘ulomning mashhur «Shum bola» qissasi asosida tayyorlangan to‘liq badiiy mutolaa nashri. Qoravoy va do‘sti Omonning Toshkent bozorlaridagi quvnoq sarguzashtlari, Sariboy qo‘rg‘onidagi «Inna-minna» voqealari, topqirlik va hayot sinovlari haqida jonli hikoya.',
    accentHex: '#b45309',
    chapters: [
      {
        numberLabel: '1-bob',
        title: 'Bozor boshidagi sho‘x bolalar va safarga otlanish',
        summary: 'Qoravoyning bolalik muhiti, do‘sti Omon bilan topqirliklari va uydan chiqib ketishi.',
        blocks: [
          { type: 'heading', text: 'Toshkent ko‘chalaridagi sho‘xliklar' },
          {
            type: 'paragraph',
            text: 'XX asr boshlaridagi Toshkentning gavjum mahallalarida bir sho‘x, ammo ko‘ngli ochiq, so‘zga chechan o‘spirin yashardi. Mahalladoshlari uni «Shum bola» — Qoravoy deb chaqirishardi. Qoravoyning eng yaqin hamrohi Omon edi. Ikkovi birga bo‘lsa, na tinchlik, na zerikish qolardi: goh tom boshidan uchirgan kabutarlarini poylar, goh ko‘cha boshidagi choyxonada kattalarning gapiga quloq tutib o‘tirishardi.',
          },
          {
            type: 'paragraph',
            text: 'Bir kuni ko‘chada kichik bir sho‘xlik tufayli onasi Qoravoydan qattiq ranjidi. Yoshlik qizishuvchanligi bilan Qoravoy: «Men endi uzoq shaharlarga borib, o‘zim ishlab pul topaman, kattalardek tirikchilik qilaman!» deya ahd qildi. Ertasi tong sahardan Omon bilan ikkovi bo‘g‘chasini tugib, katta karvon yo‘liga chiqib ketishdi.',
          },
          {
            type: 'callout',
            variant: 'example',
            title: 'QISSADAN LAVHA',
            lines: [
              '— Omon, qornim ochqab ketdi-ku, endi nima qilamiz?',
              '— Sabr qil, Qoravoy! Bozorga yetib olaylik, biror savdogarga yordamchi bo‘lib tushsak, non ham topiladi, choy ham!',
              '— Yaxshi, lekin bizning hunarimiz nima? Sen cho‘ntakdan gap to‘qiysan, men esa gapni boplayman!',
            ],
          },
        ],
      },
      {
        numberLabel: '2-bob',
        title: 'Qo‘qon yo‘lidagi uchrashuvlar va bozor hayoti',
        summary: 'Safar mashaqqatlari, yo‘lovchilar bilan suhbatlar va Qoravoyning hayotiy kuzatishlari.',
        blocks: [
          { type: 'heading', text: 'Bozor — katta hayot maktabi' },
          {
            type: 'paragraph',
            text: 'Bola ko‘zi bilan qaralganda, bozor shunchaki savdo maydoni emas, balki ming xil taqdirlar uchrashadigan katta sahna edi. Qoravoy u yerda halol mehnatkash dehqonni ham, hiylagar dallolni ham, ochofat boyni ham, mehrli chol-kampirlarni ham ko‘rdi. Ikkovlon goh arava itarib, goh somon tashib kun kechirishdi. Qiyinchilik ko‘paygan sari Qoravoyning hazil-mutoyiba tuyg‘usi unga madad bo‘lar, hatto eng og‘ir damda ham kulgi bilan vaziyatdan chiqib ketardi.',
          },
          {
            type: 'paragraph',
            text: 'Ammo safar davomida do‘stlar bir-biridan ajrab qolishadi. Endi Qoravoy begona yurtda yolg‘iz o‘zi non topishi, tirikchilik uchun har qanday halol yumushga qo‘l urishi kerak edi. Shunday kunlarning birida u badavlat, ammo juda ziqna Sariboyning qo‘rg‘oniga xizmatkor bo‘lib tushadi.',
          },
        ],
      },
      {
        numberLabel: '3-bob',
        title: 'Sariboyning qo‘rg‘oni va «Inna-minna» sarguzashti',
        summary: 'Qoravoyning boy xonadonida yashashi, o‘zining mashhur «aybi» va kulgili muloqotlari.',
        blocks: [
          { type: 'heading', text: '«Hech narsa demayman, faqat ba’zan yolg‘on gapirib qo‘yaman...»' },
          {
            type: 'paragraph',
            text: 'Sariboy yangi yollangan bolani sinab ko‘rmoqchi bo‘ldi. Qoravoy o‘zini juda kamtar va itoatkor qilib ko‘rsatdi, lekin gap orasida: «Boy ota, mening bitta yomon odatim bor — yilda bir-ikki marta beixtiyor yolg‘on gapirib yuboraman, shunisiga chidasangiz xizmatingizda bo‘laman», deb qo‘ydi. Sariboy bunga parvo ham qilmadi — axir tekin ishchi kuchi topilganidan xursand edi-da!',
          },
          {
            type: 'callout',
            variant: 'example',
            title: 'MASHHUR DIALOG: «INNA-MINNA!»',
            lines: [
              'Boyning qo‘rg‘onida hamma narsa bir-biriga bog‘langan zanjirdek edi: itning oti «Bo‘ribosar», mushukning oti «Mosh», qo‘chqor, ot va xizmatkorlar...',
              'Qoravoy esa bir kuni toshbaqaning ustiga sham yoqib qo‘ygancha qiyomat-qoyim boshlab yuboradi va Sariboyning barcha xasisligi-yu vahimasini kulgi ostiga oladi!',
              'Boy o‘zining «yolg‘onchi» xizmatkoridan qanday qilib o‘zini aldab qo‘yganini sezmay ham qoladi.',
            ],
          },
          {
            type: 'paragraph',
            text: 'Sariboyning uyi aslida o‘sha davrdagi ma’naviy qashshoqlik, xasislik va nodonlikning timsoli edi. Qoravoyning o‘tkir zakovati va beg‘ubor kulgisi mana shu ziqna muhitning puch tomonlarini ochib tashlaydi. Oxir-oqibat Qoravoy u yerdan ham qochib chiqib, yana erkin yo‘lga tushadi.',
          },
        ],
      },
      {
        numberLabel: '4-bob',
        title: '«Mulla bo‘ldi» va yurtga qaytish',
        summary: 'Qoravoyning donishmandligi, onasini sog‘inishi va qadrdon uyiga qaytishi.',
        blocks: [
          { type: 'heading', text: 'Onaning bag‘ri — dunyodagi eng issiq makon' },
          {
            type: 'paragraph',
            text: 'Uzoq darbadarlik, ochlik, sovuq tunlar va turli odamlar bilan uchrashuvlar Shum bolaning ko‘zini ochdi. U shuni tushundiki, dunyodagi hech bir sarguzasht onaning mehrli nigohi, uyning issiq noni va yaqinlar bag‘riga teng kelolmaydi. U yana qancha qiziq hodisalarni boshdan kechirib, oxiri Toshkentga — o‘z mahallasiga qaytib keladi.',
          },
          {
            type: 'paragraph',
            text: 'Uy ostonasida onasini ko‘rganida, uning yuragi quvonch va pushaymonlikdan hapriqib ketdi. Sho‘x bolalik o‘z o‘rnini hayotni tushungan, mehnat va bilimning qadrini anglagan yetuk yoshlikka bo‘shatib bergan edi.',
          },
        ],
      },
    ],
    afterword: {
      label: 'XOTIMA',
      title: '«Shum bola» qissasi saboqlari',
      paragraphs: [
        'G‘afur G‘ulom «Shum bola» asarida xalqona yumor, jonli Toshkent shevasi va o‘tkir hayotiy kuzatishlarni uyg‘unlashtirgan. Qoravoy obrazi har qanday og‘ir sharoitda ham tushkunlikka tushmaydigan, aql va kulgi bilan adolatsizlikni yengadigan xalq ruhining ramzidir.',
      ],
      questions: [
        'Qoravoy nima sababdan uydan chiqib ketdi va safar davomida nimalarni angladi?',
        'Sariboy obrazi orqali muallif qaysi illatlarni tanqid qiladi?',
        'Sizningcha, qissaning eng kulgili va eng ta’sirli sahnasi qaysi?',
      ],
    },
  },
  {
    id: 'book-otkan-kunlar',
    kind: 'fiction',
    storedFileName: 'otkan-kunlar-abdulla-qodiriy.pdf',
    originalFileName: 'Otkan_kunlar_Abdulla_Qodiriy.pdf',
    title: 'O‘tkan kunlar',
    subtitle: 'O‘zbek romanchiligining shoh asaridan badiiy mutolaa',
    author: 'Abdulla Qodiriy',
    subject: 'Badiiy adabiyot',
    gradeLevel: '8–11-sinflar',
    description:
      'Abdulla Qodiriyning «O‘tkan kunlar» romani — sevgi, sadoqat, halollik va yurt taqdiri haqida o‘lmas asar. Otabek va Kumush muhabbati, Marg‘ilon va Toshkent hayoti, Yusufbek hojining donishmandligi hamda hasad va fisq-fasodga qarshi kurash tasvirlangan.',
    accentHex: '#9f1239',
    chapters: [
      {
        numberLabel: '1-bob',
        title: 'Marg‘ilon karvonsaroyidagi yigit',
        summary: 'Otabekning Marg‘ilonga kelishi, uning olijanob fe’l-atvori va Ziyo shohichi xonadoni.',
        blocks: [
          { type: 'heading', text: '1264-hijriy yil, dalv oyi' },
          {
            type: 'paragraph',
            text: 'Marg‘ilon shahrining katta karvonsaroylaridan birida toshkentlik yosh savdogar Otabek qo‘ngan edi. Yigirma to‘rt yoshlardagi bu yigit chiroyli qomat, tiniq nigoh va nihoyatda bosiq, o‘qimishli fe’li bilan atrofdagilar hurmatini qozongan edi. Uning otasi Yusufbek hoji Toshkentning eng mo‘tabar va vatanparvar ulug‘laridan biri sanalardi.',
          },
          {
            type: 'paragraph',
            text: 'Otabek savdo bahonasida ko‘plab shaharlarni kezgan, xalqning ahvolini ko‘rgan, ichki nizolar va adolatsiz amaldorlar tufayli yurt nechog‘li zaiflashib borayotganini yurakdan his qilar edi. U shunchaki boylik orttirishni emas, yurtda tartib va ma’rifat qaror topishini orzu qilardi.',
          },
        ],
      },
      {
        numberLabel: '2-bob',
        title: '«Siz o‘shami?» — Kumushbibi bilan uchrashuv',
        summary: 'Mirzakarim qutidor bog‘idagi tasodifiy uchrashuv va ikki qalbning ilk bor uchrashishi.',
        blocks: [
          { type: 'heading', text: 'Buloq bo‘yidagi lahzalar' },
          {
            type: 'paragraph',
            text: 'Bahorning iliq kunlaridan birida Mirzakarim qutidor bog‘idan oqib o‘tadigan tiniq ariq bo‘yida Otabek ko‘nglini butun umrga o‘zgartirgan voqea yuz berdi. Daraxtlar soyasida turgan go‘zal, hayoli va o‘tkir nigohli qiz — Kumushbibi bilan nigohlar to‘qnashdi. Kumushning yuragidan ham g‘aroyib bir hayajon o‘tdi.',
          },
          {
            type: 'callout',
            variant: 'example',
            title: 'ROMANNING ENG MASHHUR SATRLARI',
            lines: [
              '— Siz o‘shami?..',
              'Yigitning yuragi bir zum to‘xtagandek bo‘ldi. Kumushbibining ko‘zlarida na takabbur, na soxtalik bor edi — faqat tiniq hayo va samimiy hayrat.',
              'O‘sha lahzadan boshlab ikki qalb o‘rtasida masofa ham, zamon ham uza olmaydigan sof rishta bog‘landi.',
            ],
          },
        ],
      },
      {
        numberLabel: '3-bob',
        title: 'Maktublar, hasad va sadoqat sinovi',
        summary: 'Toshkent va Marg‘ilon o‘rtasidagi sog‘inch maktublari, Homidning fitnasi va halollik g‘alabasi.',
        blocks: [
          { type: 'heading', text: 'Qog‘ozga bitilgan sog‘inch va makrga qarshi matonat' },
          {
            type: 'paragraph',
            text: 'To‘ydan so‘ng taqdir va ota-ona ixtiyori bilan Otabek Toshkentga qaytishga majbur bo‘ladi. Marg‘ilonda qolgan Kumushning har bir maktubi — bir dasta she’r, bir dasta ko‘z yoshi va umid edi. Ammo baxtli kunlarga Homid ismli hasadgo‘y va riyokor kimsa soya soladi. U soxta taloq xatlari va fitna bilan ikki vafodor yorni ayirmoqchi bo‘ladi.',
          },
          {
            type: 'paragraph',
            text: 'Otabek bu fitnaning tagiga yetgunicha qancha ruhiy azob tortadi, qora zindonlarga tushadi, lekin haqiqatga bo‘lgan ishonchini yo‘qotmaydi. Oxiri haqiqat yuzaga chiqib, Homidning makri fosh bo‘ladi.',
          },
        ],
      },
      {
        numberLabel: '4-bob',
        title: 'Yusufbek hojining nolasi va fojiaviy xotima',
        summary: 'Vatan birligi haqidagi donishmand so‘zlar va Kumushbibining pok xotirasi.',
        blocks: [
          { type: 'heading', text: '«Birlashmagan yurtning oqibati»' },
          {
            type: 'paragraph',
            text: 'Yusufbek hoji butun umrini el tinchligi uchun sarflagan oqsoqol sifatida o‘zaro urushlar, qabilaviy adovatlar tufayli yurt boshiga tushayotgan balolardan qon yig‘laydi. Uning: «Ittifoqsizlik bizni xarob qiladur!» degan so‘zlari butun romanning ijtimoiy yuragi bo‘lib yangraydi.',
          },
          {
            type: 'paragraph',
            text: 'Asar oxirida esa hasad va nodonlik qurboniga aylangan Kumushbibining o‘limi nafaqat Otabekning, balki o‘quvchining ham qalbini larzaga soladi. Marg‘ilon tuprog‘idagi sokin qabr ustida sevgi, sadoqat va ma’naviy poklik abadiy yodgorlik bo‘lib qoladi.',
          },
        ],
      },
    ],
    afterword: {
      label: 'XOTIMA',
      title: '«O‘tkan kunlar» romanining boqiy ahamiyati',
      paragraphs: [
        'Abdulla Qodiriy bu asari bilan o‘zbek adabiy tilini yuksak badiiy cho‘qqiga olib chiqdi. Muallif «Moziyga qaytib ish ko‘rish xayrlidir» deya tarixiy xotiradan saboq chiqarishga chorlaydi.',
      ],
      questions: [
        'Otabek va Kumush muhabbatining boshqa odatiy hikoyalardan farqi nimada?',
        'Yusufbek hoji yurt taraqqiyoti uchun eng zarur shart sifatida nimani ko‘rsatadi?',
        'Nima uchun Abdulla Qodiriy o‘tmish voqealarini tasvirlash orqali o‘z zamondoshlariga murojaat qilgan?',
      ],
    },
  },
  {
    id: 'book-dunyoning-ishlari',
    kind: 'fiction',
    storedFileName: 'dunyoning-ishlari-otkir-hoshimov.pdf',
    originalFileName: 'Dunyoning_ishlari_Otkir_Hoshimov.pdf',
    title: 'Dunyoning ishlari',
    subtitle: 'Ona mehri, bolalik xotiralari va insoniylik haqidagi hikoyalar to‘plami',
    author: 'O‘tkir Hoshimov',
    subject: 'Badiiy adabiyot',
    gradeLevel: 'Barcha sinflar',
    description:
      'O‘zbekiston xalq yozuvchisi O‘tkir Hoshimovning «Dunyoning ishlari» qissasidan ilhomlangan ta’sirchan hikoyalar to‘plami. «Oq, oydin kechalar», «Gilam paypoq», «Tush», «Iltijo» kabi novellalarda ona qalbining cheksiz mehri va hayot falsafasi aks etgan.',
    accentHex: '#047857',
    chapters: [
      {
        numberLabel: '1-hikoya',
        title: 'Oq, oydin kechalar',
        summary: 'Bolalikning beg‘ubor oqshomlari, onaning allasi va qo‘shnilar o‘rtasidagi mehr-oqibat.',
        blocks: [
          { type: 'heading', text: 'Hovlidagi oydin suhbatlar' },
          {
            type: 'paragraph',
            text: 'Yoz kechalari hovlimizdagi supada oy nuri ostida yotishning gashti boshqacha bo‘lardi. Osmondagi yulduzlar go‘yo qo‘l uzatsa yetadigandek yaqin ko‘rinar, ariq bo‘yidagi rayhon hidi butun hovlini tutib ketardi. Onam kun bo‘yi tirikchilik tashvishidan charchasa ham, bizning boshimizni silab, ertak aytishga hamisha vaqt topardi.',
          },
          {
            type: 'paragraph',
            text: '«Odamning ko‘ngli ham mana shu oydek tiniq bo‘lishi kerak, bolam», derdi onam. «Birovga yomonlik sog‘inmasang, kechasi tinch uxlaysan, kunduzi esa yuzing yorug‘ yuradi.» O‘sha paytda oddiy tuyulgan bu so‘zlar yillar o‘tib inson hayotining eng katta qonuni ekanini angladim.',
          },
        ],
      },
      {
        numberLabel: '2-hikoya',
        title: 'Gilam paypoq',
        summary: 'Onaning farzandi uchun qilgan fidokorona mehnati va bir juft issiq paypoqning qadri.',
        blocks: [
          { type: 'heading', text: 'Qish chillasidagi iliqlik' },
          {
            type: 'paragraph',
            text: 'Urushdan keyingi og‘ir yillar edi. Qish qattiq kelgan, qalin qor ostida ko‘chalar muzlab yotardi. Mening esa oyog‘imdagi eski kalishdan sovuq o‘tib ketar, maktabga borganimda barmoqlarim qizib-achishardi. Kechqurun onam chiroq yorug‘ida ko‘zlari tolib ketgunicha jun yigirib, menga qalin, naqshinkor gilam paypoq to‘qib berdi.',
          },
          {
            type: 'callout',
            variant: 'tip',
            title: 'YURAKKA MUHRLANGAN HIKMAT',
            lines: [
              '«Onalar farzandi uchun o‘z sog‘lig‘ini ham, uyqusini ham ayamaydi. Ammo biz bolalar ko‘pincha buni ulg‘aygandan keyin, onaning sochlariga oq tushganida tushunib yetamiz.»',
            ],
          },
          {
            type: 'paragraph',
            text: 'Ertalab o‘sha gilam paypoqni kiyib maktabga yugurganimda, oyoqlarimdan butun vujudimga issiq harorat tarqalgandek bo‘ldi. Bu shunchaki jun ipdan to‘qilgan paypoq emas, onamning tunlari uxlamay qo‘shib to‘qigan mehri edi.',
          },
        ],
      },
      {
        numberLabel: '3-hikoya',
        title: 'Tush va Iltijo',
        summary: 'Vaqtning o‘tishi, ota-onani tirikligida qadrlash va vijdon ovozi.',
        blocks: [
          { type: 'heading', text: 'Kechikmagan minnatdorlik' },
          {
            type: 'paragraph',
            text: 'Inson ulg‘aygan sayin ish, tashvish, yugur-yugur ko‘payar ekan. Ba’zan bir og‘iz shirin so‘zni, bir piyola choy ustidagi o‘n daqiqalik suhbatni «ertaga borarman» deb kechiktiramiz. Holbuki, dunyoning barcha ishlari bitar ekan-u, faqat ota-onaga mehr ko‘rsatishga kelganda vaqt kutib turmas ekan.',
          },
          {
            type: 'paragraph',
            text: 'Shuning uchun har tong uyg‘onganda ota-onangizdan hol-ahvol so‘rashni, ularga tabassum ulashishni unutmang. Chunki dunyodagi eng katta boylik — ularning duosi va roziligidir.',
          },
        ],
      },
    ],
    afterword: {
      label: 'XOTIMA',
      title: '«Dunyoning ishlari» kitobxon qalbida',
      paragraphs: [
        'O‘tkir Hoshimovning har bir hikoyasi o‘quvchini o‘z oilasi, bolaligi va onasi haqida o‘ylashga, qalban poklanishga chorlaydi. Asar oddiy va samimiy tilda yozilgani uchun barcha yoshdagi kitobxonlarga birdek yaqindir.',
      ],
      questions: [
        '«Gilam paypoq» hikoyasidagi ona mehri qaysi detallarda yaqqol ko‘rinadi?',
        'Muallif nima uchun ota-onani aynan hozir, bugun qadrlash kerakligini uqtiradi?',
      ],
    },
  },
  {
    id: 'book-sariq-devni-minib',
    kind: 'fiction',
    storedFileName: 'sariq-devni-minib-toxtaboyev.pdf',
    originalFileName: 'Sariq_devni_minib_Xudoyberdi_Toxtaboyev.pdf',
    title: 'Sariq devni minib',
    subtitle: 'Hoshimjonning sehrli qalpoqcha bilan g‘aroyib va ibratli sarguzashtlari',
    author: 'Xudoyberdi To‘xtaboyev',
    subject: 'Badiiy adabiyot',
    gradeLevel: '5–9-sinflar',
    description:
      'Bolalar adabiyotining eng quvnoq va mashhur sarguzasht romani. Mehnatdan qochib, oson yo‘l bilan hamma narsaga erishmoqchi bo‘lgan Hoshimjonning sehrli qalpoqcha yordamida boshidan kechirgan kulgili voqealari va oxir-oqibat bilimning qadrini anglashi hikoya qilinadi.',
    accentHex: '#d97706',
    chapters: [
      {
        numberLabel: '1-bob',
        title: '«Sehrli qalpoqcha» topilishi va ilk mo‘jizalar',
        summary: 'Hoshimjonning darsdan qochish odati, qadimiy sandiqdan chiqqan g‘aroyib qalpoqcha.',
        blocks: [
          { type: 'heading', text: 'Mehnat qilmay «a’lochi» bo‘lish orzusi' },
          {
            type: 'paragraph',
            text: 'Hoshimjon aslida aqlli bola edi-yu, lekin bitta katta kamchiligi bor edi: dars tayyorlashga erinar, matematikadan misol yechishdan ko‘ra ko‘chada to‘p tepishni ma’qul ko‘rardi. Bir kuni u eski tom boshidagi chang bosgan sandiqdan g‘alati, uchli bir qalpoqcha topib oldi. Qalpoqchani boshiga kiyib: «Qaniydi hozir hech kim meni ko‘rmasa!» deb o‘ylashi bilanoq, ko‘zgudagi aksi g‘oyib bo‘lib qoldi!',
          },
          {
            type: 'callout',
            variant: 'example',
            title: 'HOSHIMJONNING HAYRATI',
            lines: [
              '— Voy-bo‘! Rostdan ham ko‘rinmay qoldimmi?!',
              'U qo‘lini ko‘z oldiga olib keldi — qo‘li ham ko‘rinmasdi! Faqat o‘zining nafas olishi va yuragining gursillab urishi eshitilib turardi.',
              '«Endi hammasi boshqacha bo‘ladi! Maktabda ham, uyda ham eng zo‘r odamga aylanaman!» — deb quvonib ketdi Hoshimjon.',
            ],
          },
        ],
      },
      {
        numberLabel: '2-bob',
        title: 'Maktabdagi kulgili hodisalar va «bilimdon» bo‘lish urinishi',
        summary: 'Ko‘rinmas bola darsxonada, doska oldidagi xatolar va sehr ham bilim o‘rnini bosa olmasligi.',
        blocks: [
          { type: 'heading', text: 'Sehr yordam bera olmagan imtihon' },
          {
            type: 'paragraph',
            text: 'Hoshimjon qalpoqcha yordamida darslarni o‘qimasdan ham yaxshi baho olmoqchi bo‘ldi. U daftarlarni almashtirib qo‘ydi, doska oldida turgan do‘stiga pichirladi, lekin har safar kulgili va noqulay vaziyatga tushib qolaverdi. Bir safar geografiya darsida xaritadan shaharlarni ko‘rsatish kerak bo‘lganida, sehrli qalpoqcha ham unga Afrika bilan Avstraliyani ajratib bera olmadi!',
          },
          {
            type: 'paragraph',
            text: 'Shunda Hoshimjon bir haqiqatni sekin-asta tushuna boshladi: sehrli qalpoqcha odamni ko‘rinmas qilishi, bir joydan ikkinchi joyga uchirib borishi mumkin, ammo kallangizda bilim bo‘lmasa, sehr ham sizni aqlli qilib qo‘ya olmas ekan!',
          },
        ],
      },
      {
        numberLabel: '3-bob',
        title: 'Katta sarguzashtlar, agronomlik va muhandislik sinovi',
        summary: 'Hoshimjonning turli kasblarda o‘zini sinab ko‘rishi va har bir kasb ilm talab qilishini tushunishi.',
        blocks: [
          { type: 'heading', text: '«Chumchuq so‘ysa ham qassob so‘ysin!»' },
          {
            type: 'paragraph',
            text: 'Qalpoqchaga ishongan Hoshimjon bir zumda mashhur agronom, keyin esa buyuk muhandis bo‘lib ko‘rmoqchi bo‘ldi. Biroq ekinlarni parvarishlashda tuproq ilmi, suv me’yori va o‘g‘it hisobi kerak edi; qurilishda esa aniq matematika va chizmachilik! Bilimsiz qilingan har bir «mo‘jiza» oxiri kulgili falokat bilan tugardi.',
          },
          {
            type: 'paragraph',
            text: 'Bir necha bor xijolatli holatlarga tushgan Hoshimjon qalpoqchani boshidan olib, chuqur o‘yga toldi. Uning ko‘z oldida mashaqqat bilan o‘qib, haqiqiy mutaxassis bo‘lgan ustozlari va tirishqoq sinfdoshlari gavdalandi.',
          },
        ],
      },
      {
        numberLabel: '4-bob',
        title: 'Sariq dev ustidan g‘alaba — o‘z ustida ishlash',
        summary: 'Hoshimjonning qalpoqchadan voz kechib, haqiqiy ilm yo‘liga qaytishi.',
        blocks: [
          { type: 'heading', text: 'Eng katta sehr — bu bilim va mehnat!' },
          {
            type: 'paragraph',
            text: 'Asar nihoyasida Hoshimjon sehrli qalpoqchani yechib qo‘yib, kitob-daftarlarini qo‘liga oladi. Endi u har bir masalani o‘z aqli bilan yechishdan, o‘z kuchi bilan yutuqqa erishishdan zavq ola boshlaydi. Haqiqiy «Sariq dev» — insonning ichidagi dangasalik va bilimsizlik ekan, uni faqat o‘qish va halol mehnat bilangina jilovlash mumkin ekan!',
          },
        ],
      },
    ],
    afterword: {
      label: 'XOTIMA',
      title: 'Hoshimjonning bosh xulosasi',
      paragraphs: [
        'Xudoyberdi To‘xtaboyev bu sarguzasht romani orqali bolalarga nasihatbozlik qilmasdan, quvnoq kulgi yordamida eng muhim hayotiy saboqni beradi: haqiqiy mo‘jiza sehrda emas, insonning o‘z bilimi, mehnati va halolligidadir.',
      ],
      questions: [
        'Hoshimjon sehrli qalpoqcha bilan nega baribir muvaffaqiyatga erisha olmadi?',
        '«Sariq devni minib» iborasi qanday ramziy ma’noni anglatadi?',
      ],
    },
  },
  {
    id: 'book-kichkina-shahzoda',
    kind: 'fiction',
    storedFileName: 'kichkina-shahzoda-sent-ekzyuperi.pdf',
    originalFileName: 'Kichkina_shahzoda_Sent_Ekzyuperi.pdf',
    title: 'Kichkina shahzoda',
    subtitle: 'Do‘stlik, mas’uliyat va qalb ko‘zi haqidagi jahon adabiyoti durdonasi',
    author: 'Antuan de Sent-Ekzyuperi',
    subject: 'Badiiy adabiyot',
    gradeLevel: 'Barcha sinflar',
    description:
      'Fransuz adibi Antuan de Sent-Ekzyuperining butun dunyo sevib o‘qiydigan falsafiy ertak-qissasining o‘zbekcha badiiy talqini. B-612 sayyorasi, Atirgul, sayyoralararo sayohat, Tulki bilan suhbat va insoniy qadriyatlar haqidagi o‘lmas hikmatlar.',
    accentHex: '#2563eb',
    chapters: [
      {
        numberLabel: '1-bob',
        title: 'Sahrodagi uchrashuv va B-612 sayyorasi',
        summary: 'Uchuvchining Sahroi Kabirda halokatga uchrashi va oltin sochli Kichkina shahzoda bilan tanishuvi.',
        blocks: [
          { type: 'heading', text: '«Iltimos, menga qo‘zichoq chizib ber!»' },
          {
            type: 'paragraph',
            text: 'Sahroi Kabirning cheksiz qumliklari o‘rtasida samolyotim buzilib qoldi. Suvim atigi bir haftaga yetardi. Ertasi tongda meni g‘aroyib, mayin bir ovoz uyg‘otib yubordi: «Iltimos, menga qo‘zichoq chizib ber!» Qarshimda qayerdan kelib qolgani noma’lum, nigohi yulduzlardek tiniq kichkina bir bola turardi.',
          },
          {
            type: 'paragraph',
            text: 'Keyinroq bildimki, u uydek kattalikdagi mitti B-612 sayyorasidan uchib kelgan ekan. Uning sayyorasida uchta vulqon va bittagina nozik, injiq Atirgul o‘sardi. Kichkina shahzoda har kuni ertalab sayyorasini baobab nihollaridan tozalab, Atirguliga suv quyar edi.',
          },
        ],
      },
      {
        numberLabel: '2-bob',
        title: 'Sayyoralar bo‘ylab sayohat va g‘alati kattalar',
        summary: 'Qirol, Shuhratparast, Ishbilarmon va Fonarchi sayyoralaridagi kuzatishlar.',
        blocks: [
          { type: 'heading', text: '«Kattalar juda g‘alati xalq...»' },
          {
            type: 'paragraph',
            text: 'Yer sayyorasiga kelgunicha Kichkina shahzoda qo‘shni mitti sayyoralarni kezib chiqdi. Birida faqat buyruq berishni yaxshi ko‘radigan yolg‘iz Qirolni, ikkinchisida faqat maqtov kutadigan Shuhratparastni, uchinchisida esa yulduzlarni sanab «meniki» deb o‘tirgan Ishbilarmonni ko‘rdi. Faqat kichik fonarni yoqib-o‘chirib turgan Fonarchigina unga yoqdi — chunki u o‘zi uchun emas, boshqalar uchun mehnat qilardi.',
          },
        ],
      },
      {
        numberLabel: '3-bob',
        title: 'Tulki siri: «Eng muhim narsani ko‘z bilan ko‘rib bo‘lmaydi»',
        summary: 'Yer sayyorasida Tulki bilan uchrashuv, do‘stlik va o‘rgatishning ma’nosi.',
        blocks: [
          { type: 'heading', text: 'Do‘stlashish san’ati' },
          {
            type: 'paragraph',
            text: 'Yerda Kichkina shahzoda minglab atirgullar bog‘ini ko‘rib xafa bo‘lib qoldi: axir uning guliga o‘xshagan gullar bu yerda juda ko‘p ekan-ku! Shunda uning yoniga dono Tulki keldi va do‘stlikning eng buyuk sirini ochdi.',
          },
          {
            type: 'callout',
            variant: 'tip',
            title: 'TULKINING O‘LMAS HIKMATLARI',
            lines: [
              '1. «Eng muhim narsani ko‘z bilan ko‘rib bo‘lmaydi — uni faqat qalb bilangina ko‘rish mumkin.»',
              '2. «Sen o‘z atirgulingga qancha vaqt va mehr sarflagan bo‘lsang, u sening uchun shunchalik qadrlidir.»',
              '3. «Sen o‘zing qo‘lga o‘rgatgan, mehr bergan har bir jonzot va do‘sting uchun umrbod javobgarsan.»',
            ],
          },
        ],
      },
      {
        numberLabel: '4-bob',
        title: 'Sahrodagi quduq va yulduzlarga qaytish',
        summary: 'Suv izlash, do‘stlik xotirasi va tungi osmonga boqish.',
        blocks: [
          { type: 'heading', text: '«Kechalari yulduzlarga qaraganingda, ularning hammasi kulgandek tuyuladi»' },
          {
            type: 'paragraph',
            text: 'Biz sahroda birga yurib, tong saharda eski quduq topdik. Uning suvi shunchaki suv emas, uzoq yo‘l va do‘stlikning tuhfasi edi. Kichkina shahzoda o‘z Atirgulining oldiga qaytishi kerakligini aytdi. U ketar ekan, menga eng go‘zal sovg‘ani qoldirdi: har gal tungi yulduzlarga qaraganimda, qaysidir yulduzda do‘stimning quvnoq kulgisi yangrayotgandek his qilaman.',
          },
        ],
      },
    ],
    afterword: {
      label: 'XOTIMA',
      title: '«Kichkina shahzoda»dan hayot saboqlari',
      paragraphs: [
        '«Kichkina shahzoda» — bolalar uchun ertak, kattalar uchun esa unutilgan bolalik samimiyatini eslatuvchi falsafiy oyna. Asar mehr, sadoqat va mas’uliyat har qanday moddiy boylikdan ustun ekanini eslatadi.',
      ],
      questions: [
        'Nima uchun Kichkina shahzodaning yagona Atirguli yerdagi minglab gullardan qadrliroq edi?',
        '«O‘zing o‘rgatgan narsa uchun javobgarsan» degan hikmatni kundalik hayotda qanday tushunasiz?',
      ],
    },
  },
  {
    id: 'book-robinzon-kruzo',
    kind: 'fiction',
    storedFileName: 'robinzon-kruzo-sarguzashtlari.pdf',
    originalFileName: 'Robinzon_Kruzoning_sarguzashtlari_Daniyel_Defo.pdf',
    title: 'Robinzon Kruzoning sarguzashtlari',
    subtitle: 'Kimsasiz orolda matonat, aql va mehnat bilan omon qolish qissasi',
    author: 'Daniyel Defo',
    subject: 'Badiiy adabiyot',
    gradeLevel: '5–9-sinflar',
    description:
      'Ingliz yozuvchisi Daniyel Defoning jahon adabiyotida sarguzasht janrini boshlab bergan mashhur romani asosida o‘zbekcha to‘liq mutolaa kitobi. Kema halokati, kimsasiz oroldagi 28 yillik hayot, qo‘l mehnati bilan yaratilgan xo‘jalik va Juma bilan do‘stlik haqida.',
    accentHex: '#0f766e',
    chapters: [
      {
        numberLabel: '1-bob',
        title: 'Dengiz safari va kema halokati',
        summary: 'Yosh Robinzonning sayohat orzusi, bo‘ronli tun va kimsasiz orol qirg‘og‘iga chiqib qolishi.',
        blocks: [
          { type: 'heading', text: 'Bo‘ron orasidan tirik chiqqan yolg‘iz sayohatchi' },
          {
            type: 'paragraph',
            text: 'Robinzon Kruzo bolaligidan uzoq dengizlar, noma’lum mamlakatlarga sayohat qilishni orzu qilardi. Ammo 1659-yilda u suzib ketayotgan kema Atlantika ummonida dahshatli bo‘ronga uchradi. Kema qoyalarga urilib parchalandi, to‘lqinlar esa yolg‘iz Robinzonni kimsasiz bir orolning qumli sohiliga uloqtirdi.',
          },
          {
            type: 'paragraph',
            text: 'Ertalab dengiz tinchiganda Robinzon qirg‘oqqa yaqin joyda yarim cho‘kkan kemani ko‘rdi. U sol yasab, kemadan asbob-uskunalar, mixlar, bolg‘a, arqon, bir oz un va urug‘lik donlarni qirg‘oqqa tashib oldi. Aynan shu asboblar keyinchalik uning oroldagi hayotini qutqarib qoldi.',
          },
        ],
      },
      {
        numberLabel: '2-bob',
        title: 'Oroldagi ilk boshpana va taqvim',
        summary: 'Qoya tagida qo‘rg‘on qurish, yog‘och ustunga kunlarni o‘yib yozish va omon qolish rejasi.',
        blocks: [
          { type: 'heading', text: 'Sabr va tartib — umidsizlikka qarshi qurol' },
          {
            type: 'paragraph',
            text: 'Yolg‘izlik va vahima ichida qolmaslik uchun Robinzon har bir kunini tartibga soldi. U qoya bag‘rida ishonchli boshpana qurdi, atrofini qalin qoziq devor bilan o‘radi va yog‘och xochga har bir kun uchun bittadan chiziq tortib, o‘z taqvimini yurita boshladi. Shuningdek, u oqilona fikr yuritib, o‘z ahvolining yomon va yaxshi tomonlarini ikki ustunga yozib chiqdi.',
          },
          {
            type: 'callout',
            variant: 'rule',
            title: 'ROBINZONNING IRODA QOIDALARI',
            lines: [
              '• Yo‘qotgan narsang uchun yig‘lab o‘tirish o‘rniga, qo‘lingda bor imkoniyatdan foydalan.',
              '• Har kuni aniq reja bilan ishla: ov, dehqonchilik, hunarmandchilik va o‘qish.',
              '• Xato qilsang, umidingni uzma — birinchi sopol idish yorilsa, ikkinchisini yanada pishiqroq yasa.',
            ],
          },
        ],
      },
      {
        numberLabel: '3-bob',
        title: 'Bug‘doy o‘stirish, sopol idish va mehnat g‘alabasi',
        summary: 'Bir hovuch arpa donidan mo‘l hosil yetishtirish va non yopish mashaqqati.',
        blocks: [
          { type: 'heading', text: 'Bir parcha non ortidagi ulkan mehnat' },
          {
            type: 'paragraph',
            text: 'Bir kuni Robinzon kulbasi oldidagi nam yerdan kichkina yashil maysalar unib chiqqanini ko‘rdi — bular kemadan tushib qolgan bir necha arpa va sholi donlari edi! U bu donlarni ko‘z qorachig‘idek asradi, yomg‘ir mavsumiga qarab ekdi va to‘rt yil deganda o‘zi non yopa oladigan darajada hosil oldi. Shu tariqa u shaharda tayyor sotib olinadigan bitta nonning ortida qancha inson mehnati yotishini chuqur angladi.',
          },
        ],
      },
      {
        numberLabel: '4-bob',
        title: 'Qumdagi oyoq izi, Juma va Vatanga qaytish',
        summary: 'Sohildagi sirli iz, Juma ismli sodiq do‘stni qutqarish va oroldan najot topish.',
        blocks: [
          { type: 'heading', text: 'Yolg‘izlikka chek qo‘ygan do‘stlik' },
          {
            type: 'paragraph',
            text: 'Orolda o‘n besh yil yashaganidan so‘ng Robinzon sohil qumida begona odamning oyoq izini ko‘rib qoldi. Oradan ko‘p o‘tmay, u yovvoyi qabilalar qo‘lidan bir yigitni qutqarib oldi va uchrashgan kunlari sharafiga unga Juma deb ism qo‘ydi. Juma aqlli, mehnatsevar va nihoyatda sadoqatli do‘st bo‘lib chiqdi.',
          },
          {
            type: 'paragraph',
            text: 'Ikki do‘st birgalikda qayiq yasadilar, yovuz qaroqchilarga qarshi adolatli kurashda kema kapitaniga yordam berdilar va nihoyat 28 yildan so‘ng Robinzon Kruzo Juma bilan birga o‘z vataniga sog‘-omon qaytib keldi.',
          },
        ],
      },
    ],
    afterword: {
      label: 'XOTIMA',
      title: 'Robinzon Kruzo matonatidan saboq',
      paragraphs: [
        'Daniyel Defoning ushbu romani inson aqli, mehnati va irodasi har qanday og‘ir sharoitda ham yengilmas kuch ekanini ko‘rsatadi. Bilim va hunar egallagan odam hech qayerda yo‘qolib qolmaydi.',
      ],
      questions: [
        'Robinzon kimsasiz orolda tushkunlikka tushmaslik uchun qanday oqilona choralar ko‘rdi?',
        'Nima uchun Robinzon bir parcha non pishirish uchun bir necha yil mehnat qilishiga to‘g‘ri keldi?',
      ],
    },
  },
];
