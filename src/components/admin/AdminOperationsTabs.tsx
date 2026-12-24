import { useMemo, useState } from 'react';
import {
  ArrowRightCircle,
  Calendar,
  List,
  Plus,
  Search,
} from 'lucide-react';
import {
  createProject,
  updateConsultationAdmin,
  updateWebsiteRequest,
  upsertClientRecord,
} from '../../lib/platformApi';
import {
  formatTimestampFull,
  isValidHttpsUrl,
  type ClientRecord,
  type ConsultationRecord,
  type ConsultationStatus,
  type ProjectRecord,
  type WebsiteRequestRecord,
  type WebsiteRequestStatus,
} from '../../lib/platformTypes';
import {
  CONSULTATION_STATUS_COLORS,
  CONSULTATION_STATUS_LABELS,
  REQUEST_STATUS_COLORS,
  REQUEST_STATUS_LABELS,
} from './AdminShared';

export function RequestsTab({
  requests,
  actorEmail,
  onRefresh,
  onFeedback,
  onError,
}: {
  requests: WebsiteRequestRecord[];
  actorEmail: string;
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | WebsiteRequestStatus>('all');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [selectedId, setSelectedId] = useState<string | null>(requests[0]?.id || null);
  const [notesDraft, setNotesDraft] = useState(requests[0]?.internalNotes || '');
  const [statusDraft, setStatusDraft] = useState<WebsiteRequestStatus>(requests[0]?.status || 'new');
  const [saving, setSaving] = useState(false);

  const selected = useMemo(
    () => requests.find((r) => r.id === selectedId) || null,
    [requests, selectedId]
  );

  const selectRequest = (req: WebsiteRequestRecord) => {
    setSelectedId(req.id);
    setStatusDraft(req.status);
    setNotesDraft(req.internalNotes || '');
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests
      .filter((r) => {
        const matchStatus = statusFilter === 'all' || r.status === statusFilter;
        const matchQuery =
          !q ||
          r.requestRef.toLowerCase().includes(q) ||
          r.fullName.toLowerCase().includes(q) ||
          r.businessName.toLowerCase().includes(q) ||
          r.email.toLowerCase().includes(q) ||
          r.projectCategories.join(' ').toLowerCase().includes(q);
        return matchStatus && matchQuery;
      })
      .sort((a, b) => {
        const diff = (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0);
        return sortOrder === 'newest' ? diff : -diff;
      });
  }, [requests, search, statusFilter, sortOrder]);

  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await updateWebsiteRequest(
        selected.id,
        { status: statusDraft, internalNotes: notesDraft },
        actorEmail
      );
      onFeedback(`Request ${selected.requestRef} updated.`);
      await onRefresh();
    } catch {
      onError('Could not update website request.');
    } finally {
      setSaving(false);
    }
  };

  const handleConvert = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await upsertClientRecord(
        {
          fullName: selected.fullName,
          organization: selected.businessName,
          email: selected.email,
          phone: selected.phone,
          country: selected.country,
          city: selected.city,
          preferredContact: selected.preferredContact,
          notes: `Converted from ${selected.requestRef}.`,
        },
        actorEmail
      );
      await createProject(
        {
          name: selected.businessName
            ? `${selected.businessName} Website`
            : `${selected.fullName} Website`,
          clientName: selected.fullName,
          clientEmail: selected.email,
          requestId: selected.id,
          description: selected.businessSummary || selected.mainPurpose,
          scope: [
            selected.projectCategories.length ? `Categories: ${selected.projectCategories.join(', ')}` : '',
            selected.selectedPages.length ? `Pages: ${selected.selectedPages.join(', ')}` : '',
            selected.selectedFeatures.length ? `Features: ${selected.selectedFeatures.join(', ')}` : '',
            selected.budgetRange ? `Budget Range: ${selected.budgetRange}` : '',
          ]
            .filter(Boolean)
            .join('\n'),
          status: 'Under review',
          nextMilestone: 'Consultation & Proposal',
        },
        actorEmail
      );
      await updateWebsiteRequest(
        selected.id,
        { status: 'converted', internalNotes: notesDraft },
        actorEmail
      );
      setStatusDraft('converted');
      onFeedback(`Converted ${selected.requestRef} to client profile & project.`);
      await onRefresh();
    } catch {
      onError('Could not convert request to project.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative w-full md:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A5AAB9]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ref, client, business, category..."
            className="block w-full rounded-xl border border-white/10 bg-[#171A27] py-2 pl-9 pr-3 text-sm text-white placeholder-[#A5AAB9]/60 focus:border-[#9164FF] focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | WebsiteRequestStatus)}
            className="rounded-xl border border-white/10 bg-[#171A27] px-3 py-2 text-xs text-white"
          >
            <option value="all" className="bg-[#171A27]">All Statuses</option>
            {(Object.keys(REQUEST_STATUS_LABELS) as WebsiteRequestStatus[]).map((st) => (
              <option key={st} value={st} className="bg-[#171A27]">
                {REQUEST_STATUS_LABELS[st]}
              </option>
            ))}
          </select>
          <select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')}
            className="rounded-xl border border-white/10 bg-[#171A27] px-3 py-2 text-xs text-white"
          >
            <option value="newest" className="bg-[#171A27]">Newest First</option>
            <option value="oldest" className="bg-[#171A27]">Oldest First</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-12 text-center text-sm text-[#A5AAB9]">
          No website requests match this view.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-2.5 lg:col-span-5">
            {filtered.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => selectRequest(r)}
                className={`w-full cursor-pointer rounded-2xl border p-4 text-left transition-colors ${
                  selected?.id === r.id
                    ? 'border-[#9164FF]/60 bg-[#1F2333]'
                    : 'border-white/[0.08] bg-[#171A27] hover:border-white/20'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className={`font-medium ${REQUEST_STATUS_COLORS[r.status]}`}>
                    {REQUEST_STATUS_LABELS[r.status]}
                  </span>
                  <span className="text-[#A5AAB9] tabular-nums">{r.requestRef}</span>
                </div>
                <p className="mt-1.5 font-display text-sm font-semibold text-white">
                  {r.fullName} {r.businessName ? `· ${r.businessName}` : ''}
                </p>
                <p className="mt-0.5 truncate text-xs text-[#A5AAB9]">
                  {r.projectCategories[0] || 'Website'} · {r.budgetRange || 'Budget TBD'}
                </p>
              </button>
            ))}
          </div>

          <div className="lg:col-span-7">
            {selected ? (
              <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.08] pb-4">
                  <div>
                    <p className="text-xs font-medium text-[#9164FF]">{selected.requestRef}</p>
                    <h3 className="mt-1 font-display text-xl font-semibold text-white">
                      {selected.fullName}
                    </h3>
                    <p className="text-xs text-[#A5AAB9]">
                      {selected.email} · {selected.phone || 'No phone'} · {selected.city} {selected.country}
                    </p>
                  </div>
                  <p className="text-xs text-[#A5AAB9] tabular-nums">
                    {formatTimestampFull(selected.createdAt)}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
                  <DetailItem label="Business / Org" value={selected.businessName} />
                  <DetailItem label="Preferred Contact" value={selected.preferredContact} />
                  <DetailItem label="Categories" value={selected.projectCategories.join(', ')} />
                  <DetailItem label="Custom Category Details" value={selected.customCategoryDetails} />
                  <DetailItem label="New or Redesign" value={selected.isRedesign} />
                  <DetailItem label="Existing Website" value={selected.existingWebsiteUrl} isUrl />
                  <DetailItem label="Budget Range" value={selected.budgetRange} />
                  <DetailItem label="Timeline" value={`${selected.desiredStart || '—'} → ${selected.desiredLaunch || '—'} (Flexible: ${selected.deadlineFlexible || '—'})`} />
                  <DetailItem label="Pages" value={[...selected.selectedPages, selected.customPages].filter(Boolean).join(', ')} />
                  <DetailItem label="Features" value={selected.selectedFeatures.join(', ')} />
                  <DetailItem label="Advanced Features Notes" value={selected.advancedFeatureNotes} />
                  <DetailItem label="Design Style / Colors" value={`${selected.designStyle || '—'} · ${selected.preferredColors || '—'}`} />
                  <DetailItem label="Brand & Content Ready" value={`Logo: ${selected.hasLogo || '—'} · Guidelines: ${selected.hasBrandGuidelines || '—'} · Content: ${selected.hasContent || '—'}`} />
                  <DetailItem label="Domain / Hosting / Email" value={`Domain: ${selected.hasDomain || '—'} · Hosting: ${selected.hasHosting || '—'} · Email: ${selected.hasBusinessEmail || '—'}`} />
                </div>

                <div className="space-y-2 border-t border-white/[0.08] pt-4 text-xs">
                  <DetailItem label="Business Summary" value={selected.businessSummary} />
                  <DetailItem label="Main Purpose" value={selected.mainPurpose} />
                  <DetailItem label="Problem Solved & Audience" value={`${selected.problemSolved || ''} ${selected.targetAudience ? `| Audience: ${selected.targetAudience}` : ''}`} />
                  <DetailItem label="Reference Websites" value={selected.referenceWebsites} />
                  <DetailItem label="Reference / Supporting Links" value={[selected.referenceFileLinks, selected.supportingDocLinks].filter(Boolean).join(' ')} />
                  <DetailItem label="Additional Notes" value={[selected.additionalRequirements, selected.otherInfo].filter(Boolean).join('\n')} />
                </div>

                <div className="space-y-3 border-t border-white/[0.08] pt-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-[#A5AAB9]">Status</label>
                      <select
                        value={statusDraft}
                        onChange={(e) => setStatusDraft(e.target.value as WebsiteRequestStatus)}
                        className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white"
                      >
                        {(Object.keys(REQUEST_STATUS_LABELS) as WebsiteRequestStatus[]).map((st) => (
                          <option key={st} value={st} className="bg-[#171A27]">
                            {REQUEST_STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#A5AAB9]">Internal Studio Notes</label>
                    <textarea
                      rows={3}
                      value={notesDraft}
                      onChange={(e) => setNotesDraft(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSave()}
                      className="cursor-pointer rounded-xl bg-[#9164FF] px-4 py-2 text-xs font-medium text-white hover:bg-[#8152f5] disabled:opacity-60"
                    >
                      Save Updates
                    </button>
                    {selected.status !== 'converted' && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleConvert()}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#46D291] px-4 py-2 text-xs font-semibold text-[#0C0E17] hover:bg-[#38bd80] disabled:opacity-60"
                      >
                        <ArrowRightCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        Convert to Project &amp; Client
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-12 text-center text-sm text-[#A5AAB9]">
                Select a request to review all details.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function DetailItem({ label, value, isUrl }: { label: string; value?: string; isUrl?: boolean }) {
  if (!value || !value.trim()) return null;
  return (
    <div>
      <p className="font-medium text-[#A5AAB9]">{label}</p>
      {isUrl && isValidHttpsUrl(value) ? (
        <a
          href={value}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-0.5 block break-all text-[#4B91FF] hover:underline"
        >
          {value}
        </a>
      ) : (
        <p className="mt-0.5 whitespace-pre-wrap text-white">{value}</p>
      )}
    </div>
  );
}

export function ConsultationsTab({
  consultations,
  actorEmail,
  onRefresh,
  onFeedback,
  onError,
}: {
  consultations: ConsultationRecord[];
  actorEmail: string;
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const [view, setView] = useState<'list' | 'calendar'>('list');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [statusDraft, setStatusDraft] = useState<ConsultationStatus>('confirmed');
  const [meetingDetails, setMeetingDetails] = useState('');
  const [proposedDate, setProposedDate] = useState('');
  const [proposedTime, setProposedTime] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const openEditor = (c: ConsultationRecord) => {
    setEditingId(editingId === c.id ? null : c.id);
    setStatusDraft(c.status);
    setMeetingDetails(c.meetingDetails || '');
    setProposedDate(c.proposedDate || '');
    setProposedTime(c.proposedTime || '');
    setInternalNotes(c.internalNotes || '');
  };

  const handleSave = async (c: ConsultationRecord) => {
    setSaving(true);
    try {
      await updateConsultationAdmin(
        c.id,
        c.clientEmail,
        {
          status: statusDraft,
          meetingDetails,
          proposedDate,
          proposedTime,
          internalNotes,
        },
        actorEmail
      );
      setEditingId(null);
      onFeedback(`Consultation ${c.refCode} updated.`);
      await onRefresh();
    } catch {
      onError('Could not update consultation.');
    } finally {
      setSaving(false);
    }
  };

  const groupedByDate = useMemo(() => {
    const map = new Map<string, ConsultationRecord[]>();
    for (const c of consultations) {
      const key = c.preferredDate || 'Unscheduled';
      const arr = map.get(key) || [];
      arr.push(c);
      map.set(key, arr);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [consultations]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-[#A5AAB9] tabular-nums">
          {consultations.length} consultation requests
        </p>
        <div className="inline-flex rounded-xl border border-white/[0.08] bg-[#171A27] p-1">
          <button
            type="button"
            onClick={() => setView('list')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
              view === 'list' ? 'bg-[#1F2333] text-white' : 'text-[#A5AAB9]'
            }`}
          >
            <List className="h-3.5 w-3.5" aria-hidden="true" />
            List
          </button>
          <button
            type="button"
            onClick={() => setView('calendar')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
              view === 'calendar' ? 'bg-[#1F2333] text-white' : 'text-[#A5AAB9]'
            }`}
          >
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            By Date
          </button>
        </div>
      </div>

      {consultations.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-12 text-center text-sm text-[#A5AAB9]">
          No consultation requests yet.
        </div>
      ) : view === 'calendar' ? (
        <div className="space-y-4">
          {groupedByDate.map(([date, items]) => (
            <div key={date} className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-5">
              <h3 className="font-display text-sm font-semibold text-white tabular-nums">{date}</h3>
              <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                {items.map((c) => (
                  <div key={c.id} className="rounded-xl border border-white/[0.08] bg-[#1F2333]/60 p-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className={CONSULTATION_STATUS_COLORS[c.status]}>
                        {CONSULTATION_STATUS_LABELS[c.status]}
                      </span>
                      <span className="text-[#A5AAB9] tabular-nums">
                        {c.preferredTime} ({c.timezone})
                      </span>
                    </div>
                    <p className="mt-1.5 font-medium text-white">{c.clientName}</p>
                    <p className="text-xs text-[#A5AAB9]">{c.clientEmail} · {c.format}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {consultations.map((c) => (
            <div key={c.id} className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-[#A5AAB9]">
                    {c.refCode} ·{' '}
                    <span className={`font-medium ${CONSULTATION_STATUS_COLORS[c.status]}`}>
                      {CONSULTATION_STATUS_LABELS[c.status]}
                    </span>
                  </p>
                  <h3 className="mt-1 font-display text-base font-semibold text-white">
                    {c.clientName} — {c.preferredDate} at {c.preferredTime} ({c.timezone})
                  </h3>
                  <p className="mt-0.5 text-xs text-[#A5AAB9]">
                    {c.clientEmail} {c.clientPhone ? `· ${c.clientPhone}` : ''} · {c.format}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openEditor(c)}
                  className="cursor-pointer rounded-xl border border-white/10 px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1F2333]"
                >
                  {editingId === c.id ? 'Close' : 'Manage'}
                </button>
              </div>
              <p className="mt-2 text-sm text-[#A5AAB9]">{c.topic}</p>
              {c.rescheduleNote && (
                <p className="mt-2 rounded-lg bg-[#9164FF]/10 px-3 py-2 text-xs text-[#9164FF]">
                  Client reschedule note: {c.rescheduleNote}
                </p>
              )}

              {editingId === c.id && (
                <div className="mt-4 grid grid-cols-1 gap-3 border-t border-white/[0.08] pt-4 sm:grid-cols-2">
                  <select
                    value={statusDraft}
                    onChange={(e) => setStatusDraft(e.target.value as ConsultationStatus)}
                    className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white"
                  >
                    {(Object.keys(CONSULTATION_STATUS_LABELS) as ConsultationStatus[]).map((st) => (
                      <option key={st} value={st} className="bg-[#171A27]">
                        {CONSULTATION_STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={meetingDetails}
                    onChange={(e) => setMeetingDetails(e.target.value)}
                    placeholder="Meeting link or phone instructions"
                    className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white"
                  />
                  <input
                    type="date"
                    value={proposedDate}
                    onChange={(e) => setProposedDate(e.target.value)}
                    className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white"
                  />
                  <input
                    type="text"
                    value={proposedTime}
                    onChange={(e) => setProposedTime(e.target.value)}
                    placeholder="Alternative time (e.g., 14:00)"
                    className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white"
                  />
                  <textarea
                    rows={2}
                    value={internalNotes}
                    onChange={(e) => setInternalNotes(e.target.value)}
                    placeholder="Internal studio notes"
                    className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white sm:col-span-2"
                  />
                  <div>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSave(c)}
                      className="cursor-pointer rounded-xl bg-[#9164FF] px-4 py-2 text-xs font-medium text-white hover:bg-[#8152f5] disabled:opacity-60"
                    >
                      Save &amp; Notify Client
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ClientsTab({
  clients,
  requests,
  projects,
  consultations,
  actorEmail,
  onRefresh,
  onFeedback,
  onError,
}: {
  clients: ClientRecord[];
  requests: WebsiteRequestRecord[];
  projects: ProjectRecord[];
  consultations: ConsultationRecord[];
  actorEmail: string;
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const [showForm, setShowForm] = useState(false);
  const [fullName, setFullName] = useState('');
  const [organization, setOrganization] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState('');
  const [city, setCity] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) return;
    setSaving(true);
    try {
      await upsertClientRecord(
        {
          fullName: fullName.trim(),
          organization: organization.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          country: country.trim(),
          city: city.trim(),
          preferredContact: 'Email',
          notes: notes.trim(),
        },
        actorEmail
      );
      setFullName('');
      setOrganization('');
      setEmail('');
      setPhone('');
      setCountry('');
      setCity('');
      setNotes('');
      setShowForm(false);
      onFeedback('Client profile created.');
      await onRefresh();
    } catch {
      onError('Could not create client profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-[#A5AAB9] tabular-nums">{clients.length} client profiles</p>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#9164FF] px-4 py-2 text-xs font-medium text-white hover:bg-[#8152f5]"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add Client
        </button>
      </div>

      {showForm && (
        <form onSubmit={(e) => void handleCreate(e)} className="grid grid-cols-1 gap-3 rounded-2xl border border-white/[0.08] bg-[#171A27] p-6 sm:grid-cols-2">
          <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full name *" className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
          <input value={organization} onChange={(e) => setOrganization(e.target.value)} placeholder="Organization / Business" className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address *" className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
          <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
          <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
          <input value={country} onChange={(e) => setCountry(e.target.value)} placeholder="Country" className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
          <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Internal notes" className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white sm:col-span-2" />
          <div>
            <button type="submit" disabled={saving} className="cursor-pointer rounded-xl bg-[#46D291] px-4 py-2 text-xs font-semibold text-[#0C0E17]">
              Save Client
            </button>
          </div>
        </form>
      )}

      {clients.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-12 text-center text-sm text-[#A5AAB9]">
          No client profiles yet. Convert a website request or add a client manually.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-white/[0.08] bg-[#171A27]">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-white/[0.08] text-xs font-medium text-[#A5AAB9]">
              <tr>
                <th className="px-5 py-3.5">Client</th>
                <th className="px-5 py-3.5">Email</th>
                <th className="px-5 py-3.5">Location</th>
                <th className="px-5 py-3.5">Requests</th>
                <th className="px-5 py-3.5">Projects</th>
                <th className="px-5 py-3.5">Consultations</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {clients.map((cl) => {
                const emailKey = cl.email.toLowerCase();
                return (
                  <tr key={cl.id} className="hover:bg-[#1F2333]/50">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-white">{cl.fullName}</p>
                      {cl.organization && <p className="text-xs text-[#A5AAB9]">{cl.organization}</p>}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#A5AAB9]">{cl.email}</td>
                    <td className="px-5 py-3.5 text-xs text-[#A5AAB9]">
                      {[cl.city, cl.country].filter(Boolean).join(', ') || '—'}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-white tabular-nums">
                      {requests.filter((r) => r.email.toLowerCase() === emailKey).length}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-white tabular-nums">
                      {projects.filter((p) => p.clientEmail.toLowerCase() === emailKey).length}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-white tabular-nums">
                      {consultations.filter((c) => c.clientEmail.toLowerCase() === emailKey).length}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
