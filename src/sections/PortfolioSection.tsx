import { useState } from 'react';
import { ArrowRight, FolderOpen } from 'lucide-react';
import { SITE_CONFIG, type DevelopmentStatus } from '../config/siteConfig';
import { SafeImage } from '../components/SafeImage';

type ProjectFilter = 'All' | DevelopmentStatus;

interface PortfolioSectionProps {
  onProjectAction: (projectTitle: string, productId?: string) => void;
}

const FILTERS: { label: string; value: ProjectFilter }[] = [
  { label: 'All Work', value: 'All' },
  { label: 'In Development', value: 'In Development' },
  { label: 'Completed', value: 'Completed' },
];

export function PortfolioSection({ onProjectAction }: PortfolioSectionProps) {
  const [activeFilter, setActiveFilter] = useState<ProjectFilter>('All');

  const filteredProjects =
    activeFilter === 'All'
      ? SITE_CONFIG.projects
      : SITE_CONFIG.projects.filter((project) => project.status === activeFilter);

  return (
    <section
      id="work"
      aria-labelledby="work-heading"
      className="border-b border-white/[0.06] bg-[#0C0E17] py-20 sm:py-24 lg:py-28"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-medium tracking-wide text-[#46D291]">
              Portfolio
            </p>
            <h2
              id="work-heading"
              className="mt-3 font-display text-[clamp(1.85rem,3vw,2.6rem)] font-semibold leading-tight tracking-tight text-white"
            >
              Selected Work.
            </h2>
          </div>

          {/* Interactive filter controls */}
          <div
            role="group"
            aria-label="Filter projects by status"
            className="inline-flex w-fit items-center gap-1 rounded-xl border border-white/[0.08] bg-[#171A27] p-1"
          >
            {FILTERS.map((filter) => {
              const isSelected = activeFilter === filter.value;
              return (
                <button
                  key={filter.value}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setActiveFilter(filter.value)}
                  className={`cursor-pointer rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors duration-200 ${
                    isSelected
                      ? 'bg-[#1F2333] text-white'
                      : 'text-[#A5AAB9] hover:text-white'
                  }`}
                >
                  {filter.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-10">
          {filteredProjects.length > 0 ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filteredProjects.map((project) => (
                <article
                  key={project.id}
                  className="group flex h-full flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#171A27] transition-all duration-200 hover:-translate-y-0.5 hover:border-white/20"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[#10131f]">
                    <SafeImage
                      src={project.image}
                      alt={project.imageAlt}
                      loading="lazy"
                      fallbackTitle={project.title}
                      className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-6">
                    <div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium">
                        <span
                          className={
                            project.status === 'In Development'
                              ? 'text-[#FFAF50]'
                              : 'text-[#46D291]'
                          }
                        >
                          {project.status}
                        </span>
                        <span aria-hidden="true" className="text-white/25">
                          ·
                        </span>
                        <span className="text-[#A5AAB9]">{project.category}</span>
                      </div>

                      <h3 className="mt-3 font-display text-xl font-semibold tracking-tight text-white">
                        {project.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#A5AAB9]">
                        {project.summary}
                      </p>
                    </div>

                    <div className="mt-6 border-t border-white/[0.07] pt-4">
                      <button
                        type="button"
                        onClick={() => onProjectAction(project.title, project.productId)}
                        className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-white transition-colors hover:text-[#9164FF]"
                      >
                        {project.productId ? 'View Product Overview' : 'Inquire About Project'}
                        <ArrowRight className="h-4 w-4 text-[#A5AAB9]" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#171A27] px-6 py-16 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/10 bg-[#1F2333] text-[#A5AAB9]">
                <FolderOpen className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 font-display text-lg font-semibold text-white">
                No completed projects published yet.
              </h3>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-[#A5AAB9]">
                We only showcase real studio work. Completed public releases will
                appear here as they ship.
              </p>
              <button
                type="button"
                onClick={() => setActiveFilter('In Development')}
                className="mt-6 cursor-pointer rounded-xl border border-white/12 bg-[#1F2333] px-4 py-2 text-sm font-medium text-white transition-colors hover:border-white/25"
              >
                View In-Development Work
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
