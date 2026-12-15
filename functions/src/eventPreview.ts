import { onRequest } from 'firebase-functions/v2/https';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

if (!getApps().length) initializeApp();

const SITE_BASE_URL = 'https://thh-tickets.web.app';

// Link-preview crawlers (WhatsApp, Facebook, Twitter/X, Telegram, Slack,
// Discord, LinkedIn, search engines, ...) read a page's <head> meta tags but
// never execute JavaScript -- so this SPA's one static index.html (same
// generic title for every event) is all they ever see. This function is the
// only thing that makes /e/:eventId rewrite here (see firebase.json); real
// browsers get the exact same index.html Hosting would have served them
// anyway (fetched live, so it's always in sync with whatever was last
// deployed, hashed asset filenames included) -- only a recognized crawler
// gets the title/meta tags swapped for that specific event's own details.
const CRAWLER_UA =
  /facebookexternalhit|Facebot|Twitterbot|WhatsApp|TelegramBot|Slackbot|LinkedInBot|Discordbot|Pinterest|redditbot|Googlebot|bingbot|vkShare|Applebot|Embedly|Quora Link Preview|showyoubot|outbrain|W3C_Validator/i;

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

interface EventDoc {
  name: string;
  description: string;
  shareBlurb: string | null;
  venueName: string;
  startDate: string;
  flyerUrl: string | null;
  ticketTypes: { label: string; price: number }[];
}

function priceLine(ticketTypes: EventDoc['ticketTypes']): string {
  if (!ticketTypes || ticketTypes.length === 0) return '';
  const min = Math.min(...ticketTypes.map((t) => t.price));
  const labels = ticketTypes.map((t) => t.label).join(', ');
  return `From GHS ${min.toFixed(2)} -- ${labels} available.`;
}

export const eventPreview = onRequest(async (req, res) => {
  const eventId = req.path.match(/^\/e\/([^/]+)/)?.[1];
  const userAgent = req.get('user-agent') ?? '';

  let realHtml: string;
  try {
    realHtml = await fetch(`${SITE_BASE_URL}/index.html`).then((r) => r.text());
  } catch (err) {
    console.error('[eventPreview] could not fetch index.html:', err);
    res.status(502).send('Could not load this page -- please try again.');
    return;
  }

  if (!eventId || !CRAWLER_UA.test(userAgent)) {
    res.set('Cache-Control', 'public, max-age=60');
    res.status(200).send(realHtml);
    return;
  }

  try {
    const snap = await getFirestore().collection('events').doc(eventId).get();
    if (!snap.exists) {
      res.set('Cache-Control', 'public, max-age=60');
      res.status(200).send(realHtml);
      return;
    }
    const event = snap.data() as EventDoc;

    const dateStr = event.startDate
      ? new Date(`${event.startDate}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
      : '';
    const blurb = event.shareBlurb?.trim()
      ? event.shareBlurb.trim()
      : event.description?.trim()
        ? event.description.trim()
        : `${event.name} at ${event.venueName}${dateStr ? ` on ${dateStr}` : ''}. Get your tickets now.`;
    const summary = [blurb, priceLine(event.ticketTypes)].filter(Boolean).join(' ');
    const description = summary.length > 200 ? `${summary.slice(0, 197)}...` : summary;
    const title = [event.name, event.venueName, dateStr].filter(Boolean).join(' -- ');
    const url = `${SITE_BASE_URL}/e/${eventId}`;

    const ogTags = `
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <meta property="og:type" content="website" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:url" content="${url}" />
    ${event.flyerUrl ? `<meta property="og:image" content="${escapeHtml(event.flyerUrl)}" />` : ''}
    <meta name="twitter:card" content="${event.flyerUrl ? 'summary_large_image' : 'summary'}" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    ${event.flyerUrl ? `<meta name="twitter:image" content="${escapeHtml(event.flyerUrl)}" />` : ''}`;

    const html = realHtml.replace(/<title>.*?<\/title>/i, '').replace('</head>', `${ogTags}\n  </head>`);

    res.set('Cache-Control', 'public, max-age=300');
    res.status(200).send(html);
  } catch (err) {
    console.error(`[eventPreview] failed for event ${eventId}:`, err);
    res.set('Cache-Control', 'public, max-age=60');
    res.status(200).send(realHtml);
  }
});
