export const SARVAM_URL = "https://api.sarvam.ai";
export function apiKey(): string {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new Error("SARVAM_API_KEY is not set. Copy .env.example to .env.local and add your key.");
  return key;
}
