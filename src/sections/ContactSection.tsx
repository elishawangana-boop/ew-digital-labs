import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Info, Loader2, Send } from 'lucide-react';
import { SITE_CONFIG } from '../config/siteConfig';
import {
  EMAIL_REGEX,
  INQUIRY_LIMITS,
  notifyServerEmail,
  submitInquiryToInbox,
} from '../lib/inquiries';

interface ContactSectionProps {
  preferredProjectType: string;
}

interface FormValues {
  name: string;
  email: string;
  projectType: string;
  message: string;
  website: string; // Honeypot field for spam bots
}

interface FormErrors {
  name?: string;
  email?: string;
  projectType?: string;
  message?: string;
}

type SubmitState =
  | { status: 'idle' }
  | { status: 'submitting' }
  | { status: 'success'; message: string }
  | { status: 'saved_no_email'; message: string }
  | { status: 'error'; message: string };

const PROJECT_TYPES: readonly string[] = SITE_CONFIG.contact.projectTypes;

export function ContactSection({ preferredProjectType }: ContactSectionProps) {
  const [formLoadedAt] = useState<number>(() => Date.now());
  const [values, setValues] = useState<FormValues>({
    name: '',
    email: '',
    projectType: PROJECT_TYPES[0],
    message: '',
    website: '',
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitState, setSubmitState] = useState<SubmitState>({ status: 'idle' });

  useEffect(() => {
    if (preferredProjectType && PROJECT_TYPES.includes(preferredProjectType)) {
      setValues((prev) => ({ ...prev, projectType: preferredProjectType }));
    }
  }, [preferredProjectType]);

  function validate(data: FormValues): FormErrors {
    const nextErrors: FormErrors = {};
    const name = data.name.trim();
    const email = data.email.trim();
    const message = data.message.trim();

    if (name.length < INQUIRY_LIMITS.nameMin) {
      nextErrors.name = 'Please enter your name.';
    } else if (name.length > INQUIRY_LIMITS.nameMax) {
      nextErrors.name = `Name must be ${INQUIRY_LIMITS.nameMax} characters or fewer.`;
    }

    if (!EMAIL_REGEX.test(email) || email.length > INQUIRY_LIMITS.emailMax) {
      nextErrors.email = 'Please enter a valid email address.';
    }

    if (!PROJECT_TYPES.includes(data.projectType)) {
      nextErrors.projectType = 'Please select a project type.';
    }

    if (message.length < INQUIRY_LIMITS.messageMin) {
      nextErrors.message = 'Please share at least a brief description (15+ characters).';
    } else if (message.length > INQUIRY_LIMITS.messageMax) {
      nextErrors.message = `Message must be ${INQUIRY_LIMITS.messageMax} characters or fewer.`;
    }

    return nextErrors;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitState({ status: 'idle' });

    if (values.website.trim().length > 0) {
      setSubmitState({
        status: 'error',
        message: 'Submission could not be accepted. Please try again.',
      });
      return;
    }

    const validationErrors = validate(values);
    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    setSubmitState({ status: 'submitting' });

    const elapsedMs = Math.max(0, Date.now() - formLoadedAt);
    const cleaned = {
      name: values.name.trim(),
      email: values.email.trim(),
      projectType: values.projectType,
      message: values.message.trim(),
    };

    try {
      // 1. Primary durable destination: save straight to the private Firestore Studio Inbox
      const saved = await submitInquiryToInbox({
        ...cleaned,
        source: 'website_contact',
      });

      // 2. Secondary instant alert: trigger server-side Resend / webhook notification
      const emailOutcome = await notifyServerEmail({
        ...cleaned,
        website: values.website,
        elapsedMs,
        inquiryId: saved.id,
      });

      setValues({
        name: '',
        email: '',
        projectType: PROJECT_TYPES[0],
        message: '',
        website: '',
      });
      setErrors({});

      if (emailOutcome === 'sent') {
        setSubmitState({
          status: 'success',
          message:
            'Thank you. Your inquiry has been saved to our Studio Inbox and an email alert has been sent.',
        });
      } else {
        setSubmitState({
          status: 'saved_no_email',
          message:
            'Thank you. Your inquiry has been saved securely to the EW Digital Labs Studio Inbox. (Email alerts will also send once RESEND_API_KEY is configured.)',
        });
      }
    } catch {
      setSubmitState({
        status: 'error',
        message:
          'We could not save your inquiry right now. Please check your connection and try again.',
      });
    }
  }

  return (
    <section
      id="contact"
      aria-labelledby="contact-heading"
      className="bg-[#0C0E17] py-20 sm:py-24 lg:py-28"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-14">
          {/* Left editorial column */}
          <div className="lg:col-span-5">
            <p className="text-xs font-medium tracking-wide text-[#9164FF]">
              Contact
            </p>
            <h2
              id="contact-heading"
              className="mt-3 font-display text-[clamp(1.85rem,3vw,2.6rem)] font-semibold leading-tight tracking-tight text-white"
            >
              {SITE_CONFIG.contact.heading}
            </h2>
            <p className="mt-4 max-w-md text-base leading-relaxed text-[#A5AAB9]">
              {SITE_CONFIG.contact.supportingText}
            </p>

            <div className="mt-10 space-y-5 border-t border-white/[0.08] pt-8 text-sm">
              <div>
                <p className="text-xs font-medium text-[#A5AAB9]">Studio</p>
                <p className="mt-1 font-medium text-white">
                  {SITE_CONFIG.companyName}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-[#A5AAB9]">Availability</p>
                <p className="mt-1 text-[#A5AAB9]">
                  {SITE_CONFIG.contact.availabilityNote}
                </p>
              </div>
              {SITE_CONFIG.contact.email && (
                <div>
                  <p className="text-xs font-medium text-[#A5AAB9]">Email</p>
                  <a
                    href={`mailto:${SITE_CONFIG.contact.email}`}
                    className="mt-1 inline-block font-medium text-white transition-colors hover:text-[#9164FF]"
                  >
                    {SITE_CONFIG.contact.email}
                  </a>
                </div>
              )}
              {SITE_CONFIG.contact.location && (
                <div>
                  <p className="text-xs font-medium text-[#A5AAB9]">Location</p>
                  <p className="mt-1 text-white">{SITE_CONFIG.contact.location}</p>
                </div>
              )}
            </div>
          </div>

          {/* Right form column */}
          <div className="lg:col-span-7">
            <form
              noValidate
              onSubmit={handleSubmit}
              className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-6 sm:p-8"
            >
              {/* Honeypot anti-spam trap (hidden from real users & screen readers) */}
              <div className="sr-only" aria-hidden="true">
                <label htmlFor="contact-website">Leave this field empty</label>
                <input
                  id="contact-website"
                  name="website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={values.website}
                  onChange={(e) => setValues((prev) => ({ ...prev, website: e.target.value }))}
                />
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="contact-name"
                    className="block text-sm font-medium text-white"
                  >
                    Name
                  </label>
                  <input
                    id="contact-name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    required
                    value={values.name}
                    aria-invalid={Boolean(errors.name)}
                    aria-describedby={errors.name ? 'contact-name-error' : undefined}
                    onChange={(e) => {
                      setValues((prev) => ({ ...prev, name: e.target.value }));
                      if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                    }}
                    placeholder="Your name"
                    className={`mt-2 block w-full rounded-xl border bg-[#1F2333] px-4 py-3 text-sm text-white placeholder-[#A5AAB9]/60 transition-colors focus:outline-none focus:ring-2 ${
                      errors.name
                        ? 'border-[#F56473] focus:ring-[#F56473]/30'
                        : 'border-white/10 focus:border-[#9164FF] focus:ring-[#9164FF]/25'
                    }`}
                  />
                  {errors.name && (
                    <p id="contact-name-error" className="mt-1.5 text-xs text-[#F56473]">
                      {errors.name}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="contact-email"
                    className="block text-sm font-medium text-white"
                  >
                    Email
                  </label>
                  <input
                    id="contact-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={values.email}
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? 'contact-email-error' : undefined}
                    onChange={(e) => {
                      setValues((prev) => ({ ...prev, email: e.target.value }));
                      if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                    }}
                    placeholder="you@company.com"
                    className={`mt-2 block w-full rounded-xl border bg-[#1F2333] px-4 py-3 text-sm text-white placeholder-[#A5AAB9]/60 transition-colors focus:outline-none focus:ring-2 ${
                      errors.email
                        ? 'border-[#F56473] focus:ring-[#F56473]/30'
                        : 'border-white/10 focus:border-[#9164FF] focus:ring-[#9164FF]/25'
                    }`}
                  />
                  {errors.email && (
                    <p id="contact-email-error" className="mt-1.5 text-xs text-[#F56473]">
                      {errors.email}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-5">
                <label
                  htmlFor="contact-project-type"
                  className="block text-sm font-medium text-white"
                >
                  Project type
                </label>
                <select
                  id="contact-project-type"
                  name="projectType"
                  value={values.projectType}
                  aria-invalid={Boolean(errors.projectType)}
                  onChange={(e) => {
                    setValues((prev) => ({ ...prev, projectType: e.target.value }));
                    if (errors.projectType) {
                      setErrors((prev) => ({ ...prev, projectType: undefined }));
                    }
                  }}
                  className="mt-2 block w-full cursor-pointer rounded-xl border border-white/10 bg-[#1F2333] px-4 py-3 text-sm text-white transition-colors focus:border-[#9164FF] focus:outline-none focus:ring-2 focus:ring-[#9164FF]/25"
                >
                  {SITE_CONFIG.contact.projectTypes.map((type) => (
                    <option key={type} value={type} className="bg-[#171A27] text-white">
                      {type}
                    </option>
                  ))}
                </select>
                {errors.projectType && (
                  <p className="mt-1.5 text-xs text-[#F56473]">{errors.projectType}</p>
                )}
              </div>

              <div className="mt-5">
                <label
                  htmlFor="contact-message"
                  className="block text-sm font-medium text-white"
                >
                  Message
                </label>
                <textarea
                  id="contact-message"
                  name="message"
                  rows={5}
                  required
                  value={values.message}
                  aria-invalid={Boolean(errors.message)}
                  aria-describedby={errors.message ? 'contact-message-error' : undefined}
                  onChange={(e) => {
                    setValues((prev) => ({ ...prev, message: e.target.value }));
                    if (errors.message) setErrors((prev) => ({ ...prev, message: undefined }));
                  }}
                  placeholder="Tell us briefly about your project, goals, or timeline."
                  className={`mt-2 block w-full resize-y rounded-xl border bg-[#1F2333] px-4 py-3 text-sm text-white placeholder-[#A5AAB9]/60 transition-colors focus:outline-none focus:ring-2 ${
                    errors.message
                      ? 'border-[#F56473] focus:ring-[#F56473]/30'
                      : 'border-white/10 focus:border-[#9164FF] focus:ring-[#9164FF]/25'
                  }`}
                />
                {errors.message && (
                  <p id="contact-message-error" className="mt-1.5 text-xs text-[#F56473]">
                    {errors.message}
                  </p>
                )}
              </div>

              {/* Feedback states */}
              {submitState.status === 'success' && (
                <div
                  role="status"
                  className="mt-5 flex items-start gap-3 rounded-xl border border-[#46D291]/30 bg-[#46D291]/10 p-4 text-sm text-[#46D291]"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <p>{submitState.message}</p>
                </div>
              )}

              {submitState.status === 'saved_no_email' && (
                <div
                  role="status"
                  className="mt-5 flex items-start gap-3 rounded-xl border border-[#46D291]/30 bg-[#46D291]/10 p-4 text-sm text-[#46D291]"
                >
                  <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <p>{submitState.message}</p>
                </div>
              )}

              {submitState.status === 'error' && (
                <div
                  role="alert"
                  className="mt-5 flex items-start gap-3 rounded-xl border border-[#F56473]/35 bg-[#F56473]/10 p-4 text-sm text-[#F56473]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <p>{submitState.message}</p>
                </div>
              )}

              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-[#A5AAB9]">
                  Protected by server-side validation and spam filtering.
                </p>
                <button
                  type="submit"
                  disabled={submitState.status === 'submitting'}
                  className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#9164FF] px-6 py-3 text-sm font-medium text-white whitespace-nowrap transition-colors duration-200 hover:bg-[#8152f5] disabled:cursor-not-allowed disabled:opacity-65"
                >
                  {submitState.status === 'submitting' ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Sending...
                    </>
                  ) : (
                    <>
                      Send Message
                      <Send className="h-4 w-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
