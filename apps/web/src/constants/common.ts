// tenantId is a public namespace identifier (not a secret) — needed before auth for login/register.
// In production, derive from subdomain (e.g. tenant1.pointflow.app) instead of env var.
export const TENANT_ID = process.env.NEXT_PUBLIC_TENANT_ID ?? ''
