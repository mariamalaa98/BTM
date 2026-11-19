export const OfferStatus = {
  Draft: 1,
  Pending: 2,
  Approved: 3,
  Rejected: 4,
} as const;
export type OfferStatusValue = (typeof OfferStatus)[keyof typeof OfferStatus];
