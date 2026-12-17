import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  DatabaseBackup,
  Download,
  History,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { AuditLogEntry, BackupSnapshotMeta, SchoolProfile, UserRole } from '../types';
import { LangCode, t } from '../utils/i18n';

interface AdminGovernanceViewProps {
  authToken: string | null;
  userRole: UserRole;
  schools: SchoolProfile[];
  activeSchoolId?: string;
  initialLogs: AuditLogEntry[];
  lang?: LangCode;
  onCreateSchool: (payload: { name: string; district: string; address: string; director: string }) => Promise<{ ok: boolean; error?: string }>;
  onSelectSchool: (schoolId: string) => Promise<{ ok: boolean; error?: string }>;
}

export const AdminGovernanceView: React.FC<AdminGovernanceViewProps> = ({
  authToken,
  userRole,
  schools,
  activeSchoolId,
  initialLogs,
  lang = 'uz',
  onCreateSchool,
  onSelectSchool,
}) => {
  const [subTab, setSubTab] = useState<'audit' | 'backups' | 'schools'>('audit');
  const [logs, setLogs] = useState<AuditLogEntry[]>(initialLogs);
  const [logSearch, setLogSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [backups, setBackups] = useState<BackupSnapshotMeta[]>([]);
  const [loadingBackups, setLoadingBackups] = useState(false);
  const [creatingBackup, setCreatingBackup] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Add school form
  const [schoolName, setSchoolName] = useState('');
  const [schoolDistrict, setSchoolDistrict] = useState('Yunusobod tumani');
  const [schoolAddress, setSchoolAddress] = useState('');
  const [schoolDirector, setSchoolDirector] = useState('');
  const [savingSchool, setSavingSchool] = useState(false);

  const loadAuditLogs = useCallback(async () => {
    if (!authToken) return;
    try {
      const res = await fetch('/api/audit-logs', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as { logs?: AuditLogEntry[] };
      if (Array.isArray(data.logs)) setLogs(data.logs);
    } catch {
      // ignore offline
    }
  }, [authToken]);

  const loadBackups = useCallback(async () => {
    if (!authToken || userRole !== 'admin') return;
    setLoadingBackups(true);
    try {
      const res = await fetch('/api/backups', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as { backups?: BackupSnapshotMeta[] };
      if (Array.isArray(data.backups)) setBackups(data.backups);
    } finally {
      setLoadingBackups(false);
    }
  }, [authToken, userRole]);

  useEffect(() => {
    void loadAuditLogs();
    if (userRole === 'admin') void loadBackups();
  }, [loadAuditLogs, loadBackups, userRole]);

  useEffect(() => {
    if (initialLogs.length > 0 && logs.length === 0) {
      setLogs(initialLogs);
    }
  }, [initialLogs, logs.length]);

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return logs.filter((entry) => {
      if (roleFilter !== 'all' && entry.actorRole !== roleFilter) return false;
      if (!q) return true;
      return (
        entry.actorName.toLowerCase().includes(q) ||
        entry.action.toLowerCase().includes(q) ||
        entry.details.toLowerCase().includes(q)
      );
    });
  }, [logs, logSearch, roleFilter]);

  const handleCreateBackup = async () => {
    if (!authToken || creatingBackup) return;
    setCreatingBackup(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/backups/create', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = (await res.json().catch(() => ({}))) as {
        backups?: BackupSnapshotMeta[];
        error?: string;
      };
      if (!res.ok) {
        setStatusMsg(data.error || 'Zaxira nusxa yaratishda xatolik.');
        return;
      }
      if (Array.isArray(data.backups)) setBackups(data.backups);
      setStatusMsg('Yangi zaxira nusxa serverda muvaffaqiyatli yaratildi.');
      void loadAuditLogs();
    } finally {
      setCreatingBackup(false);
    }
  };

  const handleDownloadBackup = async (filename: string) => {
    if (!authToken) return;
    const res = await fetch(`/api/backups/${encodeURIComponent(filename)}`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleAddSchoolSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolName.trim() || !schoolDistrict.trim()) return;
    setSavingSchool(true);
    setStatusMsg(null);
    const res = await onCreateSchool({
      name: schoolName.trim(),
      district: schoolDistrict.trim(),
      address: schoolAddress.trim(),
      director: schoolDirector.trim(),
    });
    setSavingSchool(false);
    if (!res.ok) {
      setStatusMsg(res.error || 'Maktab qo‘shishda xatolik.');
      return;
    }
    setSchoolName('');
    setSchoolAddress('');
    setSchoolDirector('');
    setStatusMsg('Yangi maktab qo‘shildi va faollashtirildi.');
    void loadAuditLogs();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-blue-700" />
            {t('navAudit', lang)}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Harakatlar jurnali (Audit Log), kunlik avtomatik zaxira nusxalar va tuman miqyosidagi
            ko‘p maktab boshqaruvi
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setSubTab('audit')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              subTab === 'audit' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Audit log ({logs.length})
          </button>
          {userRole === 'admin' && (
            <>
              <button
                type="button"
                onClick={() => setSubTab('backups')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  subTab === 'backups' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                <DatabaseBackup className="h-3.5 w-3.5" />
                Zaxira nusxalar ({backups.length})
              </button>
              <button
                type="button"
                onClick={() => setSubTab('schools')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  subTab === 'schools' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                <Building2 className="h-3.5 w-3.5" />
                Maktablar ({schools.length})
              </button>
            </>
          )}
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          {statusMsg}
        </div>
      )}

      {subTab === 'audit' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder="Foydalanuvchi, amal yoki tafsilot bo‘yicha qidirish..."
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs"
              />
            </div>
            <div className="flex items-center gap-2">
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              >
                <option value="all">Barcha rollar</option>
                <option value="admin">Administrator</option>
                <option value="teacher">O‘qituvchi</option>
                <option value="student">O‘quvchi</option>
                <option value="parent">Ota-ona</option>
              </select>
              <button
                type="button"
                onClick={() => void loadAuditLogs()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Yangilash
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">Vaqt</th>
                  <th className="px-4 py-2.5">Ijrochi</th>
                  <th className="px-4 py-2.5">Rol</th>
                  <th className="px-4 py-2.5">Amal</th>
                  <th className="px-4 py-2.5">Tafsilotlar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                      Hozircha mos audit yozuvlari topilmadi.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.slice(0, 120).map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                        {log.createdAt}
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-slate-900 whitespace-nowrap">
                        {log.actorName}
                      </td>
                      <td className="px-4 py-2.5 uppercase text-[10px] font-bold text-slate-600">
                        {log.actorRole}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-blue-700 whitespace-nowrap">
                        {log.action}
                      </td>
                      <td className="px-4 py-2.5 text-slate-700">{log.details}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'backups' && userRole === 'admin' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Kunlik avtomatik va qo‘lda olingan zaxira nusxalar (14 kunlik saqlash)
              </h2>
              <p className="text-xs text-slate-500">
                Server har 6 soatda kunlik nusxani tekshiradi va avtomatik yaratadi.
              </p>
            </div>
            <button
              type="button"
              disabled={creatingBackup}
              onClick={() => void handleCreateBackup()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              <DatabaseBackup className="h-3.5 w-3.5" />
              {creatingBackup ? 'Yaratilmoqda...' : 'Hozir zaxira yaratish'}
            </button>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">Fayl nomi</th>
                  <th className="px-4 py-2.5">Yaratilgan vaqt</th>
                  <th className="px-4 py-2.5">O‘quvchilar</th>
                  <th className="px-4 py-2.5">Baholar</th>
                  <th className="px-4 py-2.5">Hajm</th>
                  <th className="px-4 py-2.5 text-right">Yuklab olish</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loadingBackups ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                      Yuklanmoqda...
                    </td>
                  </tr>
                ) : backups.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                      Zaxira fayllari topilmadi.
                    </td>
                  </tr>
                ) : (
                  backups.map((b) => (
                    <tr key={b.filename}>
                      <td className="px-4 py-2.5 font-mono font-medium text-slate-900">
                        {b.filename}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-slate-500">
                        {b.createdAt.slice(0, 19).replace('T', ' ')}
                      </td>
                      <td className="px-4 py-2.5 font-mono">{b.studentsCount}</td>
                      <td className="px-4 py-2.5 font-mono">{b.gradesCount}</td>
                      <td className="px-4 py-2.5 font-mono">
                        {Math.max(1, Math.round(b.sizeBytes / 1024))} KB
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => void handleDownloadBackup(b.filename)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Download className="h-3.5 w-3.5" />
                          JSON
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'schools' && userRole === 'admin' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 lg:col-span-7">
            <h2 className="text-sm font-semibold text-slate-900">
              Tuman maktablari ro‘yxati (Ko‘p maktab rejimi)
            </h2>
            <div className="space-y-2.5">
              {schools.map((sch) => {
                const isActive = sch.id === activeSchoolId;
                return (
                  <div
                    key={sch.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${
                      isActive ? 'border-blue-400 bg-blue-50/40' : 'border-slate-200'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{sch.name}</div>
                      <div className="text-xs text-slate-500">
                        {sch.district} {sch.address ? `· ${sch.address}` : ''} · Direktor: {sch.director}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onSelectSchool(sch.id)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                        isActive
                          ? 'bg-blue-700 text-white'
                          : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {isActive ? 'Faol maktab' : 'Tanlash'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <form
            onSubmit={handleAddSchoolSubmit}
            className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 lg:col-span-5"
          >
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
              <Plus className="h-4 w-4 text-blue-700" />
              Yangi maktab qo‘shish
            </h2>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Maktab nomi</label>
              <input
                type="text"
                required
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                placeholder="Masalan: 45-sonli umumta'lim maktabi"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Tuman / Shahar</label>
              <input
                type="text"
                required
                value={schoolDistrict}
                onChange={(e) => setSchoolDistrict(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Manzil</label>
              <input
                type="text"
                value={schoolAddress}
                onChange={(e) => setSchoolAddress(e.target.value)}
                placeholder="Ko‘cha, uy raqami"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Direktor F.I.O.</label>
              <input
                type="text"
                value={schoolDirector}
                onChange={(e) => setSchoolDirector(e.target.value)}
                placeholder="Masalan: K. Abdullayeva"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={savingSchool}
              className="w-full rounded-lg bg-blue-700 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {savingSchool ? 'Saqlanmoqda...' : 'Maktabni qo‘shish'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
