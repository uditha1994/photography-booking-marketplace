import { z } from 'zod';
import { Language, VendorStatus } from './enums.js';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const UPLOAD_CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MIN_PORTFOLIO_ITEMS = 3;
export const MAX_PORTFOLIO_ITEMS = 60;

const DistrictCode = z.string().min(1, 'Choose a district').max(50);

export const VendorProfileInput = z.object({
  vendorType: z.string().min(1).max(50), // fixed once the profile exists
  displayName: z.string().trim().min(2, 'Enter the name clients will see').max(80),
  bio: z.string().trim().min(40, 'Write at least 40 characters').max(2000),
  baseDistrict: DistrictCode,
  serviceDistricts: z.array(DistrictCode).max(25),
  travelRadiusKm: z.number().int().min(0).max(500),
  languages: z.array(Language).min(1, 'Choose at least one language'),
  teamSize: z.number().int().min(1).max(50),
  femaleLed: z.boolean(),
  attributes: z.record(z.string(), z.unknown()), // checked against the vendor type's set
});
export type VendorProfileInput = z.infer<typeof VendorProfileInput>;

export const VendorProfile = VendorProfileInput.extend({ slug: z.string() });
export type VendorProfile = z.infer<typeof VendorProfile>;

export const PortfolioItemInput = z.object({
  category: z.string().min(1, 'Choose a category').max(80),
  altText: z.string().trim().min(5, 'Describe the photo in a few words').max(200),
});
export type PortfolioItemInput = z.infer<typeof PortfolioItemInput>;

export const PortfolioItem = z.object({
  id: z.uuid(),
  url: z.url(),
  altText: z.string(),
  category: z.object({ slug: z.string(), name: z.string() }),
});
export type PortfolioItem = z.infer<typeof PortfolioItem>;

export const VerificationFileKind = z.enum(['ID_DOCUMENT', 'SELFIE']);
export type VerificationFileKind = z.infer<typeof VerificationFileKind>;

export const VerificationFileInput = z.object({ kind: VerificationFileKind });

export const ApplicationStep = z.enum(['PROFILE', 'PORTFOLIO', 'ID_DOCUMENT', 'SELFIE']);
export type ApplicationStep = z.infer<typeof ApplicationStep>;

/** A vendor's own view of their application. */
export const VendorApplication = z.object({
  status: VendorStatus,
  rejectionReason: z.string().nullable(),
  /** Why the vendor was suspended, while they are. */
  statusReason: z.string().nullable(),
  profile: VendorProfile.nullable(),
  portfolio: z.array(PortfolioItem),
  missing: z.array(ApplicationStep),
});
export type VendorApplication = z.infer<typeof VendorApplication>;

// ------------------------------------------------------------------- admin

export const ApplicationListQuery = z.object({
  cursor: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});
export type ApplicationListQuery = z.infer<typeof ApplicationListQuery>;

export const ApplicationSummary = z.object({
  vendorId: z.uuid(),
  displayName: z.string(),
  vendorType: z.string(),
  district: z.string(),
  submittedAt: z.iso.datetime(),
});
export type ApplicationSummary = z.infer<typeof ApplicationSummary>;

export const ApplicationList = z.object({
  items: z.array(ApplicationSummary),
  nextCursor: z.uuid().nullable(),
});
export type ApplicationList = z.infer<typeof ApplicationList>;

export const ApplicationDetail = z.object({
  vendorId: z.uuid(),
  status: VendorStatus,
  slug: z.string(),
  statusReason: z.string().nullable(),
  owner: z.object({ name: z.string(), email: z.string(), phone: z.string().nullable() }),
  profile: VendorProfile,
  portfolio: z.array(PortfolioItem),
  verifications: z.array(
    z.object({
      idFileId: z.uuid(),
      selfieFileId: z.uuid(),
      decision: z.enum(['PENDING', 'APPROVED', 'REJECTED']),
      reason: z.string().nullable(),
      submittedAt: z.iso.datetime(),
    }),
  ),
});
export type ApplicationDetail = z.infer<typeof ApplicationDetail>;

export const ApplicationDecision = z.discriminatedUnion('decision', [
  z.object({ decision: z.literal('APPROVED') }),
  z.object({
    decision: z.literal('REJECTED'),
    reason: z.string().trim().min(10, 'Give a reason the applicant can act on').max(1000),
  }),
]);
export type ApplicationDecision = z.infer<typeof ApplicationDecision>;

/** Suspending takes a vendor off the marketplace. Reinstating puts them back. */
export const VendorStatusChange = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('SUSPEND'),
    reason: z.string().trim().min(10, 'Give a reason the vendor can read').max(1000),
  }),
  z.object({ action: z.literal('REINSTATE') }),
]);
export type VendorStatusChange = z.infer<typeof VendorStatusChange>;

export const AdminVendorQuery = z.object({ status: VendorStatus.default('APPROVED') });
export type AdminVendorQuery = z.infer<typeof AdminVendorQuery>;

export const AdminVendorList = z.object({
  items: z.array(
    z.object({
      vendorId: z.uuid(),
      slug: z.string(),
      displayName: z.string(),
      status: VendorStatus,
      district: z.string(),
      statusReason: z.string().nullable(),
      publishedPackages: z.number().int(),
    }),
  ),
});
export type AdminVendorList = z.infer<typeof AdminVendorList>;
