export const BUSINESSES = ['plots', 'rent', 'farm'] as const;
export type Business = (typeof BUSINESSES)[number];

export const ROLES = ['admin', 'manager', 'staff'] as const;
export type Role = (typeof ROLES)[number];
