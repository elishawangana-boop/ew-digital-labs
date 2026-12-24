import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { ADMIN_EMAIL, db, handleFirestoreError, OperationType } from './firebase';
import {
  DEFAULT_SYSTEM_SETTINGS,
  type AdminRecord,
  type ApprovalRecord,
  type AuditLogRecord,
  type ClientRecord,
  type ConsultationRecord,
  type ConsultationStatus,
  type DeliverableRecord,
  type DeliverableStatus,
  type FileCategory,
  type MilestoneRecord,
  type NotificationRecord,
  type ProjectFileRecord,
  type ProjectMessageRecord,
  type ProjectRecord,
  type ProjectStatus,
  type ProposalRecord,
  type ProposalStatus,
  type SystemSettings,
  type UserRole,
  type WebsiteRequestRecord,
  type WebsiteRequestStatus,
} from './platformTypes';

export function makeSafeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function makeRefCode(prefix: string): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}-${suffix}`;
}

const s = (val: unknown, max: number) =>
  typeof val === 'string' ? val.trim().slice(0, max) : '';

// --- System Settings ---
export async function loadSystemSettings(): Promise<SystemSettings> {
  const path = 'systemSettings/default';
  try {
    const snap = await getDoc(doc(db, 'systemSettings', 'default'));
    if (!snap.exists()) return DEFAULT_SYSTEM_SETTINGS;
    const data = snap.data();
    return {
      budgetRanges:
        Array.isArray(data.budgetRanges) && data.budgetRanges.length > 0
          ? data.budgetRanges.map((x) => String(x))
          : DEFAULT_SYSTEM_SETTINGS.budgetRanges,
      projectCategories:
        Array.isArray(data.projectCategories) && data.projectCategories.length > 0
          ? data.projectCategories.map((x) => String(x))
          : DEFAULT_SYSTEM_SETTINGS.projectCategories,
      consultationTimezone: s(data.consultationTimezone, 60) || 'Africa/Nairobi',
      consultationDays:
        Array.isArray(data.consultationDays) && data.consultationDays.length > 0
          ? data.consultationDays.map((x) => String(x))
          : DEFAULT_SYSTEM_SETTINGS.consultationDays,
      consultationSlots:
        Array.isArray(data.consultationSlots) && data.consultationSlots.length > 0
          ? data.consultationSlots.map((x) => String(x))
          : DEFAULT_SYSTEM_SETTINGS.consultationSlots,
      contactEmail: s(data.contactEmail, 254),
      contactPhone: s(data.contactPhone, 40),
      notificationNote: s(data.notificationNote, 300) || DEFAULT_SYSTEM_SETTINGS.notificationNote,
      updatedAt: (data.updatedAt as Timestamp) || null,
    };
  } catch (err) {
    console.warn('Using default system settings:', err);
    void path;
    return DEFAULT_SYSTEM_SETTINGS;
  }
}

export async function saveSystemSettings(
  settings: Omit<SystemSettings, 'updatedAt'>
): Promise<void> {
  const path = 'systemSettings/default';
  try {
    await setDoc(doc(db, 'systemSettings', 'default'), {
      budgetRanges: settings.budgetRanges.slice(0, 20),
      projectCategories: settings.projectCategories.slice(0, 30),
      consultationTimezone: s(settings.consultationTimezone, 60) || 'Africa/Nairobi',
      consultationDays: settings.consultationDays.slice(0, 7),
      consultationSlots: settings.consultationSlots.slice(0, 24),
      contactEmail: s(settings.contactEmail, 254),
      contactPhone: s(settings.contactPhone, 40),
      notificationNote: s(settings.notificationNote, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- User Profile & Role ---
export async function syncUserProfile(user: {
  uid: string;
  email: string;
  displayName?: string | null;
}): Promise<UserRole> {
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    const emailLower = user.email.toLowerCase();
    const isOwnerAccount = emailLower === ADMIN_EMAIL.toLowerCase();

    if (snap.exists()) {
      const existingRole = snap.data().role as UserRole;
      if (isOwnerAccount && existingRole !== 'owner') {
        await updateDoc(ref, {
          role: 'owner',
          updatedAt: serverTimestamp(),
        });
        return 'owner';
      }
      return existingRole || 'client';
    }

    // Check if support admin doc exists
    let role: UserRole = isOwnerAccount ? 'owner' : 'client';
    if (!isOwnerAccount) {
      const adminSnap = await getDoc(doc(db, 'admins', user.uid));
      if (adminSnap.exists()) {
        role = 'support_admin';
      }
    }

    await setDoc(ref, {
      uid: user.uid,
      email: emailLower,
      displayName: s(user.displayName || user.email.split('@')[0], 120),
      role: isOwnerAccount ? 'owner' : 'client',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return role;
  } catch (err) {
    console.warn('Could not sync user profile:', err);
    return user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase() ? 'owner' : 'client';
  }
}

export async function checkIsAdminUser(user: {
  uid: string;
  email?: string | null;
  emailVerified: boolean;
}): Promise<{ isOwner: boolean; isAdmin: boolean }> {
  if (!user.emailVerified || !user.email) {
    return { isOwner: false, isAdmin: false };
  }
  if (user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
    return { isOwner: true, isAdmin: true };
  }
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return { isOwner: false, isAdmin: snap.exists() };
  } catch {
    return { isOwner: false, isAdmin: false };
  }
}

// --- Audit Logging & Notifications ---
export async function logAuditEvent(input: {
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
}): Promise<void> {
  const id = makeSafeId('aud');
  try {
    await setDoc(doc(db, 'auditLogs', id), {
      actorEmail: input.actorEmail.toLowerCase(),
      action: s(input.action, 120),
      targetType: s(input.targetType, 60),
      targetId: s(input.targetId, 128),
      summary: s(input.summary, 400),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Audit log write skipped:', err);
  }
}

export async function createNotification(input: {
  recipientRole: 'studio' | 'client';
  recipientEmail: string;
  title: string;
  message: string;
  type: NotificationRecord['type'];
}): Promise<void> {
  const id = makeSafeId('ntf');
  try {
    await setDoc(doc(db, 'notifications', id), {
      recipientRole: input.recipientRole,
      recipientEmail: input.recipientEmail.toLowerCase(),
      title: s(input.title, 140),
      message: s(input.message, 500),
      type: input.type,
      read: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Notification write skipped:', err);
  }
}

// --- Website Requests ---
export type NewWebsiteRequestInput = Omit<
  WebsiteRequestRecord,
  'id' | 'requestRef' | 'status' | 'internalNotes' | 'createdAt' | 'updatedAt'
>;

export async function submitWebsiteRequest(
  input: NewWebsiteRequestInput
): Promise<{ id: string; requestRef: string }> {
  const id = makeSafeId('req');
  const requestRef = makeRefCode('EW-REQ');
  const path = `websiteRequests/${id}`;

  const payload = {
    requestRef,
    fullName: s(input.fullName, 120),
    businessName: s(input.businessName, 140),
    email: s(input.email, 254).toLowerCase(),
    phone: s(input.phone, 40),
    country: s(input.country, 80),
    city: s(input.city, 80),
    preferredContact: s(input.preferredContact, 40),
    projectCategories: input.projectCategories.slice(0, 15).map((x) => s(x, 80)),
    customCategoryDetails: s(input.customCategoryDetails, 1500),
    businessSummary: s(input.businessSummary, 1500),
    mainPurpose: s(input.mainPurpose, 1000),
    problemSolved: s(input.problemSolved, 1000),
    targetAudience: s(input.targetAudience, 600),
    uniqueValue: s(input.uniqueValue, 600),
    isRedesign: input.isRedesign,
    existingWebsiteUrl: s(input.existingWebsiteUrl, 300),
    selectedPages: input.selectedPages.slice(0, 30).map((x) => s(x, 80)),
    customPages: s(input.customPages, 600),
    selectedFeatures: input.selectedFeatures.slice(0, 30).map((x) => s(x, 80)),
    advancedFeatureNotes: s(input.advancedFeatureNotes, 2000),
    preferredColors: s(input.preferredColors, 300),
    designStyle: s(input.designStyle, 200),
    referenceWebsites: s(input.referenceWebsites, 1000),
    referenceLikes: s(input.referenceLikes, 1000),
    hasLogo: s(input.hasLogo, 30),
    hasBrandGuidelines: s(input.hasBrandGuidelines, 30),
    hasContent: s(input.hasContent, 30),
    referenceFileLinks: s(input.referenceFileLinks, 1000),
    hasDomain: s(input.hasDomain, 30),
    hasHosting: s(input.hasHosting, 30),
    needsMigration: s(input.needsMigration, 30),
    needsSetupAssistance: s(input.needsSetupAssistance, 30),
    hasBusinessEmail: s(input.hasBusinessEmail, 30),
    thirdPartyIntegrations: s(input.thirdPartyIntegrations, 800),
    budgetRange: s(input.budgetRange, 80),
    desiredStart: s(input.desiredStart, 80),
    desiredLaunch: s(input.desiredLaunch, 80),
    deadlineFlexible: s(input.deadlineFlexible, 30),
    deadlineReason: s(input.deadlineReason, 500),
    additionalRequirements: s(input.additionalRequirements, 2000),
    competitorWebsites: s(input.competitorWebsites, 800),
    otherInfo: s(input.otherInfo, 1500),
    supportingDocLinks: s(input.supportingDocLinks, 1000),
    privacyConsent: true,
    status: 'new',
    internalNotes: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'websiteRequests', id), payload);
    await createNotification({
      recipientRole: 'studio',
      recipientEmail: ADMIN_EMAIL,
      title: `New Website Request (${requestRef})`,
      message: `${payload.fullName} requested ${payload.projectCategories[0] || 'a website'} · ${payload.budgetRange}.`,
      type: 'request',
    });
    return { id, requestRef };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchWebsiteRequests(maxRows = 100): Promise<WebsiteRequestRecord[]> {
  try {
    const q = query(collection(db, 'websiteRequests'), orderBy('createdAt', 'desc'), limit(maxRows));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WebsiteRequestRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'websiteRequests');
  }
}

export async function updateWebsiteRequest(
  id: string,
  updates: { status: WebsiteRequestStatus; internalNotes: string },
  actorEmail: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'websiteRequests', id), {
      status: updates.status,
      internalNotes: s(updates.internalNotes, 2000),
      updatedAt: serverTimestamp(),
    });
    await logAuditEvent({
      actorEmail,
      action: 'update_website_request',
      targetType: 'websiteRequest',
      targetId: id,
      summary: `Status updated to ${updates.status}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `websiteRequests/${id}`);
  }
}

