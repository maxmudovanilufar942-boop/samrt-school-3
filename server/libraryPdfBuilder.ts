import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';

export type BookContentBlock =
  | { type: 'heading'; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'bullets'; items: string[] }
  | {
      type: 'callout';
      variant: 'formula' | 'rule' | 'example' | 'code' | 'tip';
      title: string;
      lines: string[];
    }
  | {
      type: 'table';
      headers: string[];
      rows: string[][];
    }
  | {
      type: 'exercises';
      title: string;
      items: string[];
    };

export interface BookChapter {
  numberLabel: string;
  title: string;
  summary: string;
  blocks: BookContentBlock[];
}

export interface BookBlueprint {
  id: string;
  kind?: 'textbook' | 'fiction';
  storedFileName: string;
  originalFileName: string;
  title: string;
  subtitle: string;
  author: string;
  subject: string;
  gradeLevel: string;
  description: string;
  accentHex: string;
  chapters: BookChapter[];
  answerKey?: {
    title: string;
    items: string[];
  };
  afterword?: {
    label: string;
    title: string;
    paragraphs: string[];
    questions?: string[];
  };
}

const FONT_PATHS = {
  regular: '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
  bold: '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
  serif: '/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf',
  serifBold: '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf',
  mono: '/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf',
  monoBold: '/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf',
};

function resolveFont(name: keyof typeof FONT_PATHS, fallback: string): string {
  const candidate = FONT_PATHS[name];
  return fs.existsSync(candidate) ? candidate : fallback;
}

const CALLOUT_STYLES: Record<
  'formula' | 'rule' | 'example' | 'code' | 'tip',
  { bg: string; border: string; titleColor: string }
> = {
  formula: { bg: '#eff6ff', border: '#1d4ed8', titleColor: '#1e3a8a' },
  rule: { bg: '#f0fdf4', border: '#15803d', titleColor: '#14532d' },
  example: { bg: '#fffbeb', border: '#d97706', titleColor: '#78350f' },
  code: { bg: '#f8fafc', border: '#334155', titleColor: '#0f172a' },
  tip: { bg: '#f5f3ff', border: '#6d28d9', titleColor: '#4c1d95' },
};

