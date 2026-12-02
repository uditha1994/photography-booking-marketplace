import { attributeSets } from '@pbm/shared';

type Mode = 'INSTANT' | 'QUOTE' | 'BOTH';
interface CategorySeed {
  slug: string;
  name: string;
  mode: Mode;
  isOpen: boolean;
  services: [slug: string, name: string][];
}

export const PHOTOGRAPHER = {
  code: 'PHOTOGRAPHER',
  labelSingular: 'Photographer',
  labelPlural: 'Photographers',
  attributeSet: 'photography',
  isOpen: true,
} as const;

/** Every package states every attribute until the per-category lists are agreed. */
export const requiredAttributes = Object.keys(attributeSets.photography);

/** Three categories open at launch. The rest are opened from the admin console. */
export const categories: CategorySeed[] = [
  {
    slug: 'family',
    name: 'Family and celebration',
    mode: 'INSTANT',
    isOpen: true,
    services: [
      ['birthday', 'Birthday'],
      ['baby-and-newborn', 'Baby and newborn'],
      ['maternity', 'Maternity'],
      ['puberty-ceremony', 'Puberty ceremony'],
      ['almsgiving', 'Almsgiving'],
      ['graduation', 'Graduation'],
      ['anniversary', 'Anniversary'],
    ],
  },
  {
    slug: 'portrait',
    name: 'Portrait and personal',
    mode: 'INSTANT',
    isOpen: true,
    services: [
      ['corporate-headshot', 'Corporate headshot'],
      ['linkedin-portrait', 'LinkedIn portrait'],
      ['model-portfolio', 'Model portfolio'],
      ['actor-portfolio', 'Actor portfolio'],
      ['passport-and-visa', 'Passport and visa'],
    ],
  },
  {
    slug: 'corporate',
    name: 'Corporate and event',
    mode: 'BOTH',
    isOpen: true,
    services: [
      ['conference', 'Conference'],
      ['seminar', 'Seminar'],
      ['award-night', 'Award night'],
      ['team-event', 'Team event'],
      ['exhibition', 'Exhibition'],
      ['sports-day', 'Sports day'],
      ['concert', 'Concert'],
    ],
  },
  {
    slug: 'wedding',
    name: 'Wedding and engagement',
    mode: 'QUOTE',
    isOpen: false,
    services: [
      ['full-wedding', 'Full wedding'],
      ['homecoming', 'Homecoming'],
      ['poruwa-ceremony', 'Poruwa ceremony'],
      ['registration', 'Registration'],
      ['pre-shoot', 'Pre-shoot'],
      ['engagement', 'Engagement'],
      ['bridal-portrait', 'Bridal portrait'],
    ],
  },
  {
    slug: 'commercial',
    name: 'Commercial and product',
    mode: 'INSTANT',
    isOpen: false,
    services: [
      ['e-commerce-product', 'E-commerce product'],
      ['food-and-restaurant', 'Food and restaurant'],
      ['fashion-lookbook', 'Fashion lookbook'],
      ['jewellery', 'Jewellery'],
      ['vehicle', 'Vehicle'],
      ['catalogue', 'Catalogue'],
    ],
  },
  {
    slug: 'property',
    name: 'Property and space',
    mode: 'INSTANT',
    isOpen: false,
    services: [
      ['real-estate-listing', 'Real estate listing'],
      ['hotel-and-villa', 'Hotel and villa'],
      ['interior-and-architecture', 'Interior and architecture'],
      ['virtual-tour', 'Virtual tour'],
    ],
  },
  {
    slug: 'video',
    name: 'Video and motion',
    mode: 'BOTH',
    isOpen: false,
    services: [
      ['cinematic-wedding-film', 'Cinematic wedding film'],
      ['event-highlight', 'Event highlight'],
      ['corporate-film', 'Corporate film'],
      ['social-reels', 'Short-form social reels'],
      ['live-streaming', 'Live streaming'],
    ],
  },
  {
    slug: 'aerial',
    name: 'Aerial and drone',
    mode: 'BOTH',
    isOpen: false,
    services: [
      ['drone-stills', 'Drone stills'],
      ['drone-video', 'Drone video'],
      ['aerial-survey', 'Aerial survey'],
      ['360-capture', '360 capture'],
    ],
  },
  {
    slug: 'travel',
    name: 'Travel and tourist',
    mode: 'INSTANT',
    isOpen: false,
    services: [
      ['destination-session', 'Destination session'],
      ['honeymoon-shoot', 'Honeymoon shoot'],
      ['solo-traveller-session', 'Solo traveller session'],
    ],
  },
];

export const districtsByProvince: Record<string, string[]> = {
  Western: ['Colombo', 'Gampaha', 'Kalutara'],
  Central: ['Kandy', 'Matale', 'Nuwara Eliya'],
  Southern: ['Galle', 'Matara', 'Hambantota'],
  Northern: ['Jaffna', 'Kilinochchi', 'Mannar', 'Mullaitivu', 'Vavuniya'],
  Eastern: ['Ampara', 'Batticaloa', 'Trincomalee'],
  'North Western': ['Kurunegala', 'Puttalam'],
  'North Central': ['Anuradhapura', 'Polonnaruwa'],
  Uva: ['Badulla', 'Monaragala'],
  Sabaragamuwa: ['Kegalle', 'Ratnapura'],
};
