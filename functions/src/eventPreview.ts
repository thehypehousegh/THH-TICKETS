import { onRequest } from 'firebase-functions/v2/https';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { Jimp } from 'jimp';
import { OG_IMAGE_MAX_WIDTH } from './ogImage';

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

// Some crawlers (WhatsApp among them) appear to skip rendering an og:image
// thumbnail at all when no og:image:width/height accompany it -- possibly
// because they won't block on measuring the image themselves. Reading the
// flyer's real dimensions (via Jimp, the same library ogImage.ts uses to
// actually resize it) lets us declare them honestly. Best-effort only: any
// failure (slow network, unreadable format) just means those two extra tags
// are omitted, not that the whole preview breaks.
async function getImageDimensions(url: string): Promise<{ width: number; height: number } | null> {
  try {
    const image = await Jimp.read(url);
    return { width: image.width, height: image.height };
  } catch (err) {
    console.error('[eventPreview] could not read flyer image dimensions:', err);
    return null;
  }
}

// Matches what ogImage.ts actually serves, so the declared dimensions are
// for the resized/recompressed image og:image points at, not the original.
function scaledDimensions(width: number, height: number): { width: number; height: number } {
  if (width <= OG_IMAGE_MAX_WIDTH) return { width, height };
  const scale = OG_IMAGE_MAX_WIDTH / width;
  return { width: OG_IMAGE_MAX_WIDTH, height: Math.round(height * scale) };
}

export const eventPreview = onRequest(async (req, res) => {
  const eventId = req.path.match(/^\/e\/([^/]+)/)?.[1];
  const userAgent = req.get('user-agent') ?? '';
  const isCrawler = CRAWLER_UA.test(userAgent);
  // Temporary diagnostic -- logs every request's real user-agent so we can
  // see exactly what WhatsApp's actual fetcher sends (as opposed to the
  // "WhatsApp/2.23.20.0 A" string used to simulate it via curl), in case
  // it isn't matching CRAWLER_UA at all. Safe to remove once that's known.
  console.log(`[eventPreview] eventId=${eventId ?? '(none)'} isCrawler=${isCrawler} userAgent="${userAgent}"`);

  let realHtml: string;
  try {
    realHtml = await fetch(`${SITE_BASE_URL}/index.html`).then((r) => r.text());
  } catch (err) {
    console.error('[eventPreview] could not fetch index.html:', err);
    res.status(502).send('Could not load this page -- please try again.');
    return;
  }

  if (!eventId || !isCrawler) {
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
    const imageDims = event.flyerUrl ? await getImageDimensions(event.flyerUrl) : null;
    const ogImageUrl = event.flyerUrl ? `${SITE_BASE_URL}/og-image/${eventId}.jpg` : null;
    const scaledDims = imageDims ? scaledDimensions(imageDims.width, imageDims.height) : null;

    const ogTags = `
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <meta property="og:type" content="website" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:url" content="${url}" />
    ${ogImageUrl ? `<meta property="og:image" content="${escapeHtml(ogImageUrl)}" />` : ''}
    ${scaledDims ? `<meta property="og:image:width" content="${scaledDims.width}" />` : ''}
    ${scaledDims ? `<meta property="og:image:height" content="${scaledDims.height}" />` : ''}
    ${ogImageUrl ? `<meta property="og:image:type" content="image/jpeg" />` : ''}
    <meta name="twitter:card" content="${ogImageUrl ? 'summary_large_image' : 'summary'}" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    ${ogImageUrl ? `<meta name="twitter:image" content="${escapeHtml(ogImageUrl)}" />` : ''}`;

    const html = realHtml.replace(/<title>.*?<\/title>/i, '').replace('</head>', `${ogTags}\n  </head>`);

    res.set('Cache-Control', 'public, max-age=300');
    res.status(200).send(html);
  } catch (err) {
    console.error(`[eventPreview] failed for event ${eventId}:`, err);
    res.set('Cache-Control', 'public, max-age=60');
    res.status(200).send(realHtml);
  }
});
