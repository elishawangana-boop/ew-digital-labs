export interface NavItem {
  label: string;
  href: string;
}

export interface ServiceItem {
  id: string;
  number: string;
  title: string;
  description: string;
  capabilities: string[];
  icon: 'code' | 'globe' | 'cpu' | 'layers';
  accent: 'violet' | 'blue' | 'cyan' | 'green';
}

export type DevelopmentStatus = 'In Development' | 'Completed';

export interface ProductItem {
  id: string;
  name: string;
  tagline: string;
  description: string;
  status: DevelopmentStatus;
  category: string;
  platform: string;
  image: string;
  imageAlt: string;
  /**
   * Leave empty or null until the official store listing or product URL is live.
   * When unset, the UI provides an honest inquiry action instead of a fake link.
   */
  externalUrl: string | null;
  externalUrlLabel: string;
  highlights: string[];
  details: string[];
}

export interface ProcessStep {
  number: string;
  title: string;
  description: string;
  icon: 'compass' | 'wrench' | 'rocket';
}

export interface ProjectItem {
  id: string;
  title: string;
  summary: string;
  status: DevelopmentStatus;
  category: string;
  image: string;
  imageAlt: string;
  productId?: string;
}

export interface SocialLink {
  id: string;
  label: string;
  /** Leave empty until the official profile URL is active. Only configured URLs are rendered. */
  url: string;
}

export const SITE_ASSETS = {
  heroVisual: '/src/assets/images/ew_hero_abstract_tech_1798035486751.jpg',
  studioWorkspace: '/src/assets/images/ew_studio_workspace_1798035487333.jpg',
  digitalControlMockup: '/src/assets/images/ew_digital_control_mockup_1798035487189.jpg',
  ogShareCard: '/src/assets/images/ew_og_share_card_1798038635366.jpg',
} as const;

export const SITE_CONFIG = {
  companyName: 'EW Digital Labs',
  founder: 'Elisha Wangana',
  identity: 'Independent Software Development Studio',
  tagline: 'Technology designed to make a difference.',
  heroSupport:
    'We build innovative software, websites and intelligent digital solutions.',
  aboutHeading: 'Building technology with purpose.',
  aboutDescription:
    'EW Digital Labs is an independent technology studio focused on developing practical software, modern websites and intelligent digital solutions that solve real-world problems.',
  contact: {
    heading: 'Have a project in mind?',
    supportingText: "Let's turn your idea into a digital solution.",
    /**
     * Optional public contact details. Leave empty to omit until finalized.
     * Never hardcode unverified addresses or telephone numbers.
     */
    email: '',
    location: '',
    availabilityNote: 'Accepting inquiries for software, web, and automation projects.',
    endpoint: '/api/contact',
    /**
     * Optional Cloudflare Turnstile public site key for extra bot protection on Cloudflare Pages.
     * Leave empty until configured in Cloudflare dashboard.
     */
    turnstileSiteKey: '',
    projectTypes: [
      'Software Development',
      'Website Development',
      'AI & Automation',
      'Custom Digital Solutions',
      'Digital Control Inquiry',
      'General Inquiry',
    ],
  },
  navigation: [
    { label: 'Home', href: '#home' },
    { label: 'About', href: '#about' },
    { label: 'Services', href: '#services' },
    { label: 'Products', href: '#products' },
    { label: 'Contact', href: '#contact' },
  ] as NavItem[],
  services: [
    {
      id: 'software-development',
      number: '01.',
      title: 'Software Development',
      description:
        'Dependable software engineered around real workflows, clarity, and long-term maintainability.',
      capabilities: [
        'Android applications',
        'Custom software',
        'Business applications',
      ],
      icon: 'code',
      accent: 'violet',
    },
    {
      id: 'website-development',
      number: '02.',
      title: 'Website Development',
      description:
        'Fast, responsive web experiences designed to establish credibility and serve users on every device.',
      capabilities: [
        'Business websites',
        'Responsive web applications',
        'Digital platforms',
      ],
      icon: 'globe',
      accent: 'blue',
    },
    {
      id: 'ai-automation',
      number: '03.',
      title: 'AI & Automation',
      description:
        'Practical automation and intelligent tooling that remove repetitive work and streamline operations.',
      capabilities: [
        'AI-powered solutions',
        'Intelligent automation',
        'Workflow optimization',
      ],
      icon: 'cpu',
      accent: 'cyan',
    },
    {
      id: 'custom-digital-solutions',
      number: '04.',
      title: 'Custom Digital Solutions',
      description:
        'Focused product engineering and technical guidance tailored to unique operational goals.',
      capabilities: [
        'Tailored digital products',
        'Technology consulting',
        'Custom client solutions',
      ],
      icon: 'layers',
      accent: 'green',
    },
  ] as ServiceItem[],
  processSteps: [
    {
      number: '01.',
      title: 'Discovery',
      description:
        'Define goals, practical scope, and technical requirements before writing code.',
      icon: 'compass',
    },
    {
      number: '02.',
      title: 'Build',
      description:
        'Design and engineer clean, maintainable software with clear progress milestones.',
      icon: 'wrench',
    },
    {
      number: '03.',
      title: 'Launch',
      description:
        'Verify quality, deploy securely, and hand over a dependable digital product.',
      icon: 'rocket',
    },
  ] as ProcessStep[],
  products: [
    {
      id: 'digital-control',
      name: 'Digital Control',
      tagline: 'Take Charge. Stay Focused.',
      description:
        'Take Charge. Stay Focused. Digital Control is designed to help people manage digital distractions and build healthier technology habits.',
      status: 'In Development',
      category: 'Digital Wellbeing & Productivity',
      platform: 'Android',
      image: SITE_ASSETS.digitalControlMockup,
      imageAlt:
        'Minimal dark smartphone displaying concentric violet, cyan, and emerald focus rings representing Digital Control',
      externalUrl: null,
      externalUrlLabel: 'View Release Page',
      highlights: [
        'Intentional focus workflows',
        'Distraction management',
        'Healthier daily screen habits',
      ],
      details: [
        'Focused session controls designed to help reduce unplanned screen checking.',
        'Clear, minimal interface built around calm habits rather than noisy notifications.',
        'Currently in active development — release timing and store link will be published here once finalized.',
      ],
    },
  ] as ProductItem[],
  projects: [
    {
      id: 'project-digital-control',
      title: 'Digital Control',
      summary:
        'A digital wellbeing and productivity application designed to reduce everyday distractions and encourage healthier technology habits.',
      status: 'In Development',
      category: 'Product Engineering · Android',
      image: SITE_ASSETS.digitalControlMockup,
      imageAlt: 'Digital Control mobile application concept render',
      productId: 'digital-control',
    },
  ] as ProjectItem[],
  /**
   * Populate active URLs here when official social profiles are ready.
   * Empty entries are intentionally omitted from the UI so no dead links appear.
   */
  socialLinks: [
    { id: 'github', label: 'GitHub', url: '' },
    { id: 'linkedin', label: 'LinkedIn', url: '' },
    { id: 'x', label: 'X', url: '' },
  ] as SocialLink[],
} as const;
