/**
 * imageOptimization.ts
 * ─────────────────────────────────────────────────────────────
 * Helpers for dual-resolution product images:
 *  • Low-resolution WebP thumbnail (~400px, ~4–15 KB) for product
 *    cards, grids, mobile thumbnails, and instant blur-up previews.
 *  • Full-resolution original image for product detail pages.
 *
 * Works with:
 *  • Local static assets:   /images/products/<name>.jpg
 *                           -> /images/products/thumbs/<name>.webp
 *  • Local uploads:         /uploads/<folder>/<name>.jpg
 *                           -> /uploads/<folder>/thumbs/<name>.webp
 *  • Supabase Storage URLs: .../object/public/<bucket>/<folder>/<name>.jpg
 *                           -> .../object/public/<bucket>/<folder>/thumbs/<name>.webp
 *
 * Zero DB schema changes required. Missing thumbnails fall back once
 * to the original URL and are remembered in-memory to avoid repeat 404s.
 */

const failedThumbUrls = new Set<string>();

/**
 * Derive the deterministic low-res thumbnail URL for a given full image URL.
 * Returns null when no separate thumbnail URL applies (data URLs, SVGs,
 * already-thumbnail URLs, or unknown external hosts).
 */
export function getThumbnailUrl(src?: string | null): string | null {
  if (!src || typeof src !== 'string') return null;

  const trimmed = src.trim();
  if (!trimmed) return null;

  // Never transform data/blob URLs or vector images
  if (
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:') ||
    trimmed.includes('/thumbs/') ||
    /\.svg(\?|$)/i.test(trimmed)
  ) {
    return null;
  }

  // Only derive thumbnails for local product/upload images and our Supabase Storage URLs
  const isLocalProduct = trimmed.startsWith('/images/products/');
  const isLocalUpload = trimmed.startsWith('/uploads/');
  const isSupabaseStorage =
    trimmed.includes('.supabase.co/storage/v1/object/public/');

  if (!isLocalProduct && !isLocalUpload && !isSupabaseStorage) {
    return null;
  }

  // Separate query string / hash if present
  const queryIdx = trimmed.search(/[?#]/);
  const basePath = queryIdx >= 0 ? trimmed.slice(0, queryIdx) : trimmed;
  const suffix = queryIdx >= 0 ? trimmed.slice(queryIdx) : '';

  const lastSlash = basePath.lastIndexOf('/');
  if (lastSlash === -1) return null;

  const dir = basePath.slice(0, lastSlash);
  const filename = basePath.slice(lastSlash + 1);
  const dotIdx = filename.lastIndexOf('.');
  const stem = dotIdx > 0 ? filename.slice(0, dotIdx) : filename;

  if (!stem) return null;

  const thumbUrl = `${dir}/thumbs/${stem}.webp${suffix}`;
  if (failedThumbUrls.has(thumbUrl)) {
    return null;
  }

  return thumbUrl;
}

/**
 * Mark a thumbnail URL as unavailable for this browser session so subsequent
 * cards skip straight to the full image without issuing duplicate 404s.
 */
export function markThumbnailFailed(thumbUrl: string | null | undefined): void {
  if (thumbUrl) {
    failedThumbUrls.add(thumbUrl);
  }
}

export function hasThumbnailFailed(thumbUrl: string | null | undefined): boolean {
  return Boolean(thumbUrl && failedThumbUrls.has(thumbUrl));
}

/**
 * Tiny neutral shimmer SVG used as a lightweight instant placeholder
 * (no network request, no spinner clutter on product grids).
 */
export const BLUR_PLACEHOLDER_DATA_URL =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect width="16" height="16" fill="#f3f4f6"/></svg>'
  );

/**
 * Client-side canvas generator that produces a low-resolution WebP thumbnail
 * alongside full-resolution image uploads (zero native server deps).
 */
export async function createThumbnailFile(
  file: File,
  maxDim = 400,
  quality = 0.72
): Promise<File | null> {
  if (typeof window === 'undefined' || !file.type.startsWith('image/')) {
    return null;
  }
  // Skip tiny SVGs or GIFs
  if (file.type === 'image/svg+xml' || file.type === 'image/gif') {
    return null;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    const cleanup = () => {
      URL.revokeObjectURL(objectUrl);
    };

    img.onload = () => {
      try {
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;

        if (!width || !height) {
          cleanup();
          resolve(null);
          return;
        }

        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.max(1, Math.round((height * maxDim) / width));
            width = maxDim;
          } else {
            width = Math.max(1, Math.round((width * maxDim) / height));
            height = maxDim;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          cleanup();
          resolve(null);
          return;
        }

        // Preserve white background if converting transparent PNG to smaller image
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (blob) => {
            cleanup();
            if (!blob) {
              resolve(null);
              return;
            }
            const stem = file.name.replace(/\.[^.]+$/, '') || 'image';
            resolve(new File([blob], `${stem}.webp`, { type: 'image/webp' }));
          },
          'image/webp',
          quality
        );
      } catch {
        cleanup();
        resolve(null);
      }
    };

    img.onerror = () => {
      cleanup();
      resolve(null);
    };

    img.src = objectUrl;
  });
}
