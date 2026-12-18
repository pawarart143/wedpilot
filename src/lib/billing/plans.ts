/** Subscription tiers. Payment gateway integration stays behind `subscriptions.provider` so it can be added later. */
export const PLANS = {
  free: { name: 'Free', priceInr: 0, activeWeddings: 2, members: 2, storageGb: 0.5 },
  starter: { name: 'Starter', priceInr: 1499, activeWeddings: 10, members: 5, storageGb: 5 },
  professional: { name: 'Professional', priceInr: 3999, activeWeddings: 50, members: 20, storageGb: 50 },
  business: { name: 'Business', priceInr: 9999, activeWeddings: Infinity, members: Infinity, storageGb: 500 },
} as const;
export type PlanId = keyof typeof PLANS;
export const planOf = (p: string | null | undefined) => PLANS[(p as PlanId) in PLANS ? (p as PlanId) : 'free'];
