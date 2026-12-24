import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  Phone,
  Video,
} from 'lucide-react';
import {
  loadSystemSettings,
  submitConsultationRequest,
  triggerPlatformEmailAlert,
} from '../lib/platformApi';
import { DEFAULT_SYSTEM_SETTINGS, type SystemSettings } from '../lib/platformTypes';
import { EMAIL_REGEX } from '../lib/inquiries';

interface ConsultationBookingPageProps {
  onBack: () => void;
  onRequestWebsite: () => void;
}

export function ConsultationBookingPage({
  onBack,
  onRequestWebsite,
}: ConsultationBookingPageProps) {
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SYSTEM_SETTINGS);
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [preferredTime, setPreferredTime] = useState('10:00');
  const [format, setFormat] = useState<'online' | 'phone'>('online');
  const [topic, setTopic] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  useEffect(() => {
    void loadSystemSettings().then((s) => {
      setSettings(s);
      if (s.consultationSlots.length > 0) {
        setPreferredTime(s.consultationSlots[0]);
      }
    });
  }, []);

  const todayIso = new Date().toISOString().split('T')[0];

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');

    if (honeypot.trim().length > 0) {
      setError('Submission could not be accepted.');
      return;
    }
    if (clientName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!EMAIL_REGEX.test(clientEmail.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!preferredDate) {
      setError('Please select a preferred date.');
      return;
    }
    if (!preferredTime) {
      setError('Please select a preferred time.');
      return;
    }
    if (topic.trim().length < 5) {
      setError('Please tell us briefly what you would like to discuss.');
      return;
    }

    setSubmitting(true);
    try {
      const saved = await submitConsultationRequest({
        clientName: clientName.trim(),
        clientEmail: clientEmail.trim(),
        clientPhone: clientPhone.trim(),
        preferredDate,
        preferredTime,
        timezone: settings.consultationTimezone,
        format,
        topic: topic.trim(),
      });

      await triggerPlatformEmailAlert('/api/consultation-notify', {
        refCode: saved.refCode,
        clientName: clientName.trim(),
        clientEmail: clientEmail.trim(),
        preferredDate,
        preferredTime,
        timezone: settings.consultationTimezone,
        format,
        website: honeypot,
      });

      setSubmittedRef(saved.refCode);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setError('Could not save your consultation request right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedRef) {
    return (
      <main className="mx-auto max-w-2xl px-5 py-16 sm:px-8 sm:py-24">
        <div className="rounded-2xl border border-[#46D291]/30 bg-[#171A27] p-8 sm:p-10">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[#46D291]/30 bg-[#46D291]/10 text-[#46D291]">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </span>
          <p className="mt-6 text-xs font-medium text-[#3CCDDC] tabular-nums">
            Reference: {submittedRef}
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold text-white">
            Consultation Requested
          </h1>
          <p className="mt-4 text-base leading-relaxed text-[#A5AAB9]">
            Thank you. Your consultation request for{' '}
            <span className="text-white">{preferredDate}</span> at{' '}
            <span className="text-white">
              {preferredTime} ({settings.consultationTimezone})
            </span>{' '}
            has been received.
          </p>
          <p className="mt-3 rounded-xl border border-white/[0.08] bg-[#1F2333] p-4 text-sm text-[#A5AAB9]">
            This slot is <strong className="text-white">not yet confirmed</strong>.
            EW Digital Labs will review availability and confirm the appointment
            or propose an alternative time.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onRequestWebsite}
              className="inline-flex cursor-pointer items-center justify-center rounded-xl bg-[#9164FF] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#8152f5]"
            >
              Submit Full Website Brief
            </button>
            <button
              type="button"
              onClick={onBack}
              className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-white/12 bg-[#1F2333] px-5 py-2.5 text-sm font-medium text-white hover:border-white/25"
            >
              Back to Home
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl px-5 py-12 sm:px-8 sm:py-16">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-[#A5AAB9] transition-colors hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to Website
      </button>

      <header className="mt-6">
        <p className="text-xs font-medium text-[#4B91FF]">
          Consultation · {settings.consultationTimezone}
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          Book a Consultation
        </h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#A5AAB9] sm:text-base">
          Request an initial discovery call. Available slots operate on a
          request-and-confirmation basis until our team confirms your time.
        </p>
      </header>

      <form
        noValidate
        onSubmit={handleSubmit}
        className="mt-8 rounded-2xl border border-white/[0.08] bg-[#171A27] p-6 sm:p-8"
      >
        <div className="sr-only" aria-hidden="true">
          <label htmlFor="con-hp">Leave empty</label>
          <input
            id="con-hp"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="c-name" className="block text-sm font-medium text-white">
              Full name *
            </label>
            <input
              id="c-name"
              type="text"
              required
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Your name"
              className="mt-1.5 block w-full rounded-xl border border-white/10 bg-[#1F2333] px-4 py-2.5 text-sm text-white placeholder-[#A5AAB9]/60 focus:border-[#9164FF] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="c-email" className="block text-sm font-medium text-white">
              Email address *
            </label>
            <input
              id="c-email"
              type="email"
              required
              value={clientEmail}
              onChange={(e) => setClientEmail(e.target.value)}
              placeholder="you@company.com"
              className="mt-1.5 block w-full rounded-xl border border-white/10 bg-[#1F2333] px-4 py-2.5 text-sm text-white placeholder-[#A5AAB9]/60 focus:border-[#9164FF] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="c-phone" className="block text-sm font-medium text-white">
              WhatsApp / phone
            </label>
            <input
              id="c-phone"
              type="tel"
              value={clientPhone}
              onChange={(e) => setClientPhone(e.target.value)}
              placeholder="+254 7XX XXX XXX"
              className="mt-1.5 block w-full rounded-xl border border-white/10 bg-[#1F2333] px-4 py-2.5 text-sm text-white placeholder-[#A5AAB9]/60 focus:border-[#9164FF] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="c-date" className="block text-sm font-medium text-white">
              Preferred date *
            </label>
            <div className="relative mt-1.5">
              <Calendar
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A5AAB9]"
                aria-hidden="true"
              />
              <input
                id="c-date"
                type="date"
                min={todayIso}
                required
                value={preferredDate}
                onChange={(e) => setPreferredDate(e.target.value)}
                className="block w-full rounded-xl border border-white/10 bg-[#1F2333] py-2.5 pl-10 pr-4 text-sm text-white focus:border-[#9164FF] focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="mt-5">
          <span className="block text-sm font-medium text-white">
            Preferred time ({settings.consultationTimezone}) *
          </span>
          <p className="mt-1 text-xs text-[#A5AAB9]">
            Typical consultation days: {settings.consultationDays.join(', ')}
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2.5 sm:grid-cols-6">
            {settings.consultationSlots.map((slot) => (
              <button
                key={slot}
                type="button"
                aria-pressed={preferredTime === slot}
                onClick={() => setPreferredTime(slot)}
                className={`inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border px-3 py-2.5 text-xs font-medium tabular-nums transition-colors ${
                  preferredTime === slot
                    ? 'border-[#4B91FF] bg-[#4B91FF]/20 text-white'
                    : 'border-white/10 bg-[#1F2333] text-[#A5AAB9] hover:text-white'
                }`}
              >
                <Clock className="h-3 w-3" aria-hidden="true" />
                {slot}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5">
          <span className="block text-sm font-medium text-white">
            Consultation format *
          </span>
          <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              aria-pressed={format === 'online'}
              onClick={() => setFormat('online')}
              className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 text-left text-sm transition-colors ${
                format === 'online'
                  ? 'border-[#9164FF] bg-[#9164FF]/15 text-white'
                  : 'border-white/10 bg-[#1F2333] text-[#A5AAB9] hover:text-white'
              }`}
            >
              <Video className="h-4 w-4 text-[#9164FF]" aria-hidden="true" />
              <div>
                <p className="font-medium text-white">Online Consultation</p>
                <p className="text-xs text-[#A5AAB9]">Meeting link shared upon confirmation</p>
              </div>
            </button>
            <button
              type="button"
              aria-pressed={format === 'phone'}
              onClick={() => setFormat('phone')}
              className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 text-left text-sm transition-colors ${
                format === 'phone'
                  ? 'border-[#9164FF] bg-[#9164FF]/15 text-white'
                  : 'border-white/10 bg-[#1F2333] text-[#A5AAB9] hover:text-white'
              }`}
            >
              <Phone className="h-4 w-4 text-[#3CCDDC]" aria-hidden="true" />
              <div>
                <p className="font-medium text-white">Phone Consultation</p>
                <p className="text-xs text-[#A5AAB9]">We will call your provided number</p>
              </div>
            </button>
          </div>
        </div>

        <div className="mt-5">
          <label htmlFor="c-topic" className="block text-sm font-medium text-white">
            What would you like to discuss? *
          </label>
          <textarea
            id="c-topic"
            rows={4}
            required
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Briefly share your project idea, timeline, or questions..."
            className="mt-1.5 block w-full rounded-xl border border-white/10 bg-[#1F2333] px-4 py-2.5 text-sm text-white placeholder-[#A5AAB9]/60 focus:border-[#9164FF] focus:outline-none"
          />
        </div>

        {error && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2 rounded-xl border border-[#F56473]/30 bg-[#F56473]/10 p-3.5 text-sm text-[#F56473]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-[#A5AAB9]">
            Appointments are confirmed manually after reviewing availability.
          </p>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#9164FF] px-6 py-3 text-sm font-medium text-white hover:bg-[#8152f5] disabled:opacity-65"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Requesting...
              </>
            ) : (
              'Request Consultation'
            )}
          </button>
        </div>
      </form>
    </main>
  );
}
