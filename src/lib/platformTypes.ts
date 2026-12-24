import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'owner' | 'support_admin' | 'client';

export const PROJECT_STAGES = [
  'Inquiry received',
  'Under review',
  'Consultation',
  'Proposal sent',
  'Awaiting approval',
  'Confirmed',
  'Planning',
  'UI/UX Design',
  'Development',
  'Testing',
  'Client Review',
  'Final Delivery',
  'Completed',
] as const;

export type ProjectStatus = (typeof PROJECT_STAGES)[number];

export type WebsiteRequestStatus =
  | 'new'
  | 'under_review'
  | 'info_requested'
  | 'accepted_for_proposal'
  | 'converted'
  | 'declined'
  | 'archived';

export type ConsultationStatus =
  | 'requested'
  | 'confirmed'
  | 'rescheduled'
  | 'reschedule_requested'
  | 'completed'
  | 'cancelled'
  | 'declined';

export type ProposalStatus =
  | 'draft'
  | 'sent'
  | 'accepted'
  | 'revision_requested'
  | 'declined';

export type DeliverableStatus =
  | 'ready_for_review'
  | 'approved'
  | 'changes_requested';

export type FileCategory =
  | 'logo'
  | 'brand'
  | 'content'
  | 'reference'
  | 'document'
  | 'deliverable';

export const DEFAULT_PROJECT_CATEGORIES = [
  'Business / Corporate Website',
  'E-commerce Website',
  'Portfolio Website',
  'Personal Brand Website',
  'School / Educational Website',
  'NGO / Organization Website',
  'Blog / News Website',
  'Booking / Appointment Website',
  'Landing Page',
  'Custom Web Application',
  'Website Redesign',
  'Other',
];

export const DEFAULT_BUDGET_RANGES = [
  'Below KSh 5,000',
  'KSh 5,000–10,000',
  'KSh 10,000–20,000',
  'KSh 20,000–40,000',
  'KSh 40,000–80,000',
  'Above KSh 80,000',
  'Not yet decided',
  'Prefer to discuss first',
];

export const DEFAULT_WEBSITE_PAGES = [
  'Home',
  'About Us',
  'Services',
  'Products',
  'Portfolio',
  'Gallery',
  'Blog / News',
  'Contact',
  'Testimonials',
  'Pricing',
  'Frequently Asked Questions',
  'Privacy Policy',
  'Terms and Conditions',
];

export interface FeatureOption {
  id: string;
  label: string;
  description: string;
  advanced?: boolean;
}

export const WEBSITE_FEATURE_OPTIONS: FeatureOption[] = [
  { id: 'contact-forms', label: 'Contact forms', description: 'Validated inquiry and lead-capture forms.' },
  { id: 'whatsapp-integration', label: 'WhatsApp integration', description: 'Direct WhatsApp chat launch buttons.' },
  { id: 'online-booking', label: 'Online booking', description: 'Service or session reservation workflows.', advanced: true },
  { id: 'appointment-scheduling', label: 'Appointment scheduling', description: 'Date/time request and confirmation calendar.', advanced: true },
  { id: 'e-commerce', label: 'E-commerce', description: 'Cart, checkout, and order management.', advanced: true },
  { id: 'online-payments', label: 'Online payments', description: 'M-Pesa, card, or gateway payment flows.', advanced: true },
  { id: 'product-catalogues', label: 'Product catalogues', description: 'Structured product listings and filtering.' },
  { id: 'customer-accounts', label: 'Customer accounts and login', description: 'Authenticated client or member areas.', advanced: true },
  { id: 'admin-dashboard', label: 'Admin dashboard', description: 'Private management interface for staff.', advanced: true },
  { id: 'blog-management', label: 'Blog management', description: 'Publish articles, news, and announcements.' },
  { id: 'search-functionality', label: 'Search functionality', description: 'Fast search across pages or catalogue items.' },
  { id: 'newsletter-subscriptions', label: 'Newsletter subscriptions', description: 'Audience email capture and list management.' },
  { id: 'image-galleries', label: 'Image galleries', description: 'Visual showcase grids and lightboxes.' },
  { id: 'maps-location', label: 'Maps and location integration', description: 'Interactive directions and location display.' },
  { id: 'multilingual-support', label: 'Multilingual support', description: 'Content presented in multiple languages.', advanced: true },
  { id: 'analytics-integration', label: 'Analytics integration', description: 'Privacy-conscious visitor and goal tracking.' },
  { id: 'custom-api', label: 'Custom API integrations', description: 'Connect CRMs, ERPs, or external services.', advanced: true },
  { id: 'other-custom', label: 'Other custom functionality', description: 'Unique features tailored to your operations.', advanced: true },
];

export const DEFAULT_CONSULTATION_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
export const DEFAULT_CONSULTATION_SLOTS = [
  '09:00',
  '10:00',
  '11:00',
  '14:00',
  '15:00',
  '16:00',
];

export interface SystemSettings {
  budgetRanges: string[];
  projectCategories: string[];
  consultationTimezone: string;
  consultationDays: string[];
  consultationSlots: string[];
  contactEmail: string;
  contactPhone: string;
  notificationNote: string;
  updatedAt?: Timestamp | null;
}

