import React, { useMemo, useState } from 'react';
import {
  BookOpenCheck,
  CheckCircle2,
  Circle,
  Clock,
  HelpCircle,
  Sparkles,
  Target,
} from 'lucide-react';
import type {
  PersonalStudyPlan,
  PracticeTest,
  Student,
  TestAttempt,
} from '../types';
import {
  computeClassKnowledgeMap,
  computeStudentKnowledgeMap,
} from '../utils/knowledgeMap';

interface KnowledgeMapPanelProps {
  mode: 'student' | 'parent' | 'class';
  studentId?: string;
  studentName?: string;
  classroomId: string;
  classroomName: string;
  students?: Student[];
  practiceTests: PracticeTest[];
  testAttempts: TestAttempt[];
  studyPlans?: PersonalStudyPlan[];
  canGeneratePlan?: boolean;
  onRemoteAction?: (
    url: string,
    method: 'POST' | 'PATCH' | 'DELETE',
    body?: unknown
  ) => Promise<{ ok: boolean; error?: string }>;
}

const STATUS_STYLE: Record<'kuchli' | 'ortacha' | 'zaif', { label: string; bar: string; text: string; bg: string }> = {
  kuchli: {
    label: 'Kuchli mavzu',
    bar: 'bg-emerald-600',
    text: 'text-emerald-700',
    bg: 'border-emerald-200 bg-emerald-50/40',
  },
  ortacha: {
    label: 'O‘rtacha',
    bar: 'bg-amber-500',
    text: 'text-amber-700',
    bg: 'border-amber-200 bg-amber-50/40',
  },
  zaif: {
    label: 'Mashq zarur',
    bar: 'bg-red-600',
    text: 'text-red-700',
    bg: 'border-red-200 bg-red-50/40',
  },
};

