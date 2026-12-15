import type { ActiveTextureSource } from '../engine/rendering/shredderRenderer';

/**
 * Loads a shared CanvasImageSource from an already-validated preview Blob URL.
 * Uses Image + createImageBitmap(img) so EXIF orientation is applied once by
 * the browser image decoder and never double-rotated.
 */
export async function loadTextureSourceFromUrl(
  previewUrl: string,
  fallbackWidth: number,
  fallbackHeight: number,
): Promise<ActiveTextureSource> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => {
      resolve(el);
    };
    el.onerror = () => {
      reject(new Error('Failed to load preview image into texture source'));
    };
    el.src = previewUrl;
  });

  const width = img.naturalWidth > 0 ? img.naturalWidth : fallbackWidth;
  const height = img.naturalHeight > 0 ? img.naturalHeight : fallbackHeight;

  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(img);
    return {
      source: bitmap,
      width: bitmap.width > 0 ? bitmap.width : width,
      height: bitmap.height > 0 ? bitmap.height : height,
      release: () => {
        bitmap.close();
      },
    };
  }

  return {
    source: img,
    width,
    height,
    release: () => {
      img.src = '';
    },
  };
}
