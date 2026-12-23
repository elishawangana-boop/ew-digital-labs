import { SITE_ASSETS, SITE_CONFIG } from '../config/siteConfig';
import { SafeImage } from '../components/SafeImage';

export function AboutSection() {
  return (
    <section
      id="about"
      aria-labelledby="about-heading"
      className="border-b border-white/[0.06] bg-[#0C0E17] py-20 sm:py-24 lg:py-28"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="order-2 lg:order-1 lg:col-span-5">
            <div className="relative h-full overflow-hidden rounded-2xl border border-white/[0.08] bg-[#171A27]">
              <div className="aspect-[4/3] h-full w-full lg:aspect-auto">
                <SafeImage
                  src={SITE_ASSETS.studioWorkspace}
                  alt="Minimalist dark software engineering studio with smoked glass and subtle violet and blue architectural lighting"
                  loading="lazy"
                  fallbackTitle="EW Digital Labs Studio"
                  className="h-full w-full object-cover object-center"
                />
              </div>
            </div>
          </div>

          <div className="order-1 flex flex-col justify-center lg:order-2 lg:col-span-7">
            <p className="text-xs font-medium tracking-wide text-[#4B91FF]">
              About the Studio
            </p>
            <h2
              id="about-heading"
              className="mt-3 font-display text-[clamp(1.85rem,3vw,2.6rem)] font-semibold leading-tight tracking-tight text-white"
            >
              {SITE_CONFIG.aboutHeading}
            </h2>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#A5AAB9] sm:text-lg">
              {SITE_CONFIG.aboutDescription}
            </p>

            <div className="mt-10 grid grid-cols-1 gap-6 border-t border-white/[0.08] pt-8 sm:grid-cols-2">
              <div>
                <p className="text-xs font-medium text-[#A5AAB9]">Founder</p>
                <p className="mt-1.5 font-display text-base font-semibold text-white">
                  {SITE_CONFIG.founder}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-[#A5AAB9]">Focus</p>
                <p className="mt-1.5 font-display text-base font-semibold text-white">
                  Software · Web · Intelligent Systems
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
