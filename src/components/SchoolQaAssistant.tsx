import React, { useMemo, useState } from 'react';
import { HelpCircle, Lock, Send, Sparkles } from 'lucide-react';

interface QaHistoryItem {
  id: string;
  question: string;
  answer: string;
  matchedFacts: string[];
  createdAt: string;
}

interface SchoolQaAssistantProps {
  authToken?: string | null;
  studentId?: string;
  studentName?: string;
  mode: 'parent' | 'student';
}

export function SchoolQaAssistant({
  authToken = null,
  studentId,
  studentName,
  mode,
}: SchoolQaAssistantProps) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<QaHistoryItem[]>([]);

  const firstName = useMemo(() => {
    const clean = (studentName ?? '').trim();
    if (!clean) return '';
    return clean.split(/\s+/)[0] ?? '';
  }, [studentName]);

  const quickQuestions = useMemo(() => {
    if (mode === 'parent') {
      const childRef = firstName ? `${firstName} ` : 'Farzandim ';
      return [
        'Ertaga qanday darslar bor?',
        `${childRef}matematikadan nechta oldi?`,
        'Qaysi uy vazifalari bajarilmagan?',
        'Oxirgi davomat holati qanday?',
      ];
    }
    return [
      'Ertaga qanday darslar bor?',
      'Matematikadan nechta oldim?',
      'Qaysi uy vazifalari bajarilmagan?',
      'Oxirgi davomat holatim qanday?',
    ];
  }, [mode, firstName]);

  const askQuestion = async (rawText: string) => {
    const clean = rawText.trim();
    if (!clean || !authToken || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/ai/school-qa', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          question: clean,
          ...(studentId ? { studentId } : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        answer?: string;
        matchedFacts?: string[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || 'Savolga javob olishda xatolik yuz berdi.');
        return;
      }
      const nextItem: QaHistoryItem = {
        id: `qa-${Date.now().toString(36)}`,
        question: clean,
        answer: data.answer || 'Ma’lumot topilmadi.',
        matchedFacts: Array.isArray(data.matchedFacts) ? data.matchedFacts : [],
        createdAt: new Date().toLocaleTimeString('uz-UZ', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
      setHistory((prev) => [nextItem, ...prev].slice(0, 6));
      setQuestion('');
    } catch {
      setError('Server bilan bog‘lanib bo‘lmadi.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void askQuestion(question);
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
      <div className="flex flex-col gap-2 border-b border-slate-100 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-700">
            <HelpCircle className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Savol-javob yordamchisi
            </h2>
            <p className="text-xs text-slate-500">
              {mode === 'parent'
                ? 'Dars jadvali, baholar, uy vazifasi va davomat haqida oddiy tilda so‘rang'
                : 'Dars jadvali, baholaringiz va uy vazifalaringiz haqida oddiy tilda so‘rang'}
            </p>
          </div>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 self-start sm:self-auto">
          <Lock className="h-3 w-3 text-emerald-700" />
          Javob faqat sizga ruxsat etilgan ma’lumotlar asosida beriladi
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {quickQuestions.map((preset) => (
          <button
            key={preset}
            type="button"
            disabled={!authToken || loading}
            onClick={() => void askQuestion(preset)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800 disabled:opacity-50"
          >
            {preset}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={question}
          disabled={!authToken || loading}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Masalan: Ertaga qanday darslar bor? Yoki matematikadan nechta oldi?"
          className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 disabled:bg-slate-50"
        />
        <button
          type="submit"
          disabled={!authToken || loading || question.trim().length < 2}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
        >
          {loading ? (
            <>
              <Sparkles className="h-4 w-4 animate-pulse" />
              Qidirilmoqda...
            </>
          ) : (
            <>
              <Send className="h-4 w-4" />
              So‘rash
            </>
          )}
        </button>
      </form>

      {!authToken && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
          Savol-javob yordamchisidan foydalanish uchun tizimga kiring.
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
          {error}
        </div>
      )}

      {history.length > 0 && (
        <div className="space-y-3 pt-1">
          {history.map((item) => (
            <div
              key={item.id}
              className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-900">Savol: {item.question}</span>
                <span className="font-mono text-[11px] tabular-nums text-slate-400">
                  {item.createdAt}
                </span>
              </div>
              <p className="text-sm leading-relaxed text-slate-800">{item.answer}</p>
              {item.matchedFacts.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {item.matchedFacts.map((fact, idx) => (
                    <span
                      key={idx}
                      className="rounded border border-blue-200 bg-white px-2 py-0.5 text-[11px] text-slate-600"
                    >
                      {fact}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
