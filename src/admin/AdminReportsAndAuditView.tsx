import { useCallback, useEffect, useState } from 'react';
import { Bell, Check, DatabaseBackup, Printer } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../services/api';
import type { AuditLogEntry, NotificationRecord } from '../types/domain';

export function AdminReportsBackupView() {
  const { auth, hasPerm } = useApp();
  const [downloading, setDownloading] = useState(false);

  const handleFullBackup = async () => {
    setDownloading(true);
    try {
      const snapshot = await apiRequest<Record<string, unknown>>('/api/admin/backup/export', {
        token: auth.token,
      });
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mtmotors-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#18232F]">
            Business Reports, Backups &amp; Recovery
          </h1>
          <p className="text-xs text-[#64748B]">
            Export sanitized JSON snapshots (staff password hashes and active session tokens are excluded) or print operational summaries.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print Report</span>
          </button>
          {hasPerm('backup:manage') && (
            <button
              type="button"
              disabled={downloading}
              onClick={() => void handleFullBackup()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#B51224] hover:bg-[#8F1020] rounded-lg cursor-pointer"
            >
              <DatabaseBackup className="h-4 w-4" />
              <span>{downloading ? 'Exporting...' : 'Download Full JSON Backup'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
          <h2 className="font-display text-base font-bold text-[#18232F]">Automated Backup Procedure</h2>
          <p className="text-[#64748B] leading-relaxed">
            In local persistent server mode, all collections are atomically written to <code className="font-mono">data/mtmotors-db.json</code>. For production Cloud Firestore deployment, schedule daily automated Firestore exports to a dedicated versioned Cloud Storage bucket as documented in <code className="font-mono">docs/DEPLOYMENT_AND_BACKUP.md</code>.
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
          <h2 className="font-display text-base font-bold text-[#18232F]">Production Cutover Checklist</h2>
          <ul className="list-disc pl-4 space-y-1 text-[#64748B]">
            <li>Connect authorized Firebase project &amp; deploy <code className="font-mono">firestore.rules</code>.</li>
            <li>Confirm dealership phone mapping before enabling WhatsApp buttons.</li>
            <li>Upload dealer-approved photographs and replace proposed emblem if required.</li>
            <li>Set <code className="font-mono">APP_MODE=production</code> and <code className="font-mono">DEMO_MODE=false</code> after QA sign-off.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

export function AdminNotificationsAuditView({ onMarkedRead }: { onMarkedRead: () => void }) {
  const { auth, hasPerm } = useApp();
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  const load = useCallback(async () => {
    const nRes = await apiRequest<{ items: NotificationRecord[] }>('/api/admin/notifications', {
      token: auth.token,
    });
    setNotifications(nRes.items);
    if (hasPerm('audit:view')) {
      const aRes = await apiRequest<{ items: AuditLogEntry[] }>('/api/admin/audit-logs', {
        token: auth.token,
      });
      setAuditLogs(aRes.items);
    }
  }, [auth.token, hasPerm]);

  useEffect(() => {
    void load();
  }, [load]);

  const markAllRead = async () => {
    await apiRequest('/api/admin/notifications/all/read', { method: 'PATCH', token: auth.token });
    await load();
    onMarkedRead();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#18232F]">Notifications &amp; Audit Trail</h1>
          <p className="text-xs text-[#64748B]">
            In-app dealership alerts and tamper-logged staff actions. Email and WhatsApp API channels remain idle until external credentials are configured.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void markAllRead()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
        >
          <Check className="h-3.5 w-3.5" />
          <span>Mark All Read</span>
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h2 className="font-display text-base font-bold text-[#18232F] flex items-center gap-2">
          <Bell className="h-4 w-4 text-[#B51224]" />
          <span>Recent Notifications ({notifications.length})</span>
        </h2>
        <div className="divide-y divide-slate-100">
          {notifications.slice(0, 20).map((n) => (
            <div key={n.id} className="py-3 flex items-start justify-between gap-4 text-xs">
              <div>
                <p className={`font-semibold ${n.status === 'unread' ? 'text-[#B51224]' : 'text-[#18232F]'}`}>
                  {n.title}
                </p>
                <p className="mt-0.5 text-[#64748B]">{n.body}</p>
              </div>
              <span className="text-[11px] font-mono text-[#64748B] shrink-0">
                {new Date(n.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
              </span>
            </div>
          ))}
        </div>
      </div>

      {hasPerm('audit:view') && (
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="font-display text-base font-bold text-[#18232F] mb-3">
            Admin Security &amp; Activity Audit Log ({auditLogs.length})
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-xs text-left">
              <thead className="bg-[#F7F8FA] border-b border-slate-200 text-[#64748B]">
                <tr>
                  <th className="p-2.5">Timestamp (IST)</th>
                  <th className="p-2.5">Actor</th>
                  <th className="p-2.5">Action</th>
                  <th className="p-2.5">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.slice(0, 50).map((log) => (
                  <tr key={log.id}>
                    <td className="p-2.5 font-mono text-[11px] text-[#64748B] whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                    </td>
                    <td className="p-2.5 font-medium text-[#18232F]">
                      {log.actorEmail} <span className="text-[#64748B]">({log.actorRole})</span>
                    </td>
                    <td className="p-2.5 font-mono text-[11px]">{log.action}</td>
                    <td className="p-2.5 text-[#64748B]">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