// --- Consultations ---
export async function submitConsultationRequest(input: {
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  preferredDate: string;
  preferredTime: string;
  timezone: string;
  format: 'online' | 'phone';
  topic: string;
}): Promise<{ id: string; refCode: string }> {
  const id = makeSafeId('con');
  const refCode = makeRefCode('EW-CON');

  const payload = {
    refCode,
    clientName: s(input.clientName, 120),
    clientEmail: s(input.clientEmail, 254).toLowerCase(),
    clientPhone: s(input.clientPhone, 40),
    preferredDate: s(input.preferredDate, 20),
    preferredTime: s(input.preferredTime, 20),
    timezone: s(input.timezone, 60) || 'Africa/Nairobi',
    format: input.format,
    topic: s(input.topic, 1500),
    status: 'requested' as const,
    meetingDetails: '',
    proposedDate: '',
    proposedTime: '',
    rescheduleNote: '',
    internalNotes: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'consultations', id), payload);
    await createNotification({
      recipientRole: 'studio',
      recipientEmail: ADMIN_EMAIL,
      title: `New Consultation Request (${refCode})`,
      message: `${payload.clientName} requested ${payload.preferredDate} at ${payload.preferredTime} (${payload.timezone}).`,
      type: 'consultation',
    });
    return { id, refCode };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `consultations/${id}`);
  }
}

