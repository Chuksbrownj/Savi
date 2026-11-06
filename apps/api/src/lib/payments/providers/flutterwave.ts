import { InitializePaymentInput, InitializedPayment, PaymentProviderAdapter, VerifiedPayment } from "../types";

export class FlutterwaveAdapter implements PaymentProviderAdapter {
  constructor(private secretKey: string) {}
  private async request(path: string, init?: RequestInit) {
    const response = await fetch(`https://api.flutterwave.com/v3${path}`, { ...init, headers: { Authorization: `Bearer ${this.secretKey}`, "Content-Type": "application/json", ...(init?.headers || {}) } });
    const body = await response.json().catch(() => ({}));
    if (!response.ok || body?.status === "error") throw new Error(body?.message || `Flutterwave request failed (${response.status})`);
    return body;
  }
  async initialize(input: InitializePaymentInput): Promise<InitializedPayment> {
    const body = await this.request("/payments", { method: "POST", body: JSON.stringify({ tx_ref: input.reference, amount: input.amount, currency: input.currency, redirect_url: input.redirectUrl, customer: { email: input.customer.email, name: input.customer.name, phonenumber: input.customer.phone }, meta: input.meta, customizations: { title: "Savi Laundry", description: "Laundry and dispatch payment" } }) });
    if (!body?.data?.link) throw new Error("Flutterwave did not return a checkout URL");
    return { checkoutUrl: body.data.link, providerReference: input.reference };
  }
  async verify(transactionId: string): Promise<VerifiedPayment> {
    const body = await this.request(`/transactions/${encodeURIComponent(transactionId)}/verify`);
    const d = body.data;
    return { transactionId: String(d.id), reference: String(d.tx_ref), amount: Number(d.amount), currency: String(d.currency), status: String(d.status), raw: body };
  }
}
