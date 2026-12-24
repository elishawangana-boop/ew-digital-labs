import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  ArrowLeft,
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck2,
  FileText,
  FolderKanban,
  HelpCircle,
  LayoutDashboard,
  Link2,
  Loader2,
  LogOut,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import {
  addProjectFile,
  fetchClientApprovals,
  fetchClientConsultations,
  fetchClientDeliverables,
  fetchClientFiles,
  fetchClientMessages,
  fetchClientNotifications,
  fetchClientProjects,
  fetchClientProposals,
  fetchMilestonesForClient,
  markNotificationRead,
  requestConsultationReschedule,
  respondToProposalClient,
  sendProjectMessage,
  submitDeliverableApproval,
  syncUserProfile,
} from '../lib/platformApi';
import {
  PROJECT_STAGES,
  formatTimestamp,
  formatTimestampFull,
  getStageIndex,
  getStageProgressPercent,
  isValidHttpsUrl,
  type ApprovalRecord,
  type ConsultationRecord,
  type DeliverableRecord,
  type FileCategory,
  type MilestoneRecord,
  type NotificationRecord,
  type ProjectFileRecord,
  type ProjectMessageRecord,
  type ProjectRecord,
  type ProposalRecord,
} from '../lib/platformTypes';

interface ClientPortalPageProps {
  onBack: () => void;
  onRequestWebsite: () => void;
  onBookConsultation: () => void;
}

type PortalTab =
  | 'overview'
  | 'projects'
  | 'proposals'
  | 'messages'
  | 'files'
  | 'consultations'
  | 'notifications';

const NAV_ITEMS: { id: PortalTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'projects', label: 'My Projects', icon: FolderKanban },
  { id: 'proposals', label: 'Proposals', icon: FileText },
  { id: 'messages', label: 'Messages & Support', icon: MessageSquare },
  { id: 'files', label: 'Files & Previews', icon: FileCheck2 },
  { id: 'consultations', label: 'Consultations', icon: Calendar },
  { id: 'notifications', label: 'Notifications', icon: Bell },
];

const PROPOSAL_STATUS_STYLE: Record<string, string> = {
  sent: 'text-[#FFAF50]',
  accepted: 'text-[#46D291]',
  revision_requested: 'text-[#4B91FF]',
  declined: 'text-[#F56473]',
  draft: 'text-[#A5AAB9]',
};

const CONSULTATION_STATUS_STYLE: Record<string, string> = {
  requested: 'text-[#FFAF50]',
  confirmed: 'text-[#46D291]',
  rescheduled: 'text-[#4B91FF]',
  reschedule_requested: 'text-[#9164FF]',
  completed: 'text-[#3CCDDC]',
  cancelled: 'text-[#A5AAB9]',
  declined: 'text-[#F56473]',
};

