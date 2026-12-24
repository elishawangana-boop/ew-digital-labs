import { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Kanban,
  List,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import {
  addProjectFile,
  createDeliverable,
  createMilestone,
  createProject,
  createProposal,
  deleteProjectFile,
  toggleMilestone,
  updateProjectAdmin,
  updateProposalStatusAdmin,
} from '../../lib/platformApi';
import {
  PROJECT_STAGES,
  formatTimestampFull,
  getStageProgressPercent,
  isValidHttpsUrl,
  type ApprovalRecord,
  type DeliverableRecord,
  type FileCategory,
  type MilestoneRecord,
  type ProjectFileRecord,
  type ProjectRecord,
  type ProjectStatus,
  type ProposalRecord,
  type ProposalStatus,
} from '../../lib/platformTypes';
import { PROPOSAL_STATUS_LABELS } from './AdminShared';

export function ProjectsTab({
  projects,
  milestones,
  actorEmail,
  onRefresh,
  onFeedback,
  onError,
}: {
  projects: ProjectRecord[];
  milestones: MilestoneRecord[];
  actorEmail: string;
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const [view, setView] = useState<'list' | 'kanban'>('list');
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newClientName, setNewClientName] = useState('');
  const [newClientEmail, setNewClientEmail] = useState('');
  const [newDesc, setNewDesc] = useState('');

  const [selectedId, setSelectedId] = useState<string | null>(projects[0]?.id || null);
  const [milestoneTitle, setMilestoneTitle] = useState('');
  const [milestoneDue, setMilestoneDue] = useState('');
  const [saving, setSaving] = useState(false);

  const selected = projects.find((p) => p.id === selectedId) || null;
  const selectedMilestones = selected
    ? milestones.filter((m) => m.projectId === selected.id)
    : [];

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newClientEmail.trim()) return;
    setSaving(true);
    try {
      const id = await createProject(
        {
          name: newName.trim(),
          clientName: newClientName.trim() || newClientEmail.trim(),
          clientEmail: newClientEmail.trim().toLowerCase(),
          description: newDesc.trim(),
          status: 'Planning',
        },
        actorEmail
      );
      setNewName('');
      setNewClientName('');
      setNewClientEmail('');
      setNewDesc('');
      setShowCreate(false);
      setSelectedId(id);
      onFeedback('Project created.');
      await onRefresh();
    } catch {
      onError('Could not create project.');
    } finally {
      setSaving(false);
    }
  };

  const handleStageChange = async (p: ProjectRecord, status: ProjectStatus) => {
    try {
      await updateProjectAdmin(p.id, p.clientEmail, { status }, actorEmail);
      onFeedback(`Moved "${p.name}" to ${status}.`);
      await onRefresh();
    } catch {
      onError('Could not update project stage.');
    }
  };

  const handleUpdateProjectDetails = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selected) return;
    const fd = new FormData(e.currentTarget);
    setSaving(true);
    try {
      await updateProjectAdmin(
        selected.id,
        selected.clientEmail,
        {
          name: String(fd.get('name') || ''),
          description: String(fd.get('description') || ''),
          scope: String(fd.get('scope') || ''),
          startDate: String(fd.get('startDate') || ''),
          targetDate: String(fd.get('targetDate') || ''),
          nextMilestone: String(fd.get('nextMilestone') || ''),
          previewUrl: String(fd.get('previewUrl') || ''),
          internalNotes: String(fd.get('internalNotes') || ''),
        },
        actorEmail
      );
      onFeedback('Project details saved.');
      await onRefresh();
    } catch {
      onError('Could not save project details.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !milestoneTitle.trim()) return;
    try {
      await createMilestone({
        projectId: selected.id,
        clientEmail: selected.clientEmail,
        title: milestoneTitle.trim(),
        dueDate: milestoneDue,
      });
      setMilestoneTitle('');
      setMilestoneDue('');
      onFeedback('Milestone added.');
      await onRefresh();
    } catch {
      onError('Could not add milestone.');
    }
  };

  const handleToggleMilestone = async (m: MilestoneRecord) => {
    try {
      await toggleMilestone(m.id, !m.completed);
      await onRefresh();
    } catch {
      onError('Could not update milestone.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-white/[0.08] bg-[#171A27] p-1">
          <button
            type="button"
            onClick={() => setView('list')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
              view === 'list' ? 'bg-[#1F2333] text-white' : 'text-[#A5AAB9]'
            }`}
          >
            <List className="h-3.5 w-3.5" aria-hidden="true" />
            Manage
          </button>
          <button
            type="button"
            onClick={() => setView('kanban')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
              view === 'kanban' ? 'bg-[#1F2333] text-white' : 'text-[#A5AAB9]'
            }`}
          >
            <Kanban className="h-3.5 w-3.5" aria-hidden="true" />
            Kanban Board
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#9164FF] px-4 py-2 text-xs font-medium text-white hover:bg-[#8152f5]"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          New Project
        </button>
      </div>

      {showCreate && (
        <form onSubmit={(e) => void handleCreate(e)} className="grid grid-cols-1 gap-3 rounded-2xl border border-white/[0.08] bg-[#171A27] p-6 sm:grid-cols-2">
          <input required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Project name *" className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
          <input required value={newClientName} onChange={(e) => setNewClientName(e.target.value)} placeholder="Client name *" className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
          <input required type="email" value={newClientEmail} onChange={(e) => setNewClientEmail(e.target.value)} placeholder="Client Google email *" className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white sm:col-span-2" />
          <textarea rows={2} value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="Brief overview" className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white sm:col-span-2" />
          <div>
            <button type="submit" disabled={saving} className="cursor-pointer rounded-xl bg-[#46D291] px-4 py-2 text-xs font-semibold text-[#0C0E17]">
              Create Project
            </button>
          </div>
        </form>
      )}

      {view === 'kanban' ? (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {PROJECT_STAGES.map((stage) => {
            const stageProjects = projects.filter((p) => p.status === stage);
            return (
              <div
                key={stage}
                className="w-64 shrink-0 rounded-2xl border border-white/[0.08] bg-[#171A27] p-3.5"
              >
                <div className="flex items-center justify-between gap-2 pb-3 text-xs font-semibold text-white">
                  <span className="truncate">{stage}</span>
                  <span className="rounded-md bg-[#1F2333] px-1.5 py-0.5 text-[#A5AAB9] tabular-nums">
                    {stageProjects.length}
                  </span>
                </div>
                <div className="space-y-2.5">
                  {stageProjects.map((p) => (
                    <div key={p.id} className="rounded-xl border border-white/[0.08] bg-[#1F2333] p-3">
                      <p className="font-medium text-sm text-white">{p.name}</p>
                      <p className="mt-0.5 truncate text-xs text-[#A5AAB9]">{p.clientName}</p>
                      <select
                        aria-label={`Move ${p.name}`}
                        value={p.status}
                        onChange={(e) => void handleStageChange(p, e.target.value as ProjectStatus)}
                        className="mt-2.5 w-full rounded-lg border border-white/10 bg-[#171A27] px-2 py-1 text-[11px] text-white"
                      >
                        {PROJECT_STAGES.map((st) => (
                          <option key={st} value={st} className="bg-[#171A27]">
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                  {stageProjects.length === 0 && (
                    <p className="py-4 text-center text-[11px] text-[#A5AAB9]/60">Empty</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : projects.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-12 text-center text-sm text-[#A5AAB9]">
          No projects yet. Convert a website request or create a project above.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-2.5 lg:col-span-4">
            {projects.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedId(p.id)}
                className={`w-full cursor-pointer rounded-2xl border p-4 text-left transition-colors ${
                  selected?.id === p.id
                    ? 'border-[#9164FF]/60 bg-[#1F2333]'
                    : 'border-white/[0.08] bg-[#171A27] hover:border-white/20'
                }`}
              >
                <p className="text-xs font-medium text-[#9164FF]">{p.status}</p>
                <p className="mt-1 font-display text-sm font-semibold text-white">{p.name}</p>
                <p className="mt-0.5 truncate text-xs text-[#A5AAB9]">
                  {p.clientEmail} · {getStageProgressPercent(p.status)}%
                </p>
              </button>
            ))}
          </div>

          <div className="lg:col-span-8">
            {selected && (
              <div className="space-y-5">
                <form
                  key={selected.id}
                  onSubmit={(e) => void handleUpdateProjectDetails(e)}
                  className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#171A27] p-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
                    <div>
                      <h3 className="font-display text-lg font-semibold text-white">{selected.name}</h3>
                      <p className="text-xs text-[#A5AAB9]">{selected.clientName} · {selected.clientEmail}</p>
                    </div>
                    <select
                      value={selected.status}
                      onChange={(e) => void handleStageChange(selected, e.target.value as ProjectStatus)}
                      className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-xs font-medium text-white"
                    >
                      {PROJECT_STAGES.map((st) => (
                        <option key={st} value={st} className="bg-[#171A27]">
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input name="name" defaultValue={selected.name} placeholder="Project name" className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
                    <input name="nextMilestone" defaultValue={selected.nextMilestone} placeholder="Next milestone" className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
                    <input name="startDate" type="date" defaultValue={selected.startDate} className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
                    <input name="targetDate" type="date" defaultValue={selected.targetDate} className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
                    <input name="previewUrl" type="url" defaultValue={selected.previewUrl} placeholder="https://preview-link..." className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white sm:col-span-2" />
                    <textarea name="description" rows={2} defaultValue={selected.description} placeholder="Project description (visible to client)" className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white sm:col-span-2" />
                    <textarea name="scope" rows={3} defaultValue={selected.scope} placeholder="Project scope (visible to client)" className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white sm:col-span-2" />
                    <textarea name="internalNotes" rows={2} defaultValue={selected.internalNotes} placeholder="Private internal notes (admin only)" className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white sm:col-span-2" />
                  </div>
                  <button type="submit" disabled={saving} className="cursor-pointer rounded-xl bg-[#9164FF] px-4 py-2 text-xs font-medium text-white hover:bg-[#8152f5]">
                    Save Project Details
                  </button>
                </form>

                {/* Milestones */}
                <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-6">
                  <h4 className="font-display text-base font-semibold text-white">
                    Milestones ({selectedMilestones.length})
                  </h4>
                  <ul className="mt-3 space-y-2">
                    {selectedMilestones.map((m) => (
                      <li key={m.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-[#1F2333]/60 px-3.5 py-2.5">
                        <button
                          type="button"
                          onClick={() => void handleToggleMilestone(m)}
                          className="flex cursor-pointer items-center gap-2 text-left text-sm"
                        >
                          <CheckCircle2 className={`h-4 w-4 ${m.completed ? 'text-[#46D291]' : 'text-[#A5AAB9]/40'}`} />
                          <span className={m.completed ? 'line-through text-[#A5AAB9]' : 'text-white'}>{m.title}</span>
                        </button>
                        {m.dueDate && <span className="text-xs text-[#A5AAB9] tabular-nums">{m.dueDate}</span>}
                      </li>
                    ))}
                  </ul>
                  <form onSubmit={(e) => void handleAddMilestone(e)} className="mt-4 flex flex-wrap gap-2">
                    <input value={milestoneTitle} onChange={(e) => setMilestoneTitle(e.target.value)} placeholder="Add milestone..." className="flex-1 min-w-[180px] rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
                    <input type="date" value={milestoneDue} onChange={(e) => setMilestoneDue(e.target.value)} className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
                    <button type="submit" className="cursor-pointer rounded-xl bg-[#4B91FF] px-4 py-2 text-xs font-medium text-white">
                      Add
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function ProposalsTab({
  proposals,
  projects,
  actorEmail,
  onRefresh,
  onFeedback,
  onError,
}: {
  proposals: ProposalRecord[];
  projects: ProjectRecord[];
  actorEmail: string;
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const [projectId, setProjectId] = useState(projects[0]?.id || '');
  const [title, setTitle] = useState('');
  const [overview, setOverview] = useState('');
  const [scopeOfWork, setScopeOfWork] = useState('');
  const [includedFeatures, setIncludedFeatures] = useState('');
  const [deliverables, setDeliverables] = useState('');
  const [estimatedTimeline, setEstimatedTimeline] = useState('');
  const [pricingAmount, setPricingAmount] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('');
  const [exclusions, setExclusions] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [initialStatus, setInitialStatus] = useState<ProposalStatus>('draft');
  const [saving, setSaving] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const project = projects.find((p) => p.id === projectId);
    if (!project || !title.trim()) {
      onError('Select a project and enter a proposal title.');
      return;
    }
    setSaving(true);
    try {
      await createProposal(
        {
          projectId: project.id,
          clientEmail: project.clientEmail,
          title: title.trim(),
          overview: overview.trim(),
          scopeOfWork: scopeOfWork.trim(),
          includedFeatures: includedFeatures.trim(),
          deliverables: deliverables.trim(),
          estimatedTimeline: estimatedTimeline.trim(),
          pricingAmount: pricingAmount.trim(),
          paymentTerms: paymentTerms.trim(),
          exclusions: exclusions.trim(),
          validUntil,
          status: initialStatus,
        },
        actorEmail
      );
      setTitle('');
      setOverview('');
      setScopeOfWork('');
      setIncludedFeatures('');
      setDeliverables('');
      setEstimatedTimeline('');
      setPricingAmount('');
      setPaymentTerms('');
      setExclusions('');
      setValidUntil('');
      onFeedback(
        initialStatus === 'sent'
          ? 'Proposal created and sent to Client Portal.'
          : 'Proposal draft saved.'
      );
      await onRefresh();
    } catch {
      onError('Could not create proposal.');
    } finally {
      setSaving(false);
    }
  };

  const handleSendDraft = async (p: ProposalRecord) => {
    try {
      await updateProposalStatusAdmin(p.id, p.projectId, p.clientEmail, 'sent', actorEmail);
      onFeedback(`Proposal "${p.title}" sent to ${p.clientEmail}.`);
      await onRefresh();
    } catch {
      onError('Could not send proposal.');
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={(e) => void handleCreate(e)} className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#171A27] p-6">
        <h3 className="font-display text-base font-semibold text-white">Create Proposal / Quotation</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white">
            <option value="" className="bg-[#171A27]">Select Project...</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id} className="bg-[#171A27]">
                {p.name} ({p.clientEmail})
              </option>
            ))}
          </select>
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Proposal title *" className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
          <input value={pricingAmount} onChange={(e) => setPricingAmount(e.target.value)} placeholder="Pricing (e.g., KSh 25,000)" className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
          <input value={estimatedTimeline} onChange={(e) => setEstimatedTimeline(e.target.value)} placeholder="Estimated timeline (e.g., 3 weeks)" className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
          <input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
          <select value={initialStatus} onChange={(e) => setInitialStatus(e.target.value as ProposalStatus)} className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white">
            <option value="draft" className="bg-[#171A27]">Save as Draft</option>
            <option value="sent" className="bg-[#171A27]">Send to Client Immediately</option>
          </select>
          <textarea rows={2} value={overview} onChange={(e) => setOverview(e.target.value)} placeholder="Overview" className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white sm:col-span-2" />
          <textarea rows={2} value={scopeOfWork} onChange={(e) => setScopeOfWork(e.target.value)} placeholder="Scope of work" className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
          <textarea rows={2} value={includedFeatures} onChange={(e) => setIncludedFeatures(e.target.value)} placeholder="Included features" className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
          <textarea rows={2} value={deliverables} onChange={(e) => setDeliverables(e.target.value)} placeholder="Deliverables" className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
          <textarea rows={2} value={paymentTerms} onChange={(e) => setPaymentTerms(e.target.value)} placeholder="Payment terms" className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
          <textarea rows={2} value={exclusions} onChange={(e) => setExclusions(e.target.value)} placeholder="Exclusions / assumptions" className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white sm:col-span-2" />
        </div>
        <button type="submit" disabled={saving || projects.length === 0} className="cursor-pointer rounded-xl bg-[#9164FF] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#8152f5] disabled:opacity-60">
          {initialStatus === 'sent' ? 'Create & Send Proposal' : 'Save Draft'}
        </button>
      </form>

      <div className="space-y-3">
        {proposals.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-10 text-center text-sm text-[#A5AAB9]">
            No proposals created yet.
          </div>
        ) : (
          proposals.map((p) => (
            <div key={p.id} className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#9164FF]">
                    {PROPOSAL_STATUS_LABELS[p.status]} · {p.clientEmail}
                  </p>
                  <h4 className="mt-1 font-display text-base font-semibold text-white">{p.title}</h4>
                  <p className="mt-0.5 text-xs text-[#A5AAB9]">
                    {p.pricingAmount || 'Price TBD'} · {p.estimatedTimeline || 'Timeline TBD'}
                  </p>
                </div>
                {p.status === 'draft' && (
                  <button
                    type="button"
                    onClick={() => void handleSendDraft(p)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#46D291] px-3.5 py-2 text-xs font-semibold text-[#0C0E17]"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    Send to Client
                  </button>
                )}
              </div>
              {p.clientDecisionNote && (
                <p className="mt-3 rounded-lg bg-[#1F2333] p-3 text-xs text-[#A5AAB9]">
                  <span className="font-medium text-white">Client note:</span> {p.clientDecisionNote}
                </p>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function FilesDeliverablesTab({
  projects,
  files,
  deliverables,
  approvals,
  onRefresh,
  onFeedback,
  onError,
}: {
  projects: ProjectRecord[];
  files: ProjectFileRecord[];
  deliverables: DeliverableRecord[];
  approvals: ApprovalRecord[];
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const [fileProjectId, setFileProjectId] = useState(projects[0]?.id || '');
  const [fileName, setFileName] = useState('');
  const [fileUrl, setFileUrl] = useState('');
  const [fileCategory, setFileCategory] = useState<FileCategory>('deliverable');
  const [fileVersion, setFileVersion] = useState('v1');
  const [sharedWithClient, setSharedWithClient] = useState(true);

  const [dlvProjectId, setDlvProjectId] = useState(projects[0]?.id || '');
  const [dlvTitle, setDlvTitle] = useState('');
  const [dlvDesc, setDlvDesc] = useState('');
  const [dlvPreviewUrl, setDlvPreviewUrl] = useState('');
  const [dlvVersion, setDlvVersion] = useState('v1');

  const handleAddFile = async (e: React.FormEvent) => {
    e.preventDefault();
    const project = projects.find((p) => p.id === fileProjectId);
    if (!project || !fileName.trim() || !isValidHttpsUrl(fileUrl)) {
      onError('Select a project, name the file, and provide a valid https:// URL.');
      return;
    }
    try {
      await addProjectFile({
        projectId: project.id,
        clientEmail: project.clientEmail,
        fileName: fileName.trim(),
        fileUrl: fileUrl.trim(),
        category: fileCategory,
        version: fileVersion.trim() || 'v1',
        uploadedByRole: 'studio',
        sharedWithClient,
      });
      setFileName('');
      setFileUrl('');
      onFeedback('File link added.');
      await onRefresh();
    } catch {
      onError('Could not add file link.');
    }
  };

  const handleAddDeliverable = async (e: React.FormEvent) => {
    e.preventDefault();
    const project = projects.find((p) => p.id === dlvProjectId);
    if (!project || !dlvTitle.trim()) {
      onError('Select a project and enter a deliverable title.');
      return;
    }
    if (dlvPreviewUrl && !isValidHttpsUrl(dlvPreviewUrl)) {
      onError('Preview URL must start with https://');
      return;
    }
    try {
      await createDeliverable({
        projectId: project.id,
        clientEmail: project.clientEmail,
        title: dlvTitle.trim(),
        description: dlvDesc.trim(),
        previewUrl: dlvPreviewUrl.trim(),
        version: dlvVersion.trim() || 'v1',
      });
      setDlvTitle('');
      setDlvDesc('');
      setDlvPreviewUrl('');
      onFeedback('Deliverable shared for client review.');
      await onRefresh();
    } catch {
      onError('Could not create deliverable.');
    }
  };

  const handleDeleteFile = async (id: string) => {
    try {
      await deleteProjectFile(id);
      onFeedback('File link removed.');
      await onRefresh();
    } catch {
      onError('Could not delete file link.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form onSubmit={(e) => void handleAddFile(e)} className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#171A27] p-6">
          <h3 className="font-display text-base font-semibold text-white">Add Project File Link</h3>
          <p className="text-xs text-[#A5AAB9]">
            Stores verified HTTPS links (Drive, Figma, Dropbox). Direct binary uploads require Firebase Storage or Cloudflare R2 setup.
          </p>
          <select value={fileProjectId} onChange={(e) => setFileProjectId(e.target.value)} className="w-full rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white">
            <option value="" className="bg-[#171A27]">Select Project...</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id} className="bg-[#171A27]">{p.name}</option>
            ))}
          </select>
          <input value={fileName} onChange={(e) => setFileName(e.target.value)} placeholder="File name" className="w-full rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
          <input type="url" value={fileUrl} onChange={(e) => setFileUrl(e.target.value)} placeholder="https://..." className="w-full rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
          <div className="grid grid-cols-2 gap-3">
            <select value={fileCategory} onChange={(e) => setFileCategory(e.target.value as FileCategory)} className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white">
              <option value="deliverable" className="bg-[#171A27]">Deliverable</option>
              <option value="document" className="bg-[#171A27]">Document</option>
              <option value="brand" className="bg-[#171A27]">Brand</option>
              <option value="logo" className="bg-[#171A27]">Logo</option>
              <option value="content" className="bg-[#171A27]">Content</option>
              <option value="reference" className="bg-[#171A27]">Reference</option>
            </select>
            <input value={fileVersion} onChange={(e) => setFileVersion(e.target.value)} placeholder="Version (v1)" className="rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
          </div>
          <label className="flex items-center gap-2 text-xs text-[#A5AAB9]">
            <input type="checkbox" checked={sharedWithClient} onChange={(e) => setSharedWithClient(e.target.checked)} />
            Visible in Client Portal
          </label>
          <button type="submit" disabled={projects.length === 0} className="cursor-pointer rounded-xl bg-[#9164FF] px-4 py-2 text-xs font-medium text-white">
            Save File Link
          </button>
        </form>

        <form onSubmit={(e) => void handleAddDeliverable(e)} className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#171A27] p-6">
          <h3 className="font-display text-base font-semibold text-white">Post Deliverable for Approval</h3>
          <select value={dlvProjectId} onChange={(e) => setDlvProjectId(e.target.value)} className="w-full rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white">
            <option value="" className="bg-[#171A27]">Select Project...</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id} className="bg-[#171A27]">{p.name}</option>
            ))}
          </select>
          <input value={dlvTitle} onChange={(e) => setDlvTitle(e.target.value)} placeholder="Deliverable title (e.g., Homepage Mockup)" className="w-full rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
          <input type="url" value={dlvPreviewUrl} onChange={(e) => setDlvPreviewUrl(e.target.value)} placeholder="https://preview-url..." className="w-full rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
          <input value={dlvVersion} onChange={(e) => setDlvVersion(e.target.value)} placeholder="Version (v1)" className="w-full rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
          <textarea rows={2} value={dlvDesc} onChange={(e) => setDlvDesc(e.target.value)} placeholder="What should the client review?" className="w-full rounded-xl border border-white/10 bg-[#1F2333] px-3 py-2 text-sm text-white" />
          <button type="submit" disabled={projects.length === 0} className="cursor-pointer rounded-xl bg-[#4B91FF] px-4 py-2 text-xs font-medium text-white">
            Post for Review
          </button>
        </form>
      </div>

      <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-6">
        <h3 className="font-display text-base font-semibold text-white">Files ({files.length})</h3>
        {files.length === 0 ? (
          <p className="mt-3 text-sm text-[#A5AAB9]">No files added yet.</p>
        ) : (
          <div className="mt-3 divide-y divide-white/[0.06]">
            {files.map((f) => (
              <div key={f.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <p className="font-medium text-white">
                    {f.fileName} <span className="text-xs text-[#A5AAB9]">({f.category} · {f.version} · {f.sharedWithClient ? 'Shared' : 'Internal'})</span>
                  </p>
                  <p className="text-xs text-[#A5AAB9]">{f.clientEmail}</p>
                </div>
                <div className="flex items-center gap-3">
                  {isValidHttpsUrl(f.fileUrl) && (
                    <a href={f.fileUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-[#4B91FF] hover:underline">
                      Open <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  <button type="button" onClick={() => void handleDeleteFile(f.id)} aria-label={`Delete ${f.fileName}`} className="cursor-pointer text-[#A5AAB9] hover:text-[#F56473]">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-6">
        <h3 className="font-display text-base font-semibold text-white">Deliverables &amp; Client Approvals ({deliverables.length})</h3>
        {deliverables.length === 0 ? (
          <p className="mt-3 text-sm text-[#A5AAB9]">No deliverables posted yet.</p>
        ) : (
          <div className="mt-3 space-y-3">
            {deliverables.map((d) => {
              const history = approvals.filter((a) => a.deliverableId === d.id);
              return (
                <div key={d.id} className="rounded-xl border border-white/[0.06] bg-[#1F2333]/60 p-4 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium text-white">{d.title} ({d.version})</p>
                    <span className="text-xs text-[#3CCDDC]">{d.status.replace('_', ' ')}</span>
                  </div>
                  <p className="mt-1 text-xs text-[#A5AAB9]">{d.clientEmail} — {d.description}</p>
                  {history.map((h) => (
                    <p key={h.id} className="mt-2 text-xs text-[#A5AAB9]">
                      <span className={h.decision === 'approved' ? 'text-[#46D291]' : 'text-[#FFAF50]'}>
                        {h.decision.replace('_', ' ')}
                      </span>{' '}
                      · {formatTimestampFull(h.createdAt)} {h.comment ? `— “${h.comment}”` : ''}
                    </p>
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
