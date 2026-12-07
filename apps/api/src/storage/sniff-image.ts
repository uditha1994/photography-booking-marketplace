import type { UPLOAD_CONTENT_TYPES } from '@pbm/shared';

export type ImageType = (typeof UPLOAD_CONTENT_TYPES)[number];

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG = Buffer.from([0xff, 0xd8, 0xff]);

/** Reads the type from the bytes. The name and type a browser sends are not trusted. */
export function sniffImage(data: Buffer): ImageType | null {
  if (data.subarray(0, 3).equals(JPEG)) return 'image/jpeg';
  if (data.subarray(0, 8).equals(PNG)) return 'image/png';
  const isRiff = data.subarray(0, 4).toString('latin1') === 'RIFF';
  if (isRiff && data.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  return null;
}
