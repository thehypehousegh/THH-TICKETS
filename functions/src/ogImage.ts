import { onRequest } from 'firebase-functions/v2/https';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { Jimp } from 'jimp';

if (!getApps().length) initializeApp();

export const OG_IMAGE_MAX_WIDTH = 1200;

/**
 * Serves a downsized, recompressed JPEG of an event's flyer, specifically
 * for social link previews (see eventPreview.ts, which points og:image /
 * twitter:image here instead of at the raw Storage file). Confirmed in
 * production: WhatsApp silently skipped rendering an og:image thumbnail for
 * a large, high-resolution flyer (a portrait event poster, easily several
 * hundred KB to a few MB) even though Facebook's own Sharing Debugger
 * fetched that exact same original image fine -- WhatsApp appears far less
 * tolerant of large images than Facebook's crawler is. Re-encoding down to
 * a smaller, fast-to-fetch JPEG sidesteps that without needing to know
 * exactly where WhatsApp's own limit sits.
 */
export const ogImage = onRequest(async (req, res) => {
  const eventId = req.path.match(/^\/og-image\/([^/.]+)/)?.[1];
  if (!eventId) {
    res.status(404).send('Not found');
    return;
  }

  const snap = await getFirestore().collection('events').doc(eventId).get();
  const flyerUrl = snap.exists ? (snap.data() as { flyerUrl?: string | null }).flyerUrl : null;
  if (!flyerUrl) {
    res.status(404).send('No flyer for this event');
    return;
  }

  try {
    const image = await Jimp.read(flyerUrl);
    if (image.width > OG_IMAGE_MAX_WIDTH) image.resize({ w: OG_IMAGE_MAX_WIDTH });
    const buf = await image.getBuffer('image/jpeg', { quality: 80 });
    res.set('Content-Type', 'image/jpeg');
    res.set('Cache-Control', 'public, max-age=86400');
    res.status(200).send(buf);
  } catch (err) {
    console.error(`[ogImage] failed for event ${eventId}, falling back to the original:`, err);
    res.redirect(flyerUrl);
  }
});
