import { normalizeSecureRelayUrl } from "@t3tools/shared/relayUrl";

declare const __NOLU_CLERK_KEY__: string;
declare const __NOLU_RELAY_URL__: string;

// The bundler injects public values only. A local build needs neither account nor relay.
export const CLERK_PUBLISHABLE_KEY =
  typeof __NOLU_CLERK_KEY__ === "string" ? __NOLU_CLERK_KEY__.trim() : "";
export const CLERK_RELAY_JWT_TEMPLATE = "t3-relay";
export const RELAY_URL =
  typeof __NOLU_RELAY_URL__ === "string" && CLERK_PUBLISHABLE_KEY
    ? (normalizeSecureRelayUrl(__NOLU_RELAY_URL__) ?? "")
    : "";
export const CLOUD_CONFIGURED = RELAY_URL.length > 0;
