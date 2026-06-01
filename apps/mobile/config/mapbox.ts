const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};

const APP_ENV = env.EXPO_PUBLIC_APP_ENV ?? 'development';

const MAPBOX_TOKENS: Record<string, string | undefined> = {
  development: env.EXPO_PUBLIC_MAPBOX_TOKEN_DEV,
  staging: env.EXPO_PUBLIC_MAPBOX_TOKEN_STAGING,
  production: env.EXPO_PUBLIC_MAPBOX_TOKEN_PROD,
};

export const mapboxToken = MAPBOX_TOKENS[APP_ENV] ?? MAPBOX_TOKENS.development ?? '';

export const isMapboxConfigured = mapboxToken.length > 0;

export const mapboxEnvironment = APP_ENV;
