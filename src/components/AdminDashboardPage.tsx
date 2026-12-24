import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  ArrowLeft,
  BarChart3,
  Calendar,
  Download,
  FileCheck2,
  FileText,
  FolderKanban,
  Inbox,
  LayoutDashboard,
  Loader2,
  LogOut,
  Mail,
  MessageSquare,
  RefreshCw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  Globe,
} from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import {
  deleteInquiryRecord,
  deleteWaitlistRecord,
  escapeCsvCell,
  fetchInquiries,
  fetchWaitlistSignups,
  updateInquiryRecord,
  updateWaitlistStatus,
  type InquiryRecord,
  type InquiryStatus,
  type WaitlistRecord,
  type WaitlistStatus,
} from '../lib/inquiries';
import {
  checkIsAdminUser,
  fetchAllApprovals,
  fetchAllDeliverables,
  fetchAllFiles,
  fetchAllMessages,
  fetchAllMilestones,
  fetchAllProposals,
  fetchAuditLogs,
  fetchClients,
  fetchConsultations,
  fetchProjects,
  fetchStudioNotifications,
  fetchSupportAdmins,
  fetchWebsiteRequests,
  loadSystemSettings,
} from '../lib/platformApi';
import {
  DEFAULT_SYSTEM_SETTINGS,
  PROJECT_STAGES,
  formatTimestampFull,
  type AdminRecord,
  type ApprovalRecord,
  type AuditLogRecord,
  type ClientRecord,
  type ConsultationRecord,
  type DeliverableRecord,
  type MilestoneRecord,
  type NotificationRecord,
  type ProjectFileRecord,
  type ProjectMessageRecord,
  type ProjectRecord,
  type ProposalRecord,
  type SystemSettings,
  type WebsiteRequestRecord,
} from '../lib/platformTypes';
import {
  ClientsTab,
  ConsultationsTab,
  RequestsTab,
} from './admin/AdminOperationsTabs';
import {
  FilesDeliverablesTab,
  ProjectsTab,
  ProposalsTab,
} from './admin/AdminProjectsTabs';
import {
  MessagesNotificationsTab,
  ReportsTab,
  SettingsTab,
} from './admin/AdminInsightsTabs';
import { SimpleBarChart, StatCard } from './admin/AdminShared';

interface AdminDashboardPageProps {
  onBack: () => void;
}

type AdminSection =
  | 'overview'
  | 'requests'
  | 'consultations'
  | 'projects'
  | 'proposals'
  | 'clients'
  | 'files'
  | 'messages'
  | 'inbox'
  | 'reports'
  | 'settings';

const SIDEBAR_ITEMS: { id: AdminSection; label: string; icon: typeof LayoutDashboard; ownerOnly?: boolean }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'requests', label: 'Website Requests', icon: Globe },
  { id: 'consultations', label: 'Consultations', icon: Calendar },
  { id: 'projects', label: 'Projects & Kanban', icon: FolderKanban },
  { id: 'proposals', label: 'Proposals', icon: FileText },
  { id: 'clients', label: 'Clients', icon: UserCheck },
  { id: 'files', label: 'Files & Approvals', icon: FileCheck2 },
  { id: 'messages', label: 'Messages & Alerts', icon: MessageSquare },
  { id: 'inbox', label: 'Inquiries & Waitlist', icon: Inbox },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'settings', label: 'Settings & Audit', icon: Settings, ownerOnly: true },
];

const INQUIRY_STATUS_LABELS: Record<InquiryStatus, string> = {
  new: 'New',
  reviewed: 'Reviewed',
  replied: 'Replied',
  archived: 'Archived',
};

const WAITLIST_STATUS_LABELS: Record<WaitlistStatus, string> = {
  active: 'Active',
  notified: 'Notified',
  archived: 'Archived',
};

