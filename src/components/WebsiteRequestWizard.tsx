import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Edit3,
  Loader2,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  loadSystemSettings,
  submitWebsiteRequest,
  triggerPlatformEmailAlert,
} from '../lib/platformApi';
import {
  DEFAULT_SYSTEM_SETTINGS,
  DEFAULT_WEBSITE_PAGES,
  WEBSITE_FEATURE_OPTIONS,
  type SystemSettings,
} from '../lib/platformTypes';
import { EMAIL_REGEX } from '../lib/inquiries';

interface WebsiteRequestWizardProps {
  onBack: () => void;
  onBookConsultation: () => void;
  onOpenPrivacy: () => void;
  onOpenPortal: () => void;
}

const DRAFT_KEY = 'ew_website_request_draft_v1';

const STEPS = [
  'Client Info',
  'Project Type',
  'Overview',
  'Structure',
  'Features',
  'Design',
  'Technical',
  'Budget',
  'Additional',
  'Review',
];

interface WizardData {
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
}

const INITIAL_DATA: WizardData = {
  fullName: '',
  businessName: '',
  email: '',
  phone: '',
  country: 'Kenya',
  city: '',
  preferredContact: 'WhatsApp',
  projectCategories: [],
  customCategoryDetails: '',
  businessSummary: '',
  mainPurpose: '',
  problemSolved: '',
  targetAudience: '',
  uniqueValue: '',
  isRedesign: 'new',
  existingWebsiteUrl: '',
  selectedPages: ['Home', 'About Us', 'Services', 'Contact'],
  customPages: '',
  selectedFeatures: ['contact-forms'],
  advancedFeatureNotes: '',
  preferredColors: '',
  designStyle: 'Modern & Minimal',
  referenceWebsites: '',
  referenceLikes: '',
  hasLogo: 'Not yet',
  hasBrandGuidelines: 'No',
  hasContent: 'Partially ready',
  referenceFileLinks: '',
  hasDomain: 'No',
  hasHosting: 'No',
  needsMigration: 'No',
  needsSetupAssistance: 'Yes',
  hasBusinessEmail: 'No',
  thirdPartyIntegrations: '',
  budgetRange: '',
  desiredStart: 'As soon as possible',
  desiredLaunch: '',
  deadlineFlexible: 'Yes',
  deadlineReason: '',
  additionalRequirements: '',
  competitorWebsites: '',
  otherInfo: '',
  supportingDocLinks: '',
  privacyConsent: false,
};

const INPUT_CLASS =
  'mt-1.5 block w-full rounded-xl border border-white/10 bg-[#1F2333] px-4 py-2.5 text-sm text-white placeholder-[#A5AAB9]/60 transition-colors focus:border-[#9164FF] focus:outline-none focus:ring-2 focus:ring-[#9164FF]/25';

