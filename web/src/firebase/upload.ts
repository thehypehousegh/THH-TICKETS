import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from './app';

/**
 * Uploads a browser File (flyer image, organizer logo, or sponsor logo) to
 * Firebase Storage and returns its public download URL. Storage rules
 * restrict writes under uploads/{uid}/... to that signed-in user -- see
 * /storage.rules. The random suffix avoids filename collisions when several
 * images are uploaded in quick succession (e.g. a list of sponsor logos).
 */
export async function uploadImage(uid: string, kind: 'flyer' | 'logo' | 'sponsor', file: File): Promise<string> {
  const suffix = Math.random().toString(36).slice(2, 8);
  const path = `uploads/${uid}/${kind}-${Date.now()}-${suffix}.jpg`;
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, file, { contentType: file.type || 'image/jpeg' });
  return getDownloadURL(storageRef);
}