export function ClientPortalPage({
  onBack,
  onRequestWebsite,
  onBookConsultation,
}: ClientPortalPageProps) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');

  const [tab, setTab] = useState<PortalTab>('overview');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [milestones, setMilestones] = useState<MilestoneRecord[]>([]);
  const [proposals, setProposals] = useState<ProposalRecord[]>([]);
  const [messages, setMessages] = useState<ProjectMessageRecord[]>([]);
  const [files, setFiles] = useState<ProjectFileRecord[]>([]);
  const [deliverables, setDeliverables] = useState<DeliverableRecord[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRecord[]>([]);
  const [consultations, setConsultations] = useState<ConsultationRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);

  const [activeProjectId, setActiveProjectId] = useState<string>('');

  // Proposal decision draft
  const [proposalNotes, setProposalNotes] = useState<Record<string, string>>({});
  const [submittingProposalId, setSubmittingProposalId] = useState<string | null>(null);

  // Message composer
  const [msgCategory, setMsgCategory] = useState<'message' | 'support'>('message');
  const [msgBody, setMsgBody] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);

  // Client file link form
  const [fileName, setFileName] = useState('');
  const [fileUrl, setFileUrl] = useState('');
  const [fileCategory, setFileCategory] = useState<FileCategory>('content');
  const [fileNotes, setFileNotes] = useState('');
  const [addingFile, setAddingFile] = useState(false);

  // Deliverable approval comment drafts
  const [approvalComments, setApprovalComments] = useState<Record<string, string>>({});
  const [submittingApprovalId, setSubmittingApprovalId] = useState<string | null>(null);

  // Consultation reschedule drafts
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [rescheduleNote, setRescheduleNote] = useState('');
  const [submittingReschedule, setSubmittingReschedule] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const loadPortalData = useCallback(async (currentUser: User) => {
    if (!currentUser.email || !currentUser.emailVerified) return;
    setLoading(true);
    setError('');
    try {
      await syncUserProfile({
        uid: currentUser.uid,
        email: currentUser.email,
        displayName: currentUser.displayName,
      });
      const email = currentUser.email.toLowerCase();
      const [prj, mls, prp, msg, fls, dlv, apr, con, ntf] = await Promise.all([
        fetchClientProjects(email),
        fetchMilestonesForClient(email),
        fetchClientProposals(email),
        fetchClientMessages(email),
        fetchClientFiles(email),
        fetchClientDeliverables(email),
        fetchClientApprovals(email),
        fetchClientConsultations(email),
        fetchClientNotifications(email),
      ]);
      setProjects(prj);
      setMilestones(mls);
      setProposals(prp);
      setMessages(msg);
      setFiles(fls);
      setDeliverables(dlv);
      setApprovals(apr);
      setConsultations(con);
      setNotifications(ntf);
      setActiveProjectId((prev) =>
        prev && prj.some((p) => p.id === prev) ? prev : prj[0]?.id || ''
      );
    } catch {
      setError(
        'Could not load your portal records right now. Please confirm your account email is verified and refresh.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authReady && user?.emailVerified && user.email) {
      void loadPortalData(user);
    }
  }, [authReady, user, loadPortalData]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || projects[0] || null,
    [projects, activeProjectId]
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const pendingProposalsCount = useMemo(
    () => proposals.filter((p) => p.status === 'sent').length,
    [proposals]
  );

  const pendingDeliverablesCount = useMemo(
    () => deliverables.filter((d) => d.status === 'ready_for_review').length,
    [deliverables]
  );

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 4500);
  };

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
    setProjects([]);
    setMilestones([]);
    setProposals([]);
    setMessages([]);
    setFiles([]);
    setDeliverables([]);
    setApprovals([]);
    setConsultations([]);
    setNotifications([]);
    setActiveProjectId('');
  };

  const handleProposalDecision = async (
    proposal: ProposalRecord,
    decision: 'accepted' | 'revision_requested' | 'declined'
  ) => {
    if (!user?.email) return;
    setSubmittingProposalId(proposal.id);
    setError('');
    try {
      const note = (proposalNotes[proposal.id] || '').trim();
      await respondToProposalClient(
        proposal.id,
        proposal.projectId,
        decision,
        note,
        user.email
      );
      showToast(
        decision === 'accepted'
          ? 'Proposal accepted. EW Digital Labs has been notified.'
          : decision === 'revision_requested'
            ? 'Revision request sent to EW Digital Labs.'
            : 'Proposal declined.'
      );
      await loadPortalData(user);
    } catch {
      setError('Could not save your proposal decision. Please try again.');
    } finally {
      setSubmittingProposalId(null);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email || !activeProject) return;
    const trimmed = msgBody.trim();
    if (trimmed.length < 2) return;
    setSendingMsg(true);
    setError('');
    try {
      await sendProjectMessage({
        projectId: activeProject.id,
        clientEmail: user.email,
        senderEmail: user.email,
        senderName: user.displayName || user.email.split('@')[0],
        senderRole: 'client',
        category: msgCategory,
        body: trimmed,
      });
      setMsgBody('');
      showToast(
        msgCategory === 'support'
          ? 'Support request sent to EW Digital Labs.'
          : 'Message sent.'
      );
      await loadPortalData(user);
    } catch {
      setError('Could not send your message. Please try again.');
    } finally {
      setSendingMsg(false);
    }
  };

  const handleAddFileLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email || !activeProject) return;
    if (!fileName.trim()) {
      setError('Please enter a label for this file link.');
      return;
    }
    if (!isValidHttpsUrl(fileUrl)) {
      setError('Please enter a valid HTTPS file link (for example, Google Drive, Dropbox, Figma, or OneDrive).');
      return;
    }
    setAddingFile(true);
    setError('');
    try {
      await addProjectFile({
        projectId: activeProject.id,
        clientEmail: user.email,
        fileName: fileName.trim(),
        fileUrl: fileUrl.trim(),
        category: fileCategory,
        version: 'v1',
        uploadedByRole: 'client',
        sharedWithClient: true,
        notes: fileNotes.trim(),
      });
      setFileName('');
      setFileUrl('');
      setFileNotes('');
      showToast('File link shared with EW Digital Labs.');
      await loadPortalData(user);
    } catch {
      setError('Could not add file link. Please confirm the URL starts with https://.');
    } finally {
      setAddingFile(false);
    }
  };

  const handleDeliverableApproval = async (
    dlv: DeliverableRecord,
    decision: 'approved' | 'changes_requested'
  ) => {
    if (!user?.email) return;
    const comment = (approvalComments[dlv.id] || '').trim();
    if (decision === 'changes_requested' && comment.length < 5) {
      setError('Please add a brief comment describing the changes you would like.');
      return;
    }
    setSubmittingApprovalId(dlv.id);
    setError('');
    try {
      await submitDeliverableApproval({
        projectId: dlv.projectId,
        deliverableId: dlv.id,
        clientEmail: user.email,
        decision,
        comment,
      });
      setApprovalComments((prev) => ({ ...prev, [dlv.id]: '' }));
      showToast(
        decision === 'approved'
          ? 'Deliverable approved.'
          : 'Change request recorded and sent to EW Digital Labs.'
      );
      await loadPortalData(user);
    } catch {
      setError('Could not record your approval decision. Please try again.');
    } finally {
      setSubmittingApprovalId(null);
    }
  };

  const handleRequestReschedule = async (id: string) => {
    if (!user?.email) return;
    if (rescheduleNote.trim().length < 5) {
      setError('Please tell us your preferred alternative date/time.');
      return;
    }
    setSubmittingReschedule(true);
    setError('');
    try {
      await requestConsultationReschedule(id, rescheduleNote.trim());
      setRescheduleId(null);
      setRescheduleNote('');
      showToast('Reschedule request sent.');
      await loadPortalData(user);
    } catch {
      setError('Could not send reschedule request. Please try again.');
    } finally {
      setSubmittingReschedule(false);
    }
  };

  const handleMarkNotificationRead = async (id: string) => {
    try {
      await markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n))
      );
    } catch {
      // ignore non-fatal
    }
  };

  if (!authReady) {
    return (
      <main id="main-content" className="mx-auto flex min-h-[70vh] max-w-6xl items-center justify-center px-5 py-20">
        <Loader2 className="h-6 w-6 animate-spin text-[#9164FF]" aria-label="Loading portal" />
      </main>
    );
  }

  if (!user) {
    return (
      <main id="main-content" className="mx-auto max-w-md px-5 py-20 sm:py-28">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-[#A5AAB9] transition-colors hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Website
        </button>

        <div className="mt-8 rounded-2xl border border-white/[0.08] bg-[#171A27] p-8">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[#9164FF]/25 bg-[#9164FF]/10 text-[#9164FF]">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <h1 className="mt-5 font-display text-2xl font-semibold tracking-tight text-white">
            Client Portal
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#A5AAB9]">
            Sign in with the verified Google account associated with your EW Digital
            Labs project or consultation to track milestones, review proposals, share
            files, and approve deliverables.
          </p>

          {authError && (
            <p role="alert" className="mt-4 text-xs text-[#F56473]">
              {authError}
            </p>
          )}

          <button
            type="button"
            disabled={signingIn}
            onClick={() => void handleSignIn()}
            className="mt-6 flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#9164FF] px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-[#8152f5] disabled:opacity-65"
          >
            {signingIn ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Signing in...
              </>
            ) : (
              'Sign in with Google'
            )}
          </button>

          <p className="mt-5 border-t border-white/[0.08] pt-4 text-xs leading-relaxed text-[#A5AAB9]">
            New here?{' '}
            <button
              type="button"
              onClick={onRequestWebsite}
              className="cursor-pointer font-medium text-[#9164FF] hover:underline"
            >
              Request a website
            </button>{' '}
            or{' '}
            <button
              type="button"
              onClick={onBookConsultation}
              className="cursor-pointer font-medium text-[#4B91FF] hover:underline"
            >
              book a consultation
            </button>
            .
          </p>
        </div>
      </main>
    );
  }

  if (!user.emailVerified || !user.email) {
    return (
      <main id="main-content" className="mx-auto max-w-md px-5 py-20 sm:py-28">
        <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-8">
          <h1 className="font-display text-2xl font-semibold text-white">
            Email Verification Required
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#A5AAB9]">
            Please sign in with a verified email address to access private project records.
          </p>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/12 bg-[#1F2333] px-4 py-2.5 text-sm font-medium text-white hover:border-white/25"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </main>
    );
  }

  const projectMessages = activeProject
    ? messages.filter((m) => m.projectId === activeProject.id)
    : [];
  const projectFiles = activeProject
    ? files.filter((f) => f.projectId === activeProject.id)
    : files;
  const projectMilestones = activeProject
    ? milestones.filter((m) => m.projectId === activeProject.id)
    : [];

  return (
    <main id="main-content" className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 md:flex-row md:items-center md:justify-between">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#A5AAB9] transition-colors hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Website
          </button>
          <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-white">
            Client Portal
          </h1>
          <p className="mt-1 text-sm text-[#A5AAB9]">
            Signed in as <span className="text-white">{user.email}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadPortalData(user)}
            disabled={loading}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-[#171A27] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#1F2333] disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </button>
          <button
            type="button"
            onClick={onBookConsultation}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-[#171A27] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#1F2333]"
          >
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            Book Consultation
          </button>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-[#171A27] px-3.5 py-2 text-xs font-medium text-[#A5AAB9] transition-colors hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Horizontal nav tabs */}
      <nav
        aria-label="Client portal navigation"
        className="mt-6 flex gap-1.5 overflow-x-auto pb-2"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          const badge =
            item.id === 'notifications'
              ? unreadCount
              : item.id === 'proposals'
                ? pendingProposalsCount
                : item.id === 'files'
                  ? pendingDeliverablesCount
                  : 0;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                active
                  ? 'border-[#9164FF]/50 bg-[#1F2333] text-white'
                  : 'border-white/[0.08] bg-[#171A27] text-[#A5AAB9] hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {item.label}
              {badge > 0 && (
                <span className="ml-0.5 rounded-full bg-[#9164FF] px-1.5 py-0.5 text-[10px] font-semibold text-white tabular-nums">
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {error && (
        <div role="alert" className="mt-5 rounded-xl border border-[#F56473]/30 bg-[#F56473]/10 p-4 text-sm text-[#F56473]">
          {error}
        </div>
      )}
      {feedback && (
        <div role="status" className="mt-5 rounded-xl border border-[#46D291]/30 bg-[#46D291]/10 p-4 text-sm text-[#46D291]">
          {feedback}
        </div>
      )}

      {loading && projects.length === 0 && consultations.length === 0 ? (
        <div className="mt-8 flex items-center justify-center rounded-2xl border border-white/[0.08] bg-[#171A27] py-20">
          <Loader2 className="h-6 w-6 animate-spin text-[#9164FF]" aria-label="Loading records" />
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {/* OVERVIEW */}
          {tab === 'overview' && (
            <>
              <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-5">
                  <p className="text-xs text-[#A5AAB9]">Active Projects</p>
                  <p className="mt-2 font-display text-2xl font-semibold text-white tabular-nums">
                    {projects.filter((p) => p.status !== 'Completed').length}
                  </p>
                </div>
                <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-5">
                  <p className="text-xs text-[#A5AAB9]">Proposals Awaiting Review</p>
                  <p className="mt-2 font-display text-2xl font-semibold text-[#FFAF50] tabular-nums">
                    {pendingProposalsCount}
                  </p>
                </div>
                <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-5">
                  <p className="text-xs text-[#A5AAB9]">Consultations</p>
                  <p className="mt-2 font-display text-2xl font-semibold text-[#4B91FF] tabular-nums">
                    {consultations.length}
                  </p>
                </div>
                <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-5">
                  <p className="text-xs text-[#A5AAB9]">Unread Alerts</p>
                  <p className="mt-2 font-display text-2xl font-semibold text-[#9164FF] tabular-nums">
                    {unreadCount}
                  </p>
                </div>
              </div>

              {activeProject ? (
                <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-6 sm:p-8">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-medium text-[#9164FF]">
                        Current Stage: {activeProject.status}
                      </p>
                      <h2 className="mt-1 font-display text-2xl font-semibold text-white">
                        {activeProject.name}
                      </h2>
                      <p className="mt-2 max-w-2xl text-sm text-[#A5AAB9]">
                        {activeProject.description || 'Your project scope and updates are tracked here.'}
                      </p>
                    </div>
                    <span className="font-display text-xl font-semibold text-[#46D291] tabular-nums">
                      {getStageProgressPercent(activeProject.status)}%
                    </span>
                  </div>

                  <div className="mt-6 h-2.5 w-full overflow-hidden rounded-full bg-[#1F2333]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#9164FF] to-[#4B91FF] transition-all duration-300"
                      style={{ width: `${getStageProgressPercent(activeProject.status)}%` }}
                    />
                  </div>

                  <div className="mt-6 grid grid-cols-1 gap-4 border-t border-white/[0.08] pt-5 sm:grid-cols-3">
                    <div>
                      <p className="text-xs text-[#A5AAB9]">Next Milestone</p>
                      <p className="mt-1 text-sm font-medium text-white">
                        {activeProject.nextMilestone || 'To be confirmed'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-[#A5AAB9]">Target Delivery</p>
                      <p className="mt-1 text-sm font-medium text-white tabular-nums">
                        {activeProject.targetDate || 'Pending schedule'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-[#A5AAB9]">Preview Link</p>
                      {activeProject.previewUrl && isValidHttpsUrl(activeProject.previewUrl) ? (
                        <a
                          href={activeProject.previewUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-flex items-center gap-1 text-sm font-medium text-[#4B91FF] hover:underline"
                        >
                          Open Preview
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      ) : (
                        <p className="mt-1 text-sm text-[#A5AAB9]">Not shared yet</p>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-8 text-center sm:p-12">
                  <FolderKanban className="mx-auto h-8 w-8 text-[#9164FF]" aria-hidden="true" />
                  <h2 className="mt-4 font-display text-xl font-semibold text-white">
                    No active projects linked to {user.email} yet
                  </h2>
                  <p className="mx-auto mt-2 max-w-md text-sm text-[#A5AAB9]">
                    Once EW Digital Labs reviews your website request and opens your project,
                    you will see progress, milestones, proposals, and files right here.
                  </p>
                  <div className="mt-6 flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={onRequestWebsite}
                      className="cursor-pointer rounded-xl bg-[#9164FF] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#8152f5]"
                    >
                      Request a Website
                    </button>
                    <button
                      type="button"
                      onClick={onBookConsultation}
                      className="cursor-pointer rounded-xl border border-white/12 bg-[#1F2333] px-5 py-2.5 text-sm font-medium text-white hover:border-white/25"
                    >
                      Book a Consultation
                    </button>
                  </div>
                </div>
              )}

              {notifications.length > 0 && (
                <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-6">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-base font-semibold text-white">
                      Recent Updates
                    </h2>
                    <button
                      type="button"
                      onClick={() => setTab('notifications')}
                      className="cursor-pointer text-xs font-medium text-[#9164FF] hover:underline"
                    >
                      View all
                    </button>
                  </div>
                  <div className="mt-4 divide-y divide-white/[0.06]">
                    {notifications.slice(0, 4).map((n) => (
                      <div key={n.id} className="flex items-start justify-between gap-4 py-3">
                        <div>
                          <p className="text-sm font-medium text-white">
                            {!n.read && (
                              <span className="mr-2 inline-block h-2 w-2 rounded-full bg-[#9164FF]" />
                            )}
                            {n.title}
                          </p>
                          <p className="mt-0.5 text-xs text-[#A5AAB9]">{n.message}</p>
                        </div>
                        <span className="shrink-0 text-xs text-[#A5AAB9] tabular-nums">
                          {formatTimestamp(n.createdAt)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* MY PROJECTS */}
          {tab === 'projects' && (
            projects.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-12 text-center">
                <p className="font-display text-lg font-semibold text-white">No projects yet</p>
                <p className="mt-2 text-sm text-[#A5AAB9]">
                  Submit a website request or consultation so our studio can set up your project.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="space-y-3 lg:col-span-4">
                  {projects.map((prj) => (
                    <button
                      key={prj.id}
                      type="button"
                      onClick={() => setActiveProjectId(prj.id)}
                      className={`w-full cursor-pointer rounded-2xl border p-4 text-left transition-colors ${
                        activeProject?.id === prj.id
                          ? 'border-[#9164FF]/60 bg-[#1F2333]'
                          : 'border-white/[0.08] bg-[#171A27] hover:border-white/20'
                      }`}
                    >
                      <p className="text-xs font-medium text-[#9164FF]">{prj.status}</p>
                      <h3 className="mt-1 font-display text-base font-semibold text-white">
                        {prj.name}
                      </h3>
                      <p className="mt-1 text-xs text-[#A5AAB9] tabular-nums">
                        Progress: {getStageProgressPercent(prj.status)}%
                      </p>
                    </button>
                  ))}
                </div>

                {activeProject && (
                  <div className="space-y-6 lg:col-span-8">
                    <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-6 sm:p-8">
                      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.08] pb-5">
                        <div>
                          <p className="text-xs font-medium text-[#46D291]">
                            Stage {getStageIndex(activeProject.status) + 1} of {PROJECT_STAGES.length}
                          </p>
                          <h2 className="mt-1 font-display text-2xl font-semibold text-white">
                            {activeProject.name}
                          </h2>
                        </div>
                        {activeProject.previewUrl && isValidHttpsUrl(activeProject.previewUrl) && (
                          <a
                            href={activeProject.previewUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#4B91FF]/15 px-3.5 py-2 text-xs font-medium text-[#4B91FF] hover:bg-[#4B91FF]/25"
                          >
                            Live Preview
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                        )}
                      </div>

                      {activeProject.description && (
                        <div className="mt-5">
                          <h3 className="text-xs font-medium text-[#A5AAB9]">Overview</h3>
                          <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-white">
                            {activeProject.description}
                          </p>
                        </div>
                      )}

                      {activeProject.scope && (
                        <div className="mt-5">
                          <h3 className="text-xs font-medium text-[#A5AAB9]">Scope</h3>
                          <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-[#A5AAB9]">
                            {activeProject.scope}
                          </p>
                        </div>
                      )}

                      <div className="mt-6 grid grid-cols-1 gap-4 border-t border-white/[0.08] pt-5 sm:grid-cols-3">
                        <div>
                          <p className="text-xs text-[#A5AAB9]">Start Date</p>
                          <p className="mt-1 text-sm text-white tabular-nums">
                            {activeProject.startDate || 'TBD'}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-[#A5AAB9]">Target Date</p>
                          <p className="mt-1 text-sm text-white tabular-nums">
                            {activeProject.targetDate || 'TBD'}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-[#A5AAB9]">Next Milestone</p>
                          <p className="mt-1 text-sm text-white">
                            {activeProject.nextMilestone || 'TBD'}
                          </p>
                        </div>
                      </div>

                      {/* 13-stage timeline */}
                      <div className="mt-6 border-t border-white/[0.08] pt-5">
                        <h3 className="text-xs font-medium text-[#A5AAB9]">Workflow Progress</h3>
                        <ol className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                          {PROJECT_STAGES.map((stage, idx) => {
                            const currentIdx = getStageIndex(activeProject.status);
                            const done = idx < currentIdx;
                            const current = idx === currentIdx;
                            return (
                              <li
                                key={stage}
                                className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs ${
                                  current
                                    ? 'border-[#9164FF]/60 bg-[#9164FF]/15 text-white font-medium'
                                    : done
                                      ? 'border-[#46D291]/25 bg-[#46D291]/10 text-[#46D291]'
                                      : 'border-white/[0.06] bg-[#1F2333]/50 text-[#A5AAB9]'
                                }`}
                              >
                                {done ? (
                                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                ) : (
                                  <Clock className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden="true" />
                                )}
                                <span className="truncate">{stage}</span>
                              </li>
                            );
                          })}
                        </ol>
                      </div>
                    </div>

                    {/* Milestones */}
                    <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-6">
                      <h3 className="font-display text-base font-semibold text-white">
                        Milestones ({projectMilestones.length})
                      </h3>
                      {projectMilestones.length === 0 ? (
                        <p className="mt-2 text-sm text-[#A5AAB9]">
                          No milestones added yet.
                        </p>
                      ) : (
                        <ul className="mt-4 divide-y divide-white/[0.06]">
                          {projectMilestones.map((m) => (
                            <li key={m.id} className="flex items-start justify-between gap-4 py-3">
                              <div className="flex items-start gap-2.5">
                                <CheckCircle2
                                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                                    m.completed ? 'text-[#46D291]' : 'text-[#A5AAB9]/40'
                                  }`}
                                  aria-hidden="true"
                                />
                                <div>
                                  <p className={`text-sm font-medium ${m.completed ? 'text-[#46D291]' : 'text-white'}`}>
                                    {m.title}
                                  </p>
                                  {m.description && (
                                    <p className="mt-0.5 text-xs text-[#A5AAB9]">{m.description}</p>
                                  )}
                                </div>
                              </div>
                              {m.dueDate && (
                                <span className="shrink-0 text-xs text-[#A5AAB9] tabular-nums">
                                  Due {m.dueDate}
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )
          )}

          {/* PROPOSALS */}
          {tab === 'proposals' && (
            proposals.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-12 text-center">
                <p className="font-display text-lg font-semibold text-white">No proposals yet</p>
                <p className="mt-2 text-sm text-[#A5AAB9]">
                  Quotations and proposals shared by EW Digital Labs will appear here for review.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                {proposals.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-6 sm:p-8"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.08] pb-4">
                      <div>
                        <span className={`text-xs font-semibold uppercase tracking-wider ${PROPOSAL_STATUS_STYLE[p.status] || 'text-[#A5AAB9]'}`}>
                          {p.status.replace('_', ' ')}
                        </span>
                        <h2 className="mt-1 font-display text-xl font-semibold text-white">
                          {p.title}
                        </h2>
                        <p className="mt-1 text-xs text-[#A5AAB9] tabular-nums">
                          Valid until: {p.validUntil || 'Not specified'} · Timeline: {p.estimatedTimeline || 'TBD'}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-[#A5AAB9]">Estimated Investment</p>
                        <p className="font-display text-2xl font-semibold text-white tabular-nums">
                          {p.pricingAmount || 'See scope'}
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
                      <div>
                        <h3 className="text-xs font-medium text-[#A5AAB9]">Overview</h3>
                        <p className="mt-1 whitespace-pre-wrap text-sm text-white">{p.overview}</p>
                      </div>
                      <div>
                        <h3 className="text-xs font-medium text-[#A5AAB9]">Scope of Work</h3>
                        <p className="mt-1 whitespace-pre-wrap text-sm text-[#A5AAB9]">{p.scopeOfWork}</p>
                      </div>
                      <div>
                        <h3 className="text-xs font-medium text-[#A5AAB9]">Included Features</h3>
                        <p className="mt-1 whitespace-pre-wrap text-sm text-[#A5AAB9]">{p.includedFeatures || '—'}</p>
                      </div>
                      <div>
                        <h3 className="text-xs font-medium text-[#A5AAB9]">Deliverables</h3>
                        <p className="mt-1 whitespace-pre-wrap text-sm text-[#A5AAB9]">{p.deliverables || '—'}</p>
                      </div>
                      <div>
                        <h3 className="text-xs font-medium text-[#A5AAB9]">Payment Terms</h3>
                        <p className="mt-1 whitespace-pre-wrap text-sm text-[#A5AAB9]">{p.paymentTerms || '—'}</p>
                      </div>
                      <div>
                        <h3 className="text-xs font-medium text-[#A5AAB9]">Exclusions</h3>
                        <p className="mt-1 whitespace-pre-wrap text-sm text-[#A5AAB9]">{p.exclusions || '—'}</p>
                      </div>
                    </div>

                    {p.clientDecisionNote && (
                      <div className="mt-5 rounded-xl border border-white/[0.08] bg-[#1F2333] p-4 text-xs text-[#A5AAB9]">
                        <span className="font-medium text-white">Your note:</span> {p.clientDecisionNote}
                      </div>
                    )}

                    {p.status === 'sent' && (
                      <div className="mt-6 space-y-3 border-t border-white/[0.08] pt-5">
                        <label
                          htmlFor={`proposal-note-${p.id}`}
                          className="block text-xs font-medium text-[#A5AAB9]"
                        >
                          Optional note for EW Digital Labs
                        </label>
                        <textarea
                          id={`proposal-note-${p.id}`}
                          rows={2}
                          value={proposalNotes[p.id] || ''}
                          onChange={(e) =>
                            setProposalNotes((prev) => ({ ...prev, [p.id]: e.target.value }))
                          }
                          placeholder="Share questions, confirmation notes, or requested revisions..."
                          className="block w-full rounded-xl border border-white/10 bg-[#1F2333] px-3.5 py-2.5 text-sm text-white placeholder-[#A5AAB9]/50 focus:border-[#9164FF] focus:outline-none"
                        />
                        <div className="flex flex-wrap gap-3 pt-1">
                          <button
                            type="button"
                            disabled={submittingProposalId === p.id}
                            onClick={() => void handleProposalDecision(p, 'accepted')}
                            className="cursor-pointer rounded-xl bg-[#46D291] px-4 py-2.5 text-xs font-semibold text-[#0C0E17] hover:bg-[#38bd80] disabled:opacity-60"
                          >
                            Accept Proposal
                          </button>
                          <button
                            type="button"
                            disabled={submittingProposalId === p.id}
                            onClick={() => void handleProposalDecision(p, 'revision_requested')}
                            className="cursor-pointer rounded-xl border border-[#4B91FF]/40 bg-[#4B91FF]/15 px-4 py-2.5 text-xs font-medium text-[#4B91FF] hover:bg-[#4B91FF]/25 disabled:opacity-60"
                          >
                            Request Revision
                          </button>
                          <button
                            type="button"
                            disabled={submittingProposalId === p.id}
                            onClick={() => void handleProposalDecision(p, 'declined')}
                            className="cursor-pointer rounded-xl border border-white/10 px-4 py-2.5 text-xs font-medium text-[#F56473] hover:bg-[#F56473]/10 disabled:opacity-60"
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )
          )}

          {/* MESSAGES & SUPPORT */}
          {tab === 'messages' && (
            !activeProject ? (
              <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-12 text-center">
                <HelpCircle className="mx-auto h-7 w-7 text-[#9164FF]" aria-hidden="true" />
                <p className="mt-3 font-display text-lg font-semibold text-white">
                  Messaging unlocks once your project is created
                </p>
                <p className="mt-2 text-sm text-[#A5AAB9]">
                  Need to reach us before then? Book a consultation or submit the website request form.
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
                  <h2 className="font-display text-lg font-semibold text-white">
                    Project Messages &amp; Support
                  </h2>
                  {projects.length > 1 && (
                    <select
                      aria-label="Select project"
                      value={activeProject.id}
                      onChange={(e) => setActiveProjectId(e.target.value)}
                      className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-1.5 text-xs text-white"
                    >
                      {projects.map((p) => (
                        <option key={p.id} value={p.id} className="bg-[#171A27]">
                          {p.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="mt-5 max-h-[380px] space-y-3 overflow-y-auto pr-1">
                  {projectMessages.length === 0 ? (
                    <p className="py-8 text-center text-sm text-[#A5AAB9]">
                      No messages yet. Start a conversation or send a support request below.
                    </p>
                  ) : (
                    projectMessages.map((m) => (
                      <div
                        key={m.id}
                        className={`rounded-xl border p-4 ${
                          m.senderRole === 'client'
                            ? 'ml-auto max-w-xl border-[#9164FF]/30 bg-[#9164FF]/10'
                            : 'mr-auto max-w-xl border-white/[0.08] bg-[#1F2333]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3 text-xs">
                          <span className="font-medium text-white">
                            {m.senderName}{' '}
                            <span className="text-[#A5AAB9]">({m.category})</span>
                          </span>
                          <span className="text-[#A5AAB9] tabular-nums">
                            {formatTimestampFull(m.createdAt)}
                          </span>
                        </div>
                        <p className="mt-2 whitespace-pre-wrap text-sm text-white/95">{m.body}</p>
                      </div>
                    ))
                  )}
                </div>

                <form onSubmit={(e) => void handleSendMessage(e)} className="mt-6 space-y-3 border-t border-white/[0.08] pt-5">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setMsgCategory('message')}
                      className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium ${
                        msgCategory === 'message'
                          ? 'bg-[#1F2333] text-white'
                          : 'text-[#A5AAB9] hover:text-white'
                      }`}
                    >
                      Project Message
                    </button>
                    <button
                      type="button"
                      onClick={() => setMsgCategory('support')}
                      className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium ${
                        msgCategory === 'support'
                          ? 'bg-[#4B91FF]/20 text-[#4B91FF]'
                          : 'text-[#A5AAB9] hover:text-white'
                      }`}
                    >
                      Support Request
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    value={msgBody}
                    onChange={(e) => setMsgBody(e.target.value)}
                    placeholder={
                      msgCategory === 'support'
                        ? 'Describe the issue, question, or change request...'
                        : 'Write a message to EW Digital Labs...'
                    }
                    className="block w-full rounded-xl border border-white/10 bg-[#1F2333] px-3.5 py-2.5 text-sm text-white placeholder-[#A5AAB9]/50 focus:border-[#9164FF] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sendingMsg || msgBody.trim().length < 2}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#9164FF] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#8152f5] disabled:opacity-60"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    {sendingMsg ? 'Sending...' : 'Send'}
                  </button>
                </form>
              </div>
            )
          )}

          {/* FILES & DESIGN PREVIEWS */}
          {tab === 'files' && (
            <div className="space-y-6">
              {/* Deliverables for Review */}
              <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-6 sm:p-8">
                <h2 className="font-display text-lg font-semibold text-white">
                  Design Previews &amp; Deliverables ({deliverables.length})
                </h2>
                {deliverables.length === 0 ? (
                  <p className="mt-2 text-sm text-[#A5AAB9]">
                    No deliverables have been posted for review yet.
                  </p>
                ) : (
                  <div className="mt-5 space-y-4">
                    {deliverables.map((d) => {
                      const dlvHistory = approvals.filter((a) => a.deliverableId === d.id);
                      return (
                        <div
                          key={d.id}
                          className="rounded-xl border border-white/[0.08] bg-[#1F2333]/60 p-5"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <p className="text-xs font-medium text-[#3CCDDC]">
                                {d.version} · {d.status.replace('_', ' ')}
                              </p>
                              <h3 className="mt-1 font-display text-base font-semibold text-white">
                                {d.title}
                              </h3>
                              <p className="mt-1 text-sm text-[#A5AAB9]">{d.description}</p>
                            </div>
                            {d.previewUrl && isValidHttpsUrl(d.previewUrl) && (
                              <a
                                href={d.previewUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[#4B91FF]/15 px-3 py-1.5 text-xs font-medium text-[#4B91FF] hover:bg-[#4B91FF]/25"
                              >
                                View Preview
                                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                              </a>
                            )}
                          </div>

                          {d.status === 'ready_for_review' && (
                            <div className="mt-4 space-y-3 border-t border-white/[0.08] pt-4">
                              <textarea
                                rows={2}
                                value={approvalComments[d.id] || ''}
                                onChange={(e) =>
                                  setApprovalComments((prev) => ({
                                    ...prev,
                                    [d.id]: e.target.value,
                                  }))
                                }
                                placeholder="Add feedback or approval note..."
                                className="block w-full rounded-xl border border-white/10 bg-[#171A27] px-3 py-2 text-sm text-white placeholder-[#A5AAB9]/50 focus:border-[#9164FF] focus:outline-none"
                              />
                              <div className="flex flex-wrap gap-2.5">
                                <button
                                  type="button"
                                  disabled={submittingApprovalId === d.id}
                                  onClick={() => void handleDeliverableApproval(d, 'approved')}
                                  className="cursor-pointer rounded-xl bg-[#46D291] px-4 py-2 text-xs font-semibold text-[#0C0E17] hover:bg-[#38bd80] disabled:opacity-60"
                                >
                                  Approve Deliverable
                                </button>
                                <button
                                  type="button"
                                  disabled={submittingApprovalId === d.id}
                                  onClick={() =>
                                    void handleDeliverableApproval(d, 'changes_requested')
                                  }
                                  className="cursor-pointer rounded-xl border border-[#FFAF50]/40 bg-[#FFAF50]/15 px-4 py-2 text-xs font-medium text-[#FFAF50] hover:bg-[#FFAF50]/25 disabled:opacity-60"
                                >
                                  Request Changes
                                </button>
                              </div>
                            </div>
                          )}

                          {dlvHistory.length > 0 && (
                            <div className="mt-4 border-t border-white/[0.06] pt-3">
                              <p className="text-xs font-medium text-[#A5AAB9]">Approval History</p>
                              <ul className="mt-2 space-y-1.5">
                                {dlvHistory.map((h) => (
                                  <li key={h.id} className="text-xs text-[#A5AAB9]">
                                    <span className={h.decision === 'approved' ? 'text-[#46D291]' : 'text-[#FFAF50]'}>
                                      {h.decision.replace('_', ' ')}
                                    </span>{' '}
                                    · {formatTimestampFull(h.createdAt)}
                                    {h.comment ? ` — “${h.comment}”` : ''}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Project Files (HTTPS links) */}
              <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-6 sm:p-8">
                <h2 className="font-display text-lg font-semibold text-white">
                  Shared Project Files ({projectFiles.length})
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#A5AAB9]">
                  To keep projects fast and secure without unconfigured binary storage,
                  share HTTPS links from Google Drive, Dropbox, OneDrive, or Figma. Never
                  share passwords or secret keys in file notes.
                </p>

                {projectFiles.length === 0 ? (
                  <p className="mt-5 text-sm text-[#A5AAB9]">No shared files yet.</p>
                ) : (
                  <div className="mt-5 divide-y divide-white/[0.06]">
                    {projectFiles.map((f) => (
                      <div key={f.id} className="flex flex-wrap items-center justify-between gap-4 py-3.5">
                        <div>
                          <p className="text-sm font-medium text-white">
                            {f.fileName}{' '}
                            <span className="ml-1 text-xs text-[#A5AAB9]">
                              ({f.category} · {f.version})
                            </span>
                          </p>
                          {f.notes && <p className="mt-0.5 text-xs text-[#A5AAB9]">{f.notes}</p>}
                        </div>
                        {isValidHttpsUrl(f.fileUrl) ? (
                          <a
                            href={f.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4B91FF] hover:underline"
                          >
                            <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Open Link
                          </a>
                        ) : (
                          <span className="text-xs text-[#A5AAB9]">Invalid link</span>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {activeProject && (
                  <form onSubmit={(e) => void handleAddFileLink(e)} className="mt-6 grid grid-cols-1 gap-3 border-t border-white/[0.08] pt-5 sm:grid-cols-2">
                    <input
                      type="text"
                      value={fileName}
                      onChange={(e) => setFileName(e.target.value)}
                      placeholder="File name (e.g., Company Logo Pack)"
                      className="rounded-xl border border-white/10 bg-[#1F2333] px-3.5 py-2.5 text-sm text-white placeholder-[#A5AAB9]/50 focus:border-[#9164FF] focus:outline-none"
                    />
                    <select
                      value={fileCategory}
                      onChange={(e) => setFileCategory(e.target.value as FileCategory)}
                      className="rounded-xl border border-white/10 bg-[#1F2333] px-3.5 py-2.5 text-sm text-white focus:border-[#9164FF] focus:outline-none"
                    >
                      <option value="logo" className="bg-[#171A27]">Logo</option>
                      <option value="brand" className="bg-[#171A27]">Brand Assets</option>
                      <option value="content" className="bg-[#171A27]">Content / Copy</option>
                      <option value="reference" className="bg-[#171A27]">Reference</option>
                      <option value="document" className="bg-[#171A27]">Document</option>
                    </select>
                    <input
                      type="url"
                      value={fileUrl}
                      onChange={(e) => setFileUrl(e.target.value)}
                      placeholder="https://drive.google.com/..."
                      className="rounded-xl border border-white/10 bg-[#1F2333] px-3.5 py-2.5 text-sm text-white placeholder-[#A5AAB9]/50 focus:border-[#9164FF] focus:outline-none sm:col-span-2"
                    />
                    <input
                      type="text"
                      value={fileNotes}
                      onChange={(e) => setFileNotes(e.target.value)}
                      placeholder="Optional notes"
                      className="rounded-xl border border-white/10 bg-[#1F2333] px-3.5 py-2.5 text-sm text-white placeholder-[#A5AAB9]/50 focus:border-[#9164FF] focus:outline-none sm:col-span-2"
                    />
                    <div>
                      <button
                        type="submit"
                        disabled={addingFile}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#9164FF] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#8152f5] disabled:opacity-60"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        {addingFile ? 'Adding...' : 'Share File Link'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          )}

          {/* CONSULTATIONS */}
          {tab === 'consultations' && (
            <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
                <h2 className="font-display text-lg font-semibold text-white">
                  My Consultations ({consultations.length})
                </h2>
                <button
                  type="button"
                  onClick={onBookConsultation}
                  className="cursor-pointer rounded-xl bg-[#9164FF] px-4 py-2 text-xs font-medium text-white hover:bg-[#8152f5]"
                >
                  Request New Consultation
                </button>
              </div>
              {consultations.length === 0 ? (
                <p className="mt-6 text-sm text-[#A5AAB9]">
                  You have no consultation requests yet.
                </p>
              ) : (
                <div className="mt-5 space-y-4">
                  {consultations.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-xl border border-white/[0.08] bg-[#1F2333]/60 p-5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-medium text-[#A5AAB9]">
                            {c.refCode} ·{' '}
                            <span className={CONSULTATION_STATUS_STYLE[c.status] || 'text-[#A5AAB9]'}>
                              {c.status.replace('_', ' ')}
                            </span>
                          </p>
                          <h3 className="mt-1 font-display text-base font-semibold text-white tabular-nums">
                            {c.preferredDate} at {c.preferredTime} ({c.timezone})
                          </h3>
                          <p className="mt-1 text-xs text-[#A5AAB9]">
                            Format: {c.format === 'online' ? 'Online meeting' : 'Phone call'}
                          </p>
                        </div>
                        {['requested', 'confirmed', 'rescheduled'].includes(c.status) && (
                          <button
                            type="button"
                            onClick={() => {
                              setRescheduleId(rescheduleId === c.id ? null : c.id);
                              setRescheduleNote('');
                            }}
                            className="cursor-pointer rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-[#171A27]"
                          >
                            Request Reschedule
                          </button>
                        )}
                      </div>

                      <p className="mt-3 text-sm text-[#A5AAB9]">{c.topic}</p>

                      {c.proposedDate && (
                        <p className="mt-2 text-xs text-[#4B91FF]">
                          Studio proposed alternative: {c.proposedDate} {c.proposedTime}
                        </p>
                      )}
                      {c.meetingDetails && (
                        <div className="mt-3 rounded-lg border border-[#46D291]/25 bg-[#46D291]/10 p-3 text-xs text-[#46D291]">
                          Meeting details: {c.meetingDetails}
                        </div>
                      )}

                      {rescheduleId === c.id && (
                        <div className="mt-4 space-y-2 border-t border-white/[0.08] pt-4">
                          <textarea
                            rows={2}
                            value={rescheduleNote}
                            onChange={(e) => setRescheduleNote(e.target.value)}
                            placeholder="Enter preferred new date/time and brief note..."
                            className="block w-full rounded-xl border border-white/10 bg-[#171A27] px-3 py-2 text-sm text-white placeholder-[#A5AAB9]/50 focus:border-[#9164FF] focus:outline-none"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={submittingReschedule}
                              onClick={() => void handleRequestReschedule(c.id)}
                              className="cursor-pointer rounded-xl bg-[#9164FF] px-4 py-2 text-xs font-medium text-white hover:bg-[#8152f5] disabled:opacity-60"
                            >
                              Send Request
                            </button>
                            <button
                              type="button"
                              onClick={() => setRescheduleId(null)}
                              className="cursor-pointer px-3 py-2 text-xs text-[#A5AAB9] hover:text-white"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* NOTIFICATIONS */}
          {tab === 'notifications' && (
            <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-6 sm:p-8">
              <h2 className="font-display text-lg font-semibold text-white">
                Notifications ({notifications.length})
              </h2>
              {notifications.length === 0 ? (
                <p className="mt-4 text-sm text-[#A5AAB9]">You are all caught up.</p>
              ) : (
                <div className="mt-4 divide-y divide-white/[0.06]">
                  {notifications.map((n) => (
                    <div key={n.id} className="flex flex-wrap items-start justify-between gap-4 py-4">
                      <div>
                        <p className="text-sm font-medium text-white">
                          {!n.read && (
                            <span className="mr-2 inline-block h-2 w-2 rounded-full bg-[#9164FF]" />
                          )}
                          {n.title}
                        </p>
                        <p className="mt-1 text-xs text-[#A5AAB9]">{n.message}</p>
                        <p className="mt-1 text-[11px] text-[#A5AAB9]/75 tabular-nums">
                          {formatTimestampFull(n.createdAt)}
                        </p>
                      </div>
                      {!n.read && (
                        <button
                          type="button"
                          onClick={() => void handleMarkNotificationRead(n.id)}
                          className="cursor-pointer rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-[#A5AAB9] hover:text-white"
                        >
                          Mark read
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </main>
  );
}
