import { ArrowRight, Calendar, Globe } from 'lucide-react';

interface WebsiteRequestCtaSectionProps {
  onRequestWebsite: () => void;
  onBookConsultation: () => void;
  onExploreWork: () => void;
}

export function WebsiteRequestCtaSection({
  onRequestWebsite,
  onBookConsultation,
  onExploreWork,
}: WebsiteRequestCtaSectionProps) {
  return (
    <section
      id="website-request"
      aria-labelledby="website-cta-heading"
      className="border-b border-white/[0.06] bg-[#0C0E17] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="relative overflow-hidden rounded-2xl border border-[#9164FF]/25 bg-[#171A27] p-8 sm:p-12 lg:p-14">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#9164FF]/15 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-[#4B91FF]/10 blur-3xl"
          />

          <div className="relative max-w-3xl">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#3CCDDC]">
              <Globe className="h-4 w-4" aria-hidden="true" />
              <span>Website Development Service</span>
            </div>

            <h2
              id="website-cta-heading"
              className="mt-4 font-display text-[clamp(1.9rem,3.4vw,2.85rem)] font-semibold leading-tight tracking-tight text-white"
            >
              Let&apos;s Build Your Website
            </h2>

            <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#A5AAB9] sm:text-lg">
              Have an idea, business or organization that needs a professional
              online presence? Tell us what you envision. Let&apos;s turn your
              idea into a digital experience.
            </p>

            <div className="mt-8 flex flex-col gap-3.5 sm:flex-row sm:flex-wrap sm:items-center">
              <button
                type="button"
                onClick={onRequestWebsite}
                className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#9164FF] px-6 py-3 text-sm font-medium text-white whitespace-nowrap transition-colors duration-200 hover:bg-[#8152f5]"
              >
                Request a Website
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onBookConsultation}
                className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#1F2333] px-6 py-3 text-sm font-medium text-white whitespace-nowrap transition-colors duration-200 hover:border-white/30"
              >
                <Calendar className="h-4 w-4 text-[#4B91FF]" aria-hidden="true" />
                Book a Consultation
              </button>

              <button
                type="button"
                onClick={onExploreWork}
                className="inline-flex min-h-[48px] cursor-pointer items-center justify-center px-3 py-3 text-sm font-medium text-[#A5AAB9] whitespace-nowrap transition-colors hover:text-white"
              >
                Explore Our Work
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
