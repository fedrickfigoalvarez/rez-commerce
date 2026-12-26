export type RequestHeaderReader = {
  get(name: string): string | null;
};

export type ResolveStorefrontApiBaseUrlInput = {
  appUrl?: string | null;
  nodeEnv?: string;
  requestHeaders: RequestHeaderReader;
};

function firstHeaderValue(value: string | null): string | null {
  const firstValue = value?.split(",")[0]?.trim();
  return firstValue ? firstValue : null;
}

function isLoopbackHost(host: string): boolean {
  try {
    const hostname = new URL(`http://${host}`).hostname;

    return (
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname === "[::1]" ||
      hostname === "::1"
    );
  } catch {
    return false;
  }
}

function parseHttpUrl(rawUrl: string, label: string): URL {
  let parsedUrl: URL;

  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    throw new Error(`${label} must be a valid URL.`);
  }

  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    throw new Error(`${label} must use http or https.`);
  }

  return parsedUrl;
}

export function resolveStorefrontApiBaseUrl({
  appUrl,
  nodeEnv,
  requestHeaders,
}: ResolveStorefrontApiBaseUrlInput): string {
  const configuredAppUrl = appUrl?.trim();

  if (configuredAppUrl) {
    return parseHttpUrl(configuredAppUrl, "APP_URL").origin;
  }

  const host =
    firstHeaderValue(requestHeaders.get("x-forwarded-host")) ??
    firstHeaderValue(requestHeaders.get("host"));

  if (!host) {
    throw new Error("Storefront API base URL could not be resolved.");
  }

  const forwardedProtocol = firstHeaderValue(
    requestHeaders.get("x-forwarded-proto"),
  )?.toLowerCase();
  const protocol =
    forwardedProtocol === "https" || forwardedProtocol === "http"
      ? forwardedProtocol
      : nodeEnv === "production" && !isLoopbackHost(host)
        ? "https"
        : "http";

  return parseHttpUrl(`${protocol}://${host}`, "Request origin").origin;
}

export function buildStorefrontApiUrl(
  baseUrl: string,
  path: string,
  query: Record<string, string> = {},
): string {
  const normalizedBaseUrl = parseHttpUrl(
    baseUrl,
    "Storefront API base URL",
  ).origin;
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${normalizedBaseUrl}${normalizedPath}`);

  for (const [key, value] of Object.entries(query)) {
    url.searchParams.set(key, value);
  }

  return url.toString();
}
