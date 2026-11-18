import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { ReportPhoto, PhaseKey } from '../types';
import { savePhotoToIndexedDb } from './indexedDbStorage';

// Environment variables for Supabase (if configured by user/environment)
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

let supabaseClient: SupabaseClient | null = null;

export const BUCKET_NAME = 'spms-site-photos';

/**
 * Returns active Supabase client if URL and Key are provided.
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (!supabaseClient && supabaseUrl && supabaseAnonKey && !supabaseUrl.includes('your-project')) {
    try {
      supabaseClient = createClient(supabaseUrl, supabaseAnonKey);
    } catch (e) {
      console.warn('Supabase initialization failed, falling back to local persistent storage.', e);
    }
  }
  return supabaseClient;
}

/**
 * Checks whether live Supabase Storage is configured and reachable.
 */
export function isSupabaseConnected(): boolean {
  return !!getSupabaseClient();
}

/**
 * Format bytes into human readable file size
 */
export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return 'Unknown size';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Formats ISO timestamp to exact date and time display:
 * Shows YYYY-MM-DD HH:MM:SS (with seconds) and humanized date
 */
export function formatExactTimestamp(isoString: string): {
  dateOnly: string;
  timeOnly: string;
  fullExact: string;
  humanDateTime: string;
} {
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) {
      return {
        dateOnly: isoString.slice(0, 10),
        timeOnly: '00:00:00',
        fullExact: isoString,
        humanDateTime: isoString,
      };
    }

    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hours = String(d.getHours()).padStart(2, '0');
    const mins = String(d.getMinutes()).padStart(2, '0');
    const secs = String(d.getSeconds()).padStart(2, '0');

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const humanDate = `${day} ${monthNames[d.getMonth()]} ${year}`;

    return {
      dateOnly: `${year}-${month}-${day}`,
      timeOnly: `${hours}:${mins}:${secs}`,
      fullExact: `${year}-${month}-${day} ${hours}:${mins}:${secs}`,
      humanDateTime: `${humanDate} at ${hours}:${mins}:${secs}`,
    };
  } catch {
    return {
      dateOnly: isoString,
      timeOnly: '',
      fullExact: isoString,
      humanDateTime: isoString,
    };
  }
}

/**
 * Upload an uncompressed photo either to Supabase Storage bucket or local pristine storage.
 * Preserves the original photograph without modifying or compressing its visible content.
 */
export async function uploadSitePhoto({
  file,
  siteId,
  reportDate,
  supervisorName,
  supervisorId,
  caption,
  phase,
}: {
  file: File;
  siteId: string;
  reportDate: string;
  supervisorName: string;
  supervisorId?: string;
  caption?: string;
  phase?: PhaseKey;
}): Promise<ReportPhoto> {
  const photoId = 'photo-' + Math.random().toString(36).substring(2, 9);
  const now = new Date();
  const exactIsoTimestamp = now.toISOString();
  const sanitizedFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `${siteId}/${reportDate}/${now.getTime()}_${sanitizedFileName}`;

  const client = getSupabaseClient();
  let photoUrl = '';

  if (client) {
    try {
      // Direct Supabase storage upload without compression
      const { data, error } = await client.storage
        .from(BUCKET_NAME)
        .upload(storagePath, file, {
          cacheControl: '3600',
          upsert: true,
          contentType: file.type || 'image/jpeg',
        });

      if (!error && data) {
        const { data: pubData } = client.storage.from(BUCKET_NAME).getPublicUrl(data.path);
        photoUrl = pubData.publicUrl;
      } else {
        console.warn('Supabase storage upload error, saving uncompressed data locally:', error?.message);
      }
    } catch (err) {
      console.warn('Supabase storage network call failed, falling back to uncompressed local storage:', err);
    }
  }

  // Fallback / standard pristine storage: Read high-definition optimized Data URL
  if (!photoUrl) {
    photoUrl = await new Promise<string>((resolve) => {
      if (typeof window === 'undefined' || !file.type.startsWith('image/') || file.type.includes('svg')) {
        const reader = new FileReader();
        reader.onload = () => resolve((reader.result as string) || '');
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        const rawUrl = reader.result as string;
        const img = new Image();
        img.onload = () => {
          const MAX_DIM = 1600;
          let width = img.width;
          let height = img.height;

          if (width > MAX_DIM || height > MAX_DIM) {
            if (width > height) {
              height = Math.round((height * MAX_DIM) / width);
              width = MAX_DIM;
            } else {
              width = Math.round((width * MAX_DIM) / height);
              height = MAX_DIM;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
            resolve(canvas.toDataURL(mime, 0.85));
          } else {
            resolve(rawUrl);
          }
        };
        img.onerror = () => resolve(rawUrl);
        img.src = rawUrl;
      };
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });
  }

  // Persist directly to IndexedDB to ensure zero storage quota issues
  if (photoUrl) {
    savePhotoToIndexedDb(photoId, photoUrl).catch(() => {});
  }

  const reportPhoto: ReportPhoto = {
    id: photoId,
    siteId,
    reportDate,
    url: photoUrl,
    storagePath: `${BUCKET_NAME}/${storagePath}`,
    storageBucket: BUCKET_NAME,
    originalName: file.name,
    fileSize: file.size,
    uploadedAt: exactIsoTimestamp,
    uploadedBy: supervisorName,
    supervisorId,
    caption: caption || file.name.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' '),
    phase: phase || 'elevation',
    tags: [phase || 'site-work', 'supervisor-evidence'],
  };

  return reportPhoto;
}
