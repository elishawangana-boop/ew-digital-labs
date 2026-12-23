import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const INQUIRY_LIMITS = {
  nameMin: 2,
  nameMax: 100,
  emailMin: 5,
  emailMax: 254,
  messageMin: 15,
  messageMax: 2500,
  notesMax: 1500,
} as const;

export const ALLOWED_PROJECT_TYPES = [
  'Software Development',
  'Website Development',
  'AI & Automation',
  'Custom Digital Solutions',
  'Digital Control Inquiry',
  'General Inquiry',
] as const;

export type InquiryStatus = 'new' | 'reviewed' | 'replied' | 'archived';
export type InquirySource = 'website_contact' | 'product_drawer';
export type WaitlistStatus = 'active' | 'notified' | 'archived';

export interface InquiryRecord {
  id: string;
  name: string;
  email: string;
  projectType: string;
  message: string;
  status: InquiryStatus;
  source: InquirySource;
  notes: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface WaitlistRecord {
  id: string;
  email: string;
  name: string;
  productId: string;
  status: WaitlistStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

function generateSafeId(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}_${Date.now()}_${randomPart}`;
}

export async function submitInquiryToInbox(input: {
  name: string;
  email: string;
  projectType: string;
  message: string;
  source: InquirySource;
}): Promise<{ id: string }> {
  const id = generateSafeId('inq');
  const docPath = `inquiries/${id}`;

  const payload = {
    name: input.name.trim().slice(0, INQUIRY_LIMITS.nameMax),
    email: input.email.trim().slice(0, INQUIRY_LIMITS.emailMax),
    projectType: input.projectType.trim(),
    message: input.message.trim().slice(0, INQUIRY_LIMITS.messageMax),
    status: 'new' as const,
    source: input.source,
    notes: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'inquiries', id), payload);
    return { id };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function notifyServerEmail(input: {
  name: string;
  email: string;
  projectType: string;
  message: string;
  website: string;
  elapsedMs: number;
  inquiryId: string;
}): Promise<'sent' | 'not_configured' | 'failed'> {
  try {
    const response = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });

    if (response.ok) return 'sent';
    if (response.status === 503) return 'not_configured';
    return 'failed';
  } catch {
    return 'failed';
  }
}

export async function submitWaitlistSignup(input: {
  email: string;
  name?: string;
  productId: 'digital-control';
}): Promise<{ id: string }> {
  const id = generateSafeId('wl');
  const docPath = `waitlist/${id}`;

  const cleanedName = (input.name || '').trim().slice(0, INQUIRY_LIMITS.nameMax);
  const payload: Record<string, unknown> = {
    email: input.email.trim().toLowerCase().slice(0, INQUIRY_LIMITS.emailMax),
    productId: input.productId,
    status: 'active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (cleanedName) {
    payload.name = cleanedName;
  }

  try {
    await setDoc(doc(db, 'waitlist', id), payload);
    return { id };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function notifyServerWaitlistEmail(input: {
  email: string;
  name: string;
  productId: 'digital-control';
  website: string;
}): Promise<'sent' | 'not_configured' | 'failed'> {
  try {
    const response = await fetch('/api/waitlist-notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (response.ok) return 'sent';
    if (response.status === 503) return 'not_configured';
    return 'failed';
  } catch {
    return 'failed';
  }
}

export async function fetchInquiries(maxRows = 100): Promise<InquiryRecord[]> {
  const path = 'inquiries';
  try {
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      limit(maxRows)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((snap) => {
      const data = snap.data();
      return {
        id: snap.id,
        name: String(data.name || ''),
        email: String(data.email || ''),
        projectType: String(data.projectType || ''),
        message: String(data.message || ''),
        status: (data.status as InquiryStatus) || 'new',
        source: (data.source as InquirySource) || 'website_contact',
        notes: String(data.notes || ''),
        createdAt: (data.createdAt as Timestamp) || null,
        updatedAt: (data.updatedAt as Timestamp) || null,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateInquiryRecord(
  id: string,
  updates: { status: InquiryStatus; notes: string }
): Promise<void> {
  const path = `inquiries/${id}`;
  try {
    await updateDoc(doc(db, 'inquiries', id), {
      status: updates.status,
      notes: updates.notes.trim().slice(0, INQUIRY_LIMITS.notesMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteInquiryRecord(id: string): Promise<void> {
  const path = `inquiries/${id}`;
  try {
    await deleteDoc(doc(db, 'inquiries', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchWaitlistSignups(maxRows = 100): Promise<WaitlistRecord[]> {
  const path = 'waitlist';
  try {
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      limit(maxRows)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((snap) => {
      const data = snap.data();
      return {
        id: snap.id,
        email: String(data.email || ''),
        name: String(data.name || ''),
        productId: String(data.productId || 'digital-control'),
        status: (data.status as WaitlistStatus) || 'active',
        createdAt: (data.createdAt as Timestamp) || null,
        updatedAt: (data.updatedAt as Timestamp) || null,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateWaitlistStatus(
  id: string,
  status: WaitlistStatus
): Promise<void> {
  const path = `waitlist/${id}`;
  try {
    await updateDoc(doc(db, 'waitlist', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteWaitlistRecord(id: string): Promise<void> {
  const path = `waitlist/${id}`;
  try {
    await deleteDoc(doc(db, 'waitlist', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/** Escape spreadsheet formula injection when exporting CSV files */
export function escapeCsvCell(value: string): string {
  const trimmed = value.replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  return `"${neutralized.replace(/"/g, '""')}"`;
}