export async function fetchConsultations(maxRows = 100): Promise<ConsultationRecord[]> {
  try {
    const q = query(collection(db, 'consultations'), orderBy('createdAt', 'desc'), limit(maxRows));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ConsultationRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'consultations');
  }
}

export async function fetchClientConsultations(clientEmail: string): Promise<ConsultationRecord[]> {
  try {
    const q = query(
      collection(db, 'consultations'),
      where('clientEmail', '==', clientEmail.toLowerCase()),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ConsultationRecord, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'consultations');
  }
}

export async function updateConsultationAdmin(
  id: string,
  clientEmail: string,
  updates: {
    status: ConsultationStatus;
    meetingDetails?: string;
    proposedDate?: string;
    proposedTime?: string;
    preferredDate?: string;
    preferredTime?: string;
    internalNotes?: string;
  },
  actorEmail: string
): Promise<void> {
  const payload: Record<string, unknown> = {
    status: updates.status,
    updatedAt: serverTimestamp(),
  };
  if (updates.meetingDetails !== undefined) payload.meetingDetails = s(updates.meetingDetails, 800);
  if (updates.proposedDate !== undefined) payload.proposedDate = s(updates.proposedDate, 20);
  if (updates.proposedTime !== undefined) payload.proposedTime = s(updates.proposedTime, 20);
  if (updates.preferredDate !== undefined) payload.preferredDate = s(updates.preferredDate, 20);
  if (updates.preferredTime !== undefined) payload.preferredTime = s(updates.preferredTime, 20);
  if (updates.internalNotes !== undefined) payload.internalNotes = s(updates.internalNotes, 1200);

  try {
    await updateDoc(doc(db, 'consultations', id), payload);
    await logAuditEvent({
      actorEmail,
      action: 'update_consultation',
      targetType: 'consultation',
      targetId: id,
      summary: `Consultation status set to ${updates.status}`,
    });
    await createNotification({
      recipientRole: 'client',
      recipientEmail: clientEmail,
      title: `Consultation ${updates.status.replace('_', ' ')}`,
      message: updates.meetingDetails
        ? `EW Digital Labs updated your consultation. Details: ${updates.meetingDetails}`
        : `Your consultation status is now ${updates.status.replace('_', ' ')}.`,
      type: 'consultation',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `consultations/${id}`);
  }
}

export async function requestConsultationReschedule(
  id: string,
  rescheduleNote: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'consultations', id), {
      status: 'reschedule_requested',
      rescheduleNote: s(rescheduleNote, 600),
      updatedAt: serverTimestamp(),
    });
    await createNotification({
      recipientRole: 'studio',
      recipientEmail: ADMIN_EMAIL,
      title: 'Consultation reschedule requested',
      message: rescheduleNote.slice(0, 200),
      type: 'consultation',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `consultations/${id}`);
  }
}

