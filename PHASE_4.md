# Phase 4 — Payments

## Implemented

- Provider-agnostic payment adapter contract.
- Flutterwave Standard hosted checkout adapter (default working adapter).
- Server-generated transaction references.
- Server-side transaction verification before order value is granted.
- Flutterwave webhook endpoint with signature/legacy secret-hash support and idempotent event storage.
- Amount, currency, reference and successful-status reconciliation.
- Full payment, part payment, pay-on-delivery balance logic, and mandatory platform dispatch-fee handling.
- Payment discrepancies are recorded instead of silently crediting mismatched payments.
- Payment history remains attached to the order; paid totals and remaining balances are calculated server-side.
- Super Admin Payment Provider data model and APIs.
- AES-256-GCM encrypted provider credentials. Secret values are never returned by provider APIs.
- Super Admin UI concept with **ADD NEW PAYMENT PROVIDER**.
- Paystack, Stripe and Custom provider types are registrable but cannot be enabled until a server adapter is implemented.

## API endpoints

- `GET /admin/payment-providers` — Admin only; safe provider metadata.
- `POST /admin/payment-providers` — Admin only; add provider and encrypted credentials.
- `PATCH /admin/payment-providers/:id` — Admin only; enable/default/configure provider.
- `POST /payments/initialize` — Customer initializes the required payment for their order.
- `POST /payments/verify` — Customer callback/failsafe verification.
- `POST /webhooks/flutterwave` — Public webhook endpoint with cryptographic verification.

## Payment rules

- `Full`: outstanding order balance is charged.
- `Part`: chosen amount is allowed, but it must cover any outstanding Savi dispatch fee.
- `PayOnDelivery`: dispatch fee is charged upfront; laundry balance remains due after service.
- `CustomerArranged + PayOnDelivery`: if dispatch fee is zero, the order does not require a zero-value checkout and can proceed to pickup/business handling with the service balance still due.
- Customer money is recorded against the business order; riders do not collect platform payments directly.

## Production setup

1. Set `PAYMENT_CONFIG_ENCRYPTION_KEY` to a securely generated 32-byte key encoded as 64 hex characters.
2. Create an Admin user.
3. In Super Admin → Settings → Payment Providers, add Flutterwave with its secret key and webhook secret/hash.
4. Set the provider as Enabled + Default.
5. Configure Flutterwave's dashboard webhook URL to `/webhooks/flutterwave` on the production API domain.
6. Set `PAYMENT_REDIRECT_URL` to the customer application's payment callback page.
7. Run the Phase 4 Prisma migration and regenerate Prisma Client.

Never commit live Flutterwave credentials or the payment encryption key to source control.

## Still required

- Wire the Super Admin form to the new Admin APIs (the screen is currently the approved UI implementation target).
- Build the customer payment callback screen around `/payments/verify`.
- Add background reconciliation for pending transactions if a webhook is missed.
- Implement refund execution against Flutterwave before enabling production refunds.
- Implement adapters before enabling Paystack, Stripe, or Custom providers.
