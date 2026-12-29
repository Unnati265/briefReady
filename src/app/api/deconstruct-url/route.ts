import { NextResponse } from 'next/server';

export interface DeconstructedFeature {
  id: string;
  label: string;
  detail: string;
  category: 'UI/UX' | 'Commerce' | 'Account' | 'Content' | 'Conversion';
}

export interface DeconstructUrlResponse {
  url: string;
  domain: string;
  pageTitle: string;
  summary: string;
  features: DeconstructedFeature[];
  source: 'live_html' | 'domain_heuristic';
}

function isBlockedHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h === '0.0.0.0' ||
    h === '::1' ||
    h.endsWith('.local') ||
    h.startsWith('10.') ||
    h.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(h)
  ) {
    return true;
  }
  return false;
}

function buildDomainHeuristics(domain: string, hintText: string): DeconstructedFeature[] {
  const combined = `${domain} ${hintText}`.toLowerCase();

  if (/(zara|shopify|nike|amazon|flipkart|myntra|store|shop|fashion|cloth)/.test(combined)) {
    return [
      { id: 'ref-lookbook', label: 'Full-bleed visual product grid', detail: 'Editorial hero banners with clean 2–4 column product cards', category: 'UI/UX' },
      { id: 'ref-cart', label: 'Slide-out quick cart drawer', detail: 'Add-to-cart without leaving the product browsing flow', category: 'Commerce' },
      { id: 'ref-filter', label: 'Size, color & price filters', detail: 'Instant variant swatches and category filtering', category: 'Commerce' },
      { id: 'ref-checkout', label: 'Guest checkout + order tracking', detail: 'Fast UPI/card payment with post-order status link', category: 'Conversion' },
    ];
  }

  if (/(stripe|linear|vercel|notion|figma|saas|app|dashboard|ai)/.test(combined)) {
    return [
      { id: 'ref-hero', label: 'Interactive product preview hero', detail: 'Live UI mockup above the fold with clear primary CTA', category: 'UI/UX' },
      { id: 'ref-pricing', label: 'Tiered pricing comparison', detail: 'Starter / Pro / Enterprise cards with toggle', category: 'Conversion' },
      { id: 'ref-auth', label: 'Workspace sign-up & onboarding', detail: 'Magic-link or OAuth login into user dashboard', category: 'Account' },
      { id: 'ref-docs', label: 'Structured feature showcase', detail: 'Bento grid explaining core workflows step by step', category: 'Content' },
    ];
  }

  if (/(airbnb|booking|zomato|swiggy|uber|oyo|hotel|food|restaurant|bakery|cafe)/.test(combined)) {
    return [
      { id: 'ref-search', label: 'Smart search & date/slot picker', detail: 'Filter by availability, location, or menu category', category: 'UI/UX' },
      { id: 'ref-cards', label: 'Rich photo cards with ratings & price', detail: 'Scannable cards showing key details before clicking', category: 'Content' },
      { id: 'ref-booking', label: '1-tap reservation or order flow', detail: 'Clear slot confirmation and instant summary', category: 'Conversion' },
      { id: 'ref-map', label: 'Location / delivery radius view', detail: 'Address check or embedded map section', category: 'Commerce' },
    ];
  }

  return [
    { id: 'ref-layout', label: 'Clean hero + clear value proposition', detail: 'Headline, short subcopy, and primary action above the fold', category: 'UI/UX' },
    { id: 'ref-sections', label: 'Structured services / showcase grid', detail: '3–4 scannable cards explaining what you offer', category: 'Content' },
    { id: 'ref-proof', label: 'Social proof & testimonials block', detail: 'Client logos, reviews, or case-study highlights', category: 'Conversion' },
    { id: 'ref-cta', label: 'Quick inquiry / lead capture form', detail: 'Minimal contact form or WhatsApp/booking button', category: 'Conversion' },
  ];
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const rawUrl = typeof body?.url === 'string' ? body.url.trim() : '';
    if (!rawUrl) {
      return NextResponse.json({ error: 'URL is required' }, { status: 400 });
    }

    const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    let parsed: URL;
    try {
      parsed = new URL(normalized);
    } catch {
      return NextResponse.json({ error: 'Invalid URL format' }, { status: 400 });
    }

    if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || isBlockedHost(parsed.hostname)) {
      return NextResponse.json({ error: 'Unsupported or restricted host' }, { status: 400 });
    }

    const domain = parsed.hostname.replace(/^www\./, '');
    let pageTitle = domain;
    let metaDesc = '';
    let source: 'live_html' | 'domain_heuristic' = 'domain_heuristic';

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3800);
      const res = await fetch(parsed.toString(), {
        signal: controller.signal,
        headers: { 'User-Agent': 'BriefReady-ReferenceAnalyzer/1.0' },
      });
      clearTimeout(timer);

      if (res.ok) {
        const html = (await res.text()).slice(0, 60000);
        const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        const descMatch = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i);
        if (titleMatch?.[1]) {
          pageTitle = titleMatch[1].replace(/\s+/g, ' ').trim().slice(0, 90);
          source = 'live_html';
        }
        if (descMatch?.[1]) {
          metaDesc = descMatch[1].replace(/\s+/g, ' ').trim().slice(0, 180);
        }
      }
    } catch {
      // Fall back cleanly to domain heuristics if target blocks bots or times out
    }

    const features = buildDomainHeuristics(domain, `${pageTitle} ${metaDesc}`);
    const summary = metaDesc || `Extracted ${features.length} concrete UX & scope patterns inspired by ${domain}.`;

    const payload: DeconstructUrlResponse = {
      url: parsed.toString(),
      domain,
      pageTitle,
      summary,
      features,
      source,
    };

    return NextResponse.json(payload);
  } catch {
    return NextResponse.json({ error: 'Failed to deconstruct reference URL' }, { status: 500 });
  }
}