export function WebsiteRequestWizard({
  onBack,
  onBookConsultation,
  onOpenPrivacy,
  onOpenPortal,
}: WebsiteRequestWizardProps) {
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SYSTEM_SETTINGS);
  const [step, setStep] = useState(0);
  const [data, setData] = useState<WizardData>(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<WizardData>;
        return { ...INITIAL_DATA, ...parsed, privacyConsent: false };
      }
    } catch {
      // Ignore draft parse error
    }
    return INITIAL_DATA;
  });
  const [customPageDraft, setCustomPageDraft] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<{
    requestRef: string;
    emailStatus: 'sent' | 'not_configured' | 'failed';
  } | null>(null);

  useEffect(() => {
    void loadSystemSettings().then(setSettings);
  }, []);

  useEffect(() => {
    if (submitted) return;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota errors
    }
  }, [data, submitted]);

  const update = <K extends keyof WizardData>(key: K, value: WizardData[K]) => {
    setData((prev) => ({ ...prev, [key]: value }));
    if (error) setError('');
  };

  const toggleItem = (key: 'projectCategories' | 'selectedPages' | 'selectedFeatures', value: string) => {
    setData((prev) => {
      const exists = prev[key].includes(value);
      return {
        ...prev,
        [key]: exists ? prev[key].filter((item) => item !== value) : [...prev[key], value],
      };
    });
    if (error) setError('');
  };

  const addCustomPage = () => {
    const cleaned = customPageDraft.trim();
    if (!cleaned) return;
    if (!data.selectedPages.includes(cleaned)) {
      update('selectedPages', [...data.selectedPages, cleaned]);
    }
    setCustomPageDraft('');
  };

  const hasAdvancedFeature = data.selectedFeatures.some((fid) => {
    const match = WEBSITE_FEATURE_OPTIONS.find((f) => f.id === fid || f.label === fid);
    return match?.advanced;
  });

  function validateCurrentStep(stepIndex: number): string {
    if (stepIndex === 0) {
      if (data.fullName.trim().length < 2) return 'Please enter your full name.';
      if (!EMAIL_REGEX.test(data.email.trim())) return 'Please enter a valid email address.';
    }
    if (stepIndex === 1) {
      if (data.projectCategories.length === 0) {
        return 'Please select at least one website project type.';
      }
    }
    if (stepIndex === 7) {
      if (!data.budgetRange) {
        return 'Please choose a planning budget range (you can select "Not yet decided" or "Prefer to discuss first").';
      }
    }
    if (stepIndex === 9) {
      if (data.fullName.trim().length < 2 || !EMAIL_REGEX.test(data.email.trim())) {
        return 'Please complete your client name and email in Step 1.';
      }
      if (data.projectCategories.length === 0) {
        return 'Please select at least one project type in Step 2.';
      }
      if (!data.budgetRange) {
        return 'Please select a budget range in Step 8.';
      }
      if (!data.privacyConsent) {
        return 'Please confirm you agree to our Privacy Policy before submitting.';
      }
    }
    return '';
  }

  const goNext = () => {
    const msg = validateCurrentStep(step);
    if (msg) {
      setError(msg);
      return;
    }
    setError('');
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goBack = () => {
    setError('');
    setStep((s) => Math.max(0, s - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleClearDraft = () => {
    localStorage.removeItem(DRAFT_KEY);
    setData(INITIAL_DATA);
    setStep(0);
    setError('');
  };

  const handleSubmit = async () => {
    if (honeypot.trim().length > 0) {
      setError('Submission could not be accepted.');
      return;
    }
    const msg = validateCurrentStep(9);
    if (msg) {
      setError(msg);
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const result = await submitWebsiteRequest({
        ...data,
        privacyConsent: true,
      });

      const emailStatus = await triggerPlatformEmailAlert('/api/request-notify', {
        requestRef: result.requestRef,
        fullName: data.fullName.trim(),
        email: data.email.trim(),
        budgetRange: data.budgetRange,
        projectCategories: data.projectCategories,
        website: honeypot,
      });

      localStorage.removeItem(DRAFT_KEY);
      setSubmitted({ requestRef: result.requestRef, emailStatus });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setError('We could not save your request right now. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <main className="mx-auto max-w-2xl px-5 py-16 sm:px-8 sm:py-24">
        <div className="rounded-2xl border border-[#46D291]/30 bg-[#171A27] p-8 sm:p-10">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[#46D291]/30 bg-[#46D291]/10 text-[#46D291]">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </span>

          <p className="mt-6 text-xs font-medium text-[#3CCDDC] tabular-nums">
            Reference: {submitted.requestRef}
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-white">
            Request Received
          </h1>

          <p className="mt-4 text-base leading-relaxed text-[#A5AAB9]">
            Thank you for considering EW Digital Labs. Your website development
            request has been received successfully. Our team will review your
            requirements and get in touch regarding the next steps.
          </p>

          <div className="mt-6 rounded-xl border border-white/[0.08] bg-[#1F2333] p-4 text-sm text-[#A5AAB9]">
            <p className="font-medium text-white">Important Note</p>
            <p className="mt-1">
              This submission is an inquiry only — it is not yet an accepted
              project or confirmed quotation.
            </p>
            {submitted.emailStatus === 'sent' ? (
              <p className="mt-2 text-xs text-[#46D291]">
                Email acknowledgement/notification has been dispatched.
              </p>
            ) : (
              <p className="mt-2 text-xs text-[#A5AAB9]">
                Your request is saved inside the EW Digital Labs Studio Admin
                dashboard. Email alerts activate once RESEND_API_KEY is configured.
              </p>
            )}
          </div>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={onBookConsultation}
              className="inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#9164FF] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#8152f5]"
            >
              <Calendar className="h-4 w-4" aria-hidden="true" />
              Book a Consultation
            </button>
            <button
              type="button"
              onClick={onOpenPortal}
              className="inline-flex min-h-[46px] cursor-pointer items-center justify-center rounded-xl border border-white/12 bg-[#1F2333] px-5 py-2.5 text-sm font-medium text-white hover:border-white/25"
            >
              Open Client Portal
            </button>
            <button
              type="button"
              onClick={onBack}
              className="inline-flex min-h-[46px] cursor-pointer items-center justify-center px-4 py-2.5 text-sm font-medium text-[#A5AAB9] hover:text-white"
            >
              Back to Home
            </button>
          </div>
        </div>
      </main>
    );
  }

  const progressPercent = Math.round(((step + 1) / STEPS.length) * 100);

  return (
    <main className="mx-auto max-w-4xl px-5 py-12 sm:px-8 sm:py-16">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-[#A5AAB9] transition-colors hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Website
        </button>

        <button
          type="button"
          onClick={handleClearDraft}
          className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#A5AAB9] transition-colors hover:text-[#F56473]"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          Reset Draft
        </button>
      </div>

      <header className="mt-6">
        <p className="text-xs font-medium text-[#9164FF]">
          EW Digital Labs · Guided Onboarding
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          Request a Website
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#A5AAB9] sm:text-base">
          Share your goals, structure, and preferences. Your progress saves
          automatically in your browser until you submit.
        </p>
      </header>

      {/* Progress Indicator */}
      <div className="mt-8 rounded-2xl border border-white/[0.08] bg-[#171A27] p-4 sm:p-5">
        <div className="flex items-center justify-between text-xs font-medium">
          <span className="text-white tabular-nums">
            Step {step + 1} of {STEPS.length}: {STEPS[step]}
          </span>
          <span className="text-[#9164FF] tabular-nums">{progressPercent}%</span>
        </div>
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#1F2333]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#9164FF] via-[#4B91FF] to-[#3CCDDC] transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <div className="mt-4 flex gap-1.5 overflow-x-auto pb-1">
          {STEPS.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => {
                if (idx <= step) {
                  setError('');
                  setStep(idx);
                }
              }}
              disabled={idx > step}
              className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                idx === step
                  ? 'bg-[#9164FF] text-white'
                  : idx < step
                    ? 'cursor-pointer bg-[#1F2333] text-[#46D291] hover:text-white'
                    : 'bg-transparent text-[#A5AAB9]/45'
              }`}
            >
              {idx + 1}. {label}
            </button>
          ))}
        </div>
      </div>

      {/* Form Panel */}
      <div className="mt-6 rounded-2xl border border-white/[0.08] bg-[#171A27] p-6 sm:p-8">
        {/* Honeypot */}
        <div className="sr-only" aria-hidden="true">
          <label htmlFor="req-website-hp">Leave empty</label>
          <input
            id="req-website-hp"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
          />
        </div>

        {/* STEP 1: CLIENT INFORMATION */}
        {step === 0 && (
          <div className="space-y-5">
            <h2 className="font-display text-xl font-semibold text-white">
              Client Information
            </h2>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="w-fullName" className="block text-sm font-medium text-white">
                  Full name *
                </label>
                <input
                  id="w-fullName"
                  type="text"
                  value={data.fullName}
                  onChange={(e) => update('fullName', e.target.value)}
                  placeholder="Your full name"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="w-businessName" className="block text-sm font-medium text-white">
                  Business / organization name (optional)
                </label>
                <input
                  id="w-businessName"
                  type="text"
                  value={data.businessName}
                  onChange={(e) => update('businessName', e.target.value)}
                  placeholder="Company or organization"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="w-email" className="block text-sm font-medium text-white">
                  Email address *
                </label>
                <input
                  id="w-email"
                  type="email"
                  value={data.email}
                  onChange={(e) => update('email', e.target.value)}
                  placeholder="you@company.com"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="w-phone" className="block text-sm font-medium text-white">
                  WhatsApp / phone number
                </label>
                <input
                  id="w-phone"
                  type="tel"
                  value={data.phone}
                  onChange={(e) => update('phone', e.target.value)}
                  placeholder="+254 7XX XXX XXX"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="w-country" className="block text-sm font-medium text-white">
                  Country
                </label>
                <input
                  id="w-country"
                  type="text"
                  value={data.country}
                  onChange={(e) => update('country', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="w-city" className="block text-sm font-medium text-white">
                  City / location
                </label>
                <input
                  id="w-city"
                  type="text"
                  value={data.city}
                  onChange={(e) => update('city', e.target.value)}
                  placeholder="e.g. Nairobi"
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            <div>
              <label htmlFor="w-prefContact" className="block text-sm font-medium text-white">
                Preferred communication method
              </label>
              <select
                id="w-prefContact"
                value={data.preferredContact}
                onChange={(e) => update('preferredContact', e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="WhatsApp" className="bg-[#171A27]">WhatsApp</option>
                <option value="Email" className="bg-[#171A27]">Email</option>
                <option value="Phone Call" className="bg-[#171A27]">Phone Call</option>
                <option value="Online Video Call" className="bg-[#171A27]">Online Video Call</option>
              </select>
            </div>
          </div>
        )}

        {/* STEP 2: PROJECT TYPE */}
        {step === 1 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-xl font-semibold text-white">
                Project Type
              </h2>
              <p className="mt-1 text-sm text-[#A5AAB9]">
                Select one or more categories that fit what you want to build.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {settings.projectCategories.map((cat) => {
                const active = data.projectCategories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleItem('projectCategories', cat)}
                    className={`flex cursor-pointer items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors ${
                      active
                        ? 'border-[#9164FF] bg-[#9164FF]/15 text-white'
                        : 'border-white/10 bg-[#1F2333] text-[#A5AAB9] hover:border-white/25 hover:text-white'
                    }`}
                  >
                    <span>{cat}</span>
                    {active && <Check className="h-4 w-4 text-[#9164FF]" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
            <div>
              <label htmlFor="w-customCat" className="block text-sm font-medium text-white">
                Custom requirements or category notes
              </label>
              <textarea
                id="w-customCat"
                rows={3}
                value={data.customCategoryDetails}
                onChange={(e) => update('customCategoryDetails', e.target.value)}
                placeholder="Describe any unique requirements or explain 'Other'..."
                className={INPUT_CLASS}
              />
            </div>
          </div>
        )}

        {/* STEP 3: BUSINESS & PROJECT OVERVIEW */}
        {step === 2 && (
          <div className="space-y-5">
            <h2 className="font-display text-xl font-semibold text-white">
              Business & Project Overview
            </h2>
            <div>
              <label htmlFor="w-bizSummary" className="block text-sm font-medium text-white">
                What does your business or organization do?
              </label>
              <textarea
                id="w-bizSummary"
                rows={3}
                value={data.businessSummary}
                onChange={(e) => update('businessSummary', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="w-mainPurpose" className="block text-sm font-medium text-white">
                  Main purpose of the website
                </label>
                <textarea
                  id="w-mainPurpose"
                  rows={3}
                  value={data.mainPurpose}
                  onChange={(e) => update('mainPurpose', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="w-problemSolved" className="block text-sm font-medium text-white">
                  What problem should it solve?
                </label>
                <textarea
                  id="w-problemSolved"
                  rows={3}
                  value={data.problemSolved}
                  onChange={(e) => update('problemSolved', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="w-audience" className="block text-sm font-medium text-white">
                  Target audience
                </label>
                <input
                  id="w-audience"
                  type="text"
                  value={data.targetAudience}
                  onChange={(e) => update('targetAudience', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="w-unique" className="block text-sm font-medium text-white">
                  What makes your business unique?
                </label>
                <input
                  id="w-unique"
                  type="text"
                  value={data.uniqueValue}
                  onChange={(e) => update('uniqueValue', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="w-redesign" className="block text-sm font-medium text-white">
                  New website or improvement?
                </label>
                <select
                  id="w-redesign"
                  value={data.isRedesign}
                  onChange={(e) => update('isRedesign', e.target.value as 'new' | 'redesign')}
                  className={INPUT_CLASS}
                >
                  <option value="new" className="bg-[#171A27]">New website</option>
                  <option value="redesign" className="bg-[#171A27]">Improvement / redesign of existing website</option>
                </select>
              </div>
              <div>
                <label htmlFor="w-existingUrl" className="block text-sm font-medium text-white">
                  Existing website URL (if available)
                </label>
                <input
                  id="w-existingUrl"
                  type="url"
                  value={data.existingWebsiteUrl}
                  onChange={(e) => update('existingWebsiteUrl', e.target.value)}
                  placeholder="https://..."
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: WEBSITE STRUCTURE */}
        {step === 3 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-xl font-semibold text-white">
                Website Structure
              </h2>
              <p className="mt-1 text-sm text-[#A5AAB9]">
                Select the pages you need and add any custom pages.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {Array.from(new Set([...DEFAULT_WEBSITE_PAGES, ...data.selectedPages])).map((page) => {
                const active = data.selectedPages.includes(page);
                return (
                  <button
                    key={page}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleItem('selectedPages', page)}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors ${
                      active
                        ? 'border-[#4B91FF] bg-[#4B91FF]/15 text-white'
                        : 'border-white/10 bg-[#1F2333] text-[#A5AAB9] hover:text-white'
                    }`}
                  >
                    <span className="truncate">{page}</span>
                    {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#4B91FF]" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-col gap-2.5 pt-2 sm:flex-row">
              <input
                type="text"
                value={customPageDraft}
                onChange={(e) => setCustomPageDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addCustomPage();
                  }
                }}
                placeholder="Add custom page (e.g. Admissions, Careers)..."
                aria-label="Custom page name"
                className="block flex-1 rounded-xl border border-white/10 bg-[#1F2333] px-4 py-2.5 text-sm text-white placeholder-[#A5AAB9]/60 focus:border-[#9164FF] focus:outline-none"
              />
              <button
                type="button"
                onClick={addCustomPage}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#1F2333] px-4 py-2.5 text-sm font-medium text-white hover:border-white/30"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add Page
              </button>
            </div>
          </div>
        )}

        {/* STEP 5: WEBSITE FUNCTIONALITY */}
        {step === 4 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-xl font-semibold text-white">
                Website Functionality
              </h2>
              <p className="mt-1 text-sm text-[#A5AAB9]">
                Choose the interactive features your site should include.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {WEBSITE_FEATURE_OPTIONS.map((feat) => {
                const active = data.selectedFeatures.includes(feat.label);
                return (
                  <button
                    key={feat.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleItem('selectedFeatures', feat.label)}
                    className={`flex cursor-pointer flex-col items-start rounded-xl border p-4 text-left transition-colors ${
                      active
                        ? 'border-[#3CCDDC] bg-[#3CCDDC]/10 text-white'
                        : 'border-white/10 bg-[#1F2333] text-[#A5AAB9] hover:border-white/25'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-white">{feat.label}</span>
                      {active && <Check className="h-4 w-4 text-[#3CCDDC]" aria-hidden="true" />}
                    </div>
                    <span className="mt-1 text-xs text-[#A5AAB9]">{feat.description}</span>
                  </button>
                );
              })}
            </div>
            <div>
              <label htmlFor="w-advNotes" className="block text-sm font-medium text-white">
                {hasAdvancedFeature
                  ? 'Explain how you expect advanced features to work'
                  : 'Additional feature notes (optional)'}
              </label>
              <textarea
                id="w-advNotes"
                rows={4}
                value={data.advancedFeatureNotes}
                onChange={(e) => update('advancedFeatureNotes', e.target.value)}
                placeholder="Describe booking rules, payment steps, user roles, or API integrations..."
                className={INPUT_CLASS}
              />
            </div>
          </div>
        )}

        {/* STEP 6: DESIGN PREFERENCES */}
        {step === 5 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-xl font-semibold text-white">
                Design Preferences
              </h2>
              <p className="mt-1 text-sm text-[#A5AAB9]">
                Reference links help us understand style direction — we always
                design original websites tailored to your brand.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="w-colors" className="block text-sm font-medium text-white">
                  Preferred website colors
                </label>
                <input
                  id="w-colors"
                  type="text"
                  value={data.preferredColors}
                  onChange={(e) => update('preferredColors', e.target.value)}
                  placeholder="e.g. Dark navy, white, and gold"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="w-style" className="block text-sm font-medium text-white">
                  Preferred design style
                </label>
                <select
                  id="w-style"
                  value={data.designStyle}
                  onChange={(e) => update('designStyle', e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="Modern & Minimal" className="bg-[#171A27]">Modern & Minimal</option>
                  <option value="Corporate & Clean" className="bg-[#171A27]">Corporate & Clean</option>
                  <option value="Futuristic & Bold" className="bg-[#171A27]">Futuristic & Bold</option>
                  <option value="Warm & Editorial" className="bg-[#171A27]">Warm & Editorial</option>
                  <option value="Creative & Visual" className="bg-[#171A27]">Creative & Visual</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="w-refs" className="block text-sm font-medium text-white">
                Websites you admire (links)
              </label>
              <textarea
                id="w-refs"
                rows={2}
                value={data.referenceWebsites}
                onChange={(e) => update('referenceWebsites', e.target.value)}
                placeholder="https://example1.com, https://example2.com"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="w-refLikes" className="block text-sm font-medium text-white">
                What do you like about those examples?
              </label>
              <textarea
                id="w-refLikes"
                rows={2}
                value={data.referenceLikes}
                onChange={(e) => update('referenceLikes', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
              <div>
                <label htmlFor="w-logo" className="block text-sm font-medium text-white">
                  Existing logo?
                </label>
                <select id="w-logo" value={data.hasLogo} onChange={(e) => update('hasLogo', e.target.value)} className={INPUT_CLASS}>
                  <option value="Yes" className="bg-[#171A27]">Yes</option>
                  <option value="Not yet" className="bg-[#171A27]">Not yet</option>
                  <option value="Need redesign" className="bg-[#171A27]">Need redesign</option>
                </select>
              </div>
              <div>
                <label htmlFor="w-brand" className="block text-sm font-medium text-white">
                  Brand guidelines?
                </label>
                <select id="w-brand" value={data.hasBrandGuidelines} onChange={(e) => update('hasBrandGuidelines', e.target.value)} className={INPUT_CLASS}>
                  <option value="Yes" className="bg-[#171A27]">Yes</option>
                  <option value="No" className="bg-[#171A27]">No</option>
                </select>
              </div>
              <div>
                <label htmlFor="w-content" className="block text-sm font-medium text-white">
                  Images & written content?
                </label>
                <select id="w-content" value={data.hasContent} onChange={(e) => update('hasContent', e.target.value)} className={INPUT_CLASS}>
                  <option value="Ready" className="bg-[#171A27]">Ready</option>
                  <option value="Partially ready" className="bg-[#171A27]">Partially ready</option>
                  <option value="Need assistance" className="bg-[#171A27]">Need assistance</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="w-refLinks" className="block text-sm font-medium text-white">
                Links to existing logo, brand kit, or design references (HTTPS)
              </label>
              <input
                id="w-refLinks"
                type="text"
                value={data.referenceFileLinks}
                onChange={(e) => update('referenceFileLinks', e.target.value)}
                placeholder="Google Drive / Dropbox / Figma share link"
                className={INPUT_CLASS}
              />
              <p className="mt-1 text-xs text-[#A5AAB9]">
                For security and fast delivery, paste shareable HTTPS folder or file links. Direct binary uploads can be enabled later via Firebase Storage / R2.
              </p>
            </div>
          </div>
        )}

        {/* STEP 7: TECHNICAL */}
        {step === 6 && (
          <div className="space-y-5">
            <h2 className="font-display text-xl font-semibold text-white">
              Domain, Hosting & Technical Requirements
            </h2>
            <div className="flex items-start gap-3 rounded-xl border border-[#4B91FF]/30 bg-[#4B91FF]/10 p-4 text-xs text-[#A5AAB9]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#4B91FF]" aria-hidden="true" />
              <p>
                <strong className="text-white">Security reminder:</strong> Never
                enter passwords, API secrets, or hosting credentials in this form.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="w-domain" className="block text-sm font-medium text-white">
                  Do you already own a domain?
                </label>
                <select id="w-domain" value={data.hasDomain} onChange={(e) => update('hasDomain', e.target.value)} className={INPUT_CLASS}>
                  <option value="Yes" className="bg-[#171A27]">Yes</option>
                  <option value="No" className="bg-[#171A27]">No</option>
                  <option value="Not sure" className="bg-[#171A27]">Not sure</option>
                </select>
              </div>
              <div>
                <label htmlFor="w-hosting" className="block text-sm font-medium text-white">
                  Do you have hosting?
                </label>
                <select id="w-hosting" value={data.hasHosting} onChange={(e) => update('hasHosting', e.target.value)} className={INPUT_CLASS}>
                  <option value="Yes" className="bg-[#171A27]">Yes</option>
                  <option value="No" className="bg-[#171A27]">No</option>
                  <option value="Not sure" className="bg-[#171A27]">Not sure</option>
                </select>
              </div>
              <div>
                <label htmlFor="w-migration" className="block text-sm font-medium text-white">
                  Existing site needs migration?
                </label>
                <select id="w-migration" value={data.needsMigration} onChange={(e) => update('needsMigration', e.target.value)} className={INPUT_CLASS}>
                  <option value="No" className="bg-[#171A27]">No</option>
                  <option value="Yes" className="bg-[#171A27]">Yes</option>
                </select>
              </div>
              <div>
                <label htmlFor="w-setupAssist" className="block text-sm font-medium text-white">
                  Need EW Digital Labs setup assistance?
                </label>
                <select id="w-setupAssist" value={data.needsSetupAssistance} onChange={(e) => update('needsSetupAssistance', e.target.value)} className={INPUT_CLASS}>
                  <option value="Yes" className="bg-[#171A27]">Yes</option>
                  <option value="No" className="bg-[#171A27]">No</option>
                </select>
              </div>
              <div>
                <label htmlFor="w-bizEmail" className="block text-sm font-medium text-white">
                  Existing business email?
                </label>
                <select id="w-bizEmail" value={data.hasBusinessEmail} onChange={(e) => update('hasBusinessEmail', e.target.value)} className={INPUT_CLASS}>
                  <option value="Yes" className="bg-[#171A27]">Yes</option>
                  <option value="No" className="bg-[#171A27]">No</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="w-integrations" className="block text-sm font-medium text-white">
                Third-party systems that need integration (optional)
              </label>
              <textarea
                id="w-integrations"
                rows={2}
                value={data.thirdPartyIntegrations}
                onChange={(e) => update('thirdPartyIntegrations', e.target.value)}
                placeholder="e.g. M-Pesa, CRM, Google Analytics, email newsletter..."
                className={INPUT_CLASS}
              />
            </div>
          </div>
        )}

        {/* STEP 8: BUDGET & TIMELINE */}
        {step === 7 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-xl font-semibold text-white">
                Budget & Timeline
              </h2>
              <p className="mt-1 text-xs text-[#A5AAB9]">
                These ranges are for inquiry planning only — not published prices
                or guaranteed quotations.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {settings.budgetRanges.map((range) => {
                const active = data.budgetRange === range;
                return (
                  <button
                    key={range}
                    type="button"
                    aria-pressed={active}
                    onClick={() => update('budgetRange', range)}
                    className={`flex cursor-pointer items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-medium tabular-nums transition-colors ${
                      active
                        ? 'border-[#46D291] bg-[#46D291]/15 text-white'
                        : 'border-white/10 bg-[#1F2333] text-[#A5AAB9] hover:border-white/25 hover:text-white'
                    }`}
                  >
                    <span>{range}</span>
                    {active && <Check className="h-4 w-4 text-[#46D291]" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="w-start" className="block text-sm font-medium text-white">
                  Desired start date
                </label>
                <input
                  id="w-start"
                  type="text"
                  value={data.desiredStart}
                  onChange={(e) => update('desiredStart', e.target.value)}
                  placeholder="e.g. Next month / Immediately"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="w-launch" className="block text-sm font-medium text-white">
                  Target launch date
                </label>
                <input
                  id="w-launch"
                  type="date"
                  value={data.desiredLaunch}
                  onChange={(e) => update('desiredLaunch', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="w-flex" className="block text-sm font-medium text-white">
                  Is the deadline flexible?
                </label>
                <select id="w-flex" value={data.deadlineFlexible} onChange={(e) => update('deadlineFlexible', e.target.value)} className={INPUT_CLASS}>
                  <option value="Yes" className="bg-[#171A27]">Yes</option>
                  <option value="Somewhat" className="bg-[#171A27]">Somewhat flexible</option>
                  <option value="No" className="bg-[#171A27]">No, firm date</option>
                </select>
              </div>
              <div>
                <label htmlFor="w-reason" className="block text-sm font-medium text-white">
                  Event or reason for deadline (optional)
                </label>
                <input
                  id="w-reason"
                  type="text"
                  value={data.deadlineReason}
                  onChange={(e) => update('deadlineReason', e.target.value)}
                  placeholder="e.g. Product launch, conference"
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </div>
        )}

        {/* STEP 9: ADDITIONAL */}
        {step === 8 && (
          <div className="space-y-5">
            <h2 className="font-display text-xl font-semibold text-white">
              Additional Information
            </h2>
            <div>
              <label htmlFor="w-addReq" className="block text-sm font-medium text-white">
                Additional project requirements
              </label>
              <textarea
                id="w-addReq"
                rows={3}
                value={data.additionalRequirements}
                onChange={(e) => update('additionalRequirements', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="w-competitors" className="block text-sm font-medium text-white">
                Competitor websites (optional)
              </label>
              <input
                id="w-competitors"
                type="text"
                value={data.competitorWebsites}
                onChange={(e) => update('competitorWebsites', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="w-otherInfo" className="block text-sm font-medium text-white">
                Other useful information
              </label>
              <textarea
                id="w-otherInfo"
                rows={3}
                value={data.otherInfo}
                onChange={(e) => update('otherInfo', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="w-suppDocs" className="block text-sm font-medium text-white">
                Supporting document links (optional HTTPS links)
              </label>
              <input
                id="w-suppDocs"
                type="text"
                value={data.supportingDocLinks}
                onChange={(e) => update('supportingDocLinks', e.target.value)}
                placeholder="https://drive.google.com/..."
                className={INPUT_CLASS}
              />
            </div>
          </div>
        )}

        {/* STEP 10: REVIEW & SUBMIT */}
        {step === 9 && (
          <div className="space-y-6">
            <h2 className="font-display text-xl font-semibold text-white">
              Review & Submit
            </h2>
            <div className="divide-y divide-white/[0.07] rounded-xl border border-white/[0.08] bg-[#1F2333]/60 text-sm">
              {[
                {
                  title: 'Client Information',
                  stepIndex: 0,
                  value: `${data.fullName}${data.businessName ? ` · ${data.businessName}` : ''} (${data.email}${data.phone ? `, ${data.phone}` : ''}) — ${data.city || data.country}`,
                },
                {
                  title: 'Project Type',
                  stepIndex: 1,
                  value: data.projectCategories.join(', ') || 'None selected',
                },
                {
                  title: 'Overview',
                  stepIndex: 2,
                  value: `${data.isRedesign === 'redesign' ? 'Redesign' : 'New website'} — ${data.businessSummary || data.mainPurpose || 'Provided during consultation'}`,
                },
                {
                  title: 'Structure',
                  stepIndex: 3,
                  value: data.selectedPages.join(', ') || 'To be decided',
                },
                {
                  title: 'Functionality',
                  stepIndex: 4,
                  value: data.selectedFeatures.join(', ') || 'Standard',
                },
                {
                  title: 'Design & Technical',
                  stepIndex: 5,
                  value: `${data.designStyle}${data.preferredColors ? ` · ${data.preferredColors}` : ''} · Domain: ${data.hasDomain} · Hosting: ${data.hasHosting}`,
                },
                {
                  title: 'Budget & Timeline',
                  stepIndex: 7,
                  value: `${data.budgetRange || 'Not selected'} · Start: ${data.desiredStart || 'Flexible'}${data.desiredLaunch ? ` · Target: ${data.desiredLaunch}` : ''}`,
                },
              ].map((row) => (
                <div key={row.title} className="flex items-start justify-between gap-4 p-4">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#A5AAB9]">{row.title}</p>
                    <p className="mt-1 text-white">{row.value}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(row.stepIndex)}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 text-xs font-medium text-[#9164FF] hover:underline"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit
                  </button>
                </div>
              ))}
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/10 bg-[#1F2333] p-4 text-sm text-[#A5AAB9]">
              <input
                type="checkbox"
                checked={data.privacyConsent}
                onChange={(e) => update('privacyConsent', e.target.checked)}
                className="mt-1 h-4 w-4 accent-[#9164FF]"
              />
              <span>
                I consent to EW Digital Labs processing the submitted project
                details strictly to evaluate this website inquiry and contact me,
                in accordance with the{' '}
                <button
                  type="button"
                  onClick={onOpenPrivacy}
                  className="cursor-pointer font-medium text-[#9164FF] underline"
                >
                  Privacy Policy
                </button>
                . I understand this is an inquiry and not yet a confirmed
                project or quotation.
              </span>
            </label>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-6 flex items-start gap-2.5 rounded-xl border border-[#F56473]/30 bg-[#F56473]/10 p-4 text-sm text-[#F56473]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* Controls */}
        <div className="mt-8 flex items-center justify-between gap-4 border-t border-white/[0.08] pt-6">
          <button
            type="button"
            disabled={step === 0 || submitting}
            onClick={goBack}
            className="inline-flex min-h-[46px] cursor-pointer items-center gap-2 rounded-xl border border-white/12 bg-[#1F2333] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:border-white/25 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Previous
          </button>

          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={goNext}
              className="inline-flex min-h-[46px] cursor-pointer items-center gap-2 rounded-xl bg-[#9164FF] px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#8152f5]"
            >
              Next Step
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSubmit()}
              className="inline-flex min-h-[46px] cursor-pointer items-center gap-2 rounded-xl bg-[#9164FF] px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#8152f5] disabled:opacity-65"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Submitting...
                </>
              ) : (
                <>
                  Submit Request
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
