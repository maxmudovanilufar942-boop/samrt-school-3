import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  FileText,
  Film,
  Link2,
  ListChecks,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEscapeKey } from '../hooks/useEscapeKey';
import {
  Classroom,
  SubjectItem,
  UserRole,
  VideoChapterMark,
  VideoLesson,
  VideoStudyNote,
} from '../types';

interface VideosViewProps {
  videos: VideoLesson[];
  studyNotes: VideoStudyNote[];
  subjects: SubjectItem[];
  classrooms: Classroom[];
  userRole: UserRole;
  currentUserId: string;
  currentUserName: string;
  authToken: string | null;
  onVideosChange: (videos: VideoLesson[]) => void;
  onStudyNotesChange: (notes: VideoStudyNote[]) => void;
}

const ACCEPTED_VIDEO_EXTENSIONS = '.mp4,.webm,.mov,.m4v';
const MAX_VIDEO_SIZE_BYTES = 100 * 1024 * 1024;
const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5] as const;

function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(Number(seconds) || 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function parseChaptersText(raw: string): VideoChapterMark[] {
  const lines = raw
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const result: VideoChapterMark[] = [];
  const seen = new Set<number>();

  for (const line of lines) {
    const match = /^(?:(\d{1,2}):)?(\d{1,3}):(\d{2})\s*[-–—:]\s*(.+)$/.exec(line);
    if (match) {
      const hrs = match[1] ? Number(match[1]) : 0;
      const mins = Number(match[2]);
      const secs = Number(match[3]);
      const total = hrs * 3600 + mins * 60 + secs;
      const label = match[4].trim();
      if (label && !seen.has(total)) {
        seen.add(total);
        result.push({ timeSeconds: total, label });
      }
    } else if (!seen.has(result.length * 10)) {
      const t = result.length * 10;
      seen.add(t);
      result.push({ timeSeconds: t, label: line.slice(0, 120) });
    }
  }
  return result.sort((a, b) => a.timeSeconds - b.timeSeconds);
}

function parseDurationInput(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return 0;
  if (/^\d+$/.test(trimmed)) {
    return Math.max(0, Number(trimmed));
  }
  const parts = trimmed.split(':').map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

type ResolvedPlayback =
  | { kind: 'video'; src: string }
  | { kind: 'iframe'; src: string; provider: 'YouTube' | 'Vimeo' }
  | { kind: 'link'; src: string };

function resolvePlaybackSource(video: VideoLesson, authToken: string | null): ResolvedPlayback {
  if (video.sourceType === 'upload') {
    const tokenParam = authToken ? `?token=${encodeURIComponent(authToken)}` : '';
    return {
      kind: 'video',
      src: `/api/videos/${encodeURIComponent(video.id)}/stream${tokenParam}`,
    };
  }

  const rawUrl = (video.externalUrl || '').trim();
  if (!rawUrl) {
    return { kind: 'link', src: '#' };
  }

  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    const pathLower = parsed.pathname.toLowerCase();

    if (
      pathLower.endsWith('.mp4') ||
      pathLower.endsWith('.webm') ||
      pathLower.endsWith('.mov') ||
      pathLower.endsWith('.m4v')
    ) {
      return { kind: 'video', src: rawUrl };
    }

    if (host === 'youtu.be' || host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) {
      let videoId = '';
      if (host === 'youtu.be') {
        videoId = parsed.pathname.replace(/^\//, '').split('/')[0] || '';
      } else if (parsed.pathname.startsWith('/embed/')) {
        videoId = parsed.pathname.split('/')[2] || '';
      } else if (parsed.pathname.startsWith('/shorts/')) {
        videoId = parsed.pathname.split('/')[2] || '';
      } else {
        videoId = parsed.searchParams.get('v') || '';
      }
      if (/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
        return {
          kind: 'iframe',
          src: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`,
          provider: 'YouTube',
        };
      }
    }

    if (host === 'vimeo.com' || host.endsWith('.vimeo.com')) {
      const segs = parsed.pathname.split('/').filter(Boolean);
      const last = segs[segs.length - 1] || '';
      if (/^\d{4,15}$/.test(last)) {
        return {
          kind: 'iframe',
          src: `https://player.vimeo.com/video/${last}`,
          provider: 'Vimeo',
        };
      }
    }
  } catch {
    return { kind: 'link', src: rawUrl };
  }

  return { kind: 'link', src: rawUrl };
}

export function VideosView({
  videos,
  studyNotes,
  subjects,
  classrooms,
  userRole,
  currentUserId,
  currentUserName,
  authToken,
  onVideosChange,
  onStudyNotesChange,
}: VideosViewProps) {
  const canManage = userRole === 'teacher' || userRole === 'admin';

  const [selectedVideoId, setSelectedVideoId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('all');
  const [progressFilter, setProgressFilter] = useState<'all' | 'pending' | 'completed'>('all');

  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [currentTimeSec, setCurrentTimeSec] = useState<number>(0);

  const [noteDraft, setNoteDraft] = useState('');
  const [completedDraft, setCompletedDraft] = useState(false);
  const [savingStudy, setSavingStudy] = useState(false);
  const [studyFeedback, setStudyFeedback] = useState<string | null>(null);

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [sourceMode, setSourceMode] = useState<'upload' | 'external'>('upload');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [externalUrl, setExternalUrl] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formSubject, setFormSubject] = useState(subjects[0]?.name ?? 'Matematika');
  const [formGrade, setFormGrade] = useState('8-sinf');
  const [formTeacher, setFormTeacher] = useState(currentUserName);
  const [formDuration, setFormDuration] = useState('05:00');
  const [formDescription, setFormDescription] = useState('');
  const [formLessonScript, setFormLessonScript] = useState('');
  const [formTakeaways, setFormTakeaways] = useState('');
  const [formChapters, setFormChapters] = useState('00:00 - Kirish va asosiy maqsad');
  const [formPracticePrompt, setFormPracticePrompt] = useState('');
  const [submittingVideo, setSubmittingVideo] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const countedViewsRef = useRef<Set<string>>(new Set());

  useEscapeKey(addModalOpen, () => {
    if (!submittingVideo) setAddModalOpen(false);
  });

  const studyNoteByVideoId = useMemo(() => {
    const map = new Map<string, VideoStudyNote>();
    for (const note of studyNotes) {
      map.set(note.videoId, note);
    }
    return map;
  }, [studyNotes]);

  const completedCount = useMemo(
    () => videos.filter((v) => studyNoteByVideoId.get(v.id)?.completed).length,
    [videos, studyNoteByVideoId]
  );

  const subjectOptions = useMemo(() => {
    const set = new Set<string>();
    for (const s of subjects) {
      if (s.name.trim()) set.add(s.name.trim());
    }
    for (const v of videos) {
      if (v.subject.trim()) set.add(v.subject.trim());
    }
    set.add('Umumiy');
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [subjects, videos]);

  const gradeOptions = useMemo(() => {
    const set = new Set<string>([
      'Barcha sinflar',
      '5–7-sinflar',
      '8-sinf',
      '8–9-sinflar',
      '9-sinf',
      '10–11-sinflar',
    ]);
    for (const c of classrooms) {
      if (c.name.trim()) set.add(c.name.trim());
    }
    return Array.from(set);
  }, [classrooms]);

  const filteredVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return videos.filter((v) => {
      if (selectedSubject !== 'all' && v.subject !== selectedSubject) return false;
      const isDone = Boolean(studyNoteByVideoId.get(v.id)?.completed);
      if (progressFilter === 'completed' && !isDone) return false;
      if (progressFilter === 'pending' && isDone) return false;
      if (!q) return true;
      return (
        v.title.toLowerCase().includes(q) ||
        v.subject.toLowerCase().includes(q) ||
        v.teacherName.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q)
      );
    });
  }, [videos, selectedSubject, progressFilter, searchQuery, studyNoteByVideoId]);

  const activeVideo = useMemo(() => {
    return (
      videos.find((v) => v.id === selectedVideoId) ??
      filteredVideos[0] ??
      videos[0] ??
      null
    );
  }, [videos, filteredVideos, selectedVideoId]);

  useEffect(() => {
    if (!selectedVideoId && videos.length > 0) {
      setSelectedVideoId(videos[0].id);
    }
  }, [videos, selectedVideoId]);

  useEffect(() => {
    if (!activeVideo) {
      setNoteDraft('');
      setCompletedDraft(false);
      setCurrentTimeSec(0);
      setStudyFeedback(null);
      return;
    }
    const existing = studyNoteByVideoId.get(activeVideo.id);
    setNoteDraft(existing?.noteText ?? '');
    setCompletedDraft(Boolean(existing?.completed));
    setCurrentTimeSec(0);
    setStudyFeedback(null);
  }, [activeVideo?.id, studyNoteByVideoId]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, activeVideo?.id]);

  const fetchLatestVideos = useCallback(
    async (silent = false) => {
      if (!authToken) return;
      if (!silent) setIsRefreshing(true);
      try {
        const res = await fetch('/api/videos', {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (res.ok) {
          const data = (await res.json()) as {
            videos?: VideoLesson[];
            studyNotes?: VideoStudyNote[];
          };
          if (Array.isArray(data.videos)) {
            onVideosChange(data.videos);
          }
          if (Array.isArray(data.studyNotes)) {
            onStudyNotesChange(data.studyNotes);
          }
        }
      } catch {
        // Keep current synced state on transient error
      } finally {
        if (!silent) setIsRefreshing(false);
      }
    },
    [authToken, onVideosChange, onStudyNotesChange]
  );

  useEffect(() => {
    fetchLatestVideos(true);
  }, [fetchLatestVideos]);

  const recordViewIfNeeded = useCallback(
    async (videoId: string) => {
      if (!authToken || countedViewsRef.current.has(videoId)) return;
      countedViewsRef.current.add(videoId);
      try {
        const res = await fetch(`/api/videos/${encodeURIComponent(videoId)}/view`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (res.ok) {
          const data = (await res.json()) as { videos?: VideoLesson[] };
          if (Array.isArray(data.videos)) {
            onVideosChange(data.videos);
          }
        }
      } catch {
        // Non-fatal view counter failure
      }
    },
    [authToken, onVideosChange]
  );

  const handleSeekChapter = (timeSeconds: number) => {
    if (!activeVideo) return;
    recordViewIfNeeded(activeVideo.id);
    if (videoRef.current) {
      videoRef.current.currentTime = timeSeconds;
      setCurrentTimeSec(timeSeconds);
      videoRef.current.play().catch(() => {});
    }
  };

  const persistStudyState = async (nextCompleted: boolean, nextNoteText: string) => {
    if (!activeVideo || !authToken) return;
    setSavingStudy(true);
    setStudyFeedback(null);
    try {
      const res = await fetch(`/api/videos/${encodeURIComponent(activeVideo.id)}/study`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          completed: nextCompleted,
          noteText: nextNoteText,
        }),
      });
      const data = (await res.json()) as {
        studyNotes?: VideoStudyNote[];
        error?: string;
      };
      if (!res.ok) {
        setStudyFeedback(data.error || 'Saqlashda xatolik yuz berdi.');
        return;
      }
      if (Array.isArray(data.studyNotes)) {
        onStudyNotesChange(data.studyNotes);
      }
      setStudyFeedback('Konspekt va natija saqlandi.');
    } catch {
      setStudyFeedback('Server bilan ulanishda xatolik.');
    } finally {
      setSavingStudy(false);
    }
  };

  const handleToggleCompleted = () => {
    const nextVal = !completedDraft;
    setCompletedDraft(nextVal);
    persistStudyState(nextVal, noteDraft);
  };

  const handleInsertTimestamp = () => {
    const sec = videoRef.current ? Math.floor(videoRef.current.currentTime) : currentTimeSec;
    const stamp = `[${formatDuration(sec)}] `;
    setNoteDraft((prev) => (prev.trim() ? `${prev.trimEnd()}\n${stamp}` : stamp));
  };

  const handleFilePick = (file: File | null) => {
    setSelectedFile(file);
    if (!file) return;
    if (!formTitle.trim()) {
      setFormTitle(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
    }
    const probe = document.createElement('video');
    const url = URL.createObjectURL(file);
    probe.preload = 'metadata';
    probe.onloadedmetadata = () => {
      if (Number.isFinite(probe.duration) && probe.duration > 0) {
        setFormDuration(formatDuration(probe.duration));
      }
      URL.revokeObjectURL(url);
    };
    probe.onerror = () => {
      URL.revokeObjectURL(url);
    };
    probe.src = url;
  };

  const resetForm = () => {
    setSelectedFile(null);
    setExternalUrl('');
    setFormTitle('');
    setFormSubject(subjects[0]?.name ?? 'Matematika');
    setFormGrade('8-sinf');
    setFormTeacher(currentUserName);
    setFormDuration('05:00');
    setFormDescription('');
    setFormLessonScript('');
    setFormTakeaways('');
    setFormChapters('00:00 - Kirish va asosiy maqsad');
    setFormPracticePrompt('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleCreateVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setStatusMessage(null);

    const trimmedTitle = formTitle.trim();
    if (!trimmedTitle) {
      setStatusMessage({ type: 'error', text: 'Videodars sarlavhasini kiriting.' });
      return;
    }

    const takeaways = formTakeaways
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const chapters = parseChaptersText(formChapters);
    const durationSeconds = parseDurationInput(formDuration);

    setSubmittingVideo(true);
    try {
      if (sourceMode === 'upload') {
        if (!selectedFile) {
          setStatusMessage({ type: 'error', text: 'Yuklash uchun video faylni tanlang.' });
          setSubmittingVideo(false);
          return;
        }
        if (selectedFile.size > MAX_VIDEO_SIZE_BYTES) {
          setStatusMessage({
            type: 'error',
            text: 'Video fayli hajmi 100 MB dan oshmasligi kerak.',
          });
          setSubmittingVideo(false);
          return;
        }

        const buffer = await selectedFile.arrayBuffer();
        const metaPayload = {
          title: trimmedTitle,
          subject: formSubject,
          gradeLevel: formGrade,
          teacherName: formTeacher.trim() || currentUserName,
          description: formDescription.trim(),
          lessonScript: formLessonScript.trim() || undefined,
          keyTakeaways: takeaways,
          practicePrompt: formPracticePrompt.trim(),
          chapters,
          durationSeconds,
          fileName: selectedFile.name,
        };

        const res = await fetch('/api/videos/upload', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${authToken}`,
            'Content-Type': 'application/octet-stream',
            'X-Video-Meta': encodeURIComponent(JSON.stringify(metaPayload)),
          },
          body: buffer,
        });
        const data = (await res.json()) as {
          video?: VideoLesson;
          videos?: VideoLesson[];
          error?: string;
        };
        if (!res.ok) {
          setStatusMessage({
            type: 'error',
            text: data.error || 'Video faylni yuklashda xatolik yuz berdi.',
          });
          return;
        }
        if (Array.isArray(data.videos)) {
          onVideosChange(data.videos);
        }
        if (data.video) {
          setSelectedVideoId(data.video.id);
        }
      } else {
        const trimmedUrl = externalUrl.trim();
        if (!trimmedUrl) {
          setStatusMessage({ type: 'error', text: 'Video havolasini kiriting.' });
          setSubmittingVideo(false);
          return;
        }
        const res = await fetch('/api/videos', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            title: trimmedTitle,
            subject: formSubject,
            gradeLevel: formGrade,
            teacherName: formTeacher.trim() || currentUserName,
            description: formDescription.trim(),
            lessonScript: formLessonScript.trim() || undefined,
            externalUrl: trimmedUrl,
            keyTakeaways: takeaways,
            practicePrompt: formPracticePrompt.trim(),
            chapters,
            durationSeconds,
          }),
        });
        const data = (await res.json()) as {
          video?: VideoLesson;
          videos?: VideoLesson[];
          error?: string;
        };
        if (!res.ok) {
          setStatusMessage({
            type: 'error',
            text: data.error || 'Video havolasini qo‘shishda xatolik yuz berdi.',
          });
          return;
        }
        if (Array.isArray(data.videos)) {
          onVideosChange(data.videos);
        }
        if (data.video) {
          setSelectedVideoId(data.video.id);
        }
      }

      setAddModalOpen(false);
      resetForm();
      setStatusMessage({ type: 'success', text: 'Videodars muvaffaqiyatli qo‘shildi.' });
    } catch {
      setStatusMessage({ type: 'error', text: 'Server bilan bog‘lanishda xatolik.' });
    } finally {
      setSubmittingVideo(false);
    }
  };

  const handleDeleteVideo = async (videoId: string) => {
    if (!authToken) return;
    setDeletingId(videoId);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/videos/${encodeURIComponent(videoId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = (await res.json()) as {
        videos?: VideoLesson[];
        studyNotes?: VideoStudyNote[];
        error?: string;
      };
      if (!res.ok) {
        setStatusMessage({
          type: 'error',
          text: data.error || 'Videodarsni o‘chirishda xatolik.',
        });
        return;
      }
      if (Array.isArray(data.videos)) {
        onVideosChange(data.videos);
        if (selectedVideoId === videoId) {
          setSelectedVideoId(data.videos[0]?.id ?? '');
        }
      }
      if (Array.isArray(data.studyNotes)) {
        onStudyNotesChange(data.studyNotes);
      }
      setConfirmDeleteId(null);
      setStatusMessage({ type: 'success', text: 'Videodars o‘chirildi.' });
    } catch {
      setStatusMessage({ type: 'error', text: 'Server bilan ulanishda xatolik.' });
    } finally {
      setDeletingId(null);
    }
  };

  const activePlayback = activeVideo ? resolvePlaybackSource(activeVideo, authToken) : null;
  const activeIsCompleted = activeVideo
    ? Boolean(studyNoteByVideoId.get(activeVideo.id)?.completed)
    : false;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Video darslar studiyasi</h1>
          <p className="mt-1 text-sm text-slate-600">
            Mavzularni bosqichma-bosqich ko‘ring, asosiy formulalarni konspekt qiling va
            o‘zlashtirishni belgilang.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="text-sm font-medium text-slate-700 tabular-nums whitespace-nowrap shrink-0">
            {completedCount} / {videos.length} dars o‘zlashtirildi
          </div>
          <button
            type="button"
            onClick={() => fetchLatestVideos(false)}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            Yangilash
          </button>
          {canManage && (
            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              Video dars qo‘shish
            </button>
          )}
        </div>
      </div>

      {statusMessage && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            statusMessage.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="rounded p-1 hover:bg-black/5"
            aria-label="Xabarni yopish"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {videos.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <Film className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">
            Hozircha video darslar mavjud emas
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            O‘qituvchi yoki administrator dars videosini yuklagach, bu yerda ko‘rinadi.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Primary Stage */}
          <div className="space-y-5 lg:col-span-8">
            {activeVideo && activePlayback && (
              <>
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                  <div className="aspect-video w-full bg-slate-950">
                    {activePlayback.kind === 'video' ? (
                      <video
                        ref={videoRef}
                        key={activeVideo.id}
                        src={activePlayback.src}
                        controls
                        playsInline
                        preload="metadata"
                        onPlay={() => recordViewIfNeeded(activeVideo.id)}
                        onTimeUpdate={(e) =>
                          setCurrentTimeSec(Math.floor(e.currentTarget.currentTime))
                        }
                        className="h-full w-full object-contain"
                      />
                    ) : activePlayback.kind === 'iframe' ? (
                      <iframe
                        key={activeVideo.id}
                        src={activePlayback.src}
                        title={activeVideo.title}
                        className="h-full w-full border-0"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        onLoad={() => recordViewIfNeeded(activeVideo.id)}
                      />
                    ) : (
                      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-white">
                        <Link2 className="h-8 w-8 text-slate-300" />
                        <p className="max-w-md text-sm text-slate-200">
                          Ushbu tashqi video havolasini yangi oynada ko‘rish mumkin.
                        </p>
                        <a
                          href={activePlayback.src}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => recordViewIfNeeded(activeVideo.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
                        >
                          Videoni ochish
                        </a>
                      </div>
                    )}
                  </div>

                  {/* Playback Speed & Chapter Strip */}
                  <div className="border-t border-slate-200 bg-slate-50/70 px-4 py-3 space-y-3">
                    {activePlayback.kind === 'video' && (
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-xs font-medium text-slate-600 tabular-nums">
                          <Clock className="h-3.5 w-3.5 text-slate-500" />
                          <span>
                            Joriy vaqt: {formatDuration(currentTimeSec)} /{' '}
                            {formatDuration(activeVideo.durationSeconds)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-medium text-slate-500 mr-1">Tezlik:</span>
                          {SPEED_OPTIONS.map((rate) => (
                            <button
                              key={rate}
                              type="button"
                              onClick={() => setPlaybackRate(rate)}
                              className={`rounded-md px-2.5 py-1 font-mono text-xs font-medium tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                                playbackRate === rate
                                  ? 'bg-blue-700 text-white'
                                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              {rate}x
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {activeVideo.chapters.length > 0 && (
                      <div>
                        <div className="mb-1.5 text-xs font-semibold text-slate-700">
                          Dars qismlari (vaqt belgilari)
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {activeVideo.chapters.map((ch) => {
                            const isCurrent =
                              activePlayback.kind === 'video' &&
                              currentTimeSec >= ch.timeSeconds &&
                              !activeVideo.chapters.some(
                                (other) =>
                                  other.timeSeconds > ch.timeSeconds &&
                                  currentTimeSec >= other.timeSeconds
                              );
                            return (
                              <button
                                key={`${ch.timeSeconds}-${ch.label}`}
                                type="button"
                                onClick={() => handleSeekChapter(ch.timeSeconds)}
                                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                                  isCurrent
                                    ? 'border-blue-600 bg-blue-50 text-blue-800'
                                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                                }`}
                              >
                                <Play className="h-3 w-3 shrink-0" />
                                <span className="font-mono tabular-nums">
                                  {formatDuration(ch.timeSeconds)}
                                </span>
                                <span>{ch.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Title & Unboxed Metadata */}
                  <div className="border-t border-slate-200 p-5 space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <h2 className="text-lg font-bold text-slate-900">{activeVideo.title}</h2>
                      {activeIsCompleted && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap shrink-0">
                          <CheckCircle2 className="h-4 w-4" />
                          O‘zlashtirilgan
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-medium text-slate-500 tabular-nums">
                      {activeVideo.subject} · {activeVideo.gradeLevel} · {activeVideo.teacherName}
                      {activeVideo.durationSeconds > 0
                        ? ` · ${formatDuration(activeVideo.durationSeconds)}`
                        : ''}
                      {activeVideo.fileSize > 0 ? ` · ${formatBytes(activeVideo.fileSize)}` : ''} ·{' '}
                      {activeVideo.viewCount} marta ko‘rildi
                    </p>
                    {activeVideo.description && (
                      <p className="pt-1 text-sm leading-relaxed text-slate-700">
                        {activeVideo.description}
                      </p>
                    )}
                  </div>
                </div>

                {/* Synchronized Text Explanation */}
                {(activeVideo.chapters.some((c) => c.explanation || (c.highlights && c.highlights.length > 0)) ||
                  activeVideo.lessonScript) && (
                  <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                        <FileText className="h-4 w-4 text-blue-700 shrink-0" />
                        <h3>Darsning to‘liq matnli tushuntirishi</h3>
                      </div>
                      <span className="text-xs text-slate-500">
                        Istalgan bo‘limni bosib videoning o‘sha daqiqasiga o‘tishingiz mumkin
                      </span>
                    </div>

                    {activeVideo.lessonScript && (
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed whitespace-pre-line text-slate-800">
                        {activeVideo.lessonScript}
                      </div>
                    )}

                    {activeVideo.chapters.some((c) => c.explanation || (c.highlights && c.highlights.length > 0)) && (
                      <div className="space-y-3">
                        {activeVideo.chapters.map((ch, idx) => {
                          const isCurrent =
                            activePlayback.kind === 'video' &&
                            currentTimeSec >= ch.timeSeconds &&
                            !activeVideo.chapters.some(
                              (other) =>
                                other.timeSeconds > ch.timeSeconds &&
                                currentTimeSec >= other.timeSeconds
                            );
                          return (
                            <div
                              key={`${ch.timeSeconds}-${ch.label}`}
                              className={`rounded-xl border p-4 transition-colors ${
                                isCurrent
                                  ? 'border-blue-600 bg-blue-50/50'
                                  : 'border-slate-200 bg-slate-50/50'
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleSeekChapter(ch.timeSeconds)}
                                  className="inline-flex items-center gap-2 text-left text-sm font-bold text-slate-900 hover:text-blue-700"
                                >
                                  <span className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-0.5 font-mono text-xs font-semibold text-blue-700 tabular-nums shrink-0">
                                    <Play className="h-3 w-3" />
                                    {formatDuration(ch.timeSeconds)}
                                  </span>
                                  <span>
                                    {idx + 1}-qism. {ch.label}
                                  </span>
                                </button>
                                {isCurrent && (
                                  <span className="text-xs font-semibold text-blue-700 whitespace-nowrap shrink-0">
                                    Hozir ko‘rsatilmoqda
                                  </span>
                                )}
                              </div>

                              {ch.explanation && (
                                <p className="mt-2.5 text-sm leading-relaxed text-slate-700">
                                  {ch.explanation}
                                </p>
                              )}

                              {ch.highlights && ch.highlights.length > 0 && (
                                <div className="mt-3 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-xs leading-relaxed text-slate-800 space-y-1">
                                  {ch.highlights.map((hl, hIdx) => (
                                    <div key={hIdx}>{hl}</div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Key Takeaways & Practice Prompt */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      <ListChecks className="h-4 w-4 text-blue-700 shrink-0" />
                      <h3>Asosiy tushunchalar va formulalar</h3>
                    </div>
                    {activeVideo.keyTakeaways.length > 0 ? (
                      <ul className="mt-3 space-y-2 text-sm text-slate-700">
                        {activeVideo.keyTakeaways.map((point, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-blue-600 shrink-0" />
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-3 text-sm text-slate-500">
                        Ushbu dars uchun qisqa qoidalar kiritilmagan.
                      </p>
                    )}
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      <BookOpen className="h-4 w-4 text-blue-700 shrink-0" />
                      <h3>Darsdan keyingi amaliy topshiriq</h3>
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-slate-700">
                      {activeVideo.practicePrompt ||
                        'Videoda ko‘rilgan misollarni daftaringizga yozing va bir xil turdagi 2 ta mashq bajaring.'}
                    </p>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Right Study Deck & Playlist */}
          <div className="space-y-5 lg:col-span-4">
            {/* Personal Study Progress & Notes */}
            {activeVideo && (
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900">O‘zlashtirish va konspekt</h3>
                  <button
                    type="button"
                    onClick={handleToggleCompleted}
                    disabled={savingStudy}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      completedDraft
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {completedDraft ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        O‘zlashtirildi
                      </>
                    ) : (
                      <>
                        <Circle className="h-3.5 w-3.5" />
                        O‘zlashtirildi deb belgilash
                      </>
                    )}
                  </button>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label
                      htmlFor="video-study-note"
                      className="text-xs font-medium text-slate-600"
                    >
                      Shaxsiy eslatmalar
                    </label>
                    {activePlayback?.kind === 'video' && (
                      <button
                        type="button"
                        onClick={handleInsertTimestamp}
                        className="text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
                      >
                        + Joriy vaqt ({formatDuration(currentTimeSec)})
                      </button>
                    )}
                  </div>
                  <textarea
                    id="video-study-note"
                    rows={4}
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    placeholder="Muhim formula, savol yoki xulosalaringizni yozib boring..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-500">
                    {studyFeedback || 'Eslatmalar faqat sizning hisobingizda saqlanadi'}
                  </span>
                  <button
                    type="button"
                    onClick={() => persistStudyState(completedDraft, noteDraft)}
                    disabled={savingStudy}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    {savingStudy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    Saqlash
                  </button>
                </div>
              </div>
            )}

            {/* Playlist Card */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Videodarslar ro‘yxati</h3>
                <span className="text-xs font-medium text-slate-500 tabular-nums">
                  {filteredVideos.length} ta dars
                </span>
              </div>

              <div className="space-y-2.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Mavzu, fan yoki o‘qituvchi bo‘yicha qidirish..."
                    className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <select
                  value={selectedSubject}
                  onChange={(e) => setSelectedSubject(e.target.value)}
                  aria-label="Fanni tanlash"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
                >
                  <option value="all">Barcha fanlar</option>
                  {subjectOptions.map((subj) => (
                    <option key={subj} value={subj}>
                      {subj}
                    </option>
                  ))}
                </select>

                <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
                  {(
                    [
                      ['all', 'Barchasi'],
                      ['pending', 'Ko‘rilmagan'],
                      ['completed', 'O‘zlashtirilgan'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setProgressFilter(key)}
                      className={`rounded-md py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                        progressFilter === key
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
                {filteredVideos.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500">
                    Qidiruv shartlariga mos videodars topilmadi.
                  </p>
                ) : (
                  filteredVideos.map((v, idx) => {
                    const isSelected = activeVideo?.id === v.id;
                    const isDone = Boolean(studyNoteByVideoId.get(v.id)?.completed);
                    const canDeleteThis =
                      userRole === 'admin' ||
                      (userRole === 'teacher' && v.uploadedByUserId === currentUserId);

                    return (
                      <div
                        key={v.id}
                        className={`rounded-lg border p-3 transition-colors ${
                          isSelected
                            ? 'border-blue-600 bg-blue-50/70'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedVideoId(v.id)}
                            className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                          >
                            <span className="mt-0.5 font-mono text-xs font-semibold text-slate-400 tabular-nums shrink-0">
                              {String(idx + 1).padStart(2, '0')}.
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-slate-900 leading-snug">
                                {v.title}
                              </div>
                              <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                                {v.subject} · {v.gradeLevel}
                                {v.durationSeconds > 0
                                  ? ` · ${formatDuration(v.durationSeconds)}`
                                  : ''}
                              </div>
                            </div>
                          </button>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {isDone ? (
                              <CheckCircle2
                                className="h-4 w-4 text-emerald-600"
                                aria-label="O‘zlashtirilgan"
                              />
                            ) : (
                              <Play
                                className={`h-3.5 w-3.5 ${
                                  isSelected ? 'text-blue-700' : 'text-slate-400'
                                }`}
                              />
                            )}
                          </div>
                        </div>

                        {canDeleteThis && (
                          <div className="mt-2 flex items-center justify-end gap-2 border-t border-slate-100 pt-2">
                            {confirmDeleteId === v.id ? (
                              <>
                                <button
                                  type="button"
                                  disabled={deletingId === v.id}
                                  onClick={() => handleDeleteVideo(v.id)}
                                  className="text-[11px] font-semibold text-rose-700 hover:underline whitespace-nowrap"
                                >
                                  {deletingId === v.id ? 'O‘chirilmoqda...' : 'Tasdiqlash'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="text-[11px] font-medium text-slate-500 hover:text-slate-800 whitespace-nowrap"
                                >
                                  Bekor
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(v.id)}
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-rose-700 whitespace-nowrap"
                              >
                                <Trash2 className="h-3 w-3" />
                                O‘chirish
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Upload / Add External Video Modal */}
      {addModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-video-modal-title"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
              <div>
                <h2 id="add-video-modal-title" className="text-base font-bold text-slate-900">
                  Yangi videodars qo‘shish
                </h2>
                <p className="text-xs text-slate-500">
                  MP4/WebM video yuklang yoki YouTube / Vimeo havolasini biriktiring.
                </p>
              </div>
              <button
                type="button"
                disabled={submittingVideo}
                onClick={() => setAddModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                aria-label="Oynani yopish"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateVideo} className="space-y-4 p-6">
              <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setSourceMode('upload')}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    sourceMode === 'upload'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Upload className="h-3.5 w-3.5" />
                  Video fayl yuklash
                </button>
                <button
                  type="button"
                  onClick={() => setSourceMode('external')}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    sourceMode === 'external'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Link2 className="h-3.5 w-3.5" />
                  Havola qo‘shish
                </button>
              </div>

              {sourceMode === 'upload' ? (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Video fayl (MP4, WebM, MOV, 100 MB gacha)
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={ACCEPTED_VIDEO_EXTENSIONS}
                    onChange={(e) => handleFilePick(e.target.files?.[0] ?? null)}
                    className="block w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-blue-700 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-blue-800"
                  />
                  {selectedFile && (
                    <p className="mt-1 text-xs text-slate-600 tabular-nums">
                      Tanlandi: {selectedFile.name} ({formatBytes(selectedFile.size)})
                    </p>
                  )}
                </div>
              ) : (
                <div>
                  <label
                    htmlFor="external-video-url"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    YouTube, Vimeo yoki to‘g‘ridan-to‘g‘ri MP4 havolasi
                  </label>
                  <input
                    id="external-video-url"
                    type="url"
                    value={externalUrl}
                    onChange={(e) => setExternalUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="video-title"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Dars mavzusi (sarlavha)
                  </label>
                  <input
                    id="video-title"
                    type="text"
                    required
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="Masalan: Pifagor teoremasi va amaliy masalalar"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="video-subject"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Fan
                  </label>
                  <select
                    id="video-subject"
                    value={formSubject}
                    onChange={(e) => setFormSubject(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
                  >
                    {subjectOptions.map((subj) => (
                      <option key={subj} value={subj}>
                        {subj}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="video-grade"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Sinf darajasi
                  </label>
                  <select
                    id="video-grade"
                    value={formGrade}
                    onChange={(e) => setFormGrade(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
                  >
                    {gradeOptions.map((gr) => (
                      <option key={gr} value={gr}>
                        {gr}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="video-teacher"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    O‘qituvchi
                  </label>
                  <input
                    id="video-teacher"
                    type="text"
                    value={formTeacher}
                    onChange={(e) => setFormTeacher(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="video-duration"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Davomiyligi (MM:SS)
                  </label>
                  <input
                    id="video-duration"
                    type="text"
                    value={formDuration}
                    onChange={(e) => setFormDuration(e.target.value)}
                    placeholder="05:00"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-800 tabular-nums focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="video-description"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Qisqacha mazmun
                </label>
                <textarea
                  id="video-description"
                  rows={2}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="O‘quvchilar ushbu videoda nimalarni o‘rganishini yozing..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="video-takeaways"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Asosiy qoidalar (har qatorda bittadan)
                  </label>
                  <textarea
                    id="video-takeaways"
                    rows={3}
                    value={formTakeaways}
                    onChange={(e) => setFormTakeaways(e.target.value)}
                    placeholder={'Formula: a² + b² = c²\nFaqat to‘g‘ri burchakli uchburchak uchun'}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="video-chapters"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Vaqt belgilari (MM:SS - Mavzu)
                  </label>
                  <textarea
                    id="video-chapters"
                    rows={3}
                    value={formChapters}
                    onChange={(e) => setFormChapters(e.target.value)}
                    placeholder={'00:00 - Kirish\n01:20 - Asosiy formula\n03:10 - Misol yechish'}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="video-practice"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Darsdan keyingi amaliy topshiriq
                </label>
                <input
                  id="video-practice"
                  type="text"
                  value={formPracticePrompt}
                  onChange={(e) => setFormPracticePrompt(e.target.value)}
                  placeholder="Masalan: Daftarga 3 ta misol yechib, javobini tekshiring."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="video-script"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Darsning matnli tushuntirishi (ixtiyoriy)
                </label>
                <textarea
                  id="video-script"
                  rows={3}
                  value={formLessonScript}
                  onChange={(e) => setFormLessonScript(e.target.value)}
                  placeholder="O‘quvchilar videoni ko‘rib o‘qishi uchun mavzuning batafsil matnli izohini yozishingiz mumkin..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  disabled={submittingVideo}
                  onClick={() => setAddModalOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={submittingVideo}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap"
                >
                  {submittingVideo && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {sourceMode === 'upload' ? 'Yuklash va saqlash' : 'Videoni qo‘shish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
