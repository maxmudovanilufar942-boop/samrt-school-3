import React, { useCallback, useEffect, useState } from 'react';
import { HeartHandshake, Lock, RefreshCw, ShieldCheck } from 'lucide-react';
import type { MoodCheckin, MoodScore } from '../types';
import { getIsoWeekKey } from '../utils/knowledgeMap';

interface MoodCheckinPanelProps {
  mode: 'student' | 'staff';
  studentId?: string;
  classroomId: string;
  classroomName: string;
  moodCheckins?: MoodCheckin[];
  authToken?: string | null;
  onRemoteAction?: (
    url: string,
    method: 'POST' | 'PATCH' | 'DELETE',
    body?: unknown
  ) => Promise<{ ok: boolean; error?: string }>;
}

const MOOD_OPTIONS: Array<{ score: MoodScore; emoji: string; label: string }> = [
  { score: 5, emoji: '😄', label: 'A’lo' },
  { score: 4, emoji: '🙂', label: 'Yaxshi' },
  { score: 3, emoji: '😐', label: 'O‘rtacha' },
  { score: 2, emoji: '😕', label: 'Biroz tushkun' },
  { score: 1, emoji: '😔', label: 'Qiynalyapman' },
];

interface ClassMoodSummaryResponse {
  classroomId: string;
  classroomName: string;
  weekKey: string;
  totalResponses: number;
  minThresholdMet: boolean;
  averageScore: number | null;
  positivePercent: number | null;
  distribution: Record<MoodScore, number> | null;
  canViewIndividual: boolean;
  individualCheckins: Array<{
    id: string;
    studentId: string;
    studentName: string;
    score: MoodScore;
    note?: string;
    createdAt: string;
  }>;
}

