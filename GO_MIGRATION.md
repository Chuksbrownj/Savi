# Savi Go Backend Migration

## Decision
Savi keeps the existing Next.js frontends and PostgreSQL data model. Backend business logic is being migrated from the TypeScript API to a Go modular monolith. Cloudflare remains the DNS/security edge and Vercel is the intended frontend host.

## Migration rule
The TypeScript backend is retained temporarily as the behavioral specification. Do not delete it until Go reaches endpoint and integration parity.

## Implemented in this package
- Go module and API entrypoint
- configuration validation
- pgx connection pool
- health endpoint
- graceful shutdown and HTTP middleware
- Phase 3 order state machine ported to Go
- Go unit tests for critical transition rules

## Next migration order
1. Auth/RBAC + refresh-token rotation
2. Customer/profile/address/service APIs
3. Orders, pricing and persistence
4. Flutterwave payment adapter/webhooks
5. Dispatch and laundry operations
6. Notifications and tracking
7. Business/Super Admin/reporting
8. parity/integration tests
9. production deployment

## Deployment target
- Frontends: Vercel
- Edge/DNS/WAF: Cloudflare
- API: Go-capable host/container/runtime
- Database: managed PostgreSQL
- Redis: managed service only where required

## Business Management & Super Admin
The Phase 8 management surface is now ported to Go: dashboard metrics, services/pricing, branches, staff, customers, rider settlements, reports, platform business/user directories, and extensible payment-provider administration. See `GO_BUSINESS_MANAGEMENT.md`.
