import React, { useMemo, useState } from 'react';
import { Lightbulb, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { ActiveTab, UserRole } from '../types';

interface MiniExplainerItem {
  id: string;
  query: string;
  simpleExplanation: string;
  keyPoints: string[];
  example: string;
  createdAt: string;
}

interface MiniExplainerAiProps {
  authToken?: string | null;
  userRole: UserRole;
  activeTab: ActiveTab;
  classroomName?: string;
}

const TAB_LABELS: Partial<Record<ActiveTab, string>> = {
  overview: 'Umumiy ko‘rsatkichlar',
  classes: 'Sinflar va fanlar',
  students: 'O‘quvchilar ro‘yxati',
  attendance: 'Davomat',
  homework: 'Uy vazifalari',
  grades: 'Baholash va reyting',
  reports: 'Hisobotlar',
  timetable: 'Dars jadvali',
  tests: 'Test va nazorat',
  test_answers: 'Test javoblari',
  student_cabinet: 'O‘quvchi kabineti',
  parent: 'Ota-ona kabineti',
  library: 'Kutubxona',
  videos: 'Videodarslar',
  chat: 'Sinf chati',
  layers: 'Grafika studiyasi',
  audit: 'Boshqaruv va audit',
};

function getQuickPrompts(activeTab: ActiveTab, userRole: UserRole): string[] {
  if (activeTab === 'grades' || activeTab === 'reports') {
    return [
      'BSB va CHSB baholari qanday hisoblanadi?',
      'O‘rtacha foiz va 5-ballik baho bog‘liqligi qanday?',
      'Formativ va summativ baholash farqi nimada?',
    ];
  }
  if (activeTab === 'homework' || activeTab === 'student_cabinet' || userRole === 'student') {
    return [
      'Kvadrat tenglamani sodda usulda tushuntir',
      'Foiz topish formulasini hayotiy misol bilan tushuntir',
      'Ega va kesimni gapda qanday ajratish mumkin?',
    ];
  }
  if (activeTab === 'tests') {
    return [
      'Pifagor teoremasi nimaga kerak?',
      'Kasrlarni qo‘shish qoidasini qisqa tushuntir',
      'Fe’l zamonlari qanday farqlanadi?',
    ];
  }
  if (activeTab === 'parent' || userRole === 'parent') {
    return [
      'BSB va CHSB natijalari nimani anglatadi?',
      'Farzandimning o‘zlashtirish foizi qanday chiqariladi?',
      'Erta ogohlantirish belgisi nimaga qo‘yiladi?',
    ];
  }
  return [
    'BSB va CHSB atamalari nimani anglatadi?',
    'Nyutonning birinchi qonunini sodda tushuntir',
    'O‘rtacha arifmetik qiymat qanday topiladi?',
  ];
}

export const MiniExplainerAi: React.FC<MiniExplainerAiProps> = ({
  authToken = null,
  userRole,
  activeTab,
  classroomName,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<MiniExplainerItem[]>([]);

  useEscapeKey(open, () => setOpen(false));

  const contextLabel = TAB_LABELS[activeTab] || 'Maktab platformasi';
  const quickPrompts = useMemo(
    () => getQuickPrompts(activeTab, userRole),
    [activeTab, userRole]
  );

  const handleExplain = async (rawText: string) => {
    const clean = rawText.trim();
    if (clean.length < 2 || !authToken || loading) return;

    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/ai/explain', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          query: clean,
          contextLabel,
          ...(classroomName ? { classroomName } : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        simpleExplanation?: string;
        keyPoints?: string[];
        example?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || 'Tushuntirish olishda xatolik yuz berdi.');
        return;
      }

      const item: MiniExplainerItem = {
        id: `exp-${Date.now().toString(36)}`,
        query: clean,
        simpleExplanation: data.simpleExplanation || 'Izoh topilmadi.',
        keyPoints: Array.isArray(data.keyPoints) ? data.keyPoints : [],
        example: data.example || '',
        createdAt: new Date().toLocaleTimeString('uz-UZ', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
      setHistory((prev) => [item, ...prev].slice(0, 4));
      setQuery('');
    } catch {
      setError('Server bilan bog‘lanib bo‘lmadi.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void handleExplain(query);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleExplain(query);
    }
  };

  if (!authToken) {
    return null;
  }

  return (
    <div className="fixed bottom-5 right-5 z-40 no-print flex flex-col items-end gap-2.5">
      {open && (
        <section
          role="dialog"
          aria-label="Kichik tushuntiruvchi AI"
          className="flex w-[calc(100vw-2rem)] sm:w-[390px] max-h-[min(80vh,560px)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-700">
                <Lightbulb className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-semibold text-slate-900">
                  Kichik tushuntiruvchi AI
                </h2>
                <p className="truncate text-[11px] text-slate-500">
                  {contextLabel}
                  {classroomName ? ` • ${classroomName}` : ''}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {history.length > 0 && (
                <button
                  type="button"
                  title="Tarixni tozalash"
                  onClick={() => {
                    setHistory([]);
                    setError(null);
                  }}
                  className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                title="Yopish"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium text-slate-500">
                Mavzu, atama yoki matn yozing — sodda tilda tushuntiraman:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {quickPrompts.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    disabled={loading}
                    onClick={() => void handleExplain(preset)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-left text-[11px] font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800 disabled:opacity-50"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                {error}
              </div>
            )}

            {loading && (
              <div className="flex items-center gap-2 rounded-lg border border-blue-100 bg-blue-50/60 px-3 py-2.5 text-xs text-blue-800">
                <Sparkles className="h-3.5 w-3.5 animate-pulse shrink-0" />
                <span>Sodda izoh tayyorlanmoqda...</span>
              </div>
            )}

            {history.length === 0 && !loading && !error && (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-3.5 py-4 text-center text-xs leading-relaxed text-slate-500">
                Masalan: <span className="font-medium text-slate-700">“Diskriminant nima?”</span>,{' '}
                <span className="font-medium text-slate-700">“CHSB qanday hisoblanadi?”</span>{' '}
                yoki tushunarsiz matnni shu yerga tashlang.
              </div>
            )}

            {history.map((item) => (
              <article
                key={item.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2"
              >
                <div className="flex items-start justify-between gap-2 border-b border-slate-200/70 pb-1.5">
                  <span className="text-xs font-semibold text-slate-900 line-clamp-2">
                    {item.query}
                  </span>
                  <span className="shrink-0 font-mono text-[10px] tabular-nums text-slate-400">
                    {item.createdAt}
                  </span>
                </div>

                <p className="text-xs leading-relaxed text-slate-800">
                  {item.simpleExplanation}
                </p>

                {item.keyPoints.length > 0 && (
                  <ul className="space-y-1 pl-4 text-xs text-slate-700 list-disc">
                    {item.keyPoints.map((pt, idx) => (
                      <li key={idx}>{pt}</li>
                    ))}
                  </ul>
                )}

                {item.example && (
                  <div className="rounded-lg border border-blue-200/80 bg-blue-50/70 px-2.5 py-2 text-xs text-slate-800">
                    <span className="font-semibold text-blue-800">Misol: </span>
                    {item.example}
                  </div>
                )}
              </article>
            ))}
          </div>

          <form
            onSubmit={handleSubmit}
            className="border-t border-slate-200 bg-white p-3 flex items-end gap-2"
          >
            <textarea
              rows={2}
              value={query}
              disabled={loading}
              maxLength={1200}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Tushunarsiz so‘z, formula yoki savol yozing..."
              className="flex-1 resize-none rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 disabled:bg-slate-50"
            />
            <button
              type="submit"
              disabled={loading || query.trim().length < 2}
              className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-3 text-xs font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              Tushuntir
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="inline-flex items-center gap-2 rounded-xl border border-blue-700 bg-blue-700 px-3.5 py-2.5 text-xs font-semibold text-white shadow-lg transition-all hover:bg-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-600/40"
      >
        {open ? <X className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
        <span>Tushuntiruvchi AI</span>
      </button>
    </div>
  );
};
