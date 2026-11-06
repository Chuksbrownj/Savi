import { PaymentProvider } from "@prisma/client";
import { decryptProviderConfig } from "./crypto";
import { PaymentProviderAdapter } from "./types";
import { FlutterwaveAdapter } from "./providers/flutterwave";

export function adapterFor(provider: PaymentProvider): PaymentProviderAdapter {
  const config = decryptProviderConfig(provider.encryptedConfig);
  if (provider.type === "Flutterwave") {
    if (!config.secretKey) throw new Error("Flutterwave secret key is not configured");
    return new FlutterwaveAdapter(config.secretKey);
  }
  throw new Error(`${provider.type} adapter is not implemented yet. Add the adapter before enabling this provider.`);
}
