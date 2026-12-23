import { ArrowDownRight, ArrowRight } from 'lucide-react';
import { SITE_ASSETS, SITE_CONFIG } from '../config/siteConfig';
import { SafeImage } from '../components/SafeImage';

interface HeroSectionProps {
  onExploreWork: () => void;
  onContact: () => void;
}

export function HeroSection({ onExploreWork, onContact }: HeroSectionProps) {
  return (
    <section
      id="home"
      aria-labelledby="hero-heading"
      className="relative overflow-hidden border-b border-white/[0.06] bg-[#0C0E17]"
    >
      {/* Subtle atmospheric glow and architectural grid */}
      <div aria-hidden="true" className="ew-surface-glow pointer-events-none absolute inset-0" />
      <div aria-hidden="true" className="ew-subtle-grid pointer-events-none absolute inset-0 opacity-60" />

      <div className="relative mx-auto max-w-6xl px-5 pb-16 pt-12 sm:px-8 sm:pb-24 sm:pt-16 lg:pb-28 lg:pt-20">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Primary editorial column */}
          <div className="lg:col-span-6">
            <p className="text-sm font-medium text-[#A5AAB9]">
              <span>{SITE_CONFIG.identity}</span>
              <span aria-hidden="true" className="mx-2 text-white/25">
                ·
              </span>
              <span className="text-[#9164FF]">Founded by {SITE_CONFIG.founder}</span>
            </p>

            <h1
              id="hero-heading"
              className="mt-5 font-display text-[clamp(2.35rem,4.4vw,3.85rem)] font-semibold leading-[1.08] tracking-tight text-white"
            >
              {SITE_CONFIG.tagline}
            </h1>

            <p className="mt-6 max-w-xl text-base leading-relaxed text-[#A5AAB9] sm:text-lg">
              {SITE_CONFIG.heroSupport}
            </p>

            <div className="mt-9 flex flex-col gap-3.5 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={onExploreWork}
                className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#9164FF] px-6 py-3 text-sm font-medium text-white whitespace-nowrap transition-all duration-200 hover:bg-[#8152f5] active:scale-[0.99]"
              >
                Explore Our Work
                <ArrowDownRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onContact}
                className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/12 bg-[#171A27]/80 px-6 py-3 text-sm font-medium text-white whitespace-nowrap transition-all duration-200 hover:border-white/25 hover:bg-[#1F2333]"
              >
                Get In Touch
                <ArrowRight className="h-4 w-4 text-[#A5AAB9]" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Focal visual anchor */}
          <div className="lg:col-span-6">
            <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#171A27]">
              <div className="aspect-[16/10] w-full overflow-hidden">
                <SafeImage
                  src={SITE_ASSETS.heroVisual}
                  alt="Futuristic architectural smoked glass sculpture lit with subtle violet, blue, and cyan reflections"
                  loading="eager"
                  fallbackTitle="EW Digital Labs"
                  className="h-full w-full object-cover object-center transition-transform duration-700 hover:scale-[1.02]"
                />
              </div>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0C0E17]/45 via-transparent to-transparent"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
