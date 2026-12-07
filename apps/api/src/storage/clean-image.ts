import sharp from 'sharp';
import type { ImageType } from './sniff-image.js';

/** Larger than any camera photo, small enough that decoding stays cheap. */
const MAX_PIXELS = 60_000_000;

/**
 * Decodes and writes the image again, in the same format. The new file is turned
 * the way the camera's orientation tag says, and carries no metadata: no GPS
 * position, camera serial number or time taken. Bytes that only look like an image
 * fail to decode, and the caller refuses them.
 */
export async function cleanImage(data: Buffer, type: ImageType): Promise<Buffer | null> {
  try {
    const image = sharp(data, { failOn: 'error', limitInputPixels: MAX_PIXELS }).rotate();
    if (type === 'image/jpeg') return await image.jpeg({ quality: 90, mozjpeg: true }).toBuffer();
    if (type === 'image/png') return await image.png({ compressionLevel: 9 }).toBuffer();
    return await image.webp({ quality: 90 }).toBuffer();
  } catch {
    return null;
  }
}