export const DEFAULT_SYSTEM_SETTINGS: SystemSettings = {
  budgetRanges: DEFAULT_BUDGET_RANGES,
  projectCategories: DEFAULT_PROJECT_CATEGORIES,
  consultationTimezone: 'Africa/Nairobi',
  consultationDays: DEFAULT_CONSULTATION_DAYS,
  consultationSlots: DEFAULT_CONSULTATION_SLOTS,
  contactEmail: '',
  contactPhone: '',
  notificationNote: 'Consultation times are requested and confirmed manually by EW Digital Labs.',
};

export interface WebsiteRequestRecord {
  id: string;
  requestRef: string;
  fullName: string;
  businessName: string;
  email: string;
  phone: string;
  country: string;
  city: string;
  preferredContact: string;
  projectCategories: string[];
  customCategoryDetails: string;
  businessSummary: string;
  mainPurpose: string;
  problemSolved: string;
  targetAudience: string;
  uniqueValue: string;
  isRedesign: 'new' | 'redesign';
  existingWebsiteUrl: string;
  selectedPages: string[];
  customPages: string;
  selectedFeatures: string[];
  advancedFeatureNotes: string;
  preferredColors: string;
  designStyle: string;
  referenceWebsites: string;
  referenceLikes: string;
  hasLogo: string;
  hasBrandGuidelines: string;
  hasContent: string;
  referenceFileLinks: string;
  hasDomain: string;
  hasHosting: string;
  needsMigration: string;
  needsSetupAssistance: string;
  hasBusinessEmail: string;
  thirdPartyIntegrations: string;
  budgetRange: string;
  desiredStart: string;
  desiredLaunch: string;
  deadlineFlexible: string;
  deadlineReason: string;
  additionalRequirements: string;
  competitorWebsites: string;
  otherInfo: string;
  supportingDocLinks: string;
  privacyConsent: boolean;
  status: WebsiteRequestStatus;
  internalNotes: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ConsultationRecord {
  id: string;
  refCode: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  preferredDate: string;
  preferredTime: string;
  timezone: string;
  format: 'online' | 'phone';
  topic: string;
  status: ConsultationStatus;
  meetingDetails: string;
  proposedDate: string;
  proposedTime: string;
  rescheduleNote: string;
  internalNotes: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ClientRecord {
  id: string;
  fullName: string;
  organization: string;
  email: string;
  phone: string;
  country: string;
  city: string;
  preferredContact: string;
  notes: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ProjectRecord {
  id: string;
  name: string;
  clientName: string;
  clientEmail: string;
  requestId: string;
  description: string;
  scope: string;
  status: ProjectStatus;
  startDate: string;
  targetDate: string;
  nextMilestone: string;
  previewUrl: string;
  internalNotes: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface MilestoneRecord {
  id: string;
  projectId: string;
  clientEmail: string;
  title: string;
  description: string;
  dueDate: string;
  completed: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ProposalRecord {
  id: string;
  projectId: string;
  clientEmail: string;
  title: string;
  overview: string;
  scopeOfWork: string;
  includedFeatures: string;
  deliverables: string;
  estimatedTimeline: string;
  pricingAmount: string;
  paymentTerms: string;
  exclusions: string;
  validUntil: string;
  status: ProposalStatus;
  clientDecisionNote: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ProjectMessageRecord {
  id: string;
  projectId: string;
  clientEmail: string;
  senderEmail: string;
  senderName: string;
  senderRole: 'studio' | 'client';
  category: 'message' | 'update' | 'support';
  body: string;
  createdAt: Timestamp | null;
}

export interface ProjectFileRecord {
  id: string;
  projectId: string;
  clientEmail: string;
  fileName: string;
  fileUrl: string;
  category: FileCategory;
  version: string;
  uploadedByRole: 'studio' | 'client';
  sharedWithClient: boolean;
  notes: string;
  createdAt: Timestamp | null;
}

export interface DeliverableRecord {
  id: string;
  projectId: string;
  clientEmail: string;
  title: string;
  description: string;
  previewUrl: string;
  version: string;
  status: DeliverableStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ApprovalRecord {
  id: string;
  projectId: string;
  deliverableId: string;
  clientEmail: string;
  decision: 'approved' | 'changes_requested';
  comment: string;
  createdAt: Timestamp | null;
}

export interface NotificationRecord {
  id: string;
  recipientRole: 'studio' | 'client';
  recipientEmail: string;
  title: string;
  message: string;
  type: 'request' | 'consultation' | 'proposal' | 'message' | 'approval' | 'project';
  read: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface AuditLogRecord {
  id: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt: Timestamp | null;
}

export interface AdminRecord {
  id: string;
  email: string;
  name: string;
  role: 'support_admin';
  permissions: string[];
  createdAt: Timestamp | null;
}

export function getStageIndex(status: ProjectStatus): number {
  const idx = PROJECT_STAGES.indexOf(status);
  return idx >= 0 ? idx : 0;
}

export function getStageProgressPercent(status: ProjectStatus): number {
  const idx = getStageIndex(status);
  return Math.round(((idx + 1) / PROJECT_STAGES.length) * 100);
}

export function isValidHttpsUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function formatTimestamp(ts: { toDate?: () => Date } | null | undefined): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Just now';
  try {
    return ts.toDate().toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '—';
  }
}

export function formatTimestampFull(ts: { toDate?: () => Date } | null | undefined): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Just now';
  try {
    return ts.toDate().toLocaleString(undefined, {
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
