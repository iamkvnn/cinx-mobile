import { z } from "zod";

/** Public configuration only: every EXPO_PUBLIC_* value is readable in the app bundle. */
const EnvSchema = z.object({
  EXPO_PUBLIC_API_URL: z.url().default("http://localhost:9090"),
  EXPO_PUBLIC_WEB_URL: z.url().default("http://localhost:5173"),
});

// Expo inlines only static process.env.EXPO_PUBLIC_* reads, so each one is named
const parsed = EnvSchema.safeParse({
  EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL,
  EXPO_PUBLIC_WEB_URL: process.env.EXPO_PUBLIC_WEB_URL,
});

if (!parsed.success) {
  throw new Error(`Invalid environment configuration: ${z.prettifyError(parsed.error)}`);
}

const apiUrl = parsed.data.EXPO_PUBLIC_API_URL.replace(/\/$/, "");

export const env = {
  apiUrl,
  /** cinx-web, for the embedded Campus and the payment bridge page. */
  webUrl: parsed.data.EXPO_PUBLIC_WEB_URL.replace(/\/$/, ""),
  campusUrl: `${apiUrl}/campus`,
  isDev: __DEV__,
} as const;
