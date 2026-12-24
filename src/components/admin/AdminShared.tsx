import type {
  ConsultationStatus,
  ProposalStatus,
  WebsiteRequestStatus,
} from '../../lib/platformTypes';

export const REQUEST_STATUS_LABELS: Record<WebsiteRequestStatus, string> = {
  new: 'New',
  under_review: 'Under Review',
  info_requested: 'Info Requested',
  accepted_for_proposal: 'Accepted for Proposal',
  converted: 'Converted',
  declined: 'Declined',
  archived: 'Archived',
};

export const REQUEST_STATUS_COLORS: Record<WebsiteRequestStatus, string> = {
  new: 'text-[#9164FF]',
  under_review: 'text-[#4B91FF]',
  info_requested: 'text-[#FFAF50]',
  accepted_for_proposal: 'text-[#3CCDDC]',
  converted: 'text-[#46D291]',
  declined: 'text-[#F56473]',
  archived: 'text-[#A5AAB9]',
};

export const CONSULTATION_STATUS_LABELS: Record<ConsultationStatus, string> = {
  requested: 'Requested',
  confirmed: 'Confirmed',
  rescheduled: 'Rescheduled',
  reschedule_requested: 'Reschedule Requested',
  completed: 'Completed',
  cancelled: 'Cancelled',
  declined: 'Declined',
};

export const CONSULTATION_STATUS_COLORS: Record<ConsultationStatus, string> = {
  requested: 'text-[#FFAF50]',
  confirmed: 'text-[#46D291]',
  rescheduled: 'text-[#4B91FF]',
  reschedule_requested: 'text-[#9164FF]',
  completed: 'text-[#3CCDDC]',
  cancelled: 'text-[#A5AAB9]',
  declined: 'text-[#F56473]',
};

export const PROPOSAL_STATUS_LABELS: Record<ProposalStatus, string> = {
  draft: 'Draft',
  sent: 'Sent',
  accepted: 'Accepted',
  revision_requested: 'Revision Requested',
  declined: 'Declined',
};

export function StatCard({
  label,
  value,
  accent = 'text-white',
}: {
  label: string;
  value: number | string;
  accent?: string;
}) {
  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-5">
      <p className="text-xs text-[#A5AAB9]">{label}</p>
      <p className={`mt-2 font-display text-2xl font-semibold tabular-nums ${accent}`}>
        {value}
      </p>
    </div>
  );
}

export function SimpleBarChart({
  title,
  items,
  color = '#9164FF',
}: {
  title: string;
  items: { label: string; count: number }[];
  color?: string;
}) {
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-6">
      <h3 className="font-display text-base font-semibold text-white">{title}</h3>
      {items.length === 0 ? (
        <p className="mt-4 text-sm text-[#A5AAB9]">No live data recorded yet.</p>
      ) : (
        <div className="mt-5 space-y-3">
          {items.map((item) => (
            <div key={item.label} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate text-[#A5AAB9]">{item.label}</span>
                <span className="font-medium text-white tabular-nums">{item.count}</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#1F2333]">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.round((item.count / max) * 100)}%`,
                    backgroundColor: color,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
