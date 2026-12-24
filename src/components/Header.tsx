import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { SITE_CONFIG } from '../config/siteConfig';
import { BrandLogo } from './BrandLogo';

interface HeaderProps {
  activeSection: string;
  currentPath: string;
  onNavigate: (href: string) => void;
  onRequestWebsite: () => void;
  onBookConsultation: () => void;
  onOpenPortal: () => void;
}

export function Header({
  activeSection,
  currentPath,
  onNavigate,
  onRequestWebsite,
  onBookConsultation,
  onOpenPortal,
}: HeaderProps) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 16);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleLinkClick = (href: string) => {
    setMobileMenuOpen(false);
    onNavigate(href);
  };

  const isHomeRoute = currentPath === '/';

  return (
    <header
      className={`sticky top-0 z-50 transition-colors duration-200 ${
        isScrolled || mobileMenuOpen
          ? 'border-b border-white/[0.08] bg-[#0C0E17]/92 backdrop-blur-md'
          : 'border-b border-transparent bg-[#0C0E17]/70 backdrop-blur-sm'
      }`}
    >
      <div className="mx-auto flex h-[64px] max-w-6xl items-center justify-between gap-8 px-5 sm:px-8 md:h-[72px]">
        {/* Zone 1: Brand mark */}
        <a
          href="#home"
          onClick={(e) => {
            e.preventDefault();
            handleLinkClick('#home');
          }}
          className="rounded-md focus-visible:outline-[#9164FF]"
          aria-label="EW Digital Labs home"
        >
          <BrandLogo />
        </a>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-7 md:flex"
        >
          {SITE_CONFIG.navigation.map((item) => {
            const sectionId = item.href.replace('#', '');
            const isActive = isHomeRoute && activeSection === sectionId;
            return (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  handleLinkClick(item.href);
                }}
                aria-current={isActive ? 'location' : undefined}
                className={`relative py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-200 ${
                  isActive ? 'text-white' : 'text-[#A5AAB9] hover:text-white'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-0.5 h-px bg-[#9164FF]"
                  />
                )}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action on desktop + menu toggle on mobile */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onRequestWebsite}
            className="hidden cursor-pointer rounded-xl bg-[#9164FF] px-4 py-2 text-sm font-medium text-white whitespace-nowrap shrink-0 transition-colors duration-200 hover:bg-[#8152f5] md:inline-flex"
          >
            Request a Website
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation-panel"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-[#171A27] text-white transition-colors hover:bg-[#1F2333] md:hidden"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Responsive mobile drawer */}
      {mobileMenuOpen && (
        <nav
          id="mobile-navigation-panel"
          aria-label="Mobile navigation"
          className="border-t border-white/[0.08] bg-[#0C0E17] px-5 pb-6 pt-3 md:hidden"
        >
          <div className="flex flex-col divide-y divide-white/[0.06]">
            {SITE_CONFIG.navigation.map((item) => {
              const sectionId = item.href.replace('#', '');
              const isActive = isHomeRoute && activeSection === sectionId;
              return (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={(e) => {
                    e.preventDefault();
                    handleLinkClick(item.href);
                  }}
                  className={`flex min-h-[48px] items-center text-base font-medium transition-colors ${
                    isActive ? 'text-[#9164FF]' : 'text-[#A5AAB9] hover:text-white'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onBookConsultation();
              }}
              className="flex min-h-[48px] cursor-pointer items-center text-left text-base font-medium text-[#A5AAB9] transition-colors hover:text-white"
            >
              Book a Consultation
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenPortal();
              }}
              className="flex min-h-[48px] cursor-pointer items-center text-left text-base font-medium text-[#A5AAB9] transition-colors hover:text-white"
            >
              Client Portal
            </button>
          </div>
          <div className="mt-5">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onRequestWebsite();
              }}
              className="flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-xl bg-[#9164FF] px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-[#8152f5]"
            >
              Request a Website
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}
