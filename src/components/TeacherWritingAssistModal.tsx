import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, FileCheck2, ShieldAlert, Sparkles, X } from 'lucide-react';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { Student } from '../types';

interface DraftResult {
  draftOnly: boolean;
  suggestedScore: number;
  maxScore: number;
  strengths: string[];
  improvements: string[];
  rubricSummary: string;
  draftComment: string;
}

interface TeacherWritingAssistModalProps {
  isOpen: boolean;
  onClose: () => void;
  authToken?: string | null;
  students: Student[];
  subjects: string[];
  defaultStudentId?: string;
  defaultSubject?: string;
  defaultAssignmentTitle?: string;
  defaultMaxScore?: number;
  onApplyDraft: (payload: {
    studentId: string;
    subject: string;
    score: number;
    maxScore: number;
    comment: string;
  }) => void;
}

export function TeacherWritingAssistModal({
  isOpen,
  onClose,
  authToken = null,
  students,
  subjects,
  defaultStudentId,
  defaultSubject,
  defaultAssignmentTitle,
  defaultMaxScore = 10,
  onApplyDraft,
}: TeacherWritingAssistModalProps) {
  useEscapeKey(isOpen, onClose);

  const activeStudents = useMemo(
    () => students.filter((s) => s.status !== 'archived'),
    [students]
  );

  const [studentId, setStudentId] = useState(defaultStudentId || activeStudents[0]?.id || '');
  const [subject, setSubject] = useState(defaultSubject || subjects[0] || 'Ona tili va adabiyot');
  const [assignmentTitle, setAssignmentTitle] = useState(defaultAssignmentTitle || '');
  const [maxScore, setMaxScore] = useState<number>(defaultMaxScore || 10);
  const [rubric, setRubric] = useState('');
  const [workText, setWorkText] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftResult | null>(null);

  // Teacher-editable final values (never auto-saved)
  const [finalScore, setFinalScore] = useState<number>(defaultMaxScore || 10);
  const [finalComment, setFinalComment] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setStudentId(defaultStudentId || activeStudents[0]?.id || '');
    setSubject(defaultSubject || subjects[0] || 'Ona tili va adabiyot');
    setAssignmentTitle(defaultAssignmentTitle || '');
    setMaxScore(defaultMaxScore || 10);
    setRubric('');
    setWorkText('');
    setError(null);
    setDraft(null);
    setFinalScore(defaultMaxScore || 10);
    setFinalComment('');
  }, [isOpen, defaultStudentId, defaultSubject, defaultAssignmentTitle, defaultMaxScore, activeStudents, subjects]);

  if (!isOpen) return null;

  const selectedStudent = activeStudents.find((s) => s.id === studentId);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || loading) return;
    const cleanWork = workText.trim();
    if (cleanWork.length < 10) {
      setError('Kamida 10 ta belgidan iborat insho yoki yozma ish matnini kiriting.');
      return;
    }

    const safeMax = Math.max(1, Math.min(100, Math.round(Number(maxScore) || 10)));
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/ai/grade-draft', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          studentName: selectedStudent?.fullName || 'O‘quvchi',
          subject: subject.trim() || 'Ona tili va adabiyot',
          assignmentTitle: assignmentTitle.trim() || 'Yozma ish / insho',
          maxScore: safeMax,
          rubric: rubric.trim() || undefined,
          workText: cleanWork,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as Partial<DraftResult> & {
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || 'AI qoralama tahlilini olib bo‘lmadi.');
        return;
      }
      const nextDraft: DraftResult = {
        draftOnly: true,
        suggestedScore: Number(data.suggestedScore ?? 0),
        maxScore: Number(data.maxScore ?? safeMax),
        strengths: Array.isArray(data.strengths) ? data.strengths : [],
        improvements: Array.isArray(data.improvements) ? data.improvements : [],
        rubricSummary: String(data.rubricSummary || ''),
        draftComment: String(data.draftComment || ''),
      };
      setDraft(nextDraft);
      setFinalScore(nextDraft.suggestedScore);
      setFinalComment(nextDraft.draftComment);
    } catch {
      setError('Server bilan bog‘lanib bo‘lmadi.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmApply = () => {
    if (!studentId || !draft) return;
    const safeMax = draft.maxScore || Math.max(1, Math.min(100, Math.round(Number(maxScore) || 10)));
    const safeScore = Math.max(0, Math.min(safeMax, Math.round(Number(finalScore) || 0)));
    onApplyDraft({
      studentId,
      subject: subject.trim() || 'Ona tili va adabiyot',
      score: safeScore,
      maxScore: safeMax,
      comment: finalComment.trim(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-700">
              <FileCheck2 className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                O‘qituvchi yordamchisi — Insho va yozma ish tahlili
              </h2>
              <p className="text-xs text-slate-500">
                AI qoralama ball va izoh taklif qiladi; yakuniy qarorni o‘qituvchi tasdiqlaydi
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Yopish"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <form onSubmit={(e) => void handleAnalyze(e)} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="lg:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-700">O‘quvchi</label>
                <select
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  {activeStudents.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.fullName} ({st.studentCode})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Fan</label>
                <input
                  type="text"
                  list="teacher-assist-subjects"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
                <datalist id="teacher-assist-subjects">
                  {subjects.map((sub) => (
                    <option key={sub} value={sub} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Maksimal ball
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={maxScore}
                  onChange={(e) => setMaxScore(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Insho / yozma ish mavzusi
                </label>
                <input
                  type="text"
                  value={assignmentTitle}
                  onChange={(e) => setAssignmentTitle(e.target.value)}
                  placeholder="Masalan: Ona vatanim — faxrim"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Baholash mezoni (ixtiyoriy)
                </label>
                <input
                  type="text"
                  value={rubric}
                  onChange={(e) => setRubric(e.target.value)}
                  placeholder="Masalan: Mazmun 4 ball, tuzilish 3 ball, imlo 3 ball"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                O‘quvchining yozma ishi yoki insho matni
              </label>
              <textarea
                rows={5}
                required
                value={workText}
                onChange={(e) => setWorkText(e.target.value)}
                placeholder="O‘quvchi yozgan insho yoki yozma javob matnini shu yerga kiriting..."
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            {error && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
                {error}
              </div>
            )}

            <div className="flex items-center justify-end">
              <button
                type="submit"
                disabled={!authToken || loading || workText.trim().length < 10}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50"
              >
                <Sparkles className={`h-4 w-4 ${loading ? 'animate-pulse' : ''}`} />
                {loading ? 'Tahlil qilinmoqda...' : 'AI qoralama tahlil olish'}
              </button>
            </div>
          </form>

          {draft && (
            <div className="space-y-4 rounded-xl border border-blue-200 bg-blue-50/40 p-4">
              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <span>
                  Bu <strong>qoralama taklif</strong> — tizimga avtomatik saqlanmaydi. Ball va izohni tekshirib, kerak bo‘lsa o‘zgartiring va yakuniy tasdiq bering.
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                <div className="rounded-lg border border-emerald-200 bg-white p-3">
                  <div className="font-semibold text-emerald-800">Kuchli tomonlar</div>
                  <ul className="mt-1.5 list-disc pl-4 space-y-1 text-slate-700">
                    {draft.strengths.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-lg border border-amber-200 bg-white p-3">
                  <div className="font-semibold text-amber-800">Yaxshilash bo‘yicha tavsiyalar</div>
                  <ul className="mt-1.5 list-disc pl-4 space-y-1 text-slate-700">
                    {draft.improvements.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {draft.rubricSummary && (
                <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-700">
                  <span className="font-semibold text-slate-900">Mezonlar bo‘yicha xulosa: </span>
                  {draft.rubricSummary}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 border-t border-blue-200/70 pt-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-800">
                    Yakuniy ball (maks. {draft.maxScore})
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={draft.maxScore}
                    value={finalScore}
                    onChange={(e) => setFinalScore(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm font-semibold tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                  <div className="mt-1 text-[11px] text-slate-500">
                    AI taklifi: {draft.suggestedScore}/{draft.maxScore}
                  </div>
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-xs font-semibold text-slate-800">
                    O‘quvchi uchun yakuniy izoh (tahrirlash mumkin)
                  </label>
                  <textarea
                    rows={2}
                    value={finalComment}
                    onChange={(e) => setFinalComment(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Bekor qilish
          </button>
          {draft && (
            <button
              type="button"
              disabled={!studentId}
              onClick={handleConfirmApply}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              Yakuniy baho sifatida qo‘llash
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
