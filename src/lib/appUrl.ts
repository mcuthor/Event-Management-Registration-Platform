const LOCAL_APP_URL = "http://localhost:3000";
const LOCAL_URL_PATTERN = /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/|$)/i;

export function getAppBaseUrl() {
  const configuredUrl = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "");
  const isLocalConfiguredUrl = configuredUrl ? LOCAL_URL_PATTERN.test(configuredUrl) : false;

  if (configuredUrl && !(process.env.VERCEL && isLocalConfiguredUrl)) return configuredUrl;

  const deploymentHost =
    process.env.VERCEL_ENV === "production"
      ? process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL
      : process.env.VERCEL_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL;

  return deploymentHost ? `https://${deploymentHost}` : configuredUrl || LOCAL_APP_URL;
}
