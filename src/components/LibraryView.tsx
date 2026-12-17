import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Filter,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { Classroom, LibraryBook, SubjectItem, UserRole } from '../types';
import { PdfReaderCanvas } from './PdfReaderCanvas';

interface LibraryViewProps {
  books: LibraryBook[];
  subjects: SubjectItem[];
  classrooms: Classroom[];
  userRole: UserRole;
  currentUserId: string;
  currentUserName: string;
  authToken: string | null;
  onBooksChange: (books: LibraryBook[]) => void;
}

const ACCEPTED_EXTENSIONS =
  '.pdf,.epub,.djvu,.txt,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.rtf,.odt';

const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024;

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function getFileExt(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  return idx >= 0 ? fileName.slice(idx).toLowerCase() : '';
}

function getBadgeStyle(ext: string): string {
  if (ext === '.pdf') return 'border-rose-200 bg-rose-50 text-rose-700';
  if (ext === '.epub' || ext === '.djvu') return 'border-violet-200 bg-violet-50 text-violet-700';
  if (ext === '.doc' || ext === '.docx' || ext === '.rtf' || ext === '.odt') {
    return 'border-blue-200 bg-blue-50 text-blue-700';
  }
  if (ext === '.ppt' || ext === '.pptx') return 'border-amber-200 bg-amber-50 text-amber-700';
  if (ext === '.xls' || ext === '.xlsx') return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  return 'border-slate-200 bg-slate-100 text-slate-700';
}

