import type { BlockingWeight, Category, InterpretationOption } from './schemas';

export interface LexiconEntry {
  id: string;
  term: string;
  patterns: RegExp[];
  category: Category;
  blocking: BlockingWeight;
  interpretations: [InterpretationOption, InterpretationOption, InterpretationOption];
  questionTemplate: string;
}

export const VAGUE_LEXICON: LexiconEntry[] = [
  {
    id: 'lex-modern',
    term: 'modern',
    patterns: [/\bmodern\b/gi],
    category: 'design',
    blocking: 'medium',
    interpretations: [
      { key: 'A', text: 'Clean minimal layout with fast static pages' },
      { key: 'B', text: 'Editorial design with large typography and imagery' },
      { key: 'C', text: 'Interactive layout with subtle motion transitions' },
    ],
    questionTemplate: 'What visual style best matches "{quote}"?',
  },
  {
    id: 'lex-attractive',
    term: 'attractive',
    patterns: [/\battractive\b/gi],
    category: 'design',
    blocking: 'medium',
    interpretations: [
      { key: 'A', text: 'High-contrast photography and hero showcase' },
      { key: 'B', text: 'Polished brand palette with custom icons' },
      { key: 'C', text: 'Reference-based visual match (client shares 2–3 URLs)' },
    ],
    questionTemplate: 'What makes the design "{quote}" to you — can you share 2 reference sites?',
  },
  {
    id: 'lex-quickly',
    term: 'quickly',
    patterns: [/\bquickly\b/gi],
    category: 'timeline',
    blocking: 'high',
    interpretations: [
      { key: 'A', text: 'Within 48 hours' },
      { key: 'B', text: 'Within 1 week' },
      { key: 'C', text: 'Within 1 month' },
    ],
    questionTemplate: 'What exact target date or window does "{quote}" mean?',
  },
  {
    id: 'lex-quick',
    term: 'quick',
    patterns: [/\bquick\b/gi],
    category: 'timeline',
    blocking: 'high',
    interpretations: [
      { key: 'A', text: 'Within 48 hours (rush launch)' },
      { key: 'B', text: 'Within 1 week' },
      { key: 'C', text: 'Within 2–4 weeks' },
    ],
    questionTemplate: 'What target turnaround does "{quote}" mean?',
  },
  {
    id: 'lex-soon',
    term: 'soon',
    patterns: [/\bsoon\b/gi],
    category: 'timeline',
    blocking: 'high',
    interpretations: [
      { key: 'A', text: 'Within 1 week' },
      { key: 'B', text: 'Within 2 weeks' },
      { key: 'C', text: 'Within 1 month' },
    ],
    questionTemplate: 'By which specific date do you need this live ("{quote}")?',
  },
  {
    id: 'lex-fast',
    term: 'fast',
    patterns: [/\bfast\b/gi],
    category: 'timeline',
    blocking: 'high',
    interpretations: [
      { key: 'A', text: 'Fast delivery timeline (within 1 week)' },
      { key: 'B', text: 'Fast page load performance (Lighthouse 90+)' },
      { key: 'C', text: 'Both fast turnaround and fast runtime performance' },
    ],
    questionTemplate: 'Does "{quote}" refer to delivery deadline, page load speed, or both?',
  },
  {
    id: 'lex-asap',
    term: 'ASAP',
    patterns: [/\basap\b/gi],
    category: 'timeline',
    blocking: 'high',
    interpretations: [
      { key: 'A', text: 'Within 48 hours (urgent)' },
      { key: 'B', text: 'Within 1 week' },
      { key: 'C', text: 'First available slot, exact date flexible' },
    ],
    questionTemplate: 'What hard deadline sits behind "{quote}"?',
  },
  {
    id: 'lex-simple',
    term: 'simple',
    patterns: [/\bsimple\b/gi],
    category: 'deliverable',
    blocking: 'high',
    interpretations: [
      { key: 'A', text: 'Static brochure site (no login or database)' },
      { key: 'B', text: 'Light CMS so text/images can be edited' },
      { key: 'C', text: 'Single core workflow MVP without secondary features' },
    ],
    questionTemplate: 'What level of functionality does "{quote}" cover?',
  },
  {
    id: 'lex-nice',
    term: 'nice',
    patterns: [/\bnice\b/gi],
    category: 'design',
    blocking: 'low',
    interpretations: [
      { key: 'A', text: 'Clean, uncluttered layout using existing brand colors' },
      { key: 'B', text: 'Warm, friendly styling with custom illustrations' },
      { key: 'C', text: 'Match a specific reference site you share' },
    ],
    questionTemplate: 'Which design direction best reflects "{quote}"?',
  },
  {
    id: 'lex-clean',
    term: 'clean',
    patterns: [/\bclean\b/gi],
    category: 'design',
    blocking: 'low',
    interpretations: [
      { key: 'A', text: 'Minimalist whitespace with limited text' },
      { key: 'B', text: 'Structured grid layout with clear sections' },
      { key: 'C', text: 'Strict two-color palette with sans-serif type' },
    ],
    questionTemplate: 'What does a "{quote}" layout mean for your brand?',
  },
  {
    id: 'lex-professional',
    term: 'professional',
    patterns: [/\bprofessional\b/gi],
    category: 'design',
    blocking: 'medium',
    interpretations: [
      { key: 'A', text: 'Corporate B2B style with trust signals and case studies' },
      { key: 'B', text: 'Modern agency look with crisp typography' },
      { key: 'C', text: 'Industry-standard template customized to your brand' },
    ],
    questionTemplate: 'Which tone best matches "{quote}" for your audience?',
  },
  {
    id: 'lex-premium',
    term: 'premium',
    patterns: [/\bpremium\b/gi],
    category: 'design',
    blocking: 'medium',
    interpretations: [
      { key: 'A', text: 'Luxury editorial typography with bespoke photography' },
      { key: 'B', text: 'Custom animations and tailored interactive polish' },
      { key: 'C', text: 'High-trust brand presentation with higher budget tier' },
    ],
    questionTemplate: 'Which elements define "{quote}" for this project?',
  },
  {
    id: 'lex-user-friendly',
    term: 'user-friendly',
    patterns: [/\buser[- ]friendly\b/gi],
    category: 'design',
    blocking: 'medium',
    interpretations: [
      { key: 'A', text: 'Simple navigation with clear call-to-action buttons' },
      { key: 'B', text: 'Accessible (WCAG AA contrast and keyboard support)' },
      { key: 'C', text: 'Guided onboarding or step-by-step user flow' },
    ],
    questionTemplate: 'Which usability priority matters most for "{quote}"?',
  },
  {
    id: 'lex-responsive',
    term: 'responsive',
    patterns: [/\bresponsive\b/gi],
    category: 'platform',
    blocking: 'medium',
    interpretations: [
      { key: 'A', text: 'Mobile + desktop browser breakpoints (standard web)' },
      { key: 'B', text: 'Mobile-first layout optimized for small screens' },
      { key: 'C', text: 'Responsive web plus tablet-specific layouts' },
    ],
    questionTemplate: 'Which screen sizes must "{quote}" prioritize?',
  },
  {
    id: 'lex-cheap',
    term: 'cheap',
    patterns: [/\bcheap\b/gi],
    category: 'budget',
    blocking: 'high',
    interpretations: [
      { key: 'A', text: 'Entry-level template build under ₹15,000 / $300' },
      { key: 'B', text: 'Small phased MVP under ₹40,000 / $800' },
      { key: 'C', text: 'Cost-capped scope with minimal custom design' },
    ],
    questionTemplate: 'What exact budget range does "{quote}" correspond to?',
  },
  // Hinglish / code-mixed vague terms
  {
    id: 'lex-jaldi',
    term: 'jaldi',
    patterns: [/\b(?:jaldi|fatafat)\b/gi],
    category: 'timeline',
    blocking: 'high',
    interpretations: [
      { key: 'A', text: 'Within 48 hours (rush delivery)' },
      { key: 'B', text: 'Within 1 week' },
      { key: 'C', text: 'Within 2 weeks' },
    ],
    questionTemplate: 'What exact launch date does "{quote}" mean?',
  },
  {
    id: 'lex-mast',
    term: 'mast',
    patterns: [/\b(?:mast|badhiya|sahi)\b/gi],
    category: 'design',
    blocking: 'medium',
    interpretations: [
      { key: 'A', text: 'Clean minimal layout with strong typography' },
      { key: 'B', text: 'Bold visual showcase with custom animations' },
      { key: 'C', text: 'Match 2–3 reference websites you share' },
    ],
    questionTemplate: 'Which visual style best matches "{quote}" — can you share 2 reference links?',
  },
  {
    id: 'lex-sasta',
    term: 'sasta',
    patterns: [/\b(?:sasta|kam\s+budget)\b/gi],
    category: 'budget',
    blocking: 'high',
    interpretations: [
      { key: 'A', text: 'Starter / lean template build (under ₹15,000 / $250)' },
      { key: 'B', text: 'Phased MVP (core page first, extras later)' },
      { key: 'C', text: 'Fixed budget cap — please share exact amount' },
    ],
    questionTemplate: 'What exact budget ceiling does "{quote}" mean?',
  },
  {
    id: 'lex-chota',
    term: 'chota sa',
    patterns: [/\b(?:chota\s+sa|simple\s+sa)\b/gi],
    category: 'deliverable',
    blocking: 'high',
    interpretations: [
      { key: 'A', text: '1–3 static info pages with contact/WhatsApp button' },
      { key: 'B', text: 'Light CMS so text & photos can be updated' },
      { key: 'C', text: 'Single core workflow MVP without secondary features' },
    ],
    questionTemplate: 'How many pages and features should "{quote}" include?',
  },
];
