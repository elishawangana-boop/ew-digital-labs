import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  ArrowLeft,
  Download,
  Inbox,
  Loader2,
  LogOut,
  Mail,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  Users,
} from 'lucide-react';
import { ADMIN_EMAIL, auth, googleProvider } from '../lib/firebase';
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

interface AdminInboxPageProps {
  onBack: () => void;
}

type AdminTab = 'inquiries' | 'waitlist';

const INQUIRY_STATUS_LABELS: Record<InquiryStatus, string> = {
  new: 'New',
  reviewed: 'Reviewed',
  replied: 'Replied',
  archived: 'Archived',
};

const INQUIRY_STATUS_COLORS: Record<InquiryStatus, string> = {
  new: 'text-[#9164FF]',
  reviewed: 'text-[#4B91FF]',
  replied: 'text-[#46D291]',
  archived: 'text-[#A5AAB9]',
};

const WAITLIST_STATUS_LABELS: Record<WaitlistStatus, string> = {
  active: 'Active',
  notified: 'Notified',
  archived: 'Archived',
};

const WAITLIST_STATUS_COLORS: Record<WaitlistStatus, string> = {
  active: 'text-[#46D291]',
  notified: 'text-[#4B91FF]',
  archived: 'text-[#A5AAB9]',
};

function formatDate(timestamp: { toDate?: () => Date } | null): string {
  if (!timestamp || typeof timestamp.toDate !== 'function') return 'Just now';
  try {
    return timestamp.toDate().toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

export function AdminInboxPage({ onBack }: AdminInboxPageProps) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string>('');
  const [signingIn, setSigningIn] = useState(false);

  const [tab, setTab] = useState<AdminTab>('inquiries');
  const [inquiries, setInquiries] = useState<InquiryRecord[]>([]);
  const [waitlist, setWaitlist] = useState<WaitlistRecord[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState('');

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | InquiryStatus>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draftStatus, setDraftStatus] = useState<InquiryStatus>('new');
  const [draftNotes, setDraftNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const isAuthorizedAdmin = Boolean(
    user &&
      user.emailVerified &&
      user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );

  const loadInboxData = useCallback(async () => {
    if (!isAuthorizedAdmin) return;
    setLoadingData(true);
    setDataError('');
    try {
      const [inqRows, wlRows] = await Promise.all([
        fetchInquiries(100),
        fetchWaitlistSignups(100),
      ]);
      setInquiries(inqRows);
      setWaitlist(wlRows);
    } catch {
      setDataError(
        'Unable to load studio inbox records. Confirm you are signed in with the verified admin account and try again.'
      );
    } finally {
      setLoadingData(false);
    }
  }, [isAuthorizedAdmin]);

  useEffect(() => {
    if (authReady && isAuthorizedAdmin) {
      void loadInboxData();
    }
  }, [authReady, isAuthorizedAdmin, loadInboxData]);

  const selectedInquiry = useMemo(
    () => inquiries.find((item) => item.id === selectedId) || null,
    [inquiries, selectedId]
  );

  useEffect(() => {
    if (selectedInquiry) {
      setDraftStatus(selectedInquiry.status);
      setDraftNotes(selectedInquiry.notes);
      setSaveFeedback('');
      setConfirmDeleteId(null);
    }
  }, [selectedInquiry]);

  const filteredInquiries = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return inquiries.filter((item) => {
      const matchesStatus = statusFilter === 'all' || item.status === statusFilter;
      const matchesQuery =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q) ||
        item.projectType.toLowerCase().includes(q) ||
        item.message.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [inquiries, searchTerm, statusFilter]);

  const filteredWaitlist = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return waitlist.filter(
      (item) =>
        !q ||
        item.email.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q)
    );
  }, [waitlist, searchTerm]);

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
    setInquiries([]);
    setWaitlist([]);
    setSelectedId(null);
  };

  const handleSaveInquiry = async () => {
    if (!selectedInquiry) return;
    setSaving(true);
    setSaveFeedback('');
    try {
      await updateInquiryRecord(selectedInquiry.id, {
        status: draftStatus,
        notes: draftNotes,
      });
      setInquiries((prev) =>
        prev.map((row) =>
          row.id === selectedInquiry.id
            ? { ...row, status: draftStatus, notes: draftNotes }
            : row
        )
      );
      setSaveFeedback('Changes saved.');
    } catch {
      setSaveFeedback('Could not save changes. Please retry.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteInquiry = async (id: string) => {
    try {
      await deleteInquiryRecord(id);
      setInquiries((prev) => prev.filter((row) => row.id !== id));
      if (selectedId === id) setSelectedId(null);
      setConfirmDeleteId(null);
    } catch {
      setDataError('Could not delete inquiry. Please retry.');
    }
  };

  const handleWaitlistStatusChange = async (id: string, status: WaitlistStatus) => {
    try {
      await updateWaitlistStatus(id, status);
      setWaitlist((prev) =>
        prev.map((row) => (row.id === id ? { ...row, status } : row))
      );
    } catch {
      setDataError('Could not update waitlist status.');
    }
  };

  const handleDeleteWaitlist = async (id: string) => {
    try {
      await deleteWaitlistRecord(id);
      setWaitlist((prev) => prev.filter((row) => row.id !== id));
      setConfirmDeleteId(null);
    } catch {
      setDataError('Could not delete waitlist entry.');
    }
  };

  const handleExportCsv = () => {
    if (tab === 'inquiries') {
      const headers = ['Date', 'Name', 'Email', 'Project Type', 'Status', 'Source', 'Message', 'Notes'];
      const rows = filteredInquiries.map((item) => [
        formatDate(item.createdAt),
        item.name,
        item.email,
        item.projectType,
        INQUIRY_STATUS_LABELS[item.status],
        item.source,
        item.message,
        item.notes,
      ]);
      const csv = [headers, ...rows]
        .map((row) => row.map((cell) => escapeCsvCell(String(cell))).join(','))
        .join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'ew-digital-labs-inquiries.csv';
      link.click();
      URL.revokeObjectURL(url);
      return;
    }

    const headers = ['Date', 'Email', 'Name', 'Product', 'Status'];
    const rows = filteredWaitlist.map((item) => [
      formatDate(item.createdAt),
      item.email,
      item.name,
      item.productId,
      WAITLIST_STATUS_LABELS[item.status],
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((cell) => escapeCsvCell(String(cell))).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ew-digital-labs-waitlist.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!authReady) {
    return (
      <main className="mx-auto flex min-h-[70vh] max-w-6xl items-center justify-center px-5 py-20">
        <Loader2 className="h-6 w-6 animate-spin text-[#9164FF]" aria-label="Loading authentication" />
      </main>
    );
  }

  if (!user) {
    return (
      <main className="mx-auto max-w-md px-5 py-20 sm:py-28">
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
            <Inbox className="h-5 w-5" aria-hidden="true" />
          </span>
          <h1 className="mt-5 font-display text-2xl font-semibold tracking-tight text-white">
            Studio Inbox
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#A5AAB9]">
            Sign in with the verified EW Digital Labs administrator account to
            view incoming inquiries and Digital Control waitlist signups.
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
        </div>
      </main>
    );
  }

  if (!isAuthorizedAdmin) {
    return (
      <main className="mx-auto max-w-md px-5 py-20 sm:py-28">
        <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-8">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[#F56473]/25 bg-[#F56473]/10 text-[#F56473]">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </span>
          <h1 className="mt-5 font-display text-2xl font-semibold text-white">
            Access Restricted
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#A5AAB9]">
            Signed in as <span className="text-white">{user.email}</span>. Only
            the verified EW Digital Labs administrator account may access the
            Studio Inbox.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/12 bg-[#1F2333] px-4 py-2.5 text-sm font-medium text-white hover:border-white/25"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign Out
            </button>
            <button
              type="button"
              onClick={onBack}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-[#A5AAB9] hover:text-white"
            >
              Return Home
            </button>
          </div>
        </div>
      </main>
    );
  }

  const newInquiryCount = inquiries.filter((i) => i.status === 'new').length;

  return (
    <main className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
      {/* Top toolbar */}
      <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-8 md:flex-row md:items-center md:justify-between">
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
            Studio Inbox
          </h1>
          <p className="mt-1 text-sm text-[#A5AAB9] tabular-nums">
            {newInquiryCount} new inquiries · {inquiries.length} total inquiries ·{' '}
            {waitlist.length} waitlist signups
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void loadInboxData()}
            disabled={loadingData}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-[#171A27] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#1F2333] disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-[#171A27] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#1F2333]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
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

      {/* Tabs + Search */}
      <div className="mt-7 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div
          role="tablist"
          aria-label="Inbox sections"
          className="inline-flex w-fit items-center gap-1 rounded-xl border border-white/[0.08] bg-[#171A27] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'inquiries'}
            onClick={() => setTab('inquiries')}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors ${
              tab === 'inquiries'
                ? 'bg-[#1F2333] text-white'
                : 'text-[#A5AAB9] hover:text-white'
            }`}
          >
            <Inbox className="h-3.5 w-3.5" aria-hidden="true" />
            Inquiries ({inquiries.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'waitlist'}
            onClick={() => setTab('waitlist')}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors ${
              tab === 'waitlist'
                ? 'bg-[#1F2333] text-white'
                : 'text-[#A5AAB9] hover:text-white'
            }`}
          >
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            Waitlist ({waitlist.length})
          </button>
        </div>

        <div className="relative w-full md:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A5AAB9]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by name or email..."
            aria-label="Search records"
            className="block w-full rounded-xl border border-white/10 bg-[#171A27] py-2.5 pl-10 pr-4 text-sm text-white placeholder-[#A5AAB9]/60 focus:border-[#9164FF] focus:outline-none"
          />
        </div>
      </div>

      {dataError && (
        <div
          role="alert"
          className="mt-6 rounded-xl border border-[#F56473]/30 bg-[#F56473]/10 p-4 text-sm text-[#F56473]"
        >
          {dataError}
        </div>
      )}

      {/* Inquiries View */}
      {tab === 'inquiries' && (
        <div className="mt-6">
          <div className="mb-5 flex flex-wrap items-center gap-2">
            {(['all', 'new', 'reviewed', 'replied', 'archived'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  statusFilter === st
                    ? 'bg-[#1F2333] text-white'
                    : 'text-[#A5AAB9] hover:text-white'
                }`}
              >
                {st === 'all' ? 'All' : INQUIRY_STATUS_LABELS[st]}
              </button>
            ))}
          </div>

          {loadingData && inquiries.length === 0 ? (
            <div className="flex items-center justify-center rounded-2xl border border-white/[0.08] bg-[#171A27] py-20">
              <Loader2 className="h-5 w-5 animate-spin text-[#9164FF]" aria-label="Loading inquiries" />
            </div>
          ) : filteredInquiries.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] px-6 py-16 text-center">
              <p className="font-display text-base font-semibold text-white">
                No inquiries match this view.
              </p>
              <p className="mt-2 text-sm text-[#A5AAB9]">
                New submissions from the contact form and product drawer will
                appear here automatically.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-5">
                {filteredInquiries.map((item) => {
                  const isActive = selectedId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className={`w-full cursor-pointer rounded-2xl border p-5 text-left transition-colors ${
                        isActive
                          ? 'border-[#9164FF]/60 bg-[#1F2333]'
                          : 'border-white/[0.08] bg-[#171A27] hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className={`font-medium ${INQUIRY_STATUS_COLORS[item.status]}`}>
                          {INQUIRY_STATUS_LABELS[item.status]}
                        </span>
                        <span className="text-[#A5AAB9] tabular-nums">
                          {formatDate(item.createdAt)}
                        </span>
                      </div>
                      <h2 className="mt-2 font-display text-base font-semibold text-white truncate">
                        {item.name}
                      </h2>
                      <p className="mt-0.5 text-xs text-[#A5AAB9] truncate">
                        {item.projectType} · {item.email}
                      </p>
                      <p className="mt-2 line-clamp-2 text-sm text-[#A5AAB9]/90">
                        {item.message}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="lg:col-span-7">
                {selectedInquiry ? (
                  <div className="sticky top-24 rounded-2xl border border-white/[0.08] bg-[#171A27] p-6 sm:p-8">
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.08] pb-5">
                      <div>
                        <p className="text-xs text-[#A5AAB9]">
                          {selectedInquiry.projectType} ·{' '}
                          {selectedInquiry.source === 'product_drawer'
                            ? 'Product Drawer'
                            : 'Contact Form'}
                        </p>
                        <h2 className="mt-1 font-display text-2xl font-semibold text-white">
                          {selectedInquiry.name}
                        </h2>
                        <a
                          href={`mailto:${selectedInquiry.email}?subject=${encodeURIComponent(
                            `Re: ${selectedInquiry.projectType} — EW Digital Labs`
                          )}`}
                          className="mt-1.5 inline-flex items-center gap-1.5 text-sm text-[#9164FF] hover:underline"
                        >
                          <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                          {selectedInquiry.email}
                        </a>
                      </div>

                      <p className="text-xs text-[#A5AAB9] tabular-nums">
                        {formatDate(selectedInquiry.createdAt)}
                      </p>
                    </div>

                    <div className="mt-6">
                      <h3 className="text-xs font-medium text-[#A5AAB9]">Message</h3>
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-white">
                        {selectedInquiry.message}
                      </p>
                    </div>

                    <div className="mt-7 grid grid-cols-1 gap-5 border-t border-white/[0.08] pt-6">
                      <div>
                        <label
                          htmlFor="inquiry-status-select"
                          className="block text-xs font-medium text-[#A5AAB9]"
                        >
                          Status
                        </label>
                        <select
                          id="inquiry-status-select"
                          value={draftStatus}
                          onChange={(e) => setDraftStatus(e.target.value as InquiryStatus)}
                          className="mt-2 block w-full max-w-xs cursor-pointer rounded-xl border border-white/10 bg-[#1F2333] px-3.5 py-2.5 text-sm text-white focus:border-[#9164FF] focus:outline-none"
                        >
                          {(Object.keys(INQUIRY_STATUS_LABELS) as InquiryStatus[]).map((st) => (
                            <option key={st} value={st} className="bg-[#171A27] text-white">
                              {INQUIRY_STATUS_LABELS[st]}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="inquiry-internal-notes"
                          className="block text-xs font-medium text-[#A5AAB9]"
                        >
                          Internal Notes
                        </label>
                        <textarea
                          id="inquiry-internal-notes"
                          rows={3}
                          value={draftNotes}
                          onChange={(e) => setDraftNotes(e.target.value)}
                          placeholder="Add private follow-up notes..."
                          className="mt-2 block w-full rounded-xl border border-white/10 bg-[#1F2333] px-3.5 py-2.5 text-sm text-white placeholder-[#A5AAB9]/50 focus:border-[#9164FF] focus:outline-none"
                        />
                      </div>

                      {saveFeedback && (
                        <p role="status" className="text-xs text-[#46D291]">
                          {saveFeedback}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleSaveInquiry()}
                          className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#9164FF] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#8152f5] disabled:opacity-60"
                        >
                          {saving ? 'Saving...' : 'Save Updates'}
                        </button>

                        {confirmDeleteId === selectedInquiry.id ? (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleDeleteInquiry(selectedInquiry.id)}
                              className="cursor-pointer rounded-xl bg-[#F56473] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#e15060]"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="cursor-pointer rounded-xl px-3 py-2 text-xs text-[#A5AAB9] hover:text-white"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(selectedInquiry.id)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-[#A5AAB9] transition-colors hover:text-[#F56473]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex h-full min-h-[240px] items-center justify-center rounded-2xl border border-white/[0.08] bg-[#171A27] p-8 text-center">
                    <p className="text-sm text-[#A5AAB9]">
                      Select an inquiry from the list to view full details and
                      manage its status.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Waitlist View */}
      {tab === 'waitlist' && (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-white/[0.08] bg-[#171A27]">
          {filteredWaitlist.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="font-display text-base font-semibold text-white">
                No waitlist signups yet.
              </p>
              <p className="mt-2 text-sm text-[#A5AAB9]">
                Visitors who request early access to Digital Control will appear
                here.
              </p>
            </div>
          ) : (
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-white/[0.08] text-xs font-medium text-[#A5AAB9]">
                <tr>
                  <th className="px-6 py-4">Email</th>
                  <th className="px-6 py-4">Name</th>
                  <th className="px-6 py-4">Date</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filteredWaitlist.map((entry) => (
                  <tr key={entry.id} className="hover:bg-[#1F2333]/50">
                    <td className="px-6 py-4 font-medium text-white">{entry.email}</td>
                    <td className="px-6 py-4 text-[#A5AAB9]">{entry.name || '—'}</td>
                    <td className="px-6 py-4 text-xs text-[#A5AAB9] tabular-nums">
                      {formatDate(entry.createdAt)}
                    </td>
                    <td className="px-6 py-4">
                      <select
                        aria-label={`Status for ${entry.email}`}
                        value={entry.status}
                        onChange={(e) =>
                          void handleWaitlistStatusChange(
                            entry.id,
                            e.target.value as WaitlistStatus
                          )
                        }
                        className={`cursor-pointer rounded-lg border border-white/10 bg-[#1F2333] px-2.5 py-1.5 text-xs font-medium ${WAITLIST_STATUS_COLORS[entry.status]}`}
                      >
                        {(Object.keys(WAITLIST_STATUS_LABELS) as WaitlistStatus[]).map((st) => (
                          <option key={st} value={st} className="bg-[#171A27] text-white">
                            {WAITLIST_STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-6 py-4 text-right">
                      {confirmDeleteId === entry.id ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleDeleteWaitlist(entry.id)}
                            className="cursor-pointer rounded-lg bg-[#F56473] px-2.5 py-1 text-xs font-medium text-white"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="cursor-pointer text-xs text-[#A5AAB9] hover:text-white"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(entry.id)}
                          aria-label={`Delete ${entry.email}`}
                          className="inline-flex cursor-pointer items-center justify-center rounded-lg p-1.5 text-[#A5AAB9] hover:text-[#F56473]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </main>
  );
}