// --- Clients ---
export async function upsertClientRecord(
  input: Omit<ClientRecord, 'id' | 'createdAt' | 'updatedAt'>,
  actorEmail: string
): Promise<string> {
  const id = makeSafeId('cli');
  try {
    await setDoc(doc(db, 'clients', id), {
      fullName: s(input.fullName, 120),
      organization: s(input.organization, 140),
      email: s(input.email, 254).toLowerCase(),
      phone: s(input.phone, 40),
      country: s(input.country, 80),
      city: s(input.city, 80),
      preferredContact: s(input.preferredContact, 40),
      notes: s(input.notes, 2000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAuditEvent({
      actorEmail,
      action: 'create_client',
      targetType: 'client',
      targetId: id,
      summary: `Created client profile for ${input.email}`,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `clients/${id}`);
  }
}

export async function fetchClients(maxRows = 100): Promise<ClientRecord[]> {
  try {
    const q = query(collection(db, 'clients'), orderBy('createdAt', 'desc'), limit(maxRows));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ClientRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'clients');
  }
}

// --- Projects ---
export async function createProject(
  input: {
    name: string;
    clientName: string;
    clientEmail: string;
    requestId?: string;
    description?: string;
    scope?: string;
    status?: ProjectStatus;
    startDate?: string;
    targetDate?: string;
    nextMilestone?: string;
    previewUrl?: string;
    internalNotes?: string;
  },
  actorEmail: string
): Promise<string> {
  const id = makeSafeId('prj');
  try {
    await setDoc(doc(db, 'projects', id), {
      name: s(input.name, 140),
      clientName: s(input.clientName, 120),
      clientEmail: s(input.clientEmail, 254).toLowerCase(),
      requestId: s(input.requestId, 128),
      description: s(input.description, 2000),
      scope: s(input.scope, 3000),
      status: input.status || 'Planning',
      startDate: s(input.startDate, 20),
      targetDate: s(input.targetDate, 20),
      nextMilestone: s(input.nextMilestone, 200),
      previewUrl: s(input.previewUrl, 400),
      internalNotes: s(input.internalNotes, 2000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAuditEvent({
      actorEmail,
      action: 'create_project',
      targetType: 'project',
      targetId: id,
      summary: `Created project "${input.name}" for ${input.clientEmail}`,
    });
    await createNotification({
      recipientRole: 'client',
      recipientEmail: input.clientEmail,
      title: `Project created: ${input.name}`,
      message: 'Your project is now available inside the EW Digital Labs Client Portal.',
      type: 'project',
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `projects/${id}`);
  }
}

export async function fetchProjects(maxRows = 100): Promise<ProjectRecord[]> {
  try {
    const q = query(collection(db, 'projects'), orderBy('createdAt', 'desc'), limit(maxRows));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProjectRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'projects');
  }
}

export async function fetchClientProjects(clientEmail: string): Promise<ProjectRecord[]> {
  try {
    const q = query(
      collection(db, 'projects'),
      where('clientEmail', '==', clientEmail.toLowerCase()),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ProjectRecord, 'id'>) }))
      .sort((a, b) => (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'projects');
  }
}

export async function updateProjectAdmin(
  id: string,
  clientEmail: string,
  updates: Partial<{
    name: string;
    description: string;
    scope: string;
    status: ProjectStatus;
    startDate: string;
    targetDate: string;
    nextMilestone: string;
    previewUrl: string;
    internalNotes: string;
  }>,
  actorEmail: string
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.name !== undefined) payload.name = s(updates.name, 140);
  if (updates.description !== undefined) payload.description = s(updates.description, 2000);
  if (updates.scope !== undefined) payload.scope = s(updates.scope, 3000);
  if (updates.status !== undefined) payload.status = updates.status;
  if (updates.startDate !== undefined) payload.startDate = s(updates.startDate, 20);
  if (updates.targetDate !== undefined) payload.targetDate = s(updates.targetDate, 20);
  if (updates.nextMilestone !== undefined) payload.nextMilestone = s(updates.nextMilestone, 200);
  if (updates.previewUrl !== undefined) payload.previewUrl = s(updates.previewUrl, 400);
  if (updates.internalNotes !== undefined) payload.internalNotes = s(updates.internalNotes, 2000);

  try {
    await updateDoc(doc(db, 'projects', id), payload);
    await logAuditEvent({
      actorEmail,
      action: 'update_project',
      targetType: 'project',
      targetId: id,
      summary: updates.status ? `Project moved to ${updates.status}` : 'Project details updated',
    });
    if (updates.status) {
      await createNotification({
        recipientRole: 'client',
        recipientEmail: clientEmail,
        title: `Project status updated`,
        message: `Your project stage is now "${updates.status}".`,
        type: 'project',
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `projects/${id}`);
  }
}

// --- Milestones ---
export async function createMilestone(input: {
  projectId: string;
  clientEmail: string;
  title: string;
  description?: string;
  dueDate?: string;
}): Promise<string> {
  const id = makeSafeId('mls');
  try {
    await setDoc(doc(db, 'projectMilestones', id), {
      projectId: input.projectId,
      clientEmail: input.clientEmail.toLowerCase(),
      title: s(input.title, 160),
      description: s(input.description, 800),
      dueDate: s(input.dueDate, 20),
      completed: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `projectMilestones/${id}`);
  }
}

export async function toggleMilestone(id: string, completed: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'projectMilestones', id), {
      completed,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `projectMilestones/${id}`);
  }
}

export async function fetchMilestonesForClient(clientEmail: string): Promise<MilestoneRecord[]> {
  try {
    const q = query(
      collection(db, 'projectMilestones'),
      where('clientEmail', '==', clientEmail.toLowerCase()),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MilestoneRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'projectMilestones');
  }
}

export async function fetchAllMilestones(): Promise<MilestoneRecord[]> {
  try {
    const q = query(collection(db, 'projectMilestones'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MilestoneRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'projectMilestones');
  }
}

// --- Proposals ---
export async function createProposal(
  input: Omit<ProposalRecord, 'id' | 'clientDecisionNote' | 'createdAt' | 'updatedAt'>,
  actorEmail: string
): Promise<string> {
  const id = makeSafeId('prp');
  try {
    await setDoc(doc(db, 'proposals', id), {
      projectId: input.projectId,
      clientEmail: input.clientEmail.toLowerCase(),
      title: s(input.title, 160),
      overview: s(input.overview, 2000),
      scopeOfWork: s(input.scopeOfWork, 3000),
      includedFeatures: s(input.includedFeatures, 2000),
      deliverables: s(input.deliverables, 1500),
      estimatedTimeline: s(input.estimatedTimeline, 120),
      pricingAmount: s(input.pricingAmount, 100),
      paymentTerms: s(input.paymentTerms, 800),
      exclusions: s(input.exclusions, 1200),
      validUntil: s(input.validUntil, 20),
      status: input.status,
      clientDecisionNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAuditEvent({
      actorEmail,
      action: 'create_proposal',
      targetType: 'proposal',
      targetId: id,
      summary: `Proposal "${input.title}" (${input.status}) for ${input.clientEmail}`,
    });
    if (input.status === 'sent') {
      await updateDoc(doc(db, 'projects', input.projectId), {
        status: 'Awaiting approval',
        updatedAt: serverTimestamp(),
      });
      await createNotification({
        recipientRole: 'client',
        recipientEmail: input.clientEmail,
        title: `New proposal: ${input.title}`,
        message: 'A proposal and quotation has been shared for your review in the Client Portal.',
        type: 'proposal',
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `proposals/${id}`);
  }
}

export async function fetchAllProposals(): Promise<ProposalRecord[]> {
  try {
    const q = query(collection(db, 'proposals'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProposalRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'proposals');
  }
}

export async function fetchClientProposals(clientEmail: string): Promise<ProposalRecord[]> {
  try {
    const q = query(
      collection(db, 'proposals'),
      where('clientEmail', '==', clientEmail.toLowerCase()),
      where('status', 'in', ['sent', 'accepted', 'revision_requested', 'declined']),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProposalRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'proposals');
  }
}

export async function updateProposalStatusAdmin(
  id: string,
  projectId: string,
  clientEmail: string,
  status: ProposalStatus,
  actorEmail: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'proposals', id), { status, updatedAt: serverTimestamp() });
    if (status === 'sent') {
      await updateDoc(doc(db, 'projects', projectId), {
        status: 'Awaiting approval',
        updatedAt: serverTimestamp(),
      });
      await createNotification({
        recipientRole: 'client',
        recipientEmail: clientEmail,
        title: 'Proposal ready for your review',
        message: 'Please review and accept or request changes inside your Client Portal.',
        type: 'proposal',
      });
    }
    await logAuditEvent({
      actorEmail,
      action: 'update_proposal',
      targetType: 'proposal',
      targetId: id,
      summary: `Proposal status set to ${status}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `proposals/${id}`);
  }
}

export async function respondToProposalClient(
  proposalId: string,
  projectId: string,
  decision: 'accepted' | 'revision_requested' | 'declined',
  note: string,
  clientEmail: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'proposals', proposalId), {
      status: decision,
      clientDecisionNote: s(note, 1000),
      updatedAt: serverTimestamp(),
    });
    if (decision === 'accepted') {
      try {
        await updateDoc(doc(db, 'projects', projectId), {
          status: 'Confirmed',
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Project may already be past Awaiting approval
      }
    }
    await createNotification({
      recipientRole: 'studio',
      recipientEmail: ADMIN_EMAIL,
      title: `Proposal ${decision.replace('_', ' ')}`,
      message: `${clientEmail} responded to a proposal: ${decision.replace('_', ' ')}.`,
      type: 'proposal',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `proposals/${proposalId}`);
  }
}

// --- Messages ---
export async function sendProjectMessage(input: {
  projectId: string;
  clientEmail: string;
  senderEmail: string;
  senderName: string;
  senderRole: 'studio' | 'client';
  category: 'message' | 'update' | 'support';
  body: string;
}): Promise<string> {
  const id = makeSafeId('msg');
  try {
    await setDoc(doc(db, 'messages', id), {
      projectId: input.projectId,
      clientEmail: input.clientEmail.toLowerCase(),
      senderEmail: input.senderEmail.toLowerCase(),
      senderName: s(input.senderName, 120),
      senderRole: input.senderRole,
      category: input.category,
      body: s(input.body, 2500),
      createdAt: serverTimestamp(),
    });
    await createNotification({
      recipientRole: input.senderRole === 'studio' ? 'client' : 'studio',
      recipientEmail:
        input.senderRole === 'studio' ? input.clientEmail : ADMIN_EMAIL,
      title: `New ${input.category} from ${input.senderName}`,
      message: s(input.body, 200),
      type: 'message',
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `messages/${id}`);
  }
}

export async function fetchAllMessages(): Promise<ProjectMessageRecord[]> {
  try {
    const q = query(collection(db, 'messages'), orderBy('createdAt', 'asc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProjectMessageRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'messages');
  }
}

export async function fetchClientMessages(clientEmail: string): Promise<ProjectMessageRecord[]> {
  try {
    const q = query(
      collection(db, 'messages'),
      where('clientEmail', '==', clientEmail.toLowerCase()),
      limit(150)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ProjectMessageRecord, 'id'>) }))
      .sort((a, b) => (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'messages');
  }
}

// --- Project Files (secure HTTPS references) ---
export async function addProjectFile(input: {
  projectId: string;
  clientEmail: string;
  fileName: string;
  fileUrl: string;
  category: FileCategory;
  version?: string;
  uploadedByRole: 'studio' | 'client';
  sharedWithClient: boolean;
  notes?: string;
}): Promise<string> {
  const id = makeSafeId('fil');
  try {
    await setDoc(doc(db, 'projectFiles', id), {
      projectId: input.projectId,
      clientEmail: input.clientEmail.toLowerCase(),
      fileName: s(input.fileName, 180),
      fileUrl: s(input.fileUrl, 500),
      category: input.category,
      version: s(input.version || 'v1', 24),
      uploadedByRole: input.uploadedByRole,
      sharedWithClient: input.sharedWithClient,
      notes: s(input.notes, 500),
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `projectFiles/${id}`);
  }
}

export async function fetchAllFiles(): Promise<ProjectFileRecord[]> {
  try {
    const q = query(collection(db, 'projectFiles'), orderBy('createdAt', 'desc'), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProjectFileRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'projectFiles');
  }
}

export async function fetchClientFiles(clientEmail: string): Promise<ProjectFileRecord[]> {
  try {
    const q = query(
      collection(db, 'projectFiles'),
      where('clientEmail', '==', clientEmail.toLowerCase()),
      where('sharedWithClient', '==', true),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProjectFileRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'projectFiles');
  }
}

export async function deleteProjectFile(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'projectFiles', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `projectFiles/${id}`);
  }
}

// --- Deliverables & Approvals ---
export async function createDeliverable(input: {
  projectId: string;
  clientEmail: string;
  title: string;
  description: string;
  previewUrl: string;
  version: string;
}): Promise<string> {
  const id = makeSafeId('dlv');
  try {
    await setDoc(doc(db, 'deliverables', id), {
      projectId: input.projectId,
      clientEmail: input.clientEmail.toLowerCase(),
      title: s(input.title, 160),
      description: s(input.description, 1500),
      previewUrl: s(input.previewUrl, 500),
      version: s(input.version || 'v1', 24),
      status: 'ready_for_review',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await createNotification({
      recipientRole: 'client',
      recipientEmail: input.clientEmail,
      title: `Deliverable ready for review: ${input.title}`,
      message: 'View the preview and submit your approval or feedback in the Client Portal.',
      type: 'approval',
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `deliverables/${id}`);
  }
}

export async function fetchAllDeliverables(): Promise<DeliverableRecord[]> {
  try {
    const q = query(collection(db, 'deliverables'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DeliverableRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'deliverables');
  }
}

export async function fetchClientDeliverables(clientEmail: string): Promise<DeliverableRecord[]> {
  try {
    const q = query(
      collection(db, 'deliverables'),
      where('clientEmail', '==', clientEmail.toLowerCase()),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DeliverableRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'deliverables');
  }
}

export async function submitDeliverableApproval(input: {
  projectId: string;
  deliverableId: string;
  clientEmail: string;
  decision: 'approved' | 'changes_requested';
  comment: string;
}): Promise<void> {
  const id = makeSafeId('apr');
  try {
    await setDoc(doc(db, 'approvals', id), {
      projectId: input.projectId,
      deliverableId: input.deliverableId,
      clientEmail: input.clientEmail.toLowerCase(),
      decision: input.decision,
      comment: s(input.comment, 1500),
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'deliverables', input.deliverableId), {
      status: input.decision as DeliverableStatus,
      updatedAt: serverTimestamp(),
    });
    await createNotification({
      recipientRole: 'studio',
      recipientEmail: ADMIN_EMAIL,
      title: `Client ${input.decision === 'approved' ? 'approved deliverable' : 'requested changes'}`,
      message: input.comment.slice(0, 200) || `Decision recorded by ${input.clientEmail}`,
      type: 'approval',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `approvals/${id}`);
  }
}

export async function fetchAllApprovals(): Promise<ApprovalRecord[]> {
  try {
    const q = query(collection(db, 'approvals'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ApprovalRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'approvals');
  }
}

export async function fetchClientApprovals(clientEmail: string): Promise<ApprovalRecord[]> {
  try {
    const q = query(
      collection(db, 'approvals'),
      where('clientEmail', '==', clientEmail.toLowerCase()),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ApprovalRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'approvals');
  }
}

// --- Notifications & Audit Logs & Admins ---
export async function fetchStudioNotifications(): Promise<NotificationRecord[]> {
  try {
    const q = query(
      collection(db, 'notifications'),
      where('recipientRole', '==', 'studio'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationRecord, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }
}

export async function fetchClientNotifications(clientEmail: string): Promise<NotificationRecord[]> {
  try {
    const q = query(
      collection(db, 'notifications'),
      where('recipientEmail', '==', clientEmail.toLowerCase()),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationRecord, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }
}

export async function markNotificationRead(id: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', id), {
      read: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${id}`);
  }
}

export async function fetchAuditLogs(): Promise<AuditLogRecord[]> {
  try {
    const q = query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLogRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'auditLogs');
  }
}

export async function fetchSupportAdmins(): Promise<AdminRecord[]> {
  try {
    const q = query(collection(db, 'admins'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdminRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admins');
  }
}

export async function addSupportAdmin(
  uid: string,
  email: string,
  name: string,
  permissions: string[],
  actorEmail: string
): Promise<void> {
  try {
    await setDoc(doc(db, 'admins', uid.trim()), {
      email: email.trim().toLowerCase(),
      name: s(name, 100),
      role: 'support_admin',
      permissions: permissions.slice(0, 10),
      createdAt: serverTimestamp(),
    });
    await logAuditEvent({
      actorEmail,
      action: 'add_support_admin',
      targetType: 'admin',
      targetId: uid.trim(),
      summary: `Granted support admin access to ${email}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `admins/${uid}`);
  }
}

export async function removeSupportAdmin(uid: string, actorEmail: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'admins', uid));
    await logAuditEvent({
      actorEmail,
      action: 'remove_support_admin',
      targetType: 'admin',
      targetId: uid,
      summary: `Revoked support admin access for ${uid}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `admins/${uid}`);
  }
}

// --- Optional Email Alert Triggers (non-blocking if Resend unset) ---
export async function triggerPlatformEmailAlert(
  endpoint: '/api/request-notify' | '/api/consultation-notify',
  payload: Record<string, unknown>
): Promise<'sent' | 'not_configured' | 'failed'> {
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (response.ok) return 'sent';
    if (response.status === 503) return 'not_configured';
    return 'failed';
  } catch {
    return 'failed';
  }
}
