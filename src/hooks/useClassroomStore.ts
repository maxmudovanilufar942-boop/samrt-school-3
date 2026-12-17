import { useCallback, useEffect, useRef, useState } from 'react';
import { INITIAL_STORE_STATE } from '../data/seedData';
import {
  AttendanceRecord,
  AttendanceStatus,
  Classroom,
  ClassroomStoreState,
  ClassSubjectAssignment,
  GradeRecord,
  GradingScale,
  Homework,
  HomeworkSubmission,
  LayeredGraphic,
  LessonSlot,
  LibraryBook,
  MonthlyTestConfig,
  ParentNotification,
  PracticeTest,
  Student,
  StudentTransferRecord,
  SubjectItem,
  SubjectTeacher,
  TeacherProfile,
  TelegramBroadcastLog,
  TelegramConfig,
  TestAttempt,
  UserAccount,
  VideoLesson,
  VideoStudyNote,
} from '../types';
import { hashPassword } from '../utils/hash';
import {
  generateMonthlyTestsFromBank,
  getCurrentMonthKey,
  getNextMonthKey,
} from '../utils/monthlyTests';

const LEGACY_STORAGE_KEY = 'sinfreja_classroom_store_v1';

function formatNowTimestamp(): string {
  const now = new Date();
  const datePart = now.toISOString().slice(0, 10);
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${datePart} ${hh}:${mm}`;
}

const ATTENDANCE_TEXT_MAP: Record<AttendanceStatus, string> = {
  keldi: 'Keldi',
  kechikdi: 'Kechikdi',
  sababli: 'Sababli',
  kelmadi: 'Kelmadi',
};

function loadInitialState(): ClassroomStoreState {
  // Security fix: do not persist sensitive student/grade records in browser localStorage
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {
      // ignore storage access errors
    }
  }
  return INITIAL_STORE_STATE;
}

export function useClassroomStore(options?: {
  authToken?: string | null;
  userRole?: string;
}) {
  const authToken = options?.authToken ?? null;
  const userRole = options?.userRole ?? 'admin';

  const [state, setState] = useState<ClassroomStoreState>(loadInitialState);
  const [syncError, setSyncError] = useState<string | null>(null);
  const skipNextRemoteSyncRef = useRef(false);
  const hasHydratedRemoteRef = useRef(false);

  const hydrateFromServer = useCallback(async (token: string) => {
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 5000);
      const res = await fetch('/api/store', {
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal,
      });
      window.clearTimeout(timer);

      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        setSyncError(body.error || 'Serverdan ma’lumotlarni yuklashda xatolik yuz berdi.');
        return;
      }

      const data = (await res.json()) as { state?: ClassroomStoreState };
      if (data.state && Array.isArray(data.state.classrooms) && data.state.classrooms.length > 0) {
        skipNextRemoteSyncRef.current = true;
        hasHydratedRemoteRef.current = true;
        setState({
          ...data.state,
          libraryBooks: Array.isArray(data.state.libraryBooks) ? data.state.libraryBooks : [],
          videoLessons: Array.isArray(data.state.videoLessons) ? data.state.videoLessons : [],
          videoStudyNotes: Array.isArray(data.state.videoStudyNotes)
            ? data.state.videoStudyNotes
            : [],
          monthlyTestConfig:
            data.state.monthlyTestConfig ?? INITIAL_STORE_STATE.monthlyTestConfig,
        });
        setSyncError(null);
      }
    } catch {
      setSyncError(
        'Server javob bermayapti — ma’lumotlar vaqtincha mahalliy xotirada saqlanmoqda.'
      );
    }
  }, []);

  const applyServerState = useCallback((next: ClassroomStoreState) => {
    skipNextRemoteSyncRef.current = true;
    hasHydratedRemoteRef.current = true;
    setState({
      ...next,
      libraryBooks: Array.isArray(next.libraryBooks) ? next.libraryBooks : [],
      videoLessons: Array.isArray(next.videoLessons) ? next.videoLessons : [],
      videoStudyNotes: Array.isArray(next.videoStudyNotes) ? next.videoStudyNotes : [],
      monthlyTestConfig: next.monthlyTestConfig ?? INITIAL_STORE_STATE.monthlyTestConfig,
    });
    setSyncError(null);
  }, []);

  useEffect(() => {
    if (!authToken) {
      hasHydratedRemoteRef.current = false;
      setSyncError(null);
      setState(INITIAL_STORE_STATE);
      return;
    }
    hydrateFromServer(authToken);
  }, [authToken, hydrateFromServer]);

  const pushStateToServer = useCallback(
    async (token: string, nextState: ClassroomStoreState) => {
      try {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 5000);
        const res = await fetch('/api/store', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(nextState),
          signal: controller.signal,
        });
        window.clearTimeout(timer);

        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          setSyncError(body.error || 'Serverga saqlash rad etildi.');
          return;
        }
        setSyncError(null);
      } catch {
        setSyncError(
          'Server bilan aloqa uzildi — o‘zgarishlar mahalliy xotirada saqlanmoqda.'
        );
      }
    },
    []
  );

  useEffect(() => {
    if (!authToken || !hasHydratedRemoteRef.current) return;
    if (skipNextRemoteSyncRef.current) {
      skipNextRemoteSyncRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      pushStateToServer(authToken, state);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [state, authToken, pushStateToServer]);

  const retrySync = useCallback(() => {
    if (!authToken) {
      setSyncError(null);
      return;
    }
    pushStateToServer(authToken, state);
  }, [authToken, pushStateToServer, state]);

  const activeClassroom =
    state.classrooms.find((c) => c.id === state.activeClassroomId) ?? state.classrooms[0];

  const setActiveClassroomId = useCallback((id: string) => {
    setState((prev) => ({ ...prev, activeClassroomId: id }));
  }, []);

  const createTeacherAccount = useCallback(
    (params: { fullName: string; email: string; password: string; specialization: string }) => {
      const cleanName = params.fullName.trim();
      const cleanEmail = params.email.trim().toLowerCase();
      if (!cleanName || !cleanEmail) return null;

      let createdTeacherId: string | null = null;
      setState((prev) => {
        if (prev.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
          return prev;
        }
        const userId = `usr-tch-${Date.now().toString(36)}`;
        const teacherId = `tch-${Date.now().toString(36)}`;
        createdTeacherId = teacherId;
        const newUser: UserAccount = {
          id: userId,
          fullName: cleanName,
          email: cleanEmail,
          passwordHash: hashPassword(params.password || 'teacher123'),
          role: 'teacher',
          isActive: true,
          createdAt: new Date().toISOString().slice(0, 10),
        };
        const newTeacher: TeacherProfile = {
          id: teacherId,
          userId,
          fullName: cleanName,
          specialization: params.specialization.trim() || 'Umumiy fanlar',
        };
        return {
          ...prev,
          users: [...prev.users, newUser],
          teachers: [...prev.teachers, newTeacher],
        };
      });
      return createdTeacherId;
    },
    []
  );

  const toggleUserActive = useCallback((userId: string) => {
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === userId ? { ...u, isActive: !u.isActive } : u)),
    }));
  }, []);

  const addSubject = useCallback((name: string) => {
    const clean = name.trim();
    if (!clean) return;
    setState((prev) => {
      if (prev.subjects.some((s) => s.name.toLowerCase() === clean.toLowerCase())) {
        return prev;
      }
      const next: SubjectItem = {
        id: `sub-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 4)}`,
        name: clean,
      };
      return {
        ...prev,
        subjects: [...prev.subjects, next],
      };
    });
  }, []);

  const addClassroom = useCallback((data: Omit<Classroom, 'id'>) => {
    const id = `cls-${Date.now().toString(36)}`;
    setState((prev) => ({
      ...prev,
      classrooms: [...prev.classrooms, { ...data, id }],
      activeClassroomId: id,
    }));
    return id;
  }, []);

  const updateClassroom = useCallback((id: string, patch: Partial<Omit<Classroom, 'id'>>) => {
    setState((prev) => ({
      ...prev,
      classrooms: prev.classrooms.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  }, []);

  const setClassroomGradingScale = useCallback((id: string, gradingScale: GradingScale) => {
    setState((prev) => ({
      ...prev,
      classrooms: prev.classrooms.map((c) => (c.id === id ? { ...c, gradingScale } : c)),
    }));
  }, []);

  const deleteClassroom = useCallback((id: string) => {
    setState((prev) => {
      if (prev.classrooms.length <= 1) return prev;
      const remaining = prev.classrooms.filter((c) => c.id !== id);
      return {
        ...prev,
        classrooms: remaining,
        students: prev.students.filter((s) => s.classroomId !== id),
        lessons: prev.lessons.filter((l) => l.classroomId !== id),
        homeworks: prev.homeworks.filter((h) => h.classroomId !== id),
        grades: prev.grades.filter((g) => g.classroomId !== id),
        graphics: prev.graphics.filter((g) => g.classroomId !== id),
        classSubjects: prev.classSubjects.filter((cs) => cs.classId !== id),
        activeClassroomId:
          prev.activeClassroomId === id ? remaining[0].id : prev.activeClassroomId,
      };
    });
  }, []);

  const addSubjectTeacher = useCallback(
    (classroomId: string, subject: string, teacher: string) => {
      const cleanSubject = subject.trim();
      const cleanTeacher = teacher.trim();
      if (!cleanSubject || !cleanTeacher) return;

      setState((prev) => {
        let subjects = prev.subjects;
        let subjectObj = subjects.find(
          (s) => s.name.trim().toLowerCase() === cleanSubject.toLowerCase()
        );
        if (!subjectObj) {
          subjectObj = {
            id: `sub-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 4)}`,
            name: cleanSubject,
          };
          subjects = [...subjects, subjectObj];
        }

        let teachers = prev.teachers;
        let users = prev.users;
        let teacherObj = teachers.find(
          (t) => t.fullName.trim().toLowerCase() === cleanTeacher.toLowerCase()
        );
        if (!teacherObj) {
          const userId = `usr-tch-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 4)}`;
          const teacherId = `tch-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 4)}`;
          const slug = cleanTeacher.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '');
          users = [
            ...users,
            {
              id: userId,
              fullName: cleanTeacher,
              email: `${slug || 'teacher'}@sinfreja.uz`,
              passwordHash: hashPassword('teacher123'),
              role: 'teacher',
              isActive: true,
              createdAt: new Date().toISOString().slice(0, 10),
            },
          ];
          teacherObj = {
            id: teacherId,
            userId,
            fullName: cleanTeacher,
            specialization: cleanSubject,
          };
          teachers = [...teachers, teacherObj];
        }

        const assignmentId = `st-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
        const newEntry: SubjectTeacher = {
          id: assignmentId,
          subject: subjectObj.name,
          teacher: teacherObj.fullName,
          subjectId: subjectObj.id,
          teacherId: teacherObj.id,
        };

        const csEntry: ClassSubjectAssignment = {
          id: assignmentId,
          classId: classroomId,
          subjectId: subjectObj.id,
          teacherId: teacherObj.id,
        };

        return {
          ...prev,
          users,
          teachers,
          subjects,
          classSubjects: [...prev.classSubjects, csEntry],
          classrooms: prev.classrooms.map((c) => {
            if (c.id !== classroomId) return c;
            const existing = c.subjectTeachers ?? [];
            return {
              ...c,
              subjectTeachers: [...existing, newEntry],
            };
          }),
        };
      });
    },
    []
  );

  const updateSubjectTeacher = useCallback(
    (classroomId: string, assignmentId: string, subject: string, teacher: string) => {
      const cleanSubject = subject.trim();
      const cleanTeacher = teacher.trim();
      if (!cleanSubject || !cleanTeacher) return;
      setState((prev) => ({
        ...prev,
        classrooms: prev.classrooms.map((c) => {
          if (c.id !== classroomId) return c;
          return {
            ...c,
            subjectTeachers: (c.subjectTeachers ?? []).map((st) =>
              st.id === assignmentId
                ? { ...st, subject: cleanSubject, teacher: cleanTeacher }
                : st
            ),
          };
        }),
      }));
    },
    []
  );

  const removeSubjectTeacher = useCallback((classroomId: string, assignmentId: string) => {
    setState((prev) => ({
      ...prev,
      classSubjects: prev.classSubjects.filter((cs) => cs.id !== assignmentId),
      classrooms: prev.classrooms.map((c) => {
        if (c.id !== classroomId) return c;
        return {
          ...c,
          subjectTeachers: (c.subjectTeachers ?? []).filter((st) => st.id !== assignmentId),
        };
      }),
    }));
  }, []);

  const addStudent = useCallback((data: Omit<Student, 'id'>) => {
    const id = `stu-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    setState((prev) => ({
      ...prev,
      students: [
        ...prev.students,
        {
          ...data,
          id,
          birthYear: data.birthYear || 2011,
          status: data.status ?? 'active',
          historyPreserved: data.historyPreserved ?? true,
        },
      ],
    }));
    return id;
  }, []);

  const updateStudent = useCallback((id: string, patch: Partial<Omit<Student, 'id'>>) => {
    setState((prev) => ({
      ...prev,
      students: prev.students.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  }, []);

  const archiveStudent = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      students: prev.students.map((s) => (s.id === id ? { ...s, status: 'archived' } : s)),
    }));
  }, []);

  const restoreStudent = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      students: prev.students.map((s) => (s.id === id ? { ...s, status: 'active' } : s)),
    }));
  }, []);

  const recordAttendanceForDate = useCallback(
    (params: {
      studentId: string;
      classId: string;
      lessonDate: string;
      status: AttendanceStatus;
      markedBy: string;
    }) => {
      if (userRole !== 'teacher') {
        setSyncError('Administrator baho yoki davomat kirita olmaydi.');
        return;
      }
      const cleanDate = params.lessonDate || new Date().toISOString().slice(0, 10);
      setState((prev) => {
        const targetStudent = prev.students.find((s) => s.id === params.studentId);
        if (!targetStudent) return prev;
        const cls = prev.classrooms.find((c) => c.id === params.classId);
        const existingIndex = prev.attendanceRecords.findIndex(
          (r) => r.studentId === params.studentId && r.lessonDate === cleanDate
        );

        const existingRecord = existingIndex >= 0 ? prev.attendanceRecords[existingIndex] : null;
        const updatedRecord: AttendanceRecord = {
          id:
            existingRecord?.id ??
            `att-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
          studentId: params.studentId,
          classId: params.classId,
          lessonDate: cleanDate,
          status: params.status,
          markedBy: params.markedBy,
          updatedAt: formatNowTimestamp(),
        };

        const nextRecords =
          existingIndex >= 0
            ? prev.attendanceRecords.map((r, i) => (i === existingIndex ? updatedRecord : r))
            : [updatedRecord, ...prev.attendanceRecords];

        const statusChanged = existingRecord
          ? existingRecord.status !== params.status
          : targetStudent.attendance !== params.status;

        const attLabel = ATTENDANCE_TEXT_MAP[params.status];
        const newNotif: ParentNotification | null = statusChanged
          ? {
              id: `ntf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
              studentId: targetStudent.id,
              studentName: targetStudent.fullName,
              classroomId: params.classId,
              classroomName: cls?.name ?? params.classId,
              type: 'davomat',
              title: `Davomat qaydi (${cleanDate}): ${attLabel}`,
              message: `${targetStudent.fullName} ${cleanDate} darsida "${attLabel}" sifatida belgilandi.`,
              createdAt: formatNowTimestamp(),
              read: false,
            }
          : null;

        const latestDateForStudent = nextRecords
          .filter((r) => r.studentId === params.studentId)
          .reduce((max, r) => (r.lessonDate > max ? r.lessonDate : max), cleanDate);

        const shouldUpdateCurrentStatus = cleanDate >= latestDateForStudent;

        return {
          ...prev,
          attendanceRecords: nextRecords,
          students: shouldUpdateCurrentStatus
            ? prev.students.map((s) =>
                s.id === params.studentId ? { ...s, attendance: params.status } : s
              )
            : prev.students,
          notifications: newNotif ? [newNotif, ...prev.notifications] : prev.notifications,
        };
      });

      if (authToken) {
        skipNextRemoteSyncRef.current = true;
        void fetch('/api/attendance', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify(params),
        })
          .then(async (res) => {
            const data = (await res.json().catch(() => ({}))) as {
              state?: ClassroomStoreState;
              error?: string;
            };
            if (!res.ok) {
              await hydrateFromServer(authToken);
              setSyncError(data.error || 'Davomatni saqlash rad etildi.');
              return;
            }
            if (data.state) applyServerState(data.state);
          })
          .catch(() => {});
      }
    },
    [authToken, userRole, applyServerState, hydrateFromServer]
  );

  const markAllPresentRemote = useCallback(
    async (classroomId: string, lessonDate: string): Promise<{ ok: boolean; markedCount?: number; error?: string }> => {
      if (!authToken) {
        return { ok: false, error: 'Server bilan ulanish faol emas.' };
      }
      try {
        const res = await fetch('/api/attendance/mark-all', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ classroomId, lessonDate }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          markedCount?: number;
          error?: string;
          state?: ClassroomStoreState;
        };
        if (!res.ok || !data.ok) {
          return { ok: false, error: data.error || 'Davomatni belgilashda xatolik.' };
        }
        if (data.state) applyServerState(data.state);
        return { ok: true, markedCount: data.markedCount };
      } catch {
        return { ok: false, error: 'Tarmoq xatoligi yuz berdi.' };
      }
    },
    [authToken, applyServerState]
  );

  const setStudentAttendance = useCallback(
    (id: string, attendance: AttendanceStatus) => {
      if (userRole !== 'teacher') {
        setSyncError('Administrator davomat kirita olmaydi.');
        return;
      }
      const today = new Date().toISOString().slice(0, 10);
      setState((prev) => {
        const targetStudent = prev.students.find((s) => s.id === id);
        if (!targetStudent) return prev;
        const cls = prev.classrooms.find((c) => c.id === targetStudent.classroomId);
        const attLabel = ATTENDANCE_TEXT_MAP[attendance];
        const shouldNotify = targetStudent.attendance !== attendance;

        const existingIndex = prev.attendanceRecords.findIndex(
          (r) => r.studentId === id && r.lessonDate === today
        );
        const updatedRecord: AttendanceRecord = {
          id:
            existingIndex >= 0
              ? prev.attendanceRecords[existingIndex].id
              : `att-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
          studentId: id,
          classId: targetStudent.classroomId,
          lessonDate: today,
          status: attendance,
          markedBy: 'Tezkor davomat',
          updatedAt: formatNowTimestamp(),
        };
        const nextRecords =
          existingIndex >= 0
            ? prev.attendanceRecords.map((r, i) => (i === existingIndex ? updatedRecord : r))
            : [updatedRecord, ...prev.attendanceRecords];

        const newNotif: ParentNotification | null = shouldNotify
          ? {
              id: `ntf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
              studentId: targetStudent.id,
              studentName: targetStudent.fullName,
              classroomId: targetStudent.classroomId,
              classroomName: cls?.name ?? targetStudent.classroomId,
              type: 'davomat',
              title: `Davomat qaydi: ${attLabel}`,
              message: `${targetStudent.fullName} bugungi darsda "${attLabel}" sifatida belgilandi.`,
              createdAt: formatNowTimestamp(),
              read: false,
            }
          : null;

        return {
          ...prev,
          attendanceRecords: nextRecords,
          students: prev.students.map((s) => (s.id === id ? { ...s, attendance } : s)),
          notifications: newNotif ? [newNotif, ...prev.notifications] : prev.notifications,
        };
      });

      if (authToken) {
        skipNextRemoteSyncRef.current = true;
        void fetch('/api/attendance', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            studentId: id,
            lessonDate: today,
            status: attendance,
          }),
        })
          .then(async (res) => {
            const data = (await res.json().catch(() => ({}))) as {
              state?: ClassroomStoreState;
              error?: string;
            };
            if (!res.ok) {
              await hydrateFromServer(authToken);
              setSyncError(data.error || 'Davomatni saqlash rad etildi.');
              return;
            }
            if (data.state) applyServerState(data.state);
          })
          .catch(() => {});
      }
    },
    [authToken, userRole, applyServerState, hydrateFromServer]
  );

  const transferStudent = useCallback(
    (params: {
      studentId: string;
      targetClassroomId: string;
      preserveHistory: boolean;
      reason: string;
      transferredAt: string;
      snapshot: StudentTransferRecord['snapshot'];
    }) => {
      setState((prev) => {
        const student = prev.students.find((s) => s.id === params.studentId);
        if (!student || student.classroomId === params.targetClassroomId) return prev;

        const fromClassroom = prev.classrooms.find((c) => c.id === student.classroomId);
        const toClassroom = prev.classrooms.find((c) => c.id === params.targetClassroomId);
        if (!fromClassroom || !toClassroom) return prev;

        const transferRecord: StudentTransferRecord = {
          id: `trf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
          studentId: student.id,
          studentName: student.fullName,
          studentCode: student.studentCode,
          fromClassroomId: fromClassroom.id,
          fromClassroomName: fromClassroom.name,
          toClassroomId: toClassroom.id,
          toClassroomName: toClassroom.name,
          transferredAt: params.transferredAt || new Date().toISOString().slice(0, 10),
          reason: params.reason.trim() || 'Sinf o‘zgartirildi',
          preserveHistory: params.preserveHistory,
          snapshot: params.snapshot,
        };

        const updatedStudents = prev.students.map((s) => {
          if (s.id !== student.id) return s;
          return {
            ...s,
            classroomId: toClassroom.id,
            historyPreserved: params.preserveHistory,
          };
        });

        const updatedGrades = prev.grades.map((g) => {
          if (g.studentId !== student.id) return g;
          if (params.preserveHistory) {
            return {
              ...g,
              classroomId: toClassroom.id,
              originClassroomName: g.originClassroomName ?? fromClassroom.name,
            };
          }
          return {
            ...g,
            originClassroomName: g.originClassroomName ?? fromClassroom.name,
          };
        });

        return {
          ...prev,
          students: updatedStudents,
          grades: updatedGrades,
          transfers: [transferRecord, ...prev.transfers],
        };
      });
    },
    []
  );

  const deleteStudent = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      students: prev.students.filter((s) => s.id !== id),
      grades: prev.grades.filter((g) => g.studentId !== id),
      attendanceRecords: prev.attendanceRecords.filter((a) => a.studentId !== id),
    }));
  }, []);

  const addLesson = useCallback((data: Omit<LessonSlot, 'id'>) => {
    const id = `les-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    setState((prev) => ({
      ...prev,
      lessons: [...prev.lessons, { ...data, id }],
    }));
  }, []);

  const addLessonsBatch = useCallback((items: Omit<LessonSlot, 'id'>[]) => {
    if (items.length === 0) return;
    setState((prev) => {
      const created = items.map((item, idx) => ({
        ...item,
        id: `les-${Date.now().toString(36)}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      }));
      return {
        ...prev,
        lessons: [...prev.lessons, ...created],
      };
    });
  }, []);

  const updateLesson = useCallback((id: string, patch: Partial<Omit<LessonSlot, 'id'>>) => {
    setState((prev) => ({
      ...prev,
      lessons: prev.lessons.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    }));
  }, []);

  const deleteLesson = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      lessons: prev.lessons.filter((l) => l.id !== id),
    }));
  }, []);

  const addHomework = useCallback(
    (data: Omit<Homework, 'id' | 'createdAt' | 'submissions'>) => {
      const id = `hw-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
      const today = new Date().toISOString().slice(0, 10);
      setState((prev) => {
        const classStudents = prev.students.filter(
          (s) => s.classroomId === data.classroomId && s.status !== 'archived'
        );
        const submissions: Record<string, HomeworkSubmission> = {};
        for (const student of classStudents) {
          submissions[student.id] = { status: 'kutilmoqda' };
        }
        return {
          ...prev,
          homeworks: [
            {
              ...data,
              id,
              createdAt: today,
              submissions,
            },
            ...prev.homeworks,
          ],
        };
      });
    },
    []
  );

  const updateHomework = useCallback((id: string, patch: Partial<Omit<Homework, 'id'>>) => {
    setState((prev) => ({
      ...prev,
      homeworks: prev.homeworks.map((h) => (h.id === id ? { ...h, ...patch } : h)),
    }));
  }, []);

  const updateHomeworkSubmission = useCallback(
    (homeworkId: string, studentId: string, submission: HomeworkSubmission) => {
      setState((prev) => ({
        ...prev,
        homeworks: prev.homeworks.map((h) => {
          if (h.id !== homeworkId) return h;
          return {
            ...h,
            submissions: {
              ...h.submissions,
              [studentId]: {
                ...submission,
                updatedAt: new Date().toISOString().slice(0, 10),
              },
            },
          };
        }),
      }));
    },
    []
  );

  const deleteHomework = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      homeworks: prev.homeworks.filter((h) => h.id !== id),
    }));
  }, []);

  const addGrade = useCallback(
    (data: Omit<GradeRecord, 'id'>) => {
      if (userRole !== 'teacher') {
        setSyncError('Administrator baho qo‘sha olmaydi.');
        return;
      }
      const id = `grd-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
      setState((prev) => {
        const st = prev.students.find((s) => s.id === data.studentId);
        const cls = prev.classrooms.find((c) => c.id === data.classroomId);
        const typeLabel =
          data.assessmentType === 'fb'
            ? 'Kunlik (FB)'
            : data.assessmentType === 'bsb'
              ? data.bsbNumber
                ? `${data.bsbNumber}-BSB`
                : 'BSB'
              : 'CHSB';
        const commentSuffix = data.comment ? ` Izoh: ${data.comment}` : '';
        const newNotif: ParentNotification | null = st
          ? {
              id: `ntf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
              studentId: st.id,
              studentName: st.fullName,
              classroomId: data.classroomId,
              classroomName: cls?.name ?? data.classroomId,
              type: 'baho',
              title: `Yangi ${typeLabel}: ${data.subject}`,
              message: `${st.fullName} ${data.subject} fanidan (${typeLabel}) ${data.score} / ${data.maxScore} ball oldi (${data.date}).${commentSuffix}`,
              createdAt: formatNowTimestamp(),
              read: false,
            }
          : null;

        return {
          ...prev,
          grades: [{ ...data, id }, ...prev.grades],
          notifications: newNotif ? [newNotif, ...prev.notifications] : prev.notifications,
        };
      });

      if (authToken) {
        skipNextRemoteSyncRef.current = true;
        void fetch('/api/grades', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify(data),
        })
          .then(async (res) => {
            const body = (await res.json().catch(() => ({}))) as {
              state?: ClassroomStoreState;
              error?: string;
            };
            if (!res.ok) {
              await hydrateFromServer(authToken);
              setSyncError(body.error || 'Baho qo‘shish rad etildi.');
              return;
            }
            if (body.state) applyServerState(body.state);
          })
          .catch(() => {});
      }
    },
    [authToken, userRole, applyServerState, hydrateFromServer]
  );

  const batchGradesRemote = useCallback(
    async (payload: {
      classroomId: string;
      subject: string;
      assessmentType: 'fb' | 'bsb' | 'chsb';
      quarter: 1 | 2 | 3 | 4;
      bsbNumber?: number;
      maxScore: number;
      date: string;
      entries: Array<{ studentId: string; score: number; comment?: string }>;
    }): Promise<{ ok: boolean; count?: number; error?: string }> => {
      if (!authToken) {
        return { ok: false, error: 'Server bilan ulanish faol emas.' };
      }
      try {
        const res = await fetch('/api/grades/batch', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify(payload),
        });
        const data = (await res.json().catch(() => ({}))) as {
          count?: number;
          error?: string;
          state?: ClassroomStoreState;
        };
        if (!res.ok) {
          return { ok: false, error: data.error || 'Tezkor baho kiritishda xatolik.' };
        }
        if (data.state) applyServerState(data.state);
        return { ok: true, count: data.count };
      } catch {
        return { ok: false, error: 'Tarmoq xatoligi yuz berdi.' };
      }
    },
    [authToken, applyServerState]
  );

  const updateGrade = useCallback(
    (id: string, patch: Partial<Omit<GradeRecord, 'id'>>) => {
      if (userRole !== 'teacher') {
        setSyncError('Administrator bahoni tahrirlay olmaydi.');
        return;
      }
      setState((prev) => {
        const existing = prev.grades.find((g) => g.id === id);
        if (!existing) return prev;
        const merged = { ...existing, ...patch };
        const st = prev.students.find((s) => s.id === merged.studentId);
        const cls = prev.classrooms.find((c) => c.id === merged.classroomId);
        const typeLabel =
          merged.assessmentType === 'fb'
            ? 'Kunlik (FB)'
            : merged.assessmentType === 'bsb'
              ? merged.bsbNumber
                ? `${merged.bsbNumber}-BSB`
                : 'BSB'
              : 'CHSB';
        const newNotif: ParentNotification | null = st
          ? {
              id: `ntf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
              studentId: st.id,
              studentName: st.fullName,
              classroomId: merged.classroomId,
              classroomName: cls?.name ?? merged.classroomId,
              type: 'baho',
              title: `${typeLabel} yangilandi: ${merged.subject}`,
              message: `${st.fullName}ning ${merged.subject} fanidagi (${typeLabel}) bahosi ${merged.score} / ${merged.maxScore} ballga tahrirlandi.`,
              createdAt: formatNowTimestamp(),
              read: false,
            }
          : null;

        return {
          ...prev,
          grades: prev.grades.map((g) => (g.id === id ? merged : g)),
          notifications: newNotif ? [newNotif, ...prev.notifications] : prev.notifications,
        };
      });

      if (authToken) {
        skipNextRemoteSyncRef.current = true;
        void fetch(`/api/grades/${encodeURIComponent(id)}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify(patch),
        })
          .then(async (res) => {
            const data = (await res.json().catch(() => ({}))) as {
              state?: ClassroomStoreState;
              error?: string;
            };
            if (!res.ok) {
              await hydrateFromServer(authToken);
              setSyncError(data.error || 'Bahoni tahrirlash rad etildi.');
              return;
            }
            if (data.state) applyServerState(data.state);
          })
          .catch(() => {});
      }
    },
    [authToken, userRole, applyServerState, hydrateFromServer]
  );

  const deleteGrade = useCallback(
    (id: string) => {
      if (userRole !== 'teacher') {
        setSyncError('Administrator bahoni o‘chira olmaydi.');
        return;
      }
      setState((prev) => ({
        ...prev,
        grades: prev.grades.filter((g) => g.id !== id),
      }));

      if (authToken) {
        skipNextRemoteSyncRef.current = true;
        void fetch(`/api/grades/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${authToken}` },
        })
          .then(async (res) => {
            const data = (await res.json().catch(() => ({}))) as {
              state?: ClassroomStoreState;
              error?: string;
            };
            if (!res.ok) {
              await hydrateFromServer(authToken);
              setSyncError(data.error || 'Bahoni o‘chirish rad etildi.');
              return;
            }
            if (data.state) applyServerState(data.state);
          })
          .catch(() => {});
      }
    },
    [authToken, userRole, applyServerState, hydrateFromServer]
  );

  const markNotificationRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  }, []);

  const markAllNotificationsRead = useCallback((studentId?: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        !studentId || n.studentId === studentId ? { ...n, read: true } : n
      ),
    }));
  }, []);

  const addGraphic = useCallback((data: Omit<LayeredGraphic, 'id' | 'createdAt'>) => {
    const id = `gfx-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const today = new Date().toISOString().slice(0, 10);
    const created: LayeredGraphic = { ...data, id, createdAt: today };
    setState((prev) => ({
      ...prev,
      graphics: [created, ...prev.graphics],
    }));
    return id;
  }, []);

  const updateGraphic = useCallback((id: string, patch: Partial<Omit<LayeredGraphic, 'id'>>) => {
    setState((prev) => ({
      ...prev,
      graphics: prev.graphics.map((g) => (g.id === id ? { ...g, ...patch } : g)),
    }));
  }, []);

  const deleteGraphic = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      graphics: prev.graphics.filter((g) => g.id !== id),
    }));
  }, []);

  const addPracticeTest = useCallback((data: Omit<PracticeTest, 'id' | 'createdAt'>) => {
    const id = `tst-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const today = new Date().toISOString().slice(0, 10);
    const created: PracticeTest = {
      ...data,
      id,
      createdAt: today,
    };
    setState((prev) => ({
      ...prev,
      practiceTests: [created, ...prev.practiceTests],
    }));
    return id;
  }, []);

  const deletePracticeTest = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      practiceTests: prev.practiceTests.filter((t) => t.id !== id),
      testAttempts: prev.testAttempts.filter((a) => a.testId !== id),
    }));
  }, []);

  const submitTestAttempt = useCallback(
    (params: {
      testId: string;
      studentId: string;
      studentName: string;
      classroomId: string;
      answers: number[];
    }): TestAttempt | null => {
      const test = state.practiceTests.find((t) => t.id === params.testId);
      if (!test || test.questions.length === 0) return null;
      if (test.endsAt) {
        const endMs = new Date(test.endsAt).getTime();
        if (!Number.isNaN(endMs) && Date.now() > endMs + 15_000) {
          return null;
        }
      }

      const normalizedAnswers = test.questions.map((_, idx) => {
        const val = params.answers[idx];
        return typeof val === 'number' && val >= 0 && val <= 3 ? val : -1;
      });
      let score = 0;
      test.questions.forEach((q, idx) => {
        if (normalizedAnswers[idx] === q.correctIndex) {
          score += 1;
        }
      });
      const total = test.questions.length;
      const percent = total > 0 ? Math.round((score / total) * 100) : 0;

      const attempt: TestAttempt = {
        id: `att-tst-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        testId: test.id,
        studentId: params.studentId,
        studentName: params.studentName,
        classroomId: params.classroomId,
        answers: normalizedAnswers,
        score,
        total,
        percent,
        submittedAt: formatNowTimestamp(),
      };

      setState((prev) => ({
        ...prev,
        testAttempts: [attempt, ...prev.testAttempts],
      }));
      return attempt;
    },
    [state.practiceTests]
  );

  const addTelegramBroadcast = useCallback((data: { groupLink: string; message: string }): TelegramBroadcastLog => {
    const id = `tg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const log: TelegramBroadcastLog = {
      id,
      groupLink: data.groupLink,
      message: data.message,
      sentAt: formatNowTimestamp(),
      status: 'sent',
    };
    setState((prev) => ({
      ...prev,
      telegramLogs: [log, ...(prev.telegramLogs ?? [])],
    }));
    return log;
  }, []);

  const updateTelegramConfig = useCallback((patch: Partial<TelegramConfig>) => {
    setState((prev) => ({
      ...prev,
      telegramConfig: {
        ...prev.telegramConfig,
        ...patch,
      },
    }));
  }, []);

  const updateMonthlyTestConfig = useCallback((patch: Partial<MonthlyTestConfig>) => {
    setState((prev) => ({
      ...prev,
      monthlyTestConfig: {
        ...(prev.monthlyTestConfig ?? INITIAL_STORE_STATE.monthlyTestConfig),
        ...patch,
      },
    }));
  }, []);

  const generateMonthlyTests = useCallback(
    async (opts?: {
      monthKey?: string;
    }): Promise<{
      ok: boolean;
      monthKey: string;
      generatedCount: number;
      source: string;
      error?: string;
    }> => {
      if (authToken) {
        try {
          const res = await fetch('/api/tests/generate-monthly', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authToken}`,
            },
            body: JSON.stringify(opts ?? {}),
          });
          const data = (await res.json().catch(() => ({}))) as {
            ok?: boolean;
            monthKey?: string;
            generatedCount?: number;
            source?: string;
            state?: ClassroomStoreState;
            error?: string;
          };
          if (!res.ok) {
            return {
              ok: false,
              monthKey: '',
              generatedCount: 0,
              source: 'server',
              error: data.error || 'Yangi oylik testlarni yaratishda xatolik yuz berdi.',
            };
          }
          if (data.state) {
            skipNextRemoteSyncRef.current = true;
            setState(data.state);
          }
          return {
            ok: true,
            monthKey: data.monthKey ?? getCurrentMonthKey(),
            generatedCount: data.generatedCount ?? 0,
            source: data.source ?? 'bank',
          };
        } catch {
          // Fall through to local bank generation when offline
        }
      }

      const currentMonthKey = getCurrentMonthKey();
      const prevConfig = state.monthlyTestConfig ?? INITIAL_STORE_STATE.monthlyTestConfig;
      const targetMonthKey =
        opts?.monthKey && /^\d{4}-\d{2}$/.test(opts.monthKey)
          ? opts.monthKey
          : prevConfig.lastGeneratedMonth >= currentMonthKey
            ? getNextMonthKey(prevConfig.lastGeneratedMonth)
            : currentMonthKey;

      const generated = generateMonthlyTestsFromBank(
        targetMonthKey,
        'Smart School Oylik Tizim',
        new Date().toISOString().slice(0, 10)
      );

      setState((prev) => {
        const remaining = prev.practiceTests.filter(
          (t) => !(t.isAutoMonthly && t.monthKey === targetMonthKey)
        );
        const cfg = prev.monthlyTestConfig ?? INITIAL_STORE_STATE.monthlyTestConfig;
        return {
          ...prev,
          practiceTests: [...generated, ...remaining],
          monthlyTestConfig: {
            ...cfg,
            lastGeneratedMonth:
              targetMonthKey > cfg.lastGeneratedMonth ? targetMonthKey : cfg.lastGeneratedMonth,
          },
        };
      });

      return {
        ok: true,
        monthKey: targetMonthKey,
        generatedCount: generated.length,
        source: 'bank',
      };
    },
    [authToken, state.monthlyTestConfig]
  );

  const syncLibraryBooks = useCallback((books: LibraryBook[]) => {
    skipNextRemoteSyncRef.current = true;
    setState((prev) => ({
      ...prev,
      libraryBooks: books,
    }));
  }, []);

  const syncVideoLessons = useCallback((videos: VideoLesson[]) => {
    skipNextRemoteSyncRef.current = true;
    setState((prev) => ({
      ...prev,
      videoLessons: videos,
    }));
  }, []);

  const syncVideoStudyNotes = useCallback((notes: VideoStudyNote[]) => {
    skipNextRemoteSyncRef.current = true;
    setState((prev) => ({
      ...prev,
      videoStudyNotes: notes,
    }));
  }, []);

  const syncTelegramState = useCallback(
    (payload: { telegramConfig?: TelegramConfig; telegramLogs?: TelegramBroadcastLog[] }) => {
      skipNextRemoteSyncRef.current = true;
      setState((prev) => ({
        ...prev,
        ...(payload.telegramConfig ? { telegramConfig: payload.telegramConfig } : {}),
        ...(Array.isArray(payload.telegramLogs) ? { telegramLogs: payload.telegramLogs } : {}),
      }));
    },
    []
  );

  const importStudentsRemote = useCallback(
    async (
      classroomId: string,
      rows: Array<{ fullName: string; studentCode?: string; birthYear?: number; parentPhone?: string; notes?: string }>
    ) => {
      if (!authToken) {
        return { ok: false, error: 'Import uchun serverga kirish talab qilinadi.' };
      }
      const res = await fetch('/api/students/import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ classroomId, rows }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        importedCount?: number;
        credentials?: Array<{ fullName: string; email: string; tempPassword: string }>;
        error?: string;
        state?: ClassroomStoreState;
      };
      if (!res.ok) return { ok: false, error: data.error || 'Import amalga oshmadi.' };
      if (data.state) applyServerState(data.state);
      return { ok: true, importedCount: data.importedCount ?? 0, credentials: data.credentials ?? [] };
    },
    [authToken, applyServerState]
  );

  const changePasswordRemote = useCallback(
    async (currentPassword: string, newPassword: string) => {
      if (!authToken) return { ok: false, error: 'Sessiya faol emas.' };
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        user?: UserAccount;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        return { ok: false, error: data.error || 'Parolni yangilab bo‘lmadi.' };
      }
      if (data.user) {
        skipNextRemoteSyncRef.current = true;
        setState((prev) => ({
          ...prev,
          users: prev.users.map((u) => (u.id === data.user!.id ? data.user! : u)),
        }));
      }
      return { ok: true, user: data.user };
    },
    [authToken]
  );

  const remoteAction = useCallback(
    async (url: string, method: 'POST' | 'PATCH' | 'DELETE', body?: unknown) => {
      if (!authToken) return { ok: false, error: 'Server bilan ulanish faol emas.' };
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        state?: ClassroomStoreState;
      };
      if (!res.ok) return { ok: false, error: data.error || 'Amal bajarilmadi.' };
      if (data.state) applyServerState(data.state);
      return { ok: true, data };
    },
    [authToken, applyServerState]
  );

  const resetToDemo = useCallback(() => {
    setState(INITIAL_STORE_STATE);
  }, []);

  return {
    state,
    activeClassroom,
    setActiveClassroomId,
    createTeacherAccount,
    toggleUserActive,
    addSubject,
    addClassroom,
    updateClassroom,
    setClassroomGradingScale,
    deleteClassroom,
    addSubjectTeacher,
    updateSubjectTeacher,
    removeSubjectTeacher,
    addStudent,
    updateStudent,
    archiveStudent,
    restoreStudent,
    recordAttendanceForDate,
    markAllPresentRemote,
    setStudentAttendance,
    transferStudent,
    deleteStudent,
    addLesson,
    addLessonsBatch,
    updateLesson,
    deleteLesson,
    addHomework,
    updateHomework,
    updateHomeworkSubmission,
    deleteHomework,
    addGrade,
    batchGradesRemote,
    updateGrade,
    deleteGrade,
    importStudentsRemote,
    changePasswordRemote,
    remoteAction,
    applyServerState,
    markNotificationRead,
    markAllNotificationsRead,
    addGraphic,
    updateGraphic,
    deleteGraphic,
    addPracticeTest,
    deletePracticeTest,
    submitTestAttempt,
    addTelegramBroadcast,
    updateTelegramConfig,
    updateMonthlyTestConfig,
    generateMonthlyTests,
    syncLibraryBooks,
    syncVideoLessons,
    syncVideoStudyNotes,
    syncTelegramState,
    resetToDemo,
    syncError,
    retrySync,
  };
}
