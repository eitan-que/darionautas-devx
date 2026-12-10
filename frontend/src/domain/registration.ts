// The message a freelancer signs with their wallet (CIP-30 signData) to attach
// a private description to an on-chain intent. Client and server build it with
// this one function, so both sign and verify exactly the same bytes.

export function registrationMessage(intentId: string, description: string): string {
  return `COBRO payment link\nIntent: ${intentId}\nDescription: ${description}`;
}

export function utf8ToHex(text: string): string {
  return Array.from(new TextEncoder().encode(text), (b) => b.toString(16).padStart(2, "0")).join("");
}