export function LibraryView({
  books,
  subjects,
  classrooms,
  userRole,
  currentUserId,
  currentUserName,
  authToken,
  onBooksChange,
}: LibraryViewProps) {
  const canUpload = userRole === 'teacher' || userRole === 'admin';

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [selectedFormat, setSelectedFormat] = useState<'all' | 'pdf' | 'docs'>('all');

  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState(currentUserName);
  const [subject, setSubject] = useState(subjects[0]?.name ?? 'Umumiy');
  const [gradeLevel, setGradeLevel] = useState('Barcha sinflar');
  const [description, setDescription] = useState('');
  const [uploading, setUploading] = useState(false);

  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [busyBookId, setBusyBookId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [readerBook, setReaderBook] = useState<LibraryBook | null>(null);
  const [readerPdfBytes, setReaderPdfBytes] = useState<Uint8Array | null>(null);
  const [readerText, setReaderText] = useState<string | null>(null);
  const [readerLoading, setReaderLoading] = useState(false);
  const [readerFullscreen, setReaderFullscreen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const closeReader = useCallback(() => {
    setReaderBook(null);
    setReaderText(null);
    setReaderPdfBytes(null);
    setReaderFullscreen(false);
  }, []);

  useEscapeKey(uploadModalOpen, () => {
    if (!uploading) setUploadModalOpen(false);
  });
  useEscapeKey(Boolean(readerBook), closeReader);

  const fetchLatestBooks = useCallback(
    async (silent = false) => {
      if (!authToken) return;
      if (!silent) setIsRefreshing(true);
      try {
        const res = await fetch('/api/library', {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (res.ok) {
          const data = (await res.json()) as { books?: LibraryBook[] };
          if (Array.isArray(data.books)) {
            onBooksChange(data.books);
          }
        }
      } catch {
        // Keep current synced state if network hiccups
      } finally {
        if (!silent) setIsRefreshing(false);
      }
    },
    [authToken, onBooksChange]
  );

  useEffect(() => {
    fetchLatestBooks(true);
  }, [fetchLatestBooks]);

  const subjectFilterOptions = useMemo(() => {
    const set = new Set<string>();
    for (const s of subjects) {
      if (s.name.trim()) set.add(s.name.trim());
    }
    for (const b of books) {
      if (b.subject.trim()) set.add(b.subject.trim());
    }
    set.add('Umumiy');
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [subjects, books]);

  const gradeOptions = useMemo(() => {
    const set = new Set<string>([
      'Barcha sinflar',
      '1–4-sinflar',
      '5–9-sinflar',
      '10–11-sinflar',
    ]);
    for (const c of classrooms) {
      if (c.name.trim()) set.add(c.name.trim());
    }
    return Array.from(set);
  }, [classrooms]);

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return books.filter((b) => {
      if (selectedSubject !== 'all' && b.subject !== selectedSubject) return false;
      const ext = getFileExt(b.originalFileName);
      if (selectedFormat === 'pdf' && ext !== '.pdf') return false;
      if (selectedFormat === 'docs' && ext === '.pdf') return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.subject.toLowerCase().includes(q) ||
        b.gradeLevel.toLowerCase().includes(q) ||
        b.description.toLowerCase().includes(q) ||
        b.originalFileName.toLowerCase().includes(q) ||
        b.uploadedByName.toLowerCase().includes(q)
      );
    });
  }, [books, searchQuery, selectedSubject, selectedFormat]);

  const totalDownloads = useMemo(
    () => books.reduce((sum, b) => sum + (b.downloadCount || 0), 0),
    [books]
  );

  const uniqueSubjectsCount = useMemo(
    () => new Set(books.map((b) => b.subject.trim()).filter(Boolean)).size,
    [books]
  );

  const openUploadModal = () => {
    setSelectedFile(null);
    setTitle('');
    setAuthor(currentUserName);
    setSubject(subjects[0]?.name ?? 'Umumiy');
    setGradeLevel('Barcha sinflar');
    setDescription('');
    setUploadModalOpen(true);
  };

  const handleFileChosen = (file: File | null) => {
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setStatusMessage({
        type: 'error',
        text: 'Fayl hajmi 25 MB dan oshmasligi kerak.',
      });
      return;
    }
    setSelectedFile(file);
    if (!title.trim()) {
      const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
      setTitle(cleanName);
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canUpload) return;

    if (!authToken) {
      setStatusMessage({
        type: 'error',
        text: 'Kitobni serverga saqlash uchun server bilan ulanish faol bo‘lishi kerak.',
      });
      return;
    }
    if (!selectedFile) {
      setStatusMessage({
        type: 'error',
        text: 'Iltimos, yuklash uchun kitob faylini tanlang.',
      });
      return;
    }
    if (!title.trim()) {
      setStatusMessage({
        type: 'error',
        text: 'Kitob nomini kiriting.',
      });
      return;
    }

    setUploading(true);
    setStatusMessage(null);
    try {
      const metaPayload = {
        title: title.trim(),
        author: author.trim() || currentUserName,
        subject: subject.trim() || 'Umumiy',
        gradeLevel: gradeLevel.trim() || 'Barcha sinflar',
        description: description.trim(),
        fileName: selectedFile.name,
      };

      const res = await fetch('/api/library/upload', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`,
          'Content-Type': 'application/octet-stream',
          'X-Book-Meta': encodeURIComponent(JSON.stringify(metaPayload)),
        },
        body: selectedFile,
      });

      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        book?: LibraryBook;
        books?: LibraryBook[];
      };

      if (!res.ok) {
        setStatusMessage({
          type: 'error',
          text: data.error || 'Kitobni serverga yuklashda xatolik yuz berdi.',
        });
        return;
      }

      if (Array.isArray(data.books)) {
        onBooksChange(data.books);
      }
      setUploadModalOpen(false);
      setSelectedFile(null);
      setStatusMessage({
        type: 'success',
        text: `«${data.book?.title ?? metaPayload.title}» kutubxonaga va serverga muvaffaqiyatli saqlandi.`,
      });
    } catch {
      setStatusMessage({
        type: 'error',
        text: 'Server bilan bog‘lanishda xatolik yuz berdi. Qaytadan urinib ko‘ring.',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleOpenReader = async (book: LibraryBook) => {
    if (!authToken) {
      setStatusMessage({
        type: 'error',
        text: 'Kitobni ochish uchun serverga ulangan bo‘lishingiz kerak.',
      });
      return;
    }

    const ext = getFileExt(book.originalFileName);
    if (ext !== '.pdf' && ext !== '.txt') {
      await handleDownloadBook(book);
      return;
    }

    setReaderBook(book);
    setReaderLoading(true);
    setReaderText(null);
    setReaderPdfBytes(null);

    try {
      const res = await fetch(`/api/library/${encodeURIComponent(book.id)}/file`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        closeReader();
        setStatusMessage({
          type: 'error',
          text:
            res.status === 401
              ? 'Sessiya yangilangan — iltimos tizimdan chiqib qayta kiring.'
              : err.error || 'Kitob faylini ochib bo‘lmadi.',
        });
        return;
      }

      if (ext === '.txt') {
        const text = await res.text();
        setReaderText(text);
      } else {
        const buffer = await res.arrayBuffer();
        setReaderPdfBytes(new Uint8Array(buffer));
      }
    } catch {
      closeReader();
      setStatusMessage({
        type: 'error',
        text: 'Kitobni yuklab ochishda tarmoq xatoligi yuz berdi.',
      });
    } finally {
      setReaderLoading(false);
    }
  };

  const handleDownloadBook = async (book: LibraryBook) => {
    if (!authToken) {
      setStatusMessage({
        type: 'error',
        text: 'Kitobni yuklab olish uchun serverga ulangan bo‘lishingiz kerak.',
      });
      return;
    }

    setBusyBookId(book.id);
    try {
      const res = await fetch(`/api/library/${encodeURIComponent(book.id)}/file?download=1`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setStatusMessage({
          type: 'error',
          text: err.error || 'Faylni yuklab olishda xatolik yuz berdi.',
        });
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = book.originalFileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);

      await fetchLatestBooks(true);
    } catch {
      setStatusMessage({
        type: 'error',
        text: 'Kitobni yuklab olishda tarmoq xatoligi yuz berdi.',
      });
    } finally {
      setBusyBookId(null);
    }
  };

  const handleDeleteBook = async (book: LibraryBook) => {
    if (!authToken) return;
    setBusyBookId(book.id);
    try {
      const res = await fetch(`/api/library/${encodeURIComponent(book.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        books?: LibraryBook[];
      };
      if (!res.ok) {
        setStatusMessage({
          type: 'error',
          text: data.error || 'Kitobni o‘chirishda xatolik yuz berdi.',
        });
        return;
      }
      if (Array.isArray(data.books)) {
        onBooksChange(data.books);
      }
      setConfirmDeleteId(null);
      setStatusMessage({
        type: 'success',
        text: `«${book.title}» kutubxonadan va serverdan o‘chirildi.`,
      });
    } catch {
      setStatusMessage({
        type: 'error',
        text: 'Kitobni o‘chirishda tarmoq xatoligi yuz berdi.',
      });
    } finally {
      setBusyBookId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Maktab elektron kutubxonasi
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            O‘qituvchilar yuklagan darsliklar, qo‘llanmalar va o‘quv materiallari serverda saqlanadi
            hamda barcha foydalanuvchilar uchun ochiq.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => fetchLatestBooks(false)}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            Yangilash
          </button>

          {canUpload && (
            <button
              type="button"
              onClick={openUploadModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Kitob yuklash
            </button>
          )}
        </div>
      </div>

      {statusMessage && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
            statusMessage.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-red-700" />
            )}
            <span>{statusMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="rounded p-1 hover:bg-black/5"
            aria-label="Xabarni yopish"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Serverdagi jami kitoblar</span>
            <BookOpen className="h-4 w-4 text-blue-700" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {books.length}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Qamrab olingan fanlar</span>
            <Filter className="h-4 w-4 text-emerald-700" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {uniqueSubjectsCount}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Jami yuklab olishlar</span>
            <Download className="h-4 w-4 text-slate-600" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {totalDownloads}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Kitob nomi, muallif, fan yoki ustoz bo‘yicha qidirish..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        <select
          value={selectedSubject}
          onChange={(e) => setSelectedSubject(e.target.value)}
          aria-label="Fan bo‘yicha filtrlash"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
        >
          <option value="all">Barcha fanlar</option>
          {subjectFilterOptions.map((sub) => (
            <option key={sub} value={sub}>
              {sub}
            </option>
          ))}
        </select>

        <select
          value={selectedFormat}
          onChange={(e) => setSelectedFormat(e.target.value as 'all' | 'pdf' | 'docs')}
          aria-label="Format bo‘yicha filtrlash"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
        >
          <option value="all">Barcha formatlar</option>
          <option value="pdf">Faqat PDF</option>
          <option value="docs">Boshqa hujjatlar (DOCX, EPUB, PPTX...)</option>
        </select>
      </div>

      {filteredBooks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <BookOpen className="mx-auto h-10 w-10 text-slate-300" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">
            {books.length === 0
              ? 'Kutubxonada hozircha kitoblar yo‘q'
              : 'Qidiruv bo‘yicha kitob topilmadi'}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {books.length === 0
              ? canUpload
                ? 'Birinchi kitobni yuklash uchun yuqoridagi «Kitob yuklash» tugmasini bosing.'
                : 'O‘qituvchilar kitob yuklagandan so‘ng bu yerda barcha uchun ko‘rinadi.'
              : 'Qidiruv so‘zini yoki fan filtrini o‘zgartirib ko‘ring.'}
          </p>
          {books.length === 0 && canUpload && (
            <button
              type="button"
              onClick={openUploadModal}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800"
            >
              <Upload className="h-3.5 w-3.5" />
              Kitob yuklash
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredBooks.map((book) => {
            const ext = getFileExt(book.originalFileName);
            const isPreviewable = ext === '.pdf' || ext === '.txt';
            const canDelete =
              userRole === 'admin' ||
              (userRole === 'teacher' && book.uploadedByUserId === currentUserId);
            const isBusy = busyBookId === book.id;

            return (
              <article
                key={book.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-shadow hover:shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold uppercase ${getBadgeStyle(ext)}`}
                    >
                      <FileText className="h-3 w-3" />
                      {ext.replace('.', '') || 'FAYL'}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">
                      {formatBytes(book.fileSize)}
                    </span>
                  </div>

                  {isPreviewable ? (
                    <button
                      type="button"
                      onClick={() => handleOpenReader(book)}
                      className="mt-3 block text-left"
                    >
                      <h3 className="line-clamp-2 text-base font-semibold text-slate-900 hover:text-blue-700">
                        {book.title}
                      </h3>
                    </button>
                  ) : (
                    <h3 className="mt-3 line-clamp-2 text-base font-semibold text-slate-900">
                      {book.title}
                    </h3>
                  )}
                  <p className="mt-1 text-xs font-medium text-slate-600">{book.author}</p>

                  {book.description && (
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-500">
                      {book.description}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                      {book.subject}
                    </span>
                    <span className="rounded bg-blue-50 px-2 py-0.5 font-medium text-blue-700">
                      {book.gradeLevel}
                    </span>
                  </div>
                </div>

                <div className="mt-4 border-t border-slate-100 pt-3 space-y-3">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="truncate">Yukladi: {book.uploadedByName}</span>
                    <span className="shrink-0 font-mono tabular-nums">
                      {book.createdAt.slice(0, 10)} · {book.downloadCount || 0}×
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {isPreviewable && (
                      <button
                        type="button"
                        onClick={() => handleOpenReader(book)}
                        disabled={isBusy}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-800 hover:bg-blue-100 disabled:opacity-60 whitespace-nowrap"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        O‘qish
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDownloadBook(book)}
                      disabled={isBusy}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
                    >
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Download className="h-3.5 w-3.5" />
                      )}
                      Yuklab olish
                    </button>

                    {canDelete &&
                      (confirmDeleteId === book.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteBook(book)}
                            disabled={isBusy}
                            className="rounded-lg bg-red-600 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-red-700 disabled:opacity-60"
                          >
                            O‘chirish
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                          >
                            Bekor
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(book.id)}
                          disabled={isBusy}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                          aria-label={`${book.title} kitobini o‘chirish`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      ))}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {uploadModalOpen && canUpload && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="upload-book-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 id="upload-book-title" className="text-base font-semibold text-slate-900">
                  Kutubxonaga kitob yuklash
                </h2>
                <p className="text-xs text-slate-500">
                  Fayl server xotirasiga saqlanadi va barcha foydalanuvchilar foydalana oladi
                </p>
              </div>
              <button
                type="button"
                onClick={() => !uploading && setUploadModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Oynani yopish"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} className="space-y-4 p-6">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Kitob fayli (maksimal 25 MB)
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ACCEPTED_EXTENSIONS}
                  onChange={(e) => handleFileChosen(e.target.files?.[0] ?? null)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-center transition-colors hover:border-blue-400 hover:bg-blue-50/40"
                >
                  <Upload className="h-6 w-6 text-blue-700" />
                  <span className="mt-2 text-xs font-semibold text-slate-800">
                    {selectedFile ? selectedFile.name : 'Kompyuterdan kitob faylini tanlang'}
                  </span>
                  <span className="mt-1 text-[11px] text-slate-500">
                    {selectedFile
                      ? `Hajmi: ${formatBytes(selectedFile.size)}`
                      : 'PDF, EPUB, DOCX, PPTX, TXT va boshqa o‘quv hujjatlari'}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Kitob nomi *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Masalan: Algebra 8-sinf darsligi"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Muallif</label>
                  <input
                    type="text"
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    placeholder="Muallif ismi"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Fan</label>
                  <select
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    {subjectFilterOptions.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Sinf / Daraja
                  </label>
                  <select
                    value={gradeLevel}
                    onChange={(e) => setGradeLevel(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    {gradeOptions.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Qisqa tavsif (ixtiyoriy)
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Kitob qaysi mavzu yoki chorak uchun mo‘ljallangani haqida qisqacha..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => setUploadModalOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={uploading || !selectedFile}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  {uploading ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Serverga yuklanmoqda...
                    </>
                  ) : (
                    <>
                      <Upload className="h-3.5 w-3.5" />
                      Serverga saqlash
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {readerBook && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reader-modal-title"
          className={`fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 ${
            readerFullscreen ? 'p-0' : 'p-2 sm:p-4'
          }`}
        >
          <div
            className={`flex flex-col overflow-hidden bg-white shadow-2xl ${
              readerFullscreen
                ? 'h-screen w-screen rounded-none border-0'
                : 'h-[94vh] w-full max-w-6xl rounded-2xl border border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-3">
              <div className="min-w-0">
                <h2 id="reader-modal-title" className="truncate text-sm font-semibold text-slate-900">
                  {readerBook.title}
                </h2>
                <p className="truncate text-xs text-slate-500">
                  {readerBook.author} · {readerBook.subject} · {readerBook.gradeLevel}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleDownloadBook(readerBook)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  Yuklab olish
                </button>
                <button
                  type="button"
                  onClick={closeReader}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  aria-label="O‘quvchini yopish"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-hidden bg-slate-100">
              {readerLoading ? (
                <div className="flex h-full items-center justify-center gap-2 text-sm text-slate-600">
                  <Loader2 className="h-5 w-5 animate-spin text-blue-700" />
                  Kitob yuklanmoqda...
                </div>
              ) : readerPdfBytes ? (
                <PdfReaderCanvas
                  pdfData={readerPdfBytes}
                  title={readerBook.title}
                  isFullscreen={readerFullscreen}
                  onToggleFullscreen={() => setReaderFullscreen((f) => !f)}
                />
              ) : readerText !== null ? (
                <div className="h-full overflow-auto p-4 sm:p-6">
                  <pre className="mx-auto max-w-4xl whitespace-pre-wrap rounded-lg bg-white p-6 font-sans text-sm leading-relaxed text-slate-800 shadow-sm">
                    {readerText}
                  </pre>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