export function MoodCheckinPanel({
  mode,
  studentId,
  classroomId,
  classroomName,
  moodCheckins = [],
  authToken = null,
  onRemoteAction,
}: MoodCheckinPanelProps) {
  const currentWeek = getIsoWeekKey();
  const existingThisWeek = moodCheckins.find(
    (m) => m.studentId === studentId && m.weekKey === currentWeek
  );

  const [selectedScore, setSelectedScore] = useState<MoodScore>(
    existingThisWeek?.mood ?? 4
  );
  const [note, setNote] = useState(existingThisWeek?.note ?? '');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summary, setSummary] = useState<ClassMoodSummaryResponse | null>(null);
  const [showIndividual, setShowIndividual] = useState(false);

  useEffect(() => {
    if (existingThisWeek) {
      setSelectedScore(existingThisWeek.mood);
      setNote(existingThisWeek.note ?? '');
    }
  }, [existingThisWeek?.id, existingThisWeek?.mood, existingThisWeek?.note]);

  const loadSummary = useCallback(async () => {
    if (mode !== 'staff' || !authToken || !classroomId) return;
    setSummaryLoading(true);
    try {
      const res = await fetch(
        `/api/mood-checkins/class-summary?classroomId=${encodeURIComponent(classroomId)}`,
        {
          headers: { Authorization: `Bearer ${authToken}` },
        }
      );
      if (res.ok) {
        const data = (await res.json()) as ClassMoodSummaryResponse;
        setSummary(data);
      }
    } finally {
      setSummaryLoading(false);
    }
  }, [mode, authToken, classroomId]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const handleSubmitStudentMood = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onRemoteAction || !studentId || saving) return;
    setSaving(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await onRemoteAction('/api/mood-checkins', 'POST', {
        studentId,
        score: selectedScore,
        note: note.trim() || undefined,
      });
      if (!res.ok) {
        setErrorMsg(res.error || 'Kayfiyat belgisini saqlab bo‘lmadi.');
      } else {
        setStatusMsg('Haftalik kayfiyatingiz maxfiy tarzda saqlandi.');
      }
    } finally {
      setSaving(false);
    }
  };

  if (mode === 'student') {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <HeartHandshake className="h-4 w-4 text-rose-600" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Haftalik kayfiyat va holat (ixtiyoriy)
              </h2>
              <p className="text-xs text-slate-500">
                Hafta: <span className="font-mono">{currentWeek}</span> · Haftasiga bir marta belgilash mumkin
              </p>
            </div>
          </div>
          {existingThisWeek && (
            <span className="text-xs font-semibold text-emerald-700">
              Bu hafta belgilangan ({MOOD_OPTIONS.find((m) => m.score === existingThisWeek.mood)?.emoji})
            </span>
          )}
        </div>

        <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 text-xs text-slate-600">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
          <span>
            Maxfiylik kafolati: yakka javobingiz faqat sinf rahbaringiz va maktab psixologi/administratoriga ko‘rinadi; boshqa fan o‘qituvchilari va sinfdoshlar uni ko‘ra olmaydi.
          </span>
        </div>

        <form onSubmit={(e) => void handleSubmitStudentMood(e)} className="space-y-3">
          <div className="grid grid-cols-5 gap-2">
            {MOOD_OPTIONS.map((opt) => {
              const active = selectedScore === opt.score;
              return (
                <button
                  key={opt.score}
                  type="button"
                  onClick={() => setSelectedScore(opt.score)}
                  className={`flex flex-col items-center gap-1 rounded-lg border px-2 py-2.5 text-xs transition-colors ${
                    active
                      ? 'border-blue-600 bg-blue-50 text-blue-900 ring-1 ring-blue-600/30'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <span className="text-2xl leading-none" aria-hidden="true">
                    {opt.emoji}
                  </span>
                  <span className="text-[11px] font-medium text-center">{opt.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={240}
              placeholder="Ixtiyoriy izoh (masalan: dars yuklamasi yoki yordam kerak bo‘lsa)..."
              className="min-w-[220px] flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-blue-600 focus:outline-none"
            />
            {onRemoteAction && (
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {saving ? 'Saqlanmoqda...' : existingThisWeek ? 'Yangilash' : 'Saqlash'}
              </button>
            )}
          </div>

          {statusMsg && <p className="text-xs font-medium text-emerald-700">{statusMsg}</p>}
          {errorMsg && <p className="text-xs font-medium text-red-700">{errorMsg}</p>}
        </form>
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <HeartHandshake className="h-4 w-4 text-rose-600" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Sinf kayfiyati va psixologik holat — {classroomName}
            </h2>
            <p className="text-xs text-slate-500">
              Hafta: <span className="font-mono">{summary?.weekKey ?? currentWeek}</span> · Anonim umumiy tendensiya
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadSummary()}
          disabled={summaryLoading}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${summaryLoading ? 'animate-spin' : ''}`} />
          Yangilash
        </button>
      </div>

      {!summary ? (
        <p className="text-xs text-slate-500">Sinf kayfiyati ma’lumotlari yuklanmoqda...</p>
      ) : !summary.minThresholdMet ? (
        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-600">
          Anonim tendensiya ko‘rinishi uchun kamida 3 nafar o‘quvchi haftalik holatini belgilashi kerak
          (hozircha: {summary.totalResponses} ta javob).
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3 text-xs">
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <div className="text-slate-500">Ishtirok etganlar</div>
              <div className="mt-1 font-mono text-base font-semibold text-slate-900">
                {summary.totalResponses} nafar
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <div className="text-slate-500">O‘rtacha ko‘rsatkich</div>
              <div className="mt-1 font-mono text-base font-semibold text-slate-900">
                {summary.averageScore} / 5
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <div className="text-slate-500">Ijobiy kayfiyat</div>
              <div className="mt-1 font-mono text-base font-semibold text-emerald-700">
                {summary.positivePercent}%
              </div>
            </div>
          </div>

          {summary.distribution && (
            <div className="grid grid-cols-5 gap-2">
              {MOOD_OPTIONS.map((opt) => (
                <div
                  key={opt.score}
                  className="rounded-lg border border-slate-200 bg-slate-50/40 px-2 py-2 text-center text-xs"
                >
                  <div className="text-lg leading-none">{opt.emoji}</div>
                  <div className="mt-1 font-mono font-semibold text-slate-900">
                    {summary.distribution?.[opt.score] ?? 0}
                  </div>
                  <div className="text-[10px] text-slate-500">{opt.label}</div>
                </div>
              ))}
            </div>
          )}

          {summary.canViewIndividual ? (
            <div className="border-t border-slate-100 pt-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
                  Sinf rahbari / psixolog uchun yakka javoblar (maxfiy)
                </span>
                <button
                  type="button"
                  onClick={() => setShowIndividual((v) => !v)}
                  className="text-xs font-semibold text-blue-700 hover:text-blue-800"
                >
                  {showIndividual ? 'Yashirish' : `Ko‘rish (${summary.individualCheckins.length})`}
                </button>
              </div>
              {showIndividual && (
                <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                  {summary.individualCheckins.map((row) => {
                    const meta = MOOD_OPTIONS.find((m) => m.score === row.score);
                    return (
                      <div key={row.id} className="flex items-start justify-between gap-3 px-3 py-2 text-xs">
                        <div>
                          <div className="font-semibold text-slate-900">
                            {row.studentName} · {meta?.emoji} {meta?.label}
                          </div>
                          {row.note && <p className="mt-0.5 text-slate-600">{row.note}</p>}
                        </div>
                        <span className="font-mono text-[11px] text-slate-400 shrink-0">
                          {row.createdAt}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
              <Lock className="h-3.5 w-3.5 shrink-0 text-slate-500" />
              Yakka o‘quvchi javoblari maxfiylik sababli faqat ushbu sinf rahbari va administrator/psixologga ko‘rinadi.
            </div>
          )}
        </div>
      )}
    </section>
  );
}
