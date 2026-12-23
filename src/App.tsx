import { useEffect, useState } from 'react';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { LegalPage } from './components/LegalPage';
import { SITE_CONFIG } from './config/siteConfig';
import { AboutSection } from './sections/AboutSection';
import { ContactSection } from './sections/ContactSection';
import { HeroSection } from './sections/HeroSection';
import { PortfolioSection } from './sections/PortfolioSection';
import { ProductsSection } from './sections/ProductsSection';
import { ServicesSection } from './sections/ServicesSection';

function normalizePath(pathname: string): '/' | '/privacy' | '/terms' {
  const cleaned = pathname.replace(/\/+$/, '') || '/';
  if (cleaned === '/privacy') return '/privacy';
  if (cleaned === '/terms') return '/terms';
  return '/';
}

export default function App() {
  const [currentPath, setCurrentPath] = useState<'/' | '/privacy' | '/terms'>(() =>
    typeof window !== 'undefined' ? normalizePath(window.location.pathname) : '/'
  );
  const [activeSection, setActiveSection] = useState<string>('home');
  const [preferredProjectType, setPreferredProjectType] = useState<string>(
    SITE_CONFIG.contact.projectTypes[0]
  );

  // Sync browser back/forward navigation
  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(normalizePath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Update active section indicator as the user scrolls on the main page
  useEffect(() => {
    if (currentPath !== '/') return;

    const sectionIds = ['home', 'about', 'services', 'products', 'work', 'contact'];
    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length > 0) {
          const id = visible[0].target.id;
          // Map portfolio scroll anchor cleanly to Products in top nav
          setActiveSection(id === 'work' ? 'products' : id);
        }
      },
      {
        rootMargin: '-25% 0px -55% 0px',
        threshold: [0.1, 0.25, 0.5],
      }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [currentPath]);

  const scrollToSection = (href: string) => {
    const targetId = href.replace('#', '');
    if (currentPath !== '/') {
      window.history.pushState({}, '', `/#${targetId}`);
      setCurrentPath('/');
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const el = document.getElementById(targetId);
          el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      });
      return;
    }

    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      window.history.replaceState({}, '', `#${targetId}`);
    }
  };

  const openLegalPage = (path: '/privacy' | '/terms') => {
    window.history.pushState({}, '', path);
    setCurrentPath(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectService = (serviceTitle: string) => {
    setPreferredProjectType(serviceTitle);
    scrollToSection('#contact');
  };

  const handleInquireProduct = (productName: string) => {
    if (productName === 'Digital Control') {
      setPreferredProjectType('Digital Control Inquiry');
    }
    scrollToSection('#contact');
  };

  const handleProjectAction = (projectTitle: string, productId?: string) => {
    if (productId) {
      scrollToSection('#products');
      return;
    }
    handleInquireProduct(projectTitle);
  };

  return (
    <div className="min-h-screen bg-[#0C0E17] text-white">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-[#9164FF] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to content
      </a>

      <Header
        activeSection={activeSection}
        currentPath={currentPath}
        onNavigate={scrollToSection}
      />

      {currentPath === '/' ? (
        <main id="main-content">
          <HeroSection
            onExploreWork={() => scrollToSection('#products')}
            onContact={() => scrollToSection('#contact')}
          />
          <AboutSection />
          <ServicesSection onSelectService={handleSelectService} />
          <ProductsSection onInquireProduct={handleInquireProduct} />
          <PortfolioSection onProjectAction={handleProjectAction} />
          <ContactSection preferredProjectType={preferredProjectType} />
        </main>
      ) : (
        <LegalPage
          type={currentPath === '/privacy' ? 'privacy' : 'terms'}
          onBack={() => {
            window.history.pushState({}, '', '/');
            setCurrentPath('/');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onContact={() => scrollToSection('#contact')}
        />
      )}

      <Footer onNavigate={scrollToSection} onOpenLegal={openLegalPage} />
    </div>
  );
}
