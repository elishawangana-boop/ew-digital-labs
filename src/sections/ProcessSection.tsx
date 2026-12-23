import { Compass, Rocket, Wrench } from 'lucide-react';
import { SITE_CONFIG } from '../config/siteConfig';

function renderStepIcon(icon: 'compass' | 'wrench' | 'rocket') {
  switch (icon) {
    case 'compass':
      return <Compass className="h-5 w-5" aria-hidden="true" />;
    case 'wrench':
      return <Wrench className="h-5 w-5" aria-hidden="true" />;
    case 'rocket':
      return <Rocket className="h-5 w-5" aria-hidden="true" />;
  }
}

export function ProcessSection() {
  return (
    <section
      id="process"
      aria-labelledby="process-heading"
      className="border-b border-white/[0.06] bg-[#0C0E17] py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-medium tracking-wide text-[#4B91FF]">
              How We Work
            </p>
            <h2
              id="process-heading"
              className="mt-2 font-display text-[clamp(1.65rem,2.6vw,2.2rem)] font-semibold leading-tight tracking-tight text-white"
            >
              A clear path from idea to launch.
            </h2>
          </div>
          <p className="max-w-sm text-sm text-[#A5AAB9]">
            Simple, transparent delivery across every stage of a build.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          {SITE_CONFIG.processSteps.map((step) => (
            <div
              key={step.number}
              className="rounded-2xl border border-white/[0.08] bg-[#171A27] p-6 transition-colors duration-200 hover:border-white/20"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-[#1F2333] text-[#4B91FF]">
                  {renderStepIcon(step.icon)}
                </span>
                <span className="font-display text-sm font-semibold text-[#A5AAB9] tabular-nums">
                  {step.number}
                </span>
              </div>
              <h3 className="mt-5 font-display text-lg font-semibold text-white">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#A5AAB9]">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
