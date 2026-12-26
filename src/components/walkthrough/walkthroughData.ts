export interface WalkthroughStep {
  id: number;
  code: string;
  label: string;
  title: string;
  description: string;
  shortLabel: string;
}

export const WALKTHROUGH_INTRO = {
  eyebrow: 'THE BRIEFREADY WORKFLOW / 01—05',
  heading: 'From messy conversations to crystal-clear project briefs.',
  subtitle:
    'Five steps to transform scattered client requests into verified requirements, aligned expectations and protected project scope.',
};

export const WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    id: 0,
    code: '01',
    label: '01 / INPUT',
    shortLabel: 'INPUT',
    title: 'Every project starts with a conversation.',
    description:
      'Paste a client conversation, upload a screenshot or share a voice note. BriefReady brings everything into one place.',
  },
  {
    id: 1,
    code: '02',
    label: '02 / ANALYZE',
    shortLabel: 'ANALYZE',
    title: 'Turn every message into a clear requirement.',
    description:
      'AI extracts requirements, verifies them against the original conversation and identifies unclear or missing information.',
  },
  {
    id: 2,
    code: '03',
    label: '03 / CLARIFY',
    shortLabel: 'CLARIFY',
    title: 'Stop guessing. Start getting answers.',
    description:
      'Share a client portal with structured questions and let clients clarify exactly what they need.',
  },
  {
    id: 3,
    code: '04',
    label: '04 / STRUCTURE',
    shortLabel: 'STRUCTURE',
    title: 'Everything your project needs. Finally in one place.',
    description:
      'Turn verified requirements into a structured, editable project brief that both client and developer can understand.',
  },
  {
    id: 4,
    code: '05',
    label: '05 / PROTECT',
    shortLabel: 'PROTECT',
    title: 'Keep the agreed scope from becoming a moving target.',
    description:
      'Freeze the approved brief, verify document integrity and detect new requests that change the original scope.',
  },
];

export const WALKTHROUGH_FINALE = {
  journey: ['CONVERSATION', 'CLARITY', 'AGREEMENT', 'PROTECTED SCOPE'],
  heading: 'Less confusion. Better projects.',
  subtitle: 'Give every project a clearer beginning.',
  ctaLabel: 'Build your first brief →',
};

export const DEMO_CONVERSATION_MESSAGE =
  'Hey! I need an e-commerce website for my clothing brand. Customers should be able to browse products, add things to cart and pay online. Also need an admin panel. Something modern, maybe like Zara. Need it soon!';

export interface DemoRequirement {
  id: string;
  title: string;
  status: 'CONFIRMED' | 'UNCLEAR' | 'MISSING';
  quote?: string;
}

export const DEMO_REQUIREMENTS: DemoRequirement[] = [
  {
    id: 'req-browse',
    title: 'Product browsing',
    status: 'CONFIRMED',
    quote: 'Customers should be able to browse products',
  },
  {
    id: 'req-cart',
    title: 'Shopping cart',
    status: 'CONFIRMED',
    quote: 'add things to cart',
  },
  {
    id: 'req-pay',
    title: 'Online payments',
    status: 'UNCLEAR',
    quote: 'pay online',
  },
  {
    id: 'req-admin',
    title: 'Admin panel',
    status: 'CONFIRMED',
    quote: 'Also need an admin panel',
  },
  {
    id: 'req-timeline',
    title: 'Delivery timeline',
    status: 'MISSING',
  },
];

export const DEMO_PAYMENT_OPTIONS = [
  'Razorpay',
  'Stripe',
  'PayPal',
  'Not decided yet',
] as const;

export const DEMO_BRIEF_SECTIONS = [
  {
    title: 'PROJECT OBJECTIVES',
    items: [
      { text: 'Build an online clothing store.', provenance: 'VERIFIED QUOTE' },
    ],
  },
  {
    title: 'FUNCTIONAL REQUIREMENTS',
    items: [
      { text: 'Product catalogue.', provenance: 'VERIFIED QUOTE' },
      { text: 'Shopping cart.', provenance: 'VERIFIED QUOTE' },
      { text: 'Razorpay payment integration.', provenance: 'CLIENT ANSWER' },
      { text: 'Admin dashboard.', provenance: 'VERIFIED QUOTE' },
    ],
  },
  {
    title: 'TECHNICAL REQUIREMENTS',
    items: [
      {
        text: 'To be defined based on agreed specifications.',
        provenance: 'TO BE DEFINED',
      },
    ],
  },
  {
    title: 'PROJECT CONSTRAINTS',
    items: [
      {
        text: 'Timeline requires client confirmation.',
        provenance: 'TO BE CONFIRMED',
      },
    ],
  },
];

export const DEMO_SCOPE_PREVIEW = {
  // Clearly labeled fictional example hash — never represented as live backend output.
  hashLabel: 'DEMO SHA-256 PREVIEW (FICTIONAL)',
  hashValue: '9f86d081 · 884c7d65 · 9a2feaa0 · c55ad015',
  incomingRequest: 'Can we also add a mobile application?',
  detectedFeature: 'Mobile application',
};
