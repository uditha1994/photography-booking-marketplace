import { describe, expect, it } from 'vitest';
import { CONTACT_PLACEHOLDER as HIDDEN, maskContactDetails } from './messages.js';

const mask = (text: string) => maskContactDetails(text).text;

describe('maskContactDetails', () => {
  it('hides phone numbers however they are written', () => {
    expect(mask('Call 0771234567 please')).toBe(`Call ${HIDDEN} please`);
    expect(mask('077 123 4567')).toBe(HIDDEN);
    expect(mask('077-123-4567')).toBe(HIDDEN);
    expect(mask('+94 77 123 4567')).toBe(HIDDEN);
    expect(mask('(011) 234 5678')).toBe(`(${HIDDEN}`);
    expect(mask('94771234567')).toBe(HIDDEN);
  });

  it('hides numbers spelt out in words', () => {
    expect(mask('zero seven seven one two three four five six seven')).toBe(HIDDEN);
    expect(mask('oh seven seven, double one, two three four five')).toBe(HIDDEN);
  });

  it('hides email addresses, plain and spelt out', () => {
    expect(mask('nadee@example.com')).toBe(HIDDEN);
    expect(mask('write to nadee at gmail dot com')).toBe(`write to ${HIDDEN}`);
    expect(mask('nadee (at) gmail (dot) com')).toBe(HIDDEN);
    expect(mask('nadee [at] gmail [dot] co [dot] lk')).toBe(HIDDEN);
  });

  it('hides links and handles', () => {
    expect(mask('see https://example.com/me')).toBe(`see ${HIDDEN}`);
    expect(mask('wa.me/94771234567')).toBe(HIDDEN);
    expect(mask('find me on instagram.com/lagoonlight')).toBe(`find me on ${HIDDEN}`);
    expect(mask('DM @lagoon.light')).toBe(`DM ${HIDDEN}`);
  });

  it('leaves prices, dates, times and ordinary words alone', () => {
    const plain = [
      'Rs 32,000 with a deposit of Rs 7,000',
      'On 2027-01-15 at 10:30, for 3 hours',
      'We meet at the hall at five',
      'Is 150 edited images right for 40 guests?',
      'Twelve photos, one album, two shooters',
      'Reference SB-NQ4QB2',
    ];
    for (const text of plain) {
      expect(maskContactDetails(text)).toEqual({ text, masked: false });
    }
  });

  it('says whether anything was hidden', () => {
    expect(maskContactDetails('0771234567').masked).toBe(true);
    expect(maskContactDetails('see you then').masked).toBe(false);
  });
});

describe('maskContactDetails with another placeholder', () => {
  it('writes the given text where contact details were', () => {
    expect(maskContactDetails('Ring 077 123 4567', '[removed]')).toEqual({
      text: 'Ring [removed]',
      masked: true,
    });
  });
});