export function buildBookPdfBuffer(book: BookBlueprint): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 58, bottom: 58, left: 48, right: 48 },
      bufferPages: true,
      info: {
        Title: book.title,
        Author: book.author,
        Subject: `${book.subject} (${book.gradeLevel})`,
        Creator: 'SinfReja Kutubxonasi',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const fRegular = resolveFont('regular', 'Helvetica');
    const fBold = resolveFont('bold', 'Helvetica-Bold');
    const fSerif = resolveFont('serif', fRegular);
    const fSerifBold = resolveFont('serifBold', fBold);
    const fMono = resolveFont('mono', fRegular);

    const pageWidth = doc.page.width;
    const pageHeight = doc.page.height;
    const contentWidth = pageWidth - 96; // 48 left + 48 right
    const maxY = pageHeight - 62;

    const ensureSpace = (neededHeight: number) => {
      if (doc.y + neededHeight > maxY) {
        doc.addPage();
      }
    };

    // ==================== COVER PAGE (Page 1, index 0) ====================
    doc.rect(0, 0, pageWidth, 150).fill(book.accentHex);
    doc.rect(0, 150, pageWidth, 6).fill('#0f172a');

    const isFiction = book.kind === 'fiction';
    doc
      .font(fBold)
      .fontSize(10)
      .fillColor('#e2e8f0')
      .text(
        isFiction
          ? 'SINFREJA BADIIY KUTUBXONASI  ·  TO‘LIQ ADABIY NASHR'
          : 'SINFREJA AKADEMIK KUTUBXONASI  ·  TO‘LIQ O‘QUV NASHRI',
        54,
        46,
        {
          width: contentWidth,
          characterSpacing: 0.6,
        }
      );

    doc
      .font(fRegular)
      .fontSize(12)
      .fillColor('#ffffff')
      .text(`${book.subject.toUpperCase()}  ·  ${book.gradeLevel.toUpperCase()}`, 54, 82, {
        width: contentWidth,
      });

    doc
      .font(fSerifBold)
      .fontSize(25)
      .fillColor('#0f172a')
      .text(book.title, 54, 196, {
        width: contentWidth,
        lineGap: 6,
      });

    doc.moveDown(0.6);
    doc
      .font(fRegular)
      .fontSize(13)
      .fillColor('#334155')
      .text(book.subtitle, {
        width: contentWidth,
        lineGap: 4,
      });

    doc.moveDown(1.4);
    const lineY = doc.y;
    doc.moveTo(54, lineY).lineTo(180, lineY).lineWidth(3).strokeColor(book.accentHex).stroke();

    doc.moveDown(1.4);
    doc
      .font(fBold)
      .fontSize(12)
      .fillColor('#0f172a')
      .text(`Muallif: ${book.author}`);
    doc.moveDown(0.3);
    doc
      .font(fRegular)
      .fontSize(10.5)
      .fillColor('#475569')
      .text(
        isFiction
          ? 'Maktab o‘quvchilari va kitobxonlar uchun badiiy mutolaa to‘plami'
          : 'O‘zbekiston umumta’lim maktablari o‘quv dasturi asosida tayyorlangan to‘liq qo‘llanma'
      );

    // Synopsis box
    const synY = Math.max(doc.y + 32, 460);
    doc.font(fRegular).fontSize(10.5);
    const synHeight = doc.heightOfString(book.description, { width: contentWidth - 36, lineGap: 4 }) + 54;
    doc.roundedRect(54, synY, contentWidth, synHeight, 8).fillAndStroke('#f8fafc', '#cbd5e1');
    doc.rect(54, synY, 5, synHeight).fill(book.accentHex);

    doc
      .font(fBold)
      .fontSize(10)
      .fillColor(book.accentHex)
      .text('KITOB HAQIDA QISQACHA MA’LUMOT', 74, synY + 16, { width: contentWidth - 36 });

    doc
      .font(fRegular)
      .fontSize(10.5)
      .fillColor('#1e293b')
      .text(book.description, 74, synY + 34, { width: contentWidth - 36, lineGap: 4 });

    // Metadata bar at bottom of cover
    const metaY = pageHeight - 138;
    doc.roundedRect(54, metaY, contentWidth, 72, 8).fillAndStroke('#f1f5f9', '#e2e8f0');
    const colW = contentWidth / 3;
    const metas = isFiction
      ? [
          { label: 'ADABIY YO‘NALISH', val: book.subject },
          { label: 'KITOBXONLAR', val: book.gradeLevel },
          { label: 'ASAR TARKIBI', val: `${book.chapters.length} bob · Xotima` },
        ]
      : [
          { label: 'FAN YO‘NALISHI', val: book.subject },
          { label: 'MO‘LJALLANGAN SINF', val: book.gradeLevel },
          { label: 'NASHR TARKIBI', val: `${book.chapters.length} bob + Javoblar` },
        ];
    metas.forEach((m, idx) => {
      const mx = 70 + idx * colW;
      doc.font(fBold).fontSize(8.5).fillColor('#64748b').text(m.label, mx, metaY + 16, { width: colW - 20 });
      doc.font(fBold).fontSize(11).fillColor('#0f172a').text(m.val, mx, metaY + 34, { width: colW - 20 });
    });

    // ==================== TABLE OF CONTENTS PLACEHOLDER (Page 2, index 1) ====================
    doc.addPage();
    const tocPageIndex = 1;

    // ==================== CHAPTERS (SMART FULL-PAGE FLOW) ====================
    const chapterPageNumbers: { label: string; title: string; pageNumber: number }[] = [];

    book.chapters.forEach((chapter, chapterIdx) => {
      // First chapter always begins cleanly on page 3; subsequent chapters flow onto
      // the current page whenever at least 260pt remain so no half-empty pages are left.
      if (chapterIdx === 0 || doc.y + 260 > maxY) {
        doc.addPage();
      } else {
        doc.moveDown(0.7);
        const sepY = doc.y;
        doc
          .moveTo(48, sepY)
          .lineTo(pageWidth - 48, sepY)
          .lineWidth(0.75)
          .strokeColor('#cbd5e1')
          .stroke();
        doc.y = sepY + 14;
      }

      const currentPageIdx = doc.bufferedPageRange().count - 1;
      chapterPageNumbers.push({
        label: chapter.numberLabel,
        title: chapter.title,
        pageNumber: currentPageIdx + 1,
      });

      // Chapter banner
      const bannerY = doc.y;
      doc.roundedRect(48, bannerY, contentWidth, 68, 8).fill('#f8fafc');
      doc.rect(48, bannerY, 6, 68).fill(book.accentHex);

      doc
        .font(fBold)
        .fontSize(9.5)
        .fillColor(book.accentHex)
        .text(chapter.numberLabel.toUpperCase(), 66, bannerY + 12, { width: contentWidth - 28 });

      doc
        .font(fSerifBold)
        .fontSize(16.5)
        .fillColor('#0f172a')
        .text(chapter.title, 66, bannerY + 28, { width: contentWidth - 28 });

      doc.y = bannerY + 78;
      doc
        .font(fRegular)
        .fontSize(10)
        .fillColor('#475569')
        .text(chapter.summary, 48, doc.y, { width: contentWidth, lineGap: 3 });
      doc.moveDown(0.85);

      for (const block of chapter.blocks) {
        if (block.type === 'heading') {
          ensureSpace(46);
          doc.moveDown(0.45);
          const hy = doc.y;
          doc.rect(48, hy + 2, 3.5, 14).fill(book.accentHex);
          doc
            .font(fBold)
            .fontSize(12.5)
            .fillColor('#0f172a')
            .text(block.text, 58, hy, { width: contentWidth - 10 });
          doc.moveDown(0.4);
        } else if (block.type === 'paragraph') {
          const bodyFont = isFiction ? fSerif : fRegular;
          doc.font(bodyFont).fontSize(10.8);
          const h = doc.heightOfString(block.text, { width: contentWidth, lineGap: 4.8 });
          ensureSpace(Math.min(h + 10, 140));
          doc
            .font(bodyFont)
            .fontSize(10.8)
            .fillColor('#1e293b')
            .text(block.text, 48, doc.y, {
              width: contentWidth,
              lineGap: 4.8,
              align: 'justify',
            });
          doc.moveDown(0.65);
        } else if (block.type === 'bullets') {
          for (const item of block.items) {
            doc.font(fRegular).fontSize(10.3);
            const ih = doc.heightOfString(item, { width: contentWidth - 18, lineGap: 3.8 });
            ensureSpace(ih + 10);
            const iy = doc.y;
            doc.circle(55, iy + 6, 2.2).fill(book.accentHex);
            doc
              .font(fRegular)
              .fontSize(10.3)
              .fillColor('#1e293b')
              .text(item, 66, iy, { width: contentWidth - 18, lineGap: 3.8 });
            doc.moveDown(0.35);
          }
          doc.moveDown(0.35);
        } else if (block.type === 'callout') {
          const style = CALLOUT_STYLES[block.variant];
          const textFont = block.variant === 'code' || block.variant === 'formula' ? fMono : fRegular;
          const textSize = block.variant === 'code' ? 9.5 : 10;

          let linesHeight = 0;
          doc.font(textFont).fontSize(textSize);
          for (const line of block.lines) {
            linesHeight += doc.heightOfString(line, { width: contentWidth - 36, lineGap: 3.5 }) + 4;
          }
          const boxHeight = 36 + linesHeight + 10;
          ensureSpace(boxHeight + 12);

          const bx = 48;
          const by = doc.y;
          doc.roundedRect(bx, by, contentWidth, boxHeight, 6).fillAndStroke(style.bg, '#cbd5e1');
          doc.rect(bx, by, 4, boxHeight).fill(style.border);

          doc
            .font(fBold)
            .fontSize(9.5)
            .fillColor(style.titleColor)
            .text(block.title, bx + 16, by + 12, { width: contentWidth - 32 });

          let cy = by + 30;
          for (const line of block.lines) {
            doc
              .font(textFont)
              .fontSize(textSize)
              .fillColor('#0f172a')
              .text(line, bx + 16, cy, { width: contentWidth - 32, lineGap: 3.5 });
            cy = doc.y + 4;
          }

          doc.y = by + boxHeight + 12;
        } else if (block.type === 'table') {
          const colCount = block.headers.length;
          const colW = contentWidth / colCount;

          const measureRow = (cells: string[], isHeader: boolean) => {
            doc.font(isHeader ? fBold : fRegular).fontSize(isHeader ? 9.5 : 9.2);
            let maxH = 22;
            for (const c of cells) {
              const ch = doc.heightOfString(c, { width: colW - 14, lineGap: 2.5 }) + 12;
              if (ch > maxH) maxH = ch;
            }
            return maxH;
          };

          const headerH = measureRow(block.headers, true);
          const firstRowH = block.rows[0] ? measureRow(block.rows[0], false) : 0;
          ensureSpace(headerH + firstRowH + 16);

          const drawRow = (cells: string[], isHeader: boolean, rowIndex: number) => {
            const rh = measureRow(cells, isHeader);
            if (!isHeader && doc.y + rh > maxY) {
              doc.addPage();
              // repeat header on new page
              drawRow(block.headers, true, -1);
            }
            const ry = doc.y;
            const bg = isHeader ? '#1e293b' : rowIndex % 2 === 0 ? '#ffffff' : '#f8fafc';
            doc.rect(48, ry, contentWidth, rh).fillAndStroke(bg, '#cbd5e1');

            cells.forEach((cell, cIdx) => {
              const cx = 48 + cIdx * colW;
              if (cIdx > 0) {
                doc.moveTo(cx, ry).lineTo(cx, ry + rh).lineWidth(0.5).strokeColor('#cbd5e1').stroke();
              }
              doc
                .font(isHeader ? fBold : fRegular)
                .fontSize(isHeader ? 9.5 : 9.2)
                .fillColor(isHeader ? '#ffffff' : '#1e293b')
                .text(cell, cx + 7, ry + 6, { width: colW - 14, lineGap: 2.5 });
            });
            doc.y = ry + rh;
          };

          drawRow(block.headers, true, -1);
          block.rows.forEach((row, rIdx) => drawRow(row, false, rIdx));
          doc.moveDown(0.9);
        } else if (block.type === 'exercises') {
          ensureSpace(54);
          doc.moveDown(0.4);
          doc
            .font(fBold)
            .fontSize(11.5)
            .fillColor(book.accentHex)
            .text(block.title, 48, doc.y, { width: contentWidth });
          doc.moveDown(0.4);

          block.items.forEach((q, idx) => {
            doc.font(fRegular).fontSize(10.2);
            const qText = `${idx + 1}. ${q}`;
            const qh = doc.heightOfString(qText, { width: contentWidth - 10, lineGap: 3.8 });
            ensureSpace(qh + 10);
            doc
              .font(fRegular)
              .fontSize(10.2)
              .fillColor('#0f172a')
              .text(qText, 52, doc.y, { width: contentWidth - 10, lineGap: 3.8 });
            doc.moveDown(0.4);
          });
          doc.moveDown(0.4);
        }
      }
    });

    // ==================== ANSWER KEY OR AFTERWORD PAGE ====================
    if (book.answerKey) {
      if (doc.y + 240 > maxY) {
        doc.addPage();
      } else {
        doc.moveDown(0.8);
      }
      const answerPageNumber = doc.bufferedPageRange().count;
      chapterPageNumbers.push({
        label: 'ILOVA',
        title: book.answerKey.title,
        pageNumber: answerPageNumber,
      });

      const ansBannerY = doc.y;
      doc.roundedRect(48, ansBannerY, contentWidth, 60, 8).fill('#0f172a');
      doc
        .font(fBold)
        .fontSize(9.5)
        .fillColor('#94a3b8')
        .text('MUSTAQIL ISHLAR UCHUN TEKSHIRISH KALITI', 66, ansBannerY + 12, { width: contentWidth - 36 });
      doc
        .font(fSerifBold)
        .fontSize(15.5)
        .fillColor('#ffffff')
        .text(book.answerKey.title, 66, ansBannerY + 28, { width: contentWidth - 36 });

      doc.y = ansBannerY + 74;
      book.answerKey.items.forEach((ans) => {
        doc.font(fRegular).fontSize(10.2);
        const ah = doc.heightOfString(ans, { width: contentWidth - 12, lineGap: 3.8 });
        ensureSpace(ah + 10);
        doc
          .font(fRegular)
          .fontSize(10.2)
          .fillColor('#1e293b')
          .text(ans, 52, doc.y, { width: contentWidth - 12, lineGap: 3.8 });
        doc.moveDown(0.4);
      });
    } else if (book.afterword) {
      if (doc.y + 240 > maxY) {
        doc.addPage();
      } else {
        doc.moveDown(0.8);
      }
      const afterPageNumber = doc.bufferedPageRange().count;
      chapterPageNumbers.push({
        label: book.afterword.label,
        title: book.afterword.title,
        pageNumber: afterPageNumber,
      });

      const aftBannerY = doc.y;
      doc.roundedRect(48, aftBannerY, contentWidth, 60, 8).fill('#0f172a');
      doc
        .font(fBold)
        .fontSize(9.5)
        .fillColor('#94a3b8')
        .text('ASAR HAQIDA MULOHAZA VA XOTIMA', 66, aftBannerY + 12, { width: contentWidth - 36 });
      doc
        .font(fSerifBold)
        .fontSize(15.5)
        .fillColor('#ffffff')
        .text(book.afterword.title, 66, aftBannerY + 28, { width: contentWidth - 36 });

      doc.y = aftBannerY + 74;
      for (const p of book.afterword.paragraphs) {
        doc.font(fSerif).fontSize(10.8);
        const ph = doc.heightOfString(p, { width: contentWidth, lineGap: 4.8 });
        ensureSpace(ph + 12);
        doc
          .font(fSerif)
          .fontSize(10.8)
          .fillColor('#1e293b')
          .text(p, 48, doc.y, { width: contentWidth, lineGap: 4.8, align: 'justify' });
        doc.moveDown(0.7);
      }

      if (book.afterword.questions && book.afterword.questions.length > 0) {
        ensureSpace(64);
        doc.moveDown(0.5);
        doc
          .font(fBold)
          .fontSize(11.5)
          .fillColor(book.accentHex)
          .text('Mutolaadan keyingi mulohaza savollari', 48, doc.y, { width: contentWidth });
        doc.moveDown(0.4);
        book.afterword.questions.forEach((q, idx) => {
          const qt = `${idx + 1}. ${q}`;
          doc.font(fRegular).fontSize(10.2);
          const qh = doc.heightOfString(qt, { width: contentWidth - 10, lineGap: 3.8 });
          ensureSpace(qh + 10);
          doc
            .font(fRegular)
            .fontSize(10.2)
            .fillColor('#0f172a')
            .text(qt, 52, doc.y, { width: contentWidth - 10, lineGap: 3.8 });
          doc.moveDown(0.4);
        });
      }
    }

    // ==================== FILL TABLE OF CONTENTS (Page 2, index 1) ====================
    doc.switchToPage(tocPageIndex);
    doc
      .font(fSerifBold)
      .fontSize(20)
      .fillColor('#0f172a')
      .text('MUNDARIJA', 48, 66, { width: contentWidth });
    doc
      .font(fRegular)
      .fontSize(10.5)
      .fillColor('#64748b')
      .text(`${book.title} — boblar va mavzular ro‘yxati`, 48, 94, { width: contentWidth });

    doc.moveTo(48, 116).lineTo(pageWidth - 48, 116).lineWidth(1).strokeColor('#cbd5e1').stroke();

    let tocY = 132;
    for (const entry of chapterPageNumbers) {
      doc.roundedRect(48, tocY, contentWidth, 52, 6).fillAndStroke('#f8fafc', '#e2e8f0');
      doc
        .font(fBold)
        .fontSize(9)
        .fillColor(book.accentHex)
        .text(entry.label, 64, tocY + 9, { width: 80, lineBreak: false });
      doc
        .font(fBold)
        .fontSize(11)
        .fillColor('#0f172a')
        .text(entry.title, 64, tocY + 24, { width: contentWidth - 90, lineBreak: false });
      doc
        .font(fMono)
        .fontSize(11)
        .fillColor('#334155')
        .text(`${entry.pageNumber}`, pageWidth - 98, tocY + 19, {
          width: 36,
          align: 'right',
          lineBreak: false,
        });
      tocY += 62;
    }

    if (tocY + 150 < pageHeight - 60) {
      const guideY = Math.max(tocY + 18, pageHeight - 230);
      const guideH = pageHeight - 66 - guideY;
      doc.roundedRect(48, guideY, contentWidth, guideH, 8).fillAndStroke('#f8fafc', '#cbd5e1');
      doc.rect(48, guideY, 5, guideH).fill(book.accentHex);
      doc
        .font(fBold)
        .fontSize(10)
        .fillColor(book.accentHex)
        .text(
          isFiction ? 'MUTOLAA UCHUN TAVSIYA' : 'KITOBDAN SAMARALI FOYDALANISH TARTIBI',
          66,
          guideY + 16,
          { width: contentWidth - 36 }
        );
      const tips = isFiction
        ? [
            '1. Har bir bobni shoshilmasdan, obrazlarning xarakteri va muallif tiliga e’tibor berib o‘qing.',
            '2. Muhim fikr va iboralarni daftaringizga ko‘chirib yozing hamda do‘stlaringiz bilan muhokama qiling.',
            '3. Kitob yakunidagi mulohaza savollari orqali asarning asosiy g‘oyasini mustahkamlang.',
          ]
        : [
            '1. Har bir bob boshidagi qisqa mazmun va asosiy formulalarni diqqat bilan o‘rganing.',
            '2. Namuna masalalarni daftariga mustaqil ishlab ko‘rgach, bob oxiridagi mashqlarni bajaring.',
            '3. Yechimlaringizni kitob oxiridagi javoblar kaliti hamda «Video darslar» bo‘limi bilan solishtiring.',
          ];
      let gy = guideY + 38;
      for (const tip of tips) {
        doc
          .font(fRegular)
          .fontSize(10)
          .fillColor('#1e293b')
          .text(tip, 66, gy, { width: contentWidth - 36, lineGap: 3.5 });
        gy = doc.y + 8;
      }
    }

    // ==================== ADD HEADERS & FOOTERS TO ALL PAGES EXCEPT COVER ====================
    const range = doc.bufferedPageRange();
    const totalPages = range.count;
    for (let i = 1; i < totalPages; i += 1) {
      doc.switchToPage(i);
      const savedBottomMargin = doc.page.margins.bottom;
      const savedTopMargin = doc.page.margins.top;
      doc.page.margins.bottom = 0;
      doc.page.margins.top = 0;

      // Header
      doc
        .font(fRegular)
        .fontSize(8.5)
        .fillColor('#64748b')
        .text(`${book.title}  ·  ${book.gradeLevel}`, 48, 24, {
          width: contentWidth - 80,
          lineBreak: false,
        });
      doc
        .font(fBold)
        .fontSize(8.5)
        .fillColor(book.accentHex)
        .text(book.subject, pageWidth - 148, 24, {
          width: 100,
          align: 'right',
          lineBreak: false,
        });
      doc.moveTo(48, 40).lineTo(pageWidth - 48, 40).lineWidth(0.5).strokeColor('#e2e8f0').stroke();

      // Footer
      doc
        .moveTo(48, pageHeight - 42)
        .lineTo(pageWidth - 48, pageHeight - 42)
        .lineWidth(0.5)
        .strokeColor('#e2e8f0')
        .stroke();
      doc
        .font(fRegular)
        .fontSize(8.5)
        .fillColor('#64748b')
        .text('SinfReja Maktab Elektron Kutubxonasi', 48, pageHeight - 32, {
          width: 260,
          lineBreak: false,
        });
      doc
        .font(fRegular)
        .fontSize(8.5)
        .fillColor('#334155')
        .text(`${i + 1} / ${totalPages}-sahifa`, pageWidth - 148, pageHeight - 32, {
          width: 100,
          align: 'right',
          lineBreak: false,
        });

      doc.page.margins.bottom = savedBottomMargin;
      doc.page.margins.top = savedTopMargin;
    }

    doc.end();
  });
}

export function writeBookPdfToFile(book: BookBlueprint, targetPath: string): Promise<number> {
  return buildBookPdfBuffer(book).then((buf) => {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.writeFileSync(targetPath, buf);
    return buf.length;
  });
}
