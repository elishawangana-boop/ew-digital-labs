import { useEffect, useState } from 'react';
import { AdminDashboardPage } from './components/AdminDashboardPage';
import { ClientPortalPage } from './components/ClientPortalPage';
import { ConsultationBookingPage } from './components/ConsultationBookingPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { LegalPage } from './components/LegalPage';
import { ProductDetailDrawer } from './components/ProductDetailDrawer';
import { WebsiteRequestWizard } from './components/WebsiteRequestWizard';
import { SITE_CONFIG, type ProductItem } from './config/siteConfig';
import { AboutSection } from './sections/AboutSection';
import { ContactSection } from './sections/ContactSection';
import { HeroSection } from './sections/HeroSection';
import { PortfolioSection } from './sections/PortfolioSection';
import { ProcessSection } from './sections/ProcessSection';
import { ProductsSection } from './sections/ProductsSection';
import { ServicesSection } from './sections/ServicesSection';
import { WebsiteRequestCtaSection } from './sections/WebsiteRequestCtaSection';

type AppRoute =
  | '/'
  | '/privacy'
  | '/terms'
  | '/admin'
  | '/request-website'
  | '/book-consultation'
  | '/portal';

function normalizePath(pathname: string): AppRoute {
  const cleaned = pathname.replace(/\/+$/, '') || '/';
  if (cleaned === '/privacy') return '/privacy';
  if (cleaned === '/terms') return '/terms';
  if (cleaned === '/admin') return '/admin';
  if (cleaned === '/request-website') return '/request-website';
  if (cleaned === '/book-consultation') return '/book-consultation';
  if (cleaned === '/portal') return '/portal';
  return '/';
}

export default function App() {
  const [currentPath, setCurrentPath] = useState<AppRoute>(() =>
    typeof window !== 'undefined' ? normalizePath(window.location.pathname) : '/'
  );
  const [activeSection, setActiveSection] = useState<string>('home');
  const [preferredProjectType, setPreferredProjectType] = useState<string>(
    SITE_CONFIG.contact.projectTypes[0]
  );
  const [selectedProduct, setSelectedProduct] = useState<ProductItem | null>(null);

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(normalizePath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (currentPath !== '/') return;

    const sectionIds = ['home', 'about', 'services', 'process', 'products', 'work', 'contact'];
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
          if (id === 'work') {
            setActiveSection('products');
          } else if (id === 'process') {
            setActiveSection('services');
          } else {
            setActiveSection(id);
          }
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

  const navigateRoute = (path: AppRoute) => {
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

  const handleOpenProductDetails = (productId: string) => {
    const found = SITE_CONFIG.products.find((item) => item.id === productId) || null;
    setSelectedProduct(found);
  };

  const handleProjectAction = (projectTitle: string, productId?: string) => {
    if (productId) {
      handleOpenProductDetails(productId);
      return;
    }
    handleInquireProduct(projectTitle);
  };

  return (
    <ErrorBoundary>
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
          onRequestWebsite={() => navigateRoute('/request-website')}
          onBookConsultation={() => navigateRoute('/book-consultation')}
          onOpenPortal={() => navigateRoute('/portal')}
        />

        {currentPath === '/' && (
          <main id="main-content">
            <HeroSection
              onExploreWork={() => scrollToSection('#products')}
              onContact={() => scrollToSection('#contact')}
            />
            <AboutSection />
            <ServicesSection onSelectService={handleSelectService} />
            <ProcessSection />
            <WebsiteRequestCtaSection
              onRequestWebsite={() => navigateRoute('/request-website')}
              onBookConsultation={() => navigateRoute('/book-consultation')}
              onExploreWork={() => scrollToSection('#work')}
            />
            <ProductsSection
              onInquireProduct={handleInquireProduct}
              onOpenProductDetails={handleOpenProductDetails}
            />
            <PortfolioSection onProjectAction={handleProjectAction} />
            <ContactSection preferredProjectType={preferredProjectType} />
          </main>
        )}

        {currentPath === '/request-website' && (
          <WebsiteRequestWizard
            onBack={() => navigateRoute('/')}
            onBookConsultation={() => navigateRoute('/book-consultation')}
            onOpenPrivacy={() => navigateRoute('/privacy')}
            onOpenPortal={() => navigateRoute('/portal')}
          />
        )}

        {currentPath === '/book-consultation' && (
          <ConsultationBookingPage
            onBack={() => navigateRoute('/')}
            onRequestWebsite={() => navigateRoute('/request-website')}
          />
        )}

        {currentPath === '/portal' && (
          <ClientPortalPage
            onBack={() => navigateRoute('/')}
            onRequestWebsite={() => navigateRoute('/request-website')}
            onBookConsultation={() => navigateRoute('/book-consultation')}
          />
        )}

        {(currentPath === '/privacy' || currentPath === '/terms') && (
          <LegalPage
            type={currentPath === '/privacy' ? 'privacy' : 'terms'}
            onBack={() => navigateRoute('/')}
            onContact={() => scrollToSection('#contact')}
          />
        )}

        {currentPath === '/admin' && (
          <AdminDashboardPage onBack={() => navigateRoute('/')} />
        )}

        <Footer
          onNavigate={scrollToSection}
          onOpenLegal={(path) => navigateRoute(path)}
          onOpenAdmin={() => navigateRoute('/admin')}
          onRequestWebsite={() => navigateRoute('/request-website')}
          onBookConsultation={() => navigateRoute('/book-consultation')}
          onOpenPortal={() => navigateRoute('/portal')}
        />

        <ProductDetailDrawer
          product={selectedProduct}
          onClose={() => setSelectedProduct(null)}
          onInquire={handleInquireProduct}
        />
      </div>
    </ErrorBoundary>
  );
}
