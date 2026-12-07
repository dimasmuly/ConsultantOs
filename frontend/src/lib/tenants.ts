/** Demo tenants that ship with seed data. Other tenants exist on the provider side only. */
export const TENANT_ALPHA = 't1'
export const TENANT_GRIYA = 't-cu21'

export const DEMO_WORKSPACES = [
  { tenantId: TENANT_ALPHA, name: 'PT Alpha Consulting', kind: 'Consulting firm', domain: 'alpha-consulting.co.id' },
  { tenantId: TENANT_GRIYA, name: 'PT Griya Asri Properti', kind: 'Property developer', domain: 'griya-asri.co.id' },
] as const
