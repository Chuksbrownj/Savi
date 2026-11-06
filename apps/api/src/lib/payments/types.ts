export type InitializePaymentInput = {
  reference: string; amount: number; currency: string; redirectUrl: string;
  customer: { email: string; name?: string; phone?: string };
  meta: Record<string, string>;
};
export type InitializedPayment = { checkoutUrl: string; providerReference: string };
export type VerifiedPayment = { transactionId: string; reference: string; amount: number; currency: string; status: string; raw: unknown };
export interface PaymentProviderAdapter {
  initialize(input: InitializePaymentInput): Promise<InitializedPayment>;
  verify(transactionId: string): Promise<VerifiedPayment>;
}
