import sharp from 'sharp';

/** A real, tiny PNG. Uploads are decoded and written again, so a signature alone is refused. */
export const PNG = await sharp({
  create: { width: 4, height: 3, channels: 3, background: '#c8a060' },
})
  .png()
  .toBuffer();

/** The first eight bytes of a PNG and nothing an image decoder can read. */
export const FAKE_PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from('not an image'),
]);

/**
 * A phone photo: 6 wide by 4 high as stored, tagged to be shown turned a quarter
 * clockwise, with a GPS position in Colombo and the camera's make.
 */
export const PHONE_JPEG = await sharp({
  create: { width: 6, height: 4, channels: 3, background: '#406080' },
})
  .jpeg()
  .withExif({
    IFD0: { Make: 'TestPhone' },
    IFD3: {
      GPSLatitudeRef: 'N',
      GPSLatitude: '6/1 55/1 0/1',
      GPSLongitudeRef: 'E',
      GPSLongitude: '79/1 51/1 0/1',
    },
  })
  .withMetadata({ orientation: 6 })
  .toBuffer();
