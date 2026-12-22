/**
 * P1 scaffold placeholder for Gemini system & user prompt construction.
 * Implemented in P4.
 */
export const SYSTEM_PROMPT = '';

export function buildUntrustedUserPrompt(maskedText: string): string {
  return `<client_message>\n${maskedText}\n</client_message>`;
}
