import { ArrowLeft } from 'lucide-react';
import { SITE_CONFIG } from '../config/siteConfig';

interface LegalPageProps {
  type: 'privacy' | 'terms';
  onBack: () => void;
  onContact: () => void;
}

export function LegalPage({ type, onBack, onContact }: LegalPageProps) {
  const isPrivacy = type === 'privacy';
  const title = isPrivacy ? 'Privacy Policy' : 'Terms of Service';

  return (
    <main className="mx-auto max-w-3xl px-5 py-16 sm:px-8 sm:py-24">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-[#A5AAB9] transition-colors hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to Home
      </button>

      <header className="mt-8 border-b border-white/[0.08] pb-8">
        <p className="text-xs font-medium text-[#9164FF]">
          {SITE_CONFIG.companyName} · Legal
        </p>
        <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          {title}
        </h1>
        <p className="mt-3 text-sm text-[#A5AAB9]">
          Last updated: December 2026
        </p>
      </header>

      {isPrivacy ? (
        <article className="mt-10 space-y-8 text-[15px] leading-relaxed text-[#A5AAB9]">
          <section>
            <h2 className="font-display text-xl font-semibold text-white">
              1. Information We Collect
            </h2>
            <p className="mt-3">
              When you submit an inquiry through the {SITE_CONFIG.companyName}{' '}
              contact form, we process only the details you choose to provide:
              your name, email address, selected project type, and message. We
              do not require account registration or collect unnecessary
              personal profiles on this website.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-white">
              2. How We Use Information
            </h2>
            <p className="mt-3">
              Submitted inquiry information is used solely to evaluate and
              respond to your request regarding software development, web
              development, AI and automation, custom digital solutions, or
              product inquiries such as Digital Control. We do not sell, rent,
              or trade personal data with third parties.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-white">
              3. Security & Server-Side Processing
            </h2>
            <p className="mt-3">
              Contact submissions are transmitted over HTTPS and processed
              through server-side validation and spam protection checks before
              being forwarded to a configured delivery channel. Private
              credentials and configuration secrets are never exposed in the
              browser.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-white">
              4. Data Retention & Requests
            </h2>
            <p className="mt-3">
              We retain inquiry correspondence only for as long as necessary to
              respond to your message or meet legitimate legal obligations. To
              request updates or deletion of information you submitted, reach
              out through our contact section.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-white">
              5. Policy Updates
            </h2>
            <p className="mt-3">
              As {SITE_CONFIG.companyName} launches products such as Digital
              Control, dedicated product privacy notices may accompany those
              applications. Updates to this website policy will be posted on
              this page.
            </p>
          </section>
        </article>
      ) : (
        <article className="mt-10 space-y-8 text-[15px] leading-relaxed text-[#A5AAB9]">
          <section>
            <h2 className="font-display text-xl font-semibold text-white">
              1. Acceptance of Terms
            </h2>
            <p className="mt-3">
              By accessing the {SITE_CONFIG.companyName} website, you agree to
              use it lawfully and in accordance with these Terms of Service. If
              you do not agree with these terms, please refrain from using the
              site.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-white">
              2. Website Content & Intellectual Property
            </h2>
            <p className="mt-3">
              All brand assets, text, visual materials, software concepts, and
              designs presented on this website—including references to Digital
              Control—remain the property of {SITE_CONFIG.companyName} unless
              explicitly stated otherwise. Unauthorized reproduction or misuse
              is prohibited.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-white">
              3. Products in Development
            </h2>
            <p className="mt-3">
              Products marked as “In Development” are actively being designed
              and built. Features, availability, platforms, and release timing
              may evolve before public launch. Website descriptions do not
              constitute a binding commitment to a specific release date.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-white">
              4. Project Inquiries
            </h2>
            <p className="mt-3">
              Submitting a project inquiry does not establish a client
              relationship or service agreement. Any commercial engagement is
              governed by a separate written agreement outlining scope,
              deliverables, and terms.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-white">
              5. Limitation of Liability
            </h2>
            <p className="mt-3">
              This website is provided on an “as is” basis without warranties of
              any kind. {SITE_CONFIG.companyName} is not liable for indirect or
              consequential damages arising from the use of, or inability to
              use, this website.
            </p>
          </section>
        </article>
      )}

      <div className="mt-14 rounded-2xl border border-white/[0.08] bg-[#171A27] p-6 sm:p-8">
        <h3 className="font-display text-lg font-semibold text-white">
          Questions about these {isPrivacy ? 'privacy practices' : 'terms'}?
        </h3>
        <p className="mt-2 text-sm text-[#A5AAB9]">
          Use our project inquiry form to send a message directly to{' '}
          {SITE_CONFIG.companyName}.
        </p>
        <button
          type="button"
          onClick={onContact}
          className="mt-5 inline-flex cursor-pointer items-center justify-center rounded-xl bg-[#9164FF] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#8152f5]"
        >
          Go to Contact Form
        </button>
      </div>
    </main>
  );
}
