import React, { useMemo, useState } from 'react';
import { BookOpenCheck, Compass, RotateCcw, Send, ShieldCheck, Sparkles } from 'lucide-react';

interface TutorMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  guidingHint?: string;
  nextCheckQuestion?: string;
}

interface StudentTutorPanelProps {
  authToken?: string | null;
  studentId?: string;
  studentName: string;
  subjects: string[];
}

const DEFAULT_TUTOR_SUBJECTS = [
  'Matematika',
  'Ona tili va adabiyot',
  'Ingliz tili',
  'Fizika',
  'Kimyo',
  'Biologiya',
  'Tarix',
  'Informatika',
];

const STARTER_PROMPTS = [
  '2x + 6 = 14 tenglamani qanday yechaman?',
  'Insho uchun kirish qismini qanday boshlay?',
  'Mavzuni tushunishim uchun birinchi qadamni ko‘rsat',
];

export function StudentTutorPanel({
  authToken = null,
  studentId,
  studentName,
  subjects,
}: StudentTutorPanelProps) {
  const subjectOptions = useMemo(() => {
    const set = new Set<string>();
    for (const s of subjects) {
      if (s.trim()) set.add(s.trim());
    }
    for (const s of DEFAULT_TUTOR_SUBJECTS) {
      set.add(s);
    }
    return Array.from(set);
  }, [subjects]);

  const [subject, setSubject] = useState<string>(subjectOptions[0] ?? 'Matematika');
  const [topic, setTopic] = useState('');
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<TutorMessage[]>([]);

  const sendMessage = async (rawText: string) => {
    const clean = rawText.trim();
    if (!clean || !authToken || loading) return;

    const userMsg: TutorMessage = {
      id: `tu-${Date.now().toString(36)}`,
      role: 'user',
      text: clean,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInputText('');
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/ai/student-tutor', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          subject,
          topic: topic.trim() || undefined,
          ...(studentId ? { studentId } : {}),
          messages: nextHistory.slice(-10).map((m) => ({
            role: m.role,
            text: m.text,
          })),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        reply?: string;
        guidingHint?: string;
        nextCheckQuestion?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || 'AI repetitor javob bera olmadi.');
        return;
      }
      const assistantMsg: TutorMessage = {
        id: `ta-${Date.now().toString(36)}`,
        role: 'assistant',
        text: data.reply || 'Keling, qadam-baqadam birga ko‘rib chiqamiz.',
        guidingHint: data.guidingHint,
        nextCheckQuestion: data.nextCheckQuestion,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      setError('Server bilan bog‘lanib bo‘lmadi.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(inputText);
  };

  const handleReset = () => {
    setMessages([]);
    setError(null);
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-2.5">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-violet-200 bg-violet-50 text-violet-700">
            <Compass className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              O‘quvchi uchun AI repetitor
            </h2>
            <p className="text-xs text-slate-500">
              {studentName} uchun tayyor javob bermasdan qadam-baqadam yo‘l ko‘rsatuvchi yordamchi
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-800">
            <ShieldCheck className="h-3.5 w-3.5" />
            Akademik halollik: faqat yo‘naltiradi
          </span>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="h-3 w-3" />
              Yangi suhbat
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Fan</label>
          <select
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
          >
            {subjectOptions.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Mavzu yoki topshiriq nomi (ixtiyoriy)
          </label>
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Masalan: Chiziqli tenglamalar"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
          />
        </div>
      </div>

      {messages.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-4 space-y-3">
          <p className="text-xs text-slate-600">
            Qiyin tuyulgan masala, qoida yoki insho rejasini yozing. Repetitor tayyor javob o‘rniga sizni to‘g‘ri fikrlashga olib boradigan qadamlarni taklif qiladi.
          </p>
          <div className="flex flex-wrap gap-2">
            {STARTER_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={!authToken || loading}
                onClick={() => void sendMessage(prompt)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-800 disabled:opacity-50"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="max-h-96 space-y-3 overflow-y-auto pr-1">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`rounded-lg border p-3.5 text-sm ${
                m.role === 'user'
                  ? 'ml-auto max-w-[85%] border-blue-200 bg-blue-50/70 text-slate-900'
                  : 'mr-auto max-w-[92%] border-violet-200 bg-violet-50/40 text-slate-900 space-y-2.5'
              }`}
            >
              <div className="text-[11px] font-semibold text-slate-500">
                {m.role === 'user' ? studentName : `AI Repetitor · ${subject}`}
              </div>
              <p className="leading-relaxed">{m.text}</p>
              {m.guidingHint && (
                <div className="rounded-md border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs text-amber-950">
                  <span className="font-semibold text-amber-800">Yo‘naltiruvchi qadam: </span>
                  {m.guidingHint}
                </div>
              )}
              {m.nextCheckQuestion && (
                <div className="flex items-start gap-1.5 rounded-md border border-violet-200 bg-white px-3 py-2 text-xs text-slate-700">
                  <BookOpenCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-700" />
                  <div>
                    <span className="font-semibold text-violet-800">Tekshirish savoli: </span>
                    {m.nextCheckQuestion}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={inputText}
          disabled={!authToken || loading}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Savolingizni yoki o‘z urinishingizni yozing..."
          className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-violet-600 focus:outline-none focus:ring-2 focus:ring-violet-600/20 disabled:bg-slate-50"
        />
        <button
          type="submit"
          disabled={!authToken || loading || !inputText.trim()}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-violet-700 px-4 py-2 text-sm font-medium text-white hover:bg-violet-800 disabled:opacity-50 whitespace-nowrap"
        >
          {loading ? (
            <>
              <Sparkles className="h-4 w-4 animate-pulse" />
              O‘ylamoqda...
            </>
          ) : (
            <>
              <Send className="h-4 w-4" />
              Yuborish
            </>
          )}
        </button>
      </form>
    </section>
  );
}
