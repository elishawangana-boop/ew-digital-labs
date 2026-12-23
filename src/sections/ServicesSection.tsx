import { ArrowUpRight, Code2, Cpu, Globe, Layers } from 'lucide-react';
import { SITE_CONFIG, type ServiceItem } from '../config/siteConfig';

interface ServicesSectionProps {
  onSelectService: (serviceTitle: string) => void;
}

const ACCENT_MAP: Record<ServiceItem['accent'], { icon: string; hoverBorder: string; index: string }> = {
  violet: {
    icon: 'text-[#9164FF] bg-[#9164FF]/10 border-[#9164FF]/20',
    hoverBorder: 'hover:border-[#9164FF]/35',
    index: 'text-[#9164FF]',
  },
  blue: {
    icon: 'text-[#4B91FF] bg-[#4B91FF]/10 border-[#4B91FF]/20',
    hoverBorder: 'hover:border-[#4B91FF]/35',
    index: 'text-[#4B91FF]',
  },
  cyan: {
    icon: 'text-[#3CCDDC] bg-[#3CCDDC]/10 border-[#3CCDDC]/20',
    hoverBorder: 'hover:border-[#3CCDDC]/35',
    index: 'text-[#3CCDDC]',
  },
  green: {
    icon: 'text-[#46D291] bg-[#46D291]/10 border-[#46D291]/20',
    hoverBorder: 'hover:border-[#46D291]/35',
    index: 'text-[#46D291]',
  },
};

function renderServiceIcon(icon: ServiceItem['icon']) {
  switch (icon) {
    case 'code':
      return <Code2 className="h-5 w-5" aria-hidden="true" />;
    case 'globe':
      return <Globe className="h-5 w-5" aria-hidden="true" />;
    case 'cpu':
      return <Cpu className="h-5 w-5" aria-hidden="true" />;
    case 'layers':
      return <Layers className="h-5 w-5" aria-hidden="true" />;
  }
}

export function ServicesSection({ onSelectService }: ServicesSectionProps) {
  return (
    <section
      id="services"
      aria-labelledby="services-heading"
      className="border-b border-white/[0.06] bg-[#0C0E17] py-20 sm:py-24 lg:py-28"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-medium tracking-wide text-[#9164FF]">
              Core Capabilities
            </p>
            <h2
              id="services-heading"
              className="mt-3 font-display text-[clamp(1.85rem,3vw,2.6rem)] font-semibold leading-tight tracking-tight text-white"
            >
              Services built for modern teams.
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-[#A5AAB9] sm:text-base">
            Focused engineering across software, web platforms, and practical automation.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2">
          {SITE_CONFIG.services.map((service) => {
            const accent = ACCENT_MAP[service.accent];
            return (
              <article
                key={service.id}
                className={`group flex h-full flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#171A27] p-7 transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#1a1e2e] sm:p-8 ${accent.hoverBorder}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-4">
                    <span
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-xl border ${accent.icon}`}
                    >
                      {renderServiceIcon(service.icon)}
                    </span>
                    <span className={`font-display text-sm font-semibold tabular-nums ${accent.index}`}>
                      {service.number}
                    </span>
                  </div>

                  <h3 className="mt-6 font-display text-xl font-semibold tracking-tight text-white">
                    {service.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#A5AAB9] sm:text-[15px]">
                    {service.description}
                  </p>

                  <ul className="mt-6 space-y-2 border-t border-white/[0.07] pt-5 text-sm text-[#A5AAB9]">
                    {service.capabilities.map((capability) => (
                      <li key={capability} className="flex items-center gap-2.5">
                        <span
                          aria-hidden="true"
                          className="h-1 w-1 rounded-full bg-white/40 shrink-0"
                        />
                        <span>{capability}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-7 pt-1">
                  <button
                    type="button"
                    onClick={() => onSelectService(service.title)}
                    className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-white transition-colors hover:text-[#9164FF]"
                  >
                    Discuss {service.title}
                    <ArrowUpRight
                      className="h-4 w-4 text-[#A5AAB9] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#9164FF]"
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