export function KnowledgeMapPanel({
  mode,
  studentId,
  studentName,
  classroomId,
  classroomName,
  students = [],
  practiceTests,
  testAttempts,
  studyPlans = [],
  canGeneratePlan = false,
  onRemoteAction,
}: KnowledgeMapPanelProps) {
  const [planBusy, setPlanBusy] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});

  const topicItems = useMemo(() => {
    if (mode === 'class') {
      return computeClassKnowledgeMap(classroomId, students, practiceTests, testAttempts);
    }
    if (!studentId) return [];
    return computeStudentKnowledgeMap(studentId, practiceTests, testAttempts);
  }, [mode, classroomId, students, studentId, practiceTests, testAttempts]);

  const latestPlan = useMemo(() => {
    if (!studentId || mode === 'class') return null;
    return studyPlans.find((p) => p.studentId === studentId) ?? null;
  }, [studyPlans, studentId, mode]);

  const completedTasksCount = latestPlan
    ? latestPlan.tasks.filter((t) => t.completed).length
    : 0;

  const handleGenerateStudyPlan = async () => {
    if (!onRemoteAction || !studentId || planBusy) return;
    setPlanBusy(true);
    setPlanError(null);
    try {
      const res = await onRemoteAction('/api/ai/study-plan', 'POST', { studentId });
      if (!res.ok) {
        setPlanError(res.error || 'Shaxsiy tayyorgarlik rejasini yaratib bo‘lmadi.');
      } else {
        setSelectedAnswers({});
      }
    } finally {
      setPlanBusy(false);
    }
  };

  const handleToggleTask = async (planId: string, taskId: string) => {
    if (!onRemoteAction) return;
    const res = await onRemoteAction(`/api/study-plans/${planId}/toggle-task`, 'POST', {
      taskId,
    });
    if (!res.ok) {
      setPlanError(res.error || 'Topshiriq holatini saqlab bo‘lmadi.');
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-700">
            <Target className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {mode === 'class'
                ? `${classroomName} sinf Bilim xaritasi (mavzular bo‘yicha)`
                : `Bilim xaritasi — ${studentName ?? 'O‘quvchi'}`}
            </h2>
            <p className="text-xs text-slate-500">
              Test natijalari asosida har bir mavzu bo‘yicha o‘zlashtirish foizi va zaif nuqtalar
            </p>
          </div>
        </div>

        {canGeneratePlan && mode !== 'class' && onRemoteAction && studentId && (
          <button
            type="button"
            disabled={planBusy}
            onClick={() => void handleGenerateStudyPlan()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-violet-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-800 disabled:opacity-60 whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {planBusy ? 'Reja tuzilmoqda...' : '10 daqiqalik Gemini Mashq Rejasi'}
          </button>
        )}
      </div>

      {planError && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-800">
          {planError}
        </div>
      )}

      {topicItems.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-4 py-6 text-center text-xs text-slate-500">
          Mavzular bo‘yicha bilim xaritasini ko‘rish uchun kamida bitta amaliy test ishlangan bo‘lishi kerak.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {topicItems.map((item) => {
            const meta = STATUS_STYLE[item.status];
            return (
              <div
                key={`${item.subject}::${item.topic}`}
                className={`rounded-lg border p-3.5 space-y-2 ${meta.bg}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-slate-500">
                      {item.subject}
                    </div>
                    <div className="text-sm font-semibold text-slate-900 leading-snug">
                      {item.topic}
                    </div>
                  </div>
                  <span className={`font-mono text-sm font-bold tabular-nums shrink-0 ${meta.text}`}>
                    {item.percent}%
                  </span>
                </div>

                <div className="h-2 w-full overflow-hidden rounded-full bg-white/80 border border-slate-200/70">
                  <div
                    className={`h-full transition-all ${meta.bar}`}
                    style={{ width: `${Math.max(4, Math.min(100, item.percent))}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-[11px]">
                  <span className={`font-semibold ${meta.text}`}>{meta.label}</span>
                  <span className="font-mono text-slate-500">
                    {item.correct}/{item.total} to‘g‘ri javob
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {latestPlan && mode !== 'class' && (
        <div className="mt-2 rounded-xl border border-violet-200 bg-violet-50/40 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-violet-200/70 pb-3">
            <div className="flex items-center gap-2">
              <BookOpenCheck className="h-4 w-4 text-violet-700" />
              <div>
                <h3 className="text-sm font-semibold text-slate-900">{latestPlan.headline}</h3>
                <p className="text-[11px] text-slate-500">
                  Zaif mavzular asosida tuzilgan · {latestPlan.createdAt}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1 font-mono font-semibold text-violet-800">
                <Clock className="h-3.5 w-3.5" />
                {latestPlan.estimatedMinutes} daqiqa
              </span>
              <span className="font-mono font-semibold text-emerald-700">
                Bajarildi: {completedTasksCount}/{latestPlan.tasks.length}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            {latestPlan.tasks.map((task) => {
              const clickable = Boolean(onRemoteAction && mode === 'student');
              return (
                <button
                  key={task.id}
                  type="button"
                  disabled={!clickable}
                  onClick={() => void handleToggleTask(latestPlan.id, task.id)}
                  className={`flex w-full items-start justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left text-xs transition-colors ${
                    task.completed
                      ? 'border-emerald-200 bg-emerald-50/70 text-slate-600'
                      : 'border-slate-200 bg-white text-slate-800 hover:border-violet-300'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {task.completed ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                    )}
                    <div>
                      <div className="font-semibold text-slate-900">{task.title}</div>
                      <p className={`mt-0.5 ${task.completed ? 'line-through text-slate-500' : 'text-slate-700'}`}>
                        {task.instruction}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-slate-500">
                    {task.durationMinutes} daq
                  </span>
                </button>
              );
            })}
          </div>

          {latestPlan.drillQuestions.length > 0 && (
            <div className="space-y-3 border-t border-violet-200/70 pt-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <HelpCircle className="h-3.5 w-3.5 text-violet-700" />
                Tezkor mustahkamlash mini-testi
              </div>
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
                {latestPlan.drillQuestions.map((dq, qIdx) => {
                  const chosen = selectedAnswers[dq.id];
                  const answered = typeof chosen === 'number';
                  return (
                    <div
                      key={dq.id}
                      className="rounded-lg border border-slate-200 bg-white p-3 text-xs space-y-2"
                    >
                      <div className="text-[11px] font-semibold text-violet-700">
                        {qIdx + 1}-savol · {latestPlan.focusTopic}
                      </div>
                      <p className="font-medium text-slate-900">{dq.question}</p>
                      <div className="space-y-1.5">
                        {dq.options.map((opt, optIdx) => {
                          const isSelected = chosen === optIdx;
                          const isCorrect = optIdx === dq.correctIndex;
                          let cls = 'border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-slate-100';
                          if (answered) {
                            if (isCorrect) {
                              cls = 'border-emerald-300 bg-emerald-50 text-emerald-900 font-semibold';
                            } else if (isSelected) {
                              cls = 'border-red-300 bg-red-50 text-red-800';
                            }
                          }
                          return (
                            <button
                              key={optIdx}
                              type="button"
                              onClick={() =>
                                setSelectedAnswers((prev) => ({ ...prev, [dq.id]: optIdx }))
                              }
                              className={`block w-full rounded-md border px-2.5 py-1.5 text-left text-[11px] transition-colors ${cls}`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                      {answered && dq.explanation && (
                        <p className="rounded bg-slate-50 px-2 py-1.5 text-[11px] text-slate-600">
                          {dq.explanation}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
