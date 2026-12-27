import type {
  BlockingWeight,
  Category,
  ConfirmedItem,
  InterpretationOption,
  MissingItem,
  UnclearItem,
} from './schemas';

export type ProjectType =
  | 'website'
  | 'mobile_app'
  | 'logo_design'
  | 'game_dev'
  | 'video_edit'
  | 'ai_automation'
  | 'general';

export interface ChecklistField {
  field: string;
  label: string;
  blocking: BlockingWeight;
  question: string;
  options: [] | [InterpretationOption, InterpretationOption, InterpretationOption];
  detectionPatterns: RegExp[];
  coveredByCategories?: Category[];
}

export const WEBSITE_CHECKLIST: ChecklistField[] = [
  {
    field: 'goal',
    label: 'Primary project goal',
    blocking: 'high',
    question: 'What is the primary goal of this website (leads, online sales, or info)?',
    options: [
      { key: 'A', text: 'Generate inquiries / bookings' },
      { key: 'B', text: 'Sell products or accept online payments' },
      { key: 'C', text: 'Share business information & credibility' },
    ],
    detectionPatterns: [
      /\b(goal|objective|purpose|generate leads|get bookings|sell online|showcase|attract customers)\b/i,
    ],
  },
  {
    field: 'audience',
    label: 'Target audience',
    blocking: 'medium',
    question: 'Who is the primary target audience for this project?',
    options: [
      { key: 'A', text: 'Local walk-in or neighborhood customers' },
      { key: 'B', text: 'Online retail consumers (B2C)' },
      { key: 'C', text: 'Business clients / partners (B2B)' },
    ],
    detectionPatterns: [/\b(audience|customers|users|b2b|b2c|shoppers|patients|students)\b/i],
    coveredByCategories: ['audience'],
  },
  {
    field: 'pages',
    label: 'Page list / sitemap',
    blocking: 'high',
    question: 'How many pages and which sections does the website need?',
    options: [
      { key: 'A', text: '1 landing page' },
      { key: 'B', text: '3 to 5 core pages' },
      { key: 'C', text: '6 or more pages' },
    ],
    detectionPatterns: [
      /\b((?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s*[- ]pages?|single[- ]page|sitemap|home|about|pricing|faq|contact page)\b/i,
    ],
  },
  {
    field: 'features',
    label: 'Required features & integrations',
    blocking: 'high',
    question: 'Which interactive features or integrations are required in phase 1?',
    options: [
      { key: 'A', text: 'Static pages + contact form only' },
      { key: 'B', text: 'CMS / blog or booking integration' },
      { key: 'C', text: 'User accounts, cart, or online payments' },
    ],
    detectionPatterns: [
      /\b(login|auth|payment|checkout|contact form|booking|blog|cms|cart|search|dashboard)\b/i,
    ],
    coveredByCategories: ['feature'],
  },
  {
    field: 'content_owner',
    label: 'Content ownership (copy & photos)',
    blocking: 'high',
    question: 'Who will provide the written copy, photos, and product details?',
    options: [
      { key: 'A', text: 'Client provides all text and photos' },
      { key: 'B', text: 'Client provides raw notes; builder formats copy' },
      { key: 'C', text: 'Builder writes copy and sources imagery' },
    ],
    detectionPatterns: [
      /\b(provide.*(?:photos|text|copy|content|images)|copywriting|content ready|we have photos)\b/i,
    ],
    coveredByCategories: ['content'],
  },
  {
    field: 'brand_assets',
    label: 'Brand assets (logo, colors, fonts)',
    blocking: 'medium',
    question: 'What brand assets already exist for the design?',
    options: [
      { key: 'A', text: 'Logo, colors, and fonts are ready' },
      { key: 'B', text: 'Only a logo exists; palette/typography needed' },
      { key: 'C', text: 'Starting from scratch (no brand kit yet)' },
    ],
    detectionPatterns: [/\b(brand\s*(?:kit|assets|colors|guidelines)|style guide|existing logo)\b/i],
  },
  {
    field: 'deadline',
    label: 'Target launch deadline',
    blocking: 'high',
    question: 'What is your target launch date?',
    options: [
      { key: 'A', text: 'Within 1 week' },
      { key: 'B', text: 'Within 2 to 4 weeks' },
      { key: 'C', text: 'Flexible / 1+ month' },
    ],
    detectionPatterns: [/\b(deadline|launch|due date|by\s+\d|within\s+\d+)\b/i],
    coveredByCategories: ['timeline'],
  },
  {
    field: 'budget',
    label: 'Budget range',
    blocking: 'high',
    question: 'What budget range have you allocated for this build?',
    options: [
      { key: 'A', text: 'Starter (template / single page)' },
      { key: 'B', text: 'Standard (multi-page custom build)' },
      { key: 'C', text: 'Custom (integrations / e-commerce)' },
    ],
    detectionPatterns: [/\b(budget|price|cost|quote|[$₹€£]\s*\d|inr|usd)\b/i],
    coveredByCategories: ['budget'],
  },
  {
    field: 'hosting_domain',
    label: 'Domain & hosting setup',
    blocking: 'low',
    question: 'Do you already own a domain name and hosting account?',
    options: [
      { key: 'A', text: 'Yes, both domain and hosting are ready' },
      { key: 'B', text: 'Domain owned; hosting setup needed' },
      { key: 'C', text: 'Need help purchasing domain and hosting' },
    ],
    detectionPatterns: [/\b(domain|hosting|vercel|netlify|godaddy|namecheap|cloudflare|aws)\b/i],
  },
  {
    field: 'approver',
    label: 'Decision maker / sign-off owner',
    blocking: 'low',
    question: 'Who will review drafts and give final sign-off?',
    options: [
      { key: 'A', text: 'Single owner (me)' },
      { key: 'B', text: 'Two stakeholders / co-founders' },
      { key: 'C', text: 'Team or committee review' },
    ],
    detectionPatterns: [/\b(approver|sign[- ]?off|stakeholder|decision maker|partner will review)\b/i],
  },
  {
    field: 'revisions_handover',
    label: 'Revisions & post-launch handover',
    blocking: 'low',
    question: 'How many revision rounds are included, and who handles post-launch updates?',
    options: [
      { key: 'A', text: '2 revision rounds + client self-manages' },
      { key: 'B', text: '2 revision rounds + Loom training handover' },
      { key: 'C', text: 'Ongoing maintenance retainer needed' },
    ],
    detectionPatterns: [/\b(revisions?|retainer|maintenance|handover|post[- ]launch|updates)\b/i],
  },
  {
    field: 'integrations',
    label: 'Third-party CRM, payment & tool integrations',
    blocking: 'medium',
    question: 'Which third-party tools (CRM, Stripe/Razorpay, Calendly, Mailchimp) must connect?',
    options: [
      { key: 'A', text: 'None — standalone site only' },
      { key: 'B', text: 'Standard embeds (Analytics, Calendly, Mailchimp)' },
      { key: 'C', text: 'Custom API, CRM sync, or payment gateway' },
    ],
    detectionPatterns: [/\b(crm|hubspot|mailchimp|calendly|zapier|stripe|razorpay|paypal|integration)\b/i],
  },
  {
    field: 'accessibility_seo',
    label: 'SEO, multilingual & accessibility',
    blocking: 'low',
    question: 'Do you need technical SEO setup, multiple languages, or WCAG accessibility?',
    options: [
      { key: 'A', text: 'Basic on-page SEO & English only' },
      { key: 'B', text: 'Full SEO metadata + WCAG AA accessibility' },
      { key: 'C', text: 'Multilingual / multi-currency support' },
    ],
    detectionPatterns: [/\b(seo|wcag|ada|accessibility|multilingual|multi[- ]currency|languages)\b/i],
  },
  {
    field: 'references_dislikes',
    label: 'Reference sites & styles to avoid',
    blocking: 'low',
    question: 'Do you have 2–3 reference sites you like, or styles/colors to strictly avoid?',
    options: [
      { key: 'A', text: 'Will share 2–3 reference links' },
      { key: 'B', text: 'Avoid dark/heavy themes — keep bright & clean' },
      { key: 'C', text: 'Open to designer recommendation' },
    ],
    detectionPatterns: [/\b(reference|inspiration|competitor|avoid|dislike|don\'t want)\b/i],
  },
];

export const MOBILE_APP_CHECKLIST: ChecklistField[] = [
  {
    field: 'platforms',
    label: 'Target platforms (iOS / Android)',
    blocking: 'high',
    question: 'Which mobile platforms do you need at launch?',
    options: [
      { key: 'A', text: 'iOS only' },
      { key: 'B', text: 'Android only' },
      { key: 'C', text: 'Both iOS and Android' },
    ],
    detectionPatterns: [/\b(ios|android|cross[- ]platform|flutter|react native)\b/i],
    coveredByCategories: ['platform'],
  },
  {
    field: 'core_flows',
    label: 'Core screens & user flows',
    blocking: 'high',
    question: 'Which core user flows must be in v1?',
    options: [
      { key: 'A', text: '2–4 core screens (MVP)' },
      { key: 'B', text: 'Auth + profile + main feed/workflow' },
      { key: 'C', text: 'Full multi-role marketplace or booking' },
    ],
    detectionPatterns: [/\b(screens?|user flow|onboarding|login|booking|cart|notifications)\b/i],
    coveredByCategories: ['feature'],
  },
  {
    field: 'backend_api',
    label: 'Backend / API availability',
    blocking: 'high',
    question: 'Does a backend API already exist or must it be built?',
    options: [
      { key: 'A', text: 'Existing API ready to integrate' },
      { key: 'B', text: 'Managed BaaS (Firebase / Supabase) needed' },
      { key: 'C', text: 'Custom backend + admin panel needed' },
    ],
    detectionPatterns: [/\b(api|backend|database|firebase|supabase|server)\b/i],
  },
  {
    field: 'store_accounts',
    label: 'App Store / Play Store accounts',
    blocking: 'medium',
    question: 'Do you already have Apple Developer and Google Play publisher accounts?',
    options: [
      { key: 'A', text: 'Both developer accounts active' },
      { key: 'B', text: 'Only Google Play or Apple active' },
      { key: 'C', text: 'Need help setting up store accounts' },
    ],
    detectionPatterns: [/\b(app store|play store|developer account|publish)\b/i],
  },
  {
    field: 'offline_sync',
    label: 'Offline mode & third-party APIs',
    blocking: 'medium',
    question: 'Does the app need offline mode, push notifications, or CRM/ERP APIs?',
    options: [
      { key: 'A', text: 'Online-only with standard auth/push' },
      { key: 'B', text: 'Offline read cache + push notifications' },
      { key: 'C', text: 'Full offline sync + external CRM/ERP APIs' },
    ],
    detectionPatterns: [/\b(offline|sync|push notification|crm|erp|gps|maps)\b/i],
  },
  {
    field: 'compliance_privacy',
    label: 'Compliance, age rating & privacy policy',
    blocking: 'medium',
    question: 'Are there compliance rules (GDPR/HIPAA/COPPA) or app-store privacy links needed?',
    options: [
      { key: 'A', text: 'Standard privacy policy + terms URL' },
      { key: 'B', text: 'Kids/COPPA or strict GDPR data controls' },
      { key: 'C', text: 'Healthcare (HIPAA) or finance compliance' },
    ],
    detectionPatterns: [/\b(gdpr|hipaa|coppa|compliance|age rating|privacy policy)\b/i],
  },
  {
    field: 'monetization_billing',
    label: 'App monetization & in-app billing',
    blocking: 'medium',
    question: 'How will users pay or unlock features inside the app?',
    options: [
      { key: 'A', text: 'Free app (no in-app payments)' },
      { key: 'B', text: 'Stripe / external checkout' },
      { key: 'C', text: 'Apple / Google In-App Purchases & subscriptions' },
    ],
    detectionPatterns: [/\b(in[- ]app purchase|iap|subscription|monetization|freemium|stripe)\b/i],
  },
  WEBSITE_CHECKLIST.find((f) => f.field === 'audience')!,
  WEBSITE_CHECKLIST.find((f) => f.field === 'deadline')!,
  WEBSITE_CHECKLIST.find((f) => f.field === 'budget')!,
  WEBSITE_CHECKLIST.find((f) => f.field === 'approver')!,
  WEBSITE_CHECKLIST.find((f) => f.field === 'revisions_handover')!,
  WEBSITE_CHECKLIST.find((f) => f.field === 'integrations')!,
  WEBSITE_CHECKLIST.find((f) => f.field === 'references_dislikes')!,
];

export const LOGO_DESIGN_CHECKLIST: ChecklistField[] = [
  {
    field: 'brand_name',
    label: 'Exact brand name & tagline',
    blocking: 'high',
    question: 'What exact text (brand name and optional tagline) should appear in the logo?',
    options: [],
    detectionPatterns: [/\b(brand name|tagline|wordmark|called\s+["'A-Z])\b/i],
  },
  {
    field: 'style_direction',
    label: 'Logo style direction',
    blocking: 'medium',
    question: 'Which logo direction fits your brand best?',
    options: [
      { key: 'A', text: 'Wordmark / typography-only' },
      { key: 'B', text: 'Minimal icon + text combination' },
      { key: 'C', text: 'Emblem, badge, or mascot' },
    ],
    detectionPatterns: [/\b(wordmark|icon|monogram|emblem|mascot|minimalist)\b/i],
    coveredByCategories: ['design'],
  },
  {
    field: 'usage_formats',
    label: 'Usage contexts & deliverables',
    blocking: 'medium',
    question: 'Where will the logo primarily be used (web, packaging, print, signage)?',
    options: [
      { key: 'A', text: 'Digital / social & website only' },
      { key: 'B', text: 'Print, packaging & merchandise' },
      { key: 'C', text: 'Both digital and print vector formats' },
    ],
    detectionPatterns: [/\b(svg|vector|print|packaging|social media|favicon|merch)\b/i],
  },
  {
    field: 'source_ip',
    label: 'Vector source files & IP/trademark',
    blocking: 'medium',
    question: 'Which final vector files (.AI/.EPS/.SVG/.PDF) & copyright/trademark rights are needed?',
    options: [
      { key: 'A', text: 'PNG/SVG + full IP transfer on final pay' },
      { key: 'B', text: 'Full vector kit (.AI/.EPS/.SVG/.PDF) + IP' },
      { key: 'C', text: 'Full brand kit + trademark-ready variants' },
    ],
    detectionPatterns: [/\b(trademark|copyright|ip transfer|source file|ai file|eps)\b/i],
  },
  {
    field: 'brand_personality',
    label: 'Brand personality & traits to avoid',
    blocking: 'medium',
    question: 'Which 3–5 adjectives describe your brand personality (and any traits to avoid)?',
    options: [
      { key: 'A', text: 'Trustworthy, clean & corporate' },
      { key: 'B', text: 'Bold, energetic & modern' },
      { key: 'C', text: 'Warm, handmade & approachable' },
    ],
    detectionPatterns: [/\b(personality|adjectives|tone|vibe|trustworthy|edgy|playful)\b/i],
  },
  {
    field: 'color_preferences',
    label: 'Color palette & dislikes',
    blocking: 'low',
    question: 'Do you have preferred brand colors or colors to strictly avoid?',
    options: [
      { key: 'A', text: 'Client has exact hex/brand colors' },
      { key: 'B', text: 'Open to palette — avoid neon/brights' },
      { key: 'C', text: 'Designer chooses best monochrome + accent' },
    ],
    detectionPatterns: [/\b(hex|palette|color scheme|brand colors|avoid color)\b/i],
  },
  WEBSITE_CHECKLIST.find((f) => f.field === 'audience')!,
  WEBSITE_CHECKLIST.find((f) => f.field === 'deadline')!,
  WEBSITE_CHECKLIST.find((f) => f.field === 'budget')!,
  WEBSITE_CHECKLIST.find((f) => f.field === 'revisions_handover')!,
];

export const GAME_DEV_CHECKLIST: ChecklistField[] = [
  {
    field: 'dimension',
    label: 'Game dimension & art style (2D / 3D)',
    blocking: 'high',
    question: 'Should the game be 2D or 3D, and what visual style do you want?',
    options: [
      { key: 'A', text: '2D (pixel art, vector, or side-scroller)' },
      { key: 'B', text: '3D stylized / low-poly' },
      { key: 'C', text: '3D realistic / high-detail' },
    ],
    detectionPatterns: [/\b(2d|3d|pixel art|low[- ]poly|isometric|top[- ]down|side[- ]scroller)\b/i],
    coveredByCategories: ['design'],
  },
  {
    field: 'game_platforms',
    label: 'Target gaming platforms (PC / Mobile / Web)',
    blocking: 'high',
    question: 'Where should players play the game?',
    options: [
      { key: 'A', text: 'Browser / WebGL or Mobile (iOS & Android)' },
      { key: 'B', text: 'PC (Windows / Steam)' },
      { key: 'C', text: 'Console / Cross-platform' },
    ],
    detectionPatterns: [/\b(pc|steam|webgl|browser|console|ps5|xbox|switch|ios|android)\b/i],
    coveredByCategories: ['platform'],
  },
  {
    field: 'multiplayer',
    label: 'Single-player vs. multiplayer',
    blocking: 'high',
    question: 'Is this a single-player game or does it need multiplayer / leaderboards?',
    options: [
      { key: 'A', text: 'Single-player offline' },
      { key: 'B', text: 'Single-player + online leaderboards / cloud save' },
      { key: 'C', text: 'Real-time online multiplayer' },
    ],
    detectionPatterns: [/\b(single[- ]player|multiplayer|co-?op|pvp|leaderboard|offline)\b/i],
  },
  {
    field: 'game_assets',
    label: 'Game art, characters & audio ownership',
    blocking: 'medium',
    question: 'Who is providing the sprites, 3D models, animations, and sound effects?',
    options: [
      { key: 'A', text: 'Client provides art & audio' },
      { key: 'B', text: 'Use licensed store assets + light tweaks' },
      { key: 'C', text: 'Builder creates custom art & SFX' },
    ],
    detectionPatterns: [/\b(sprites|3d models|sound effects|sfx|bgm|assets ready)\b/i],
    coveredByCategories: ['content'],
  },
  {
    field: 'engine_ip',
    label: 'Engine & source code / asset licensing',
    blocking: 'medium',
    question: 'Which engine is preferred, and who owns source code & store asset licenses?',
    options: [
      { key: 'A', text: 'Unity / Godot — client owns full IP' },
      { key: 'B', text: 'Unreal / Custom — licensed store assets' },
      { key: 'C', text: 'Builder picks engine + standard IP handover' },
    ],
    detectionPatterns: [/\b(license|licensing|source code|ip|asset rights)\b/i],
  },
  {
    field: 'core_mechanics',
    label: 'Core gameplay loop & level count',
    blocking: 'high',
    question: 'How many levels/stages and what core gameplay mechanics are needed in v1?',
    options: [
      { key: 'A', text: '1 endless / arcade loop prototype' },
      { key: 'B', text: '5–10 handcrafted levels + progression' },
      { key: 'C', text: 'Full campaign + save/unlock system' },
    ],
    detectionPatterns: [/\b(levels?|stages?|gameplay|mechanics|endless|campaign|prototype)\b/i],
  },
  {
    field: 'monetization_game',
    label: 'Game monetization (free / ads / IAP)',
    blocking: 'low',
    question: 'Does the game need ads, in-app purchases, or Steam/store integration?',
    options: [
      { key: 'A', text: 'Free / demo build (no ads or IAP)' },
      { key: 'B', text: 'Rewarded ads / banner monetization' },
      { key: 'C', text: 'Paid store release or In-App Purchases' },
    ],
    detectionPatterns: [/\b(ads|admob|iap|in[- ]app|steam|monetization)\b/i],
  },
  WEBSITE_CHECKLIST.find((f) => f.field === 'deadline')!,
  WEBSITE_CHECKLIST.find((f) => f.field === 'budget')!,
  WEBSITE_CHECKLIST.find((f) => f.field === 'approver')!,
  WEBSITE_CHECKLIST.find((f) => f.field === 'revisions_handover')!,
  WEBSITE_CHECKLIST.find((f) => f.field === 'integrations')!,
  WEBSITE_CHECKLIST.find((f) => f.field === 'references_dislikes')!,
];

export const VIDEO_EDIT_CHECKLIST: ChecklistField[] = [
  {
    field: 'video_format',
    label: 'Video length & aspect ratio',
    blocking: 'high',
    question: 'What is the target length and format of the video?',
    options: [
      { key: 'A', text: 'Short-form vertical (Reels / Shorts under 60s)' },
      { key: 'B', text: 'Medium promo / explainer (1 to 3 mins)' },
      { key: 'C', text: 'Long-form YouTube / documentary (5 to 15+ mins)' },
    ],
    detectionPatterns: [/\b(reel|reels|shorts|vertical|9:16|16:9|\d+\s*(?:sec|min|minute)s?)\b/i],
  },
  {
    field: 'raw_footage',
    label: 'Raw footage, script & voiceover',
    blocking: 'high',
    question: 'Are raw clips, script, and voiceover already recorded?',
    options: [
      { key: 'A', text: 'Raw footage & script are ready' },
      { key: 'B', text: 'Footage ready; need captions & pacing' },
      { key: 'C', text: 'Need stock footage, script, or voiceover' },
    ],
    detectionPatterns: [/\b(raw footage|clips|script|voiceover|b-?roll)\b/i],
    coveredByCategories: ['content'],
  },
  {
    field: 'motion_style',
    label: 'Editing & motion graphics level',
    blocking: 'medium',
    question: 'What editing style do you want?',
    options: [
      { key: 'A', text: 'Clean cuts, color grade & subtitles' },
      { key: 'B', text: 'Fast-paced with SFX, B-roll & transitions' },
      { key: 'C', text: 'Custom 2D/3D motion graphics & animations' },
    ],
    detectionPatterns: [/\b(subtitles|captions|motion graphics|vfx|3d animation|color grade)\b/i],
    coveredByCategories: ['design'],
  },
  {
    field: 'raw_licensing',
    label: 'Raw project files & music licensing',
    blocking: 'medium',
    question: 'Do you need raw project files (.prproj/.aep) & who covers music/stock licensing?',
    options: [
      { key: 'A', text: 'Final .MP4 only (free/client music)' },
      { key: 'B', text: 'Final .MP4 + licensed stock & audio' },
      { key: 'C', text: 'Final .MP4 + raw editable project files' },
    ],
    detectionPatterns: [/\b(prproj|aep|raw project|music license|stock footage|copyright)\b/i],
  },
  {
    field: 'pacing_references',
    label: 'Pacing style & reference videos',
    blocking: 'low',
    question: 'What pacing fits best, and can you share 1–2 reference videos?',
    options: [
      { key: 'A', text: 'Fast-paced retention / hook-driven cuts' },
      { key: 'B', text: 'Calm, cinematic brand storytelling' },
      { key: 'C', text: 'Educational / talking-head + clean callouts' },
    ],
    detectionPatterns: [/\b(pacing|cinematic|fast[- ]paced|reference video|retention)\b/i],
  },
  WEBSITE_CHECKLIST.find((f) => f.field === 'deadline')!,
  WEBSITE_CHECKLIST.find((f) => f.field === 'budget')!,
  WEBSITE_CHECKLIST.find((f) => f.field === 'approver')!,
  WEBSITE_CHECKLIST.find((f) => f.field === 'revisions_handover')!,
  WEBSITE_CHECKLIST.find((f) => f.field === 'integrations')!,
  WEBSITE_CHECKLIST.find((f) => f.field === 'references_dislikes')!,
];

export const AI_AUTOMATION_CHECKLIST: ChecklistField[] = [
  {
    field: 'ai_channel',
    label: 'Deployment channel (Web / WhatsApp / CRM)',
    blocking: 'high',
    question: 'Where should the AI bot or automation run?',
    options: [
      { key: 'A', text: 'Website chat widget' },
      { key: 'B', text: 'WhatsApp / Telegram / Slack bot' },
      { key: 'C', text: 'Internal CRM / Google Sheets / API workflow' },
    ],
    detectionPatterns: [/\b(whatsapp|telegram|slack|widget|crm|n8n|zapier|make\.com)\b/i],
    coveredByCategories: ['platform'],
  },
  {
    field: 'knowledge_source',
    label: 'Data source / knowledge base',
    blocking: 'high',
    question: 'What data or documents should the AI use to answer?',
    options: [
      { key: 'A', text: 'Static FAQ / PDF documents' },
      { key: 'B', text: 'Live database / Google Sheets / Notion' },
      { key: 'C', text: 'Multiple APIs + custom RAG pipeline' },
    ],
    detectionPatterns: [/\b(pdf|faq|database|rag|knowledge base|sheets|notion)\b/i],
  },
  {
    field: 'human_handoff',
    label: 'Guardrails & human handoff',
    blocking: 'medium',
    question: 'How should uncertain or sensitive queries be handled?',
    options: [
      { key: 'A', text: 'Automated replies only' },
      { key: 'B', text: 'Escalate to human agent when unsure' },
      { key: 'C', text: 'Draft only — human approves before sending' },
    ],
    detectionPatterns: [/\b(handoff|human|escalate|guardrail|approval)\b/i],
  },
  {
    field: 'triggers_actions',
    label: 'Workflow triggers & CRM actions',
    blocking: 'high',
    question: 'What triggers the automation, and where should results be sent (CRM/Sheets/Email)?',
    options: [
      { key: 'A', text: 'Chat Q&A only (no external writes)' },
      { key: 'B', text: 'Log leads to Google Sheets / Email / Slack' },
      { key: 'C', text: 'Two-way CRM / Calendar / Webhook actions' },
    ],
    detectionPatterns: [/\b(trigger|webhook|google sheets|email|slack|two[- ]way|crm)\b/i],
  },
  {
    field: 'languages_tone',
    label: 'Bot languages & brand tone',
    blocking: 'low',
    question: 'Which languages (English, Hinglish, regional) and tone should the AI use?',
    options: [
      { key: 'A', text: 'English only — concise & polite' },
      { key: 'B', text: 'English + Hinglish / bilingual support' },
      { key: 'C', text: 'Strict custom brand script & tone' },
    ],
    detectionPatterns: [/\b(hinglish|bilingual|multilingual|brand tone|persona)\b/i],
  },
  {
    field: 'api_billing',
    label: 'API billing & data privacy rules',
    blocking: 'medium',
    question: 'Who pays for ongoing LLM/API usage, and what data privacy rules apply?',
    options: [
      { key: 'A', text: 'Client owns API key & pays usage directly' },
      { key: 'B', text: 'Monthly usage cap / managed retainer' },
      { key: 'C', text: 'Strict PII masking / privacy compliance' },
    ],
    detectionPatterns: [/\b(api key|billing|token cost|gdpr|privacy|pii|hosting)\b/i],
  },
  WEBSITE_CHECKLIST.find((f) => f.field === 'deadline')!,
  WEBSITE_CHECKLIST.find((f) => f.field === 'budget')!,
  WEBSITE_CHECKLIST.find((f) => f.field === 'approver')!,
  WEBSITE_CHECKLIST.find((f) => f.field === 'revisions_handover')!,
  WEBSITE_CHECKLIST.find((f) => f.field === 'integrations')!,
  WEBSITE_CHECKLIST.find((f) => f.field === 'references_dislikes')!,
];

export const GENERAL_CHECKLIST: ChecklistField[] = [
  WEBSITE_CHECKLIST.find((f) => f.field === 'goal')!,
  WEBSITE_CHECKLIST.find((f) => f.field === 'audience')!,
  WEBSITE_CHECKLIST.find((f) => f.field === 'features')!,
  WEBSITE_CHECKLIST.find((f) => f.field === 'content_owner')!,
  WEBSITE_CHECKLIST.find((f) => f.field === 'deadline')!,
  WEBSITE_CHECKLIST.find((f) => f.field === 'budget')!,
  WEBSITE_CHECKLIST.find((f) => f.field === 'approver')!,
  WEBSITE_CHECKLIST.find((f) => f.field === 'revisions_handover')!,
  WEBSITE_CHECKLIST.find((f) => f.field === 'integrations')!,
  WEBSITE_CHECKLIST.find((f) => f.field === 'references_dislikes')!,
];

export const CHECKLISTS: Record<ProjectType, ChecklistField[]> = {
  website: WEBSITE_CHECKLIST,
  mobile_app: MOBILE_APP_CHECKLIST,
  logo_design: LOGO_DESIGN_CHECKLIST,
  game_dev: GAME_DEV_CHECKLIST,
  video_edit: VIDEO_EDIT_CHECKLIST,
  ai_automation: AI_AUTOMATION_CHECKLIST,
  general: GENERAL_CHECKLIST,
};

export const PROJECT_TYPE_LABELS: Record<ProjectType, string> = {
  website: 'Website',
  mobile_app: 'Mobile App',
  logo_design: 'Logo / Brand Design',
  game_dev: 'Game Development',
  video_edit: 'Video / Motion Production',
  ai_automation: 'AI Bot / Automation',
  general: 'General Project',
};

export function detectProjectType(text: string): ProjectType {
  if (
    /\b(game|2d\s*game|3d\s*game|unity|unreal|godot|multiplayer|platformer|rpg|puzzle\s*game|roblox)\b/i.test(
      text
    )
  ) {
    return 'game_dev';
  }
  if (
    /\b(video|reel|reels|youtube\s*edit|video\s*editing|promo\s*video|motion\s*graphics|animation|short\s*film)\b/i.test(
      text
    )
  ) {
    return 'video_edit';
  }
  if (
    /\b(chatbot|chat\s*bot|ai\s*agent|whatsapp\s*bot|telegram\s*bot|automation|workflow|rag\s*bot)\b/i.test(
      text
    )
  ) {
    return 'ai_automation';
  }
  if (
    /\b(mobile app|ios app|android app|iphone app|flutter|react native|apk|app store|play store)\b/i.test(
      text
    ) ||
    (/\bapp\b/i.test(text) && !/\bweb\s*app\b/i.test(text) && !/\bwebsite\b/i.test(text))
  ) {
    return 'mobile_app';
  }
  if (
    /\b(website|web\s*site|web\s*app|webapp|landing\s*page|site|webpage|web\s*page|e-?commerce|storefront|portfolio|shopify|wordpress|next\.?js)\b/i.test(
      text
    )
  ) {
    return 'website';
  }
  if (
    /\b(logo|brand\s*identity|brand\s*guidelines|mascot|wordmark|monogram|brochure|flyer)\b/i.test(
      text
    )
  ) {
    return 'logo_design';
  }
  return 'general';
}

/**
 * Computes missing checklist decisions.
 * A field counts as missing ONLY if no verified confirmed or unclear item covers it.
 */
export function computeMissingDecisions(
  projectType: ProjectType,
  confirmed: ConfirmedItem[],
  unclear: UnclearItem[]
): MissingItem[] {
  const fields = CHECKLISTS[projectType];
  const allVerified = [
    ...confirmed.map((c) => ({ category: c.category, quote: c.evidence.quote })),
    ...unclear.map((u) => ({ category: u.category, quote: u.evidence.quote })),
  ];

  const missing: MissingItem[] = [];
  for (const entry of fields) {
    const coveredByCategory =
      entry.coveredByCategories !== undefined &&
      allVerified.some((item) => entry.coveredByCategories!.includes(item.category));

    const coveredByPattern = allVerified.some((item) =>
      entry.detectionPatterns.some((pat) => pat.test(item.quote))
    );

    if (!coveredByCategory && !coveredByPattern) {
      missing.push({
        id: `miss-${missing.length + 1}`,
        field: entry.field,
        label: entry.label,
        value: 'To be confirmed',
      });
    }
  }
  return missing;
}
