import { SITE_CONFIG } from '../config/siteConfig';
import { BrandLogo } from './BrandLogo';

interface FooterProps {
  onNavigate: (href: string) => void;
  onOpenLegal: (path: '/privacy' | '/terms') => void;
  onOpenAdmin: () => void;
  onRequestWebsite: () => void;
  onBookConsultation: () => void;
  onOpenPortal: () => void;
}

export function Footer({
  onNavigate,
  onOpenLegal,
  onOpenAdmin,
  onRequestWebsite,
  onBookConsultation,
  onOpenPortal,
}: FooterProps) {
  const currentYear = new Date().getFullYear();
  const activeSocialLinks = SITE_CONFIG.socialLinks.filter(
    (item) => item.url && item.url.trim().length > 0 && /^https?:\/\//i.test(item.url.trim())
  );

  return (
    <footer className="border-t border-white/[0.08] bg-[#0C0E17]">
      <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
        <div className="grid grid-cols-1 gap-12 md:grid-cols-12 md:gap-8">
          {/* Brand summary */}
          <div className="md:col-span-4">
            <a
              href="#home"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('#home');
              }}
              className="inline-flex rounded-md"
              aria-label="EW Digital Labs home"
            >
              <BrandLogo />
            </a>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#A5AAB9]">
              {SITE_CONFIG.tagline}
            </p>
            <p className="mt-2 text-xs text-[#A5AAB9]/80">
              {SITE_CONFIG.identity} · Founded by {SITE_CONFIG.founder}
            </p>

            {activeSocialLinks.length > 0 && (
              <div className="mt-6 flex flex-wrap items-center gap-5">
                {activeSocialLinks.map((social) => (
                  <a
                    key={social.id}
                    href={social.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-medium text-[#A5AAB9] transition-colors hover:text-white"
                  >
                    {social.label}
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* Quick Navigation */}
          <div className="md:col-span-2">
            <h2 className="text-sm font-semibold text-white">Navigation</h2>
            <ul className="mt-4 space-y-3">
              {SITE_CONFIG.navigation.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(item.href);
                    }}
                    className="text-sm text-[#A5AAB9] transition-colors hover:text-white"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Services */}
          <div className="md:col-span-3">
            <h2 className="text-sm font-semibold text-white">Services</h2>
            <ul className="mt-4 space-y-3">
              {SITE_CONFIG.services.map((service) => (
                <li key={service.id}>
                  <a
                    href="#services"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('#services');
                    }}
                    className="text-sm text-[#A5AAB9] transition-colors hover:text-white"
                  >
                    {service.title}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Platform & Products */}
          <div className="md:col-span-3">
            <h2 className="text-sm font-semibold text-white">Start a Project</h2>
            <ul className="mt-4 space-y-3">
              <li>
                <a
                  href="/request-website"
                  onClick={(e) => {
                    e.preventDefault();
                    onRequestWebsite();
                  }}
                  className="text-sm text-[#A5AAB9] transition-colors hover:text-white"
                >
                  Request a Website
                </a>
              </li>
              <li>
                <a
                  href="/book-consultation"
                  onClick={(e) => {
                    e.preventDefault();
                    onBookConsultation();
                  }}
                  className="text-sm text-[#A5AAB9] transition-colors hover:text-white"
                >
                  Book a Consultation
                </a>
              </li>
              <li>
                <a
                  href="/portal"
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenPortal();
                  }}
                  className="text-sm text-[#A5AAB9] transition-colors hover:text-white"
                >
                  Client Portal
                </a>
              </li>
              {SITE_CONFIG.products.map((product) => (
                <li key={product.id}>
                  <a
                    href="#products"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('#products');
                    }}
                    className="text-sm text-[#A5AAB9] transition-colors hover:text-white"
                  >
                    {product.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-14 flex flex-col gap-4 border-t border-white/[0.08] pt-8 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-[#A5AAB9] tabular-nums">
            © {currentYear} {SITE_CONFIG.companyName}. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center gap-6">
            <a
              href="/privacy"
              onClick={(e) => {
                e.preventDefault();
                onOpenLegal('/privacy');
              }}
              className="text-xs font-medium text-[#A5AAB9] transition-colors hover:text-white"
            >
              Privacy Policy
            </a>
            <a
              href="/terms"
              onClick={(e) => {
                e.preventDefault();
                onOpenLegal('/terms');
              }}
              className="text-xs font-medium text-[#A5AAB9] transition-colors hover:text-white"
            >
              Terms of Service
            </a>
            <a
              href="/portal"
              onClick={(e) => {
                e.preventDefault();
                onOpenPortal();
              }}
              className="text-xs font-medium text-[#A5AAB9] transition-colors hover:text-white"
            >
              Client Portal
            </a>
            <a
              href="/admin"
              onClick={(e) => {
                e.preventDefault();
                onOpenAdmin();
              }}
              className="text-xs font-medium text-[#A5AAB9]/80 transition-colors hover:text-[#9164FF]"
            >
              Studio Admin
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