export function AdminDashboardPage({ onBack }: AdminDashboardPageProps) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [roleState, setRoleState] = useState<{ checked: boolean; isOwner: boolean; isAdmin: boolean }>({
    checked: false,
    isOwner: false,
    isAdmin: false,
  });
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');

  const [section, setSection] = useState<AdminSection>('overview');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Platform data
  const [requests, setRequests] = useState<WebsiteRequestRecord[]>([]);
  const [consultations, setConsultations] = useState<ConsultationRecord[]>([]);
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [milestones, setMilestones] = useState<MilestoneRecord[]>([]);
  const [proposals, setProposals] = useState<ProposalRecord[]>([]);
  const [messages, setMessages] = useState<ProjectMessageRecord[]>([]);
  const [files, setFiles] = useState<ProjectFileRecord[]>([]);
  const [deliverables, setDeliverables] = useState<DeliverableRecord[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SYSTEM_SETTINGS);
  const [supportAdmins, setSupportAdmins] = useState<AdminRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);

  // Existing Inbox & Waitlist data
  const [inquiries, setInquiries] = useState<InquiryRecord[]>([]);
  const [waitlist, setWaitlist] = useState<WaitlistRecord[]>([]);
  const [inboxSubTab, setInboxSubTab] = useState<'inquiries' | 'waitlist'>('inquiries');
  const [selectedInqId, setSelectedInqId] = useState<string | null>(null);
  const [inqStatusDraft, setInqStatusDraft] = useState<InquiryStatus>('new');
  const [inqNotesDraft, setInqNotesDraft] = useState('');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setRoleState({ checked: true, isOwner: false, isAdmin: false });
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    let active = true;
    if (!authReady || !user) return;
    void checkIsAdminUser({
      uid: user.uid,
      email: user.email,
      emailVerified: user.emailVerified,
    }).then((res) => {
      if (active) setRoleState({ checked: true, ...res });
    });
    return () => {
      active = false;
    };
  }, [authReady, user]);

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 4500);
  };

  const loadAllData = useCallback(async () => {
    if (!roleState.isAdmin) return;
    setLoading(true);
    setError('');
    try {
      const [
        reqRows,
        conRows,
        cliRows,
        prjRows,
        mlsRows,
        prpRows,
        msgRows,
        filRows,
        dlvRows,
        aprRows,
        ntfRows,
        sysCfg,
        inqRows,
        wlRows,
      ] = await Promise.all([
        fetchWebsiteRequests(150),
        fetchConsultations(150),
        fetchClients(150),
        fetchProjects(150),
        fetchAllMilestones(),
        fetchAllProposals(),
        fetchAllMessages(),
        fetchAllFiles(),
        fetchAllDeliverables(),
        fetchAllApprovals(),
        fetchStudioNotifications(),
        loadSystemSettings(),
        fetchInquiries(150),
        fetchWaitlistSignups(150),
      ]);
      setRequests(reqRows);
      setConsultations(conRows);
      setClients(cliRows);
      setProjects(prjRows);
      setMilestones(mlsRows);
      setProposals(prpRows);
      setMessages(msgRows);
      setFiles(filRows);
      setDeliverables(dlvRows);
      setApprovals(aprRows);
      setNotifications(ntfRows);
      setSettings(sysCfg);
      setInquiries(inqRows);
      setWaitlist(wlRows);

      if (roleState.isOwner) {
        const [admRows, audRows] = await Promise.all([
          fetchSupportAdmins(),
          fetchAuditLogs(),
        ]);
        setSupportAdmins(admRows);
        setAuditLogs(audRows);
      }
    } catch {
      setError('Some studio records could not load. Please confirm admin access and refresh.');
    } finally {
      setLoading(false);
    }
  }, [roleState.isAdmin, roleState.isOwner]);

  useEffect(() => {
    if (roleState.checked && roleState.isAdmin) {
      void loadAllData();
    }
  }, [roleState.checked, roleState.isAdmin, loadAllData]);

  const handleSignIn = async () => {
    setAuthError('');
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch {
      setAuthError('Google sign-in was canceled or blocked. Please try again.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setRoleState({ checked: false, isOwner: false, isAdmin: false });
  };

  const selectedInquiry = useMemo(
    () => inquiries.find((i) => i.id === selectedInqId) || null,
    [inquiries, selectedInqId]
  );

  const exportCsv = () => {
    const isWaitlist = inboxSubTab === 'waitlist';
    const headers = isWaitlist
      ? ['Date', 'Email', 'Name', 'Product', 'Status']
      : ['Date', 'Name', 'Email', 'Project Type', 'Status', 'Source', 'Message', 'Notes'];
    const rows = isWaitlist
      ? waitlist.map((w) => [
          formatTimestampFull(w.createdAt),
          w.email,
          w.name,
          w.productId,
          WAITLIST_STATUS_LABELS[w.status],
        ])
      : inquiries.map((i) => [
          formatTimestampFull(i.createdAt),
          i.name,
          i.email,
          i.projectType,
          INQUIRY_STATUS_LABELS[i.status],
          i.source,
          i.message,
          i.notes,
        ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((cell) => escapeCsvCell(String(cell))).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = isWaitlist ? 'ew-digital-labs-waitlist.csv' : 'ew-digital-labs-inquiries.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const categoryChart = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of requests) {
      for (const c of r.projectCategories) {
        map.set(c, (map.get(c) || 0) + 1);
      }
    }
    return Array.from(map.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [requests]);

  const stageChart = useMemo(
    () =>
      PROJECT_STAGES.map((stage) => ({
        label: stage,
        count: projects.filter((p) => p.status === stage).length,
      })).filter((i) => i.count > 0),
    [projects]
  );

  if (!authReady || (user && !roleState.checked)) {
    return (
      <main id="main-content" className="mx-auto flex min-h-[70vh] max-w-6xl items-center justify-center px-5 py-20">
        <Loader2 className="h-6 w-6 animate-spin text-[#9164FF]" aria-label="Checking administrator access" />
      </main>
    );
  }

  if (!user) {
    return (
      <main id="main-content" className="mx-auto max-w-md px-5 py-20 sm:py-28">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-[#A5AAB9] hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Website
        </button>

        <div className="mt-8 rounded-2xl border border-white/[0.08] bg-[#171A27] p-8">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[#9164FF]/25 bg-[#9164FF]/10 text-[#9164FF]">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <h1 className="mt-5 font-display text-2xl font-semibold text-white">
            Studio Admin Dashboard
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#A5AAB9]">
            Sign in with the verified EW Digital Labs owner or support administrator account.
          </p>
          {authError && (
            <p role="alert" className="mt-4 text-xs text-[#F56473]">{authError}</p>
          )}
          <button
            type="button"
            disabled={signingIn}
            onClick={() => void handleSignIn()}
            className="mt-6 flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#9164FF] px-5 py-3 text-sm font-medium text-white hover:bg-[#8152f5] disabled:opacity-65"
          >
            {signingIn ? 'Signing in...' : 'Sign in with Google'}
          </button>
        </div>
      </main>
    );
  }

  if (!roleState.isAdmin) {
    return (
      <main id="main-content" className="mx-auto max-w-md px-5 py-20 sm:py-28">
        <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-8">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[#F56473]/25 bg-[#F56473]/10 text-[#F56473]">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </span>
          <h1 className="mt-5 font-display text-2xl font-semibold text-white">
            Access Restricted
          </h1>
          <p className="mt-2 text-sm text-[#A5AAB9]">
            Signed in as <span className="text-white">{user.email}</span>. Only authorized EW Digital Labs administrators can view this workspace.
          </p>
          <div className="mt-6 flex gap-3">
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/12 bg-[#1F2333] px-4 py-2.5 text-sm font-medium text-white"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign Out
            </button>
            <button
              type="button"
              onClick={onBack}
              className="cursor-pointer px-4 py-2.5 text-sm text-[#A5AAB9] hover:text-white"
            >
              Return Home
            </button>
          </div>
        </div>
      </main>
    );
  }

  const unreadAlerts = notifications.filter((n) => !n.read).length;
  const newRequests = requests.filter((r) => r.status === 'new').length;
  const pendingConsultations = consultations.filter(
    (c) => c.status === 'requested' || c.status === 'reschedule_requested'
  ).length;
  const activeProjects = projects.filter((p) => p.status !== 'Completed').length;

  return (
    <main id="main-content" className="mx-auto max-w-7xl px-4 py-8 sm:px-8 sm:py-12">
      <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 md:flex-row md:items-center md:justify-between">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#A5AAB9] hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Website
          </button>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-white">
            Studio Administration
          </h1>
          <p className="mt-1 text-xs text-[#A5AAB9]">
            {roleState.isOwner ? 'Owner Administrator' : 'Support Administrator'} · {user.email}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => void loadAllData()}
            disabled={loading}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/10 bg-[#171A27] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1F2333]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/10 bg-[#171A27] px-3.5 py-2 text-xs font-medium text-[#A5AAB9] hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Sidebar */}
        <aside className="lg:col-span-3">
          <nav
            aria-label="Admin sections"
            className="flex gap-1.5 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible"
          >
            {SIDEBAR_ITEMS.filter((item) => !item.ownerOnly || roleState.isOwner).map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              const badge =
                item.id === 'requests'
                  ? newRequests
                  : item.id === 'consultations'
                    ? pendingConsultations
                    : item.id === 'messages'
                      ? unreadAlerts
                      : 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`inline-flex shrink-0 cursor-pointer items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'border-[#9164FF]/50 bg-[#1F2333] text-white'
                      : 'border-white/[0.06] bg-[#171A27] text-[#A5AAB9] hover:text-white'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {item.label}
                  </span>
                  {badge > 0 && (
                    <span className="rounded-full bg-[#9164FF] px-1.5 py-0.5 text-[10px] font-semibold text-white tabular-nums">
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Content */}
        <div className="space-y-5 lg:col-span-9">
          {error && (
            <div role="alert" className="rounded-xl border border-[#F56473]/30 bg-[#F56473]/10 p-4 text-sm text-[#F56473]">
              {error}
            </div>
          )}
          {feedback && (
            <div role="status" className="rounded-xl border border-[#46D291]/30 bg-[#46D291]/10 p-4 text-sm text-[#46D291]">
              {feedback}
            </div>
          )}

          {section === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <StatCard label="Total Website Requests" value={requests.length} />
                <StatCard label="New Requests" value={newRequests} accent="text-[#9164FF]" />
                <StatCard label="Active Projects" value={activeProjects} accent="text-[#4B91FF]" />
                <StatCard label="Completed Projects" value={projects.length - activeProjects} accent="text-[#46D291]" />
                <StatCard label="Pending Consultations" value={pendingConsultations} accent="text-[#FFAF50]" />
                <StatCard label="Proposals Sent" value={proposals.filter((p) => p.status === 'sent').length} />
                <StatCard label="Contact Inquiries" value={inquiries.length} />
                <StatCard label="Unread Alerts" value={unreadAlerts} accent="text-[#3CCDDC]" />
              </div>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <SimpleBarChart title="Requests by Category" items={categoryChart} color="#9164FF" />
                <SimpleBarChart title="Projects by Stage" items={stageChart} color="#4B91FF" />
              </div>
            </div>
          )}

          {section === 'requests' && (
            <RequestsTab
              requests={requests}
              actorEmail={user.email || ''}
              onRefresh={loadAllData}
              onFeedback={showToast}
              onError={setError}
            />
          )}

          {section === 'consultations' && (
            <ConsultationsTab
              consultations={consultations}
              actorEmail={user.email || ''}
              onRefresh={loadAllData}
              onFeedback={showToast}
              onError={setError}
            />
          )}

          {section === 'projects' && (
            <ProjectsTab
              projects={projects}
              milestones={milestones}
              actorEmail={user.email || ''}
              onRefresh={loadAllData}
              onFeedback={showToast}
              onError={setError}
            />
          )}

          {section === 'proposals' && (
            <ProposalsTab
              proposals={proposals}
              projects={projects}
              actorEmail={user.email || ''}
              onRefresh={loadAllData}
              onFeedback={showToast}
              onError={setError}
            />
          )}

          {section === 'clients' && (
            <ClientsTab
              clients={clients}
              requests={requests}
              projects={projects}
              consultations={consultations}
              actorEmail={user.email || ''}
              onRefresh={loadAllData}
              onFeedback={showToast}
              onError={setError}
            />
          )}

          {section === 'files' && (
            <FilesDeliverablesTab
              projects={projects}
              files={files}
              deliverables={deliverables}
              approvals={approvals}
              onRefresh={loadAllData}
              onFeedback={showToast}
              onError={setError}
            />
          )}

          {section === 'messages' && (
            <MessagesNotificationsTab
              projects={projects}
              messages={messages}
              notifications={notifications}
              actorEmail={user.email || ''}
              onRefresh={loadAllData}
              onFeedback={showToast}
              onError={setError}
            />
          )}

          {section === 'inbox' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-xl border border-white/[0.08] bg-[#171A27] p-1">
                  <button
                    type="button"
                    onClick={() => setInboxSubTab('inquiries')}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium ${
                      inboxSubTab === 'inquiries' ? 'bg-[#1F2333] text-white' : 'text-[#A5AAB9]'
                    }`}
                  >
                    <Inbox className="h-3.5 w-3.5" aria-hidden="true" />
                    Inquiries ({inquiries.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setInboxSubTab('waitlist')}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium ${
                      inboxSubTab === 'waitlist' ? 'bg-[#1F2333] text-white' : 'text-[#A5AAB9]'
                    }`}
                  >
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    Waitlist ({waitlist.length})
                  </button>
                </div>
                <button
                  type="button"
                  onClick={exportCsv}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/10 bg-[#171A27] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1F2333]"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Export CSV
                </button>
              </div>

              {inboxSubTab === 'inquiries' ? (
                inquiries.length === 0 ? (
                  <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-12 text-center text-sm text-[#A5AAB9]">
                    No contact inquiries yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                    <div className="space-y-2 lg:col-span-5">
                      {inquiries.map((inq) => (
                        <button
                          key={inq.id}
                          type="button"
                          onClick={() => {
                            setSelectedInqId(inq.id);
                            setInqStatusDraft(inq.status);
                            setInqNotesDraft(inq.notes);
                          }}
                          className={`w-full cursor-pointer rounded-xl border p-4 text-left ${
                            selectedInquiry?.id === inq.id
                              ? 'border-[#9164FF]/60 bg-[#1F2333]'
                              : 'border-white/[0.08] bg-[#171A27]'
                          }`}
                        >
                          <div className="flex justify-between text-xs text-[#A5AAB9]">
                            <span className="text-[#9164FF]">{INQUIRY_STATUS_LABELS[inq.status]}</span>
                            <span className="tabular-nums">{formatTimestampFull(inq.createdAt)}</span>
                          </div>
                          <p className="mt-1 font-medium text-white">{inq.name}</p>
                          <p className="truncate text-xs text-[#A5AAB9]">{inq.projectType} · {inq.email}</p>
                        </button>
                      ))}
                    </div>
                    <div className="lg:col-span-7">
                      {selectedInquiry ? (
                        <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#171A27] p-6">
                          <div>
                            <h3 className="font-display text-xl font-semibold text-white">{selectedInquiry.name}</h3>
                            <a href={`mailto:${selectedInquiry.email}`} className="mt-1 inline-flex items-center gap-1.5 text-xs text-[#9164FF] hover:underline">
                              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                              {selectedInquiry.email}
                            </a>
                          </div>
                          <p className="whitespace-pre-wrap text-sm text-white/95">{selectedInquiry.message}</p>
                          <select
                            value={inqStatusDraft}
                            onChange={(e) => setInqStatusDraft(e.target.value as InquiryStatus)}
                            className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white"
                          >
                            {(Object.keys(INQUIRY_STATUS_LABELS) as InquiryStatus[]).map((st) => (
                              <option key={st} value={st} className="bg-[#171A27]">
                                {INQUIRY_STATUS_LABELS[st]}
                              </option>
                            ))}
                          </select>
                          <textarea
                            rows={2}
                            value={inqNotesDraft}
                            onChange={(e) => setInqNotesDraft(e.target.value)}
                            placeholder="Internal notes"
                            className="w-full rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white"
                          />
                          <div className="flex items-center justify-between gap-3">
                            <button
                              type="button"
                              onClick={() =>
                                void updateInquiryRecord(selectedInquiry.id, {
                                  status: inqStatusDraft,
                                  notes: inqNotesDraft,
                                }).then(() => {
                                  showToast('Inquiry updated.');
                                  void loadAllData();
                                })
                              }
                              className="cursor-pointer rounded-xl bg-[#9164FF] px-4 py-2 text-xs font-medium text-white"
                            >
                              Save Inquiry
                            </button>
                            {roleState.isOwner && (
                              <button
                                type="button"
                                onClick={() =>
                                  void deleteInquiryRecord(selectedInquiry.id).then(() => {
                                    setSelectedInqId(null);
                                    void loadAllData();
                                  })
                                }
                                className="inline-flex cursor-pointer items-center gap-1 text-xs text-[#F56473]"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                Delete
                              </button>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-12 text-center text-sm text-[#A5AAB9]">
                          Select an inquiry to manage.
                        </div>
                      )}
                    </div>
                  </div>
                )
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-white/[0.08] bg-[#171A27]">
                  {waitlist.length === 0 ? (
                    <p className="p-12 text-center text-sm text-[#A5AAB9]">No waitlist signups yet.</p>
                  ) : (
                    <table className="w-full min-w-[540px] text-left text-sm">
                      <thead className="border-b border-white/[0.08] text-xs text-[#A5AAB9]">
                        <tr>
                          <th className="px-5 py-3">Email</th>
                          <th className="px-5 py-3">Name</th>
                          <th className="px-5 py-3">Status</th>
                          {roleState.isOwner && <th className="px-5 py-3 text-right">Action</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06]">
                        {waitlist.map((w) => (
                          <tr key={w.id}>
                            <td className="px-5 py-3 text-white">{w.email}</td>
                            <td className="px-5 py-3 text-[#A5AAB9]">{w.name || '—'}</td>
                            <td className="px-5 py-3">
                              <select
                                value={w.status}
                                onChange={(e) =>
                                  void updateWaitlistStatus(w.id, e.target.value as WaitlistStatus).then(loadAllData)
                                }
                                className="rounded-lg border border-white/10 bg-[#1F2333] px-2 py-1 text-xs text-white"
                              >
                                {(Object.keys(WAITLIST_STATUS_LABELS) as WaitlistStatus[]).map((st) => (
                                  <option key={st} value={st} className="bg-[#171A27]">
                                    {WAITLIST_STATUS_LABELS[st]}
                                  </option>
                                ))}
                              </select>
                            </td>
                            {roleState.isOwner && (
                              <td className="px-5 py-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => void deleteWaitlistRecord(w.id).then(loadAllData)}
                                  className="cursor-pointer text-[#A5AAB9] hover:text-[#F56473]"
                                >
                                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                                </button>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </div>
          )}

          {section === 'reports' && (
            <ReportsTab
              requests={requests}
              projects={projects}
              consultations={consultations}
            />
          )}

          {section === 'settings' && (
            <SettingsTab
              isOwner={roleState.isOwner}
              settings={settings}
              supportAdmins={supportAdmins}
              auditLogs={auditLogs}
              actorEmail={user.email || ''}
              onRefresh={loadAllData}
              onFeedback={showToast}
              onError={setError}
            />
          )}
        </div>
      </div>
    </main>
  );
}
