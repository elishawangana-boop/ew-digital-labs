import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Smartphone,
  X,
} from 'lucide-react';
import type { ProductItem } from '../config/siteConfig';
import {
  EMAIL_REGEX,
  notifyServerWaitlistEmail,
  submitWaitlistSignup,
} from '../lib/inquiries';
import { SafeImage } from './SafeImage';

interface ProductDetailDrawerProps {
  product: ProductItem | null;
  onClose: () => void;
  onInquire: (productName: string) => void;
}

export function ProductDetailDrawer({
  product,
  onClose,
  onInquire,
}: ProductDetailDrawerProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedState, setSubmittedState] = useState<
    'idle' | 'saved_only' | 'saved_and_emailed'
  >('idle');

  useEffect(() => {
    if (!product) return;
    setName('');
    setEmail('');
    setHoneypot('');
    setError('');
    setSubmittedState('idle');

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [product, onClose]);

  if (!product) return null;

  const handleWaitlistSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');

    if (honeypot.trim().length > 0) {
      setError('Submission could not be accepted.');
      return;
    }

    const cleanedEmail = email.trim();
    if (!EMAIL_REGEX.test(cleanedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (name.trim().length > 100) {
      setError('Name must be 100 characters or fewer.');
      return;
    }

    setSubmitting(true);
    try {
      await submitWaitlistSignup({
        email: cleanedEmail,
        name: name.trim(),
        productId: 'digital-control',
      });

      const emailResult = await notifyServerWaitlistEmail({
        email: cleanedEmail,
        name: name.trim(),
        productId: 'digital-control',
        website: honeypot,
      });

      setSubmittedState(emailResult === 'sent' ? 'saved_and_emailed' : 'saved_only');
      setEmail('');
      setName('');
    } catch {
      setError('Could not save your early-access request right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-drawer-title"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Close product details"
        onClick={onClose}
        className="absolute inset-0 cursor-pointer bg-[#0C0E17]/75 backdrop-blur-sm"
      />

      {/* Drawer panel */}
      <div className="relative z-10 flex h-full w-full max-w-xl flex-col overflow-y-auto border-l border-white/[0.1] bg-[#0C0E17] p-6 shadow-2xl sm:p-8">
        <div className="flex items-center justify-between gap-4 border-b border-white/[0.08] pb-5">
          <div className="flex items-center gap-2 text-xs font-medium">
            <span className="text-[#FFAF50]">{product.status}</span>
            <span aria-hidden="true" className="text-white/25">
              ·
            </span>
            <span className="text-[#A5AAB9]">{product.platform}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-[#171A27] text-[#A5AAB9] transition-colors hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-6 overflow-hidden rounded-2xl border border-white/[0.08] bg-[#171A27]">
          <div className="aspect-[16/10] w-full overflow-hidden">
            <SafeImage
              src={product.image}
              alt={product.imageAlt}
              loading="lazy"
              fallbackTitle={product.name}
              fallbackIcon={<Smartphone className="h-5 w-5" aria-hidden="true" />}
              className="h-full w-full object-cover object-center"
            />
          </div>
        </div>

        <h2
          id="product-drawer-title"
          className="mt-6 font-display text-3xl font-semibold tracking-tight text-white"
        >
          {product.name}
        </h2>
        <p className="mt-2 text-sm font-medium text-[#3CCDDC]">{product.category}</p>
        <p className="mt-4 text-sm leading-relaxed text-[#A5AAB9] sm:text-[15px]">
          {product.description}
        </p>

        <div className="mt-6 border-t border-white/[0.08] pt-6">
          <h3 className="font-display text-base font-semibold text-white">
            Planned Focus Areas
          </h3>
          <ul className="mt-3 space-y-2.5 text-sm text-[#A5AAB9]">
            {product.details.map((detail) => (
              <li key={detail} className="flex items-start gap-2.5">
                <span
                  aria-hidden="true"
                  className="mt-2 h-1.5 w-1.5 rounded-full bg-[#46D291] shrink-0"
                />
                <span>{detail}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Early-Access Waitlist */}
        <div className="mt-8 rounded-2xl border border-white/[0.08] bg-[#171A27] p-6">
          <h3 className="font-display text-lg font-semibold text-white">
            Join Early Access
          </h3>
          <p className="mt-1.5 text-sm text-[#A5AAB9]">
            Leave your email to be notified when {product.name} is ready for release.
          </p>

          {submittedState !== 'idle' ? (
            <div
              role="status"
              className="mt-5 flex items-start gap-3 rounded-xl border border-[#46D291]/30 bg-[#46D291]/10 p-4 text-sm text-[#46D291]"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>
                {submittedState === 'saved_and_emailed'
                  ? 'You are on the early-access list. A studio notification has also been sent.'
                  : 'You are on the early-access list and your request is saved in our studio inbox.'}
              </p>
            </div>
          ) : (
            <form noValidate onSubmit={handleWaitlistSubmit} className="mt-5 space-y-3.5">
              <div className="sr-only" aria-hidden="true">
                <label htmlFor="waitlist-website">Leave empty</label>
                <input
                  id="waitlist-website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor="waitlist-name" className="block text-xs font-medium text-[#A5AAB9]">
                  Name (optional)
                </label>
                <input
                  id="waitlist-name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="mt-1.5 block w-full rounded-xl border border-white/10 bg-[#1F2333] px-3.5 py-2.5 text-sm text-white placeholder-[#A5AAB9]/60 focus:border-[#9164FF] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="waitlist-email" className="block text-xs font-medium text-[#A5AAB9]">
                  Email address
                </label>
                <input
                  id="waitlist-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="you@example.com"
                  className="mt-1.5 block w-full rounded-xl border border-white/10 bg-[#1F2333] px-3.5 py-2.5 text-sm text-white placeholder-[#A5AAB9]/60 focus:border-[#9164FF] focus:outline-none"
                />
              </div>

              {error && (
                <div role="alert" className="flex items-start gap-2 text-xs text-[#F56473]">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#9164FF] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#8152f5] disabled:opacity-65"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Saving...
                  </>
                ) : (
                  'Request Early Access'
                )}
              </button>
            </form>
          )}
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-white/[0.08] pt-5">
          <span className="text-xs text-[#A5AAB9]">Need to discuss a partnership or question?</span>
          <button
            type="button"
            onClick={() => {
              onClose();
              onInquire(product.name);
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-white transition-colors hover:text-[#9164FF]"
          >
            Contact Studio
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
