import { useMemo, useState } from 'react';
import { Send, Trash2 } from 'lucide-react';
import {
  addSupportAdmin,
  markNotificationRead,
  removeSupportAdmin,
  saveSystemSettings,
  sendProjectMessage,
} from '../../lib/platformApi';
import {
  PROJECT_STAGES,
  formatTimestampFull,
  type AdminRecord,
  type AuditLogRecord,
  type ConsultationRecord,
  type NotificationRecord,
  type ProjectMessageRecord,
  type ProjectRecord,
  type SystemSettings,
  type WebsiteRequestRecord,
} from '../../lib/platformTypes';
import { CONSULTATION_STATUS_LABELS, SimpleBarChart, StatCard } from './AdminShared';

export function MessagesNotificationsTab({
  projects,
  messages,
  notifications,
  actorEmail,
  onRefresh,
  onFeedback,
  onError,
}: {
  projects: ProjectRecord[];
  messages: ProjectMessageRecord[];
  notifications: NotificationRecord[];
  actorEmail: string;
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const [selectedProjectId, setSelectedProjectId] = useState(projects[0]?.id || '');
  const [category, setCategory] = useState<'message' | 'update'>('update');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);

  const activeProject = projects.find((p) => p.id === selectedProjectId) || null;
  const thread = activeProject ? messages.filter((m) => m.projectId === activeProject.id) : [];

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject || body.trim().length < 2) return;
    setSending(true);
    try {
      await sendProjectMessage({
        projectId: activeProject.id,
        clientEmail: activeProject.clientEmail,
        senderEmail: actorEmail,
        senderName: 'EW Digital Labs',
        senderRole: 'studio',
        category,
        body: body.trim(),
      });
      setBody('');
      onFeedback('Message sent to client portal.');
      await onRefresh();
    } catch {
      onError('Could not send message.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#171A27] p-6 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-base font-semibold text-white">Client Messages</h3>
          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-1.5 text-xs text-white"
          >
            <option value="" className="bg-[#171A27]">Select Project...</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id} className="bg-[#171A27]">
                {p.name} ({p.clientName})
              </option>
            ))}
          </select>
        </div>

        <div className="max-h-[340px] space-y-2.5 overflow-y-auto pr-1">
          {thread.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#A5AAB9]">
              No messages in this project thread yet.
            </p>
          ) : (
            thread.map((m) => (
              <div
                key={m.id}
                className={`rounded-xl border p-3.5 text-sm ${
                  m.senderRole === 'studio'
                    ? 'ml-auto max-w-lg border-[#9164FF]/30 bg-[#9164FF]/10'
                    : 'mr-auto max-w-lg border-white/[0.08] bg-[#1F2333]'
                }`}
              >
                <div className="flex justify-between gap-2 text-xs text-[#A5AAB9]">
                  <span className="font-medium text-white">
                    {m.senderName} ({m.category})
                  </span>
                  <span className="tabular-nums">{formatTimestampFull(m.createdAt)}</span>
                </div>
                <p className="mt-1.5 whitespace-pre-wrap text-white/95">{m.body}</p>
              </div>
            ))
          )}
        </div>

        {activeProject && (
          <form onSubmit={(e) => void handleSend(e)} className="space-y-3 border-t border-white/[0.08] pt-4">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCategory('update')}
                className={`cursor-pointer rounded-lg px-3 py-1 text-xs ${
                  category === 'update' ? 'bg-[#1F2333] text-white' : 'text-[#A5AAB9]'
                }`}
              >
                Project Update
              </button>
              <button
                type="button"
                onClick={() => setCategory('message')}
                className={`cursor-pointer rounded-lg px-3 py-1 text-xs ${
                  category === 'message' ? 'bg-[#1F2333] text-white' : 'text-[#A5AAB9]'
                }`}
              >
                Direct Message
              </button>
            </div>
            <textarea
              rows={2}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write a message to the client..."
              className="w-full rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white"
            />
            <button
              type="submit"
              disabled={sending}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#9164FF] px-4 py-2 text-xs font-medium text-white"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              Send
            </button>
          </form>
        )}
      </div>

      <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-6 lg:col-span-5">
        <h3 className="font-display text-base font-semibold text-white">
          Studio Alerts ({notifications.filter((n) => !n.read).length} unread)
        </h3>
        {notifications.length === 0 ? (
          <p className="mt-4 text-sm text-[#A5AAB9]">No notifications yet.</p>
        ) : (
          <div className="mt-4 max-h-[460px] divide-y divide-white/[0.06] overflow-y-auto">
            {notifications.map((n) => (
              <div key={n.id} className="flex items-start justify-between gap-3 py-3">
                <div>
                  <p className="text-xs font-medium text-white">
                    {!n.read && <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-[#9164FF]" />}
                    {n.title}
                  </p>
                  <p className="mt-0.5 text-xs text-[#A5AAB9]">{n.message}</p>
                </div>
                {!n.read && (
                  <button
                    type="button"
                    onClick={() => void markNotificationRead(n.id).then(onRefresh)}
                    className="shrink-0 cursor-pointer text-[11px] font-medium text-[#9164FF] hover:underline"
                  >
                    Mark read
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function ReportsTab({
  requests,
  projects,
  consultations,
}: {
  requests: WebsiteRequestRecord[];
  projects: ProjectRecord[];
  consultations: ConsultationRecord[];
}) {
  const categoryStats = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of requests) {
      for (const c of r.projectCategories) {
        counts.set(c, (counts.get(c) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [requests]);

  const stageStats = useMemo(() => {
    return PROJECT_STAGES.map((stage) => ({
      label: stage,
      count: projects.filter((p) => p.status === stage).length,
    })).filter((s) => s.count > 0);
  }, [projects]);

  const consultationStats = useMemo(() => {
    return (Object.keys(CONSULTATION_STATUS_LABELS) as (keyof typeof CONSULTATION_STATUS_LABELS)[])
      .map((st) => ({
        label: CONSULTATION_STATUS_LABELS[st],
        count: consultations.filter((c) => c.status === st).length,
      }))
      .filter((s) => s.count > 0);
  }, [consultations]);

  const convertedCount = requests.filter((r) => r.status === 'converted').length;
  const conversionRate =
    requests.length > 0 ? `${Math.round((convertedCount / requests.length) * 100)}%` : '0%';

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="Total Requests" value={requests.length} />
        <StatCard label="Converted Requests" value={convertedCount} accent="text-[#46D291]" />
        <StatCard label="Conversion Rate" value={conversionRate} accent="text-[#9164FF]" />
        <StatCard label="Completed Projects" value={projects.filter((p) => p.status === 'Completed').length} accent="text-[#3CCDDC]" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <SimpleBarChart title="Requests by Category" items={categoryStats} color="#9164FF" />
        <SimpleBarChart title="Projects by Workflow Stage" items={stageStats} color="#4B91FF" />
        <SimpleBarChart title="Consultations by Status" items={consultationStats} color="#46D291" />
      </div>
    </div>
  );
}

export function SettingsTab({
  isOwner,
  settings,
  supportAdmins,
  auditLogs,
  actorEmail,
  onRefresh,
  onFeedback,
  onError,
}: {
  isOwner: boolean;
  settings: SystemSettings;
  supportAdmins: AdminRecord[];
  auditLogs: AuditLogRecord[];
  actorEmail: string;
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const [budgetText, setBudgetText] = useState(settings.budgetRanges.join('\n'));
  const [categoriesText, setCategoriesText] = useState(settings.projectCategories.join('\n'));
  const [timezone, setTimezone] = useState(settings.consultationTimezone);
  const [daysText, setDaysText] = useState(settings.consultationDays.join(', '));
  const [slotsText, setSlotsText] = useState(settings.consultationSlots.join(', '));
  const [contactEmail, setContactEmail] = useState(settings.contactEmail);
  const [contactPhone, setContactPhone] = useState(settings.contactPhone);
  const [notificationNote, setNotificationNote] = useState(settings.notificationNote);
  const [saving, setSaving] = useState(false);

  const [adminUid, setAdminUid] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminName, setAdminName] = useState('');

  if (!isOwner) {
    return (
      <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-8 text-sm text-[#A5AAB9]">
        System settings, support administrator permissions, and audit logs are restricted to the Owner Administrator account.
      </div>
    );
  }

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveSystemSettings({
        budgetRanges: budgetText.split('\n').map((x) => x.trim()).filter(Boolean),
        projectCategories: categoriesText.split('\n').map((x) => x.trim()).filter(Boolean),
        consultationTimezone: timezone.trim() || 'Africa/Nairobi',
        consultationDays: daysText.split(',').map((x) => x.trim()).filter(Boolean),
        consultationSlots: slotsText.split(',').map((x) => x.trim()).filter(Boolean),
        contactEmail: contactEmail.trim(),
        contactPhone: contactPhone.trim(),
        notificationNote: notificationNote.trim(),
      });
      onFeedback('System settings saved.');
      await onRefresh();
    } catch {
      onError('Could not save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminUid.trim() || !adminEmail.trim()) return;
    try {
      await addSupportAdmin(adminUid.trim(), adminEmail.trim(), adminName.trim(), ['manage_operations'], actorEmail);
      setAdminUid('');
      setAdminEmail('');
      setAdminName('');
      onFeedback('Support administrator added.');
      await onRefresh();
    } catch {
      onError('Could not add support admin.');
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={(e) => void handleSaveSettings(e)} className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#171A27] p-6">
        <h3 className="font-display text-base font-semibold text-white">Platform Configuration</h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-[#A5AAB9]">Budget Ranges (KSh, one per line)</label>
            <textarea rows={7} value={budgetText} onChange={(e) => setBudgetText(e.target.value)} className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-xs text-white" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#A5AAB9]">Website Categories (one per line)</label>
            <textarea rows={7} value={categoriesText} onChange={(e) => setCategoriesText(e.target.value)} className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-xs text-white" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#A5AAB9]">Consultation Timezone</label>
            <input value={timezone} onChange={(e) => setTimezone(e.target.value)} className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#A5AAB9]">Available Days (comma separated)</label>
            <input value={daysText} onChange={(e) => setDaysText(e.target.value)} className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#A5AAB9]">Time Slots (comma separated)</label>
            <input value={slotsText} onChange={(e) => setSlotsText(e.target.value)} className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#A5AAB9]">Studio Contact Email</label>
            <input value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} placeholder="Optional display email" className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#A5AAB9]">Studio Contact Phone</label>
            <input value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} placeholder="Optional display phone" className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#A5AAB9]">Consultation Notice</label>
            <input value={notificationNote} onChange={(e) => setNotificationNote(e.target.value)} className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
          </div>
        </div>
        <button type="submit" disabled={saving} className="cursor-pointer rounded-xl bg-[#9164FF] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#8152f5]">
          Save Configuration
        </button>
      </form>

      <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-6 space-y-4">
        <h3 className="font-display text-base font-semibold text-white">Support Administrators</h3>
        <form onSubmit={(e) => void handleAddAdmin(e)} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input required value={adminUid} onChange={(e) => setAdminUid(e.target.value)} placeholder="Firebase User UID" className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
          <input required type="email" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} placeholder="Email address" className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
          <input value={adminName} onChange={(e) => setAdminName(e.target.value)} placeholder="Name" className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
          <button type="submit" className="cursor-pointer rounded-xl bg-[#4B91FF] px-4 py-2 text-xs font-medium text-white sm:w-fit">
            Grant Access
          </button>
        </form>
        {supportAdmins.length === 0 ? (
          <p className="text-xs text-[#A5AAB9]">No support administrators assigned yet.</p>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {supportAdmins.map((a) => (
              <div key={a.id} className="flex items-center justify-between py-2.5 text-xs">
                <div>
                  <p className="font-medium text-white">{a.name || a.email}</p>
                  <p className="text-[#A5AAB9]">{a.email} · UID: {a.id}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void removeSupportAdmin(a.id, actorEmail).then(onRefresh)}
                  className="cursor-pointer text-[#A5AAB9] hover:text-[#F56473]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-6">
        <h3 className="font-display text-base font-semibold text-white">Audit Logs ({auditLogs.length})</h3>
        {auditLogs.length === 0 ? (
          <p className="mt-3 text-xs text-[#A5AAB9]">No audit events recorded yet.</p>
        ) : (
          <div className="mt-3 max-h-[320px] divide-y divide-white/[0.06] overflow-y-auto text-xs">
            {auditLogs.map((l) => (
              <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <span className="font-medium text-white">{l.action}</span>{' '}
                  <span className="text-[#A5AAB9]">— {l.summary}</span>
                </div>
                <span className="text-[#A5AAB9] tabular-nums">
                  {l.actorEmail} · {formatTimestampFull(l.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
