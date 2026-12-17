import fs from 'fs';
import path from 'path';
import type { LibraryBook, UserRole } from '../src/types.ts';
import { LIBRARY_CATALOG_PART_1 } from './libraryCatalogPart1.ts';
import { LIBRARY_CATALOG_PART_2 } from './libraryCatalogPart2.ts';
import { LIBRARY_CATALOG_FICTION } from './libraryCatalogFiction.ts';
import { type BookBlueprint, writeBookPdfToFile } from './libraryPdfBuilder.ts';

export const ALL_BOOK_BLUEPRINTS: BookBlueprint[] = [
  ...LIBRARY_CATALOG_FICTION,
  ...LIBRARY_CATALOG_PART_1,
  ...LIBRARY_CATALOG_PART_2,
];

function resolveUploader(book: BookBlueprint): {
  userId: string;
  name: string;
  role: UserRole;
} {
  if (book.author === 'Olimjon Karimov') {
    return { userId: 'usr-tch-1', name: 'Olimjon Karimov', role: 'teacher' };
  }
  if (book.author === 'Malika Raximova') {
    return { userId: 'usr-tch-2', name: 'Malika Raximova', role: 'teacher' };
  }
  return { userId: 'usr-admin', name: 'Nilufar Maxmudova', role: 'admin' };
}

export async function ensureLibrarySeedBooks(libraryDir: string): Promise<LibraryBook[]> {
  fs.mkdirSync(libraryDir, { recursive: true });
  const seededDate = '2026-09-01T08:30:00.000Z';
  const result: LibraryBook[] = [];

  for (let idx = 0; idx < ALL_BOOK_BLUEPRINTS.length; idx += 1) {
    const bp = ALL_BOOK_BLUEPRINTS[idx];
    const filePath = path.resolve(libraryDir, bp.storedFileName);
    if (!filePath.startsWith(libraryDir + path.sep)) {
      throw new Error(`Invalid seed library book path: ${bp.storedFileName}`);
    }

    let fileSize = 0;
    if (fs.existsSync(filePath)) {
      fileSize = fs.statSync(filePath).size;
    }
    if (fileSize < 1024) {
      fileSize = await writeBookPdfToFile(bp, filePath);
    }

    const uploader = resolveUploader(bp);
    result.push({
      id: bp.id,
      title: bp.title,
      author: bp.author,
      subject: bp.subject,
      gradeLevel: bp.gradeLevel,
      description: bp.description,
      originalFileName: bp.originalFileName,
      storedFileName: bp.storedFileName,
      mimeType: 'application/pdf',
      fileSize,
      uploadedByUserId: uploader.userId,
      uploadedByName: uploader.name,
      uploadedByRole: uploader.role,
      createdAt: seededDate,
      downloadCount: [24, 19, 21, 15, 28, 17, 22, 31, 16, 26][idx] ?? 12,
    });
  }

  return result;
}
