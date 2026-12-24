export type StorageConfig = {
  url: string;
  secretKey: string;
  bucket: string;
};

export const PRODUCT_IMAGE_BUCKET_OPTIONS = {
  public: true,
  fileSizeLimit: 5 * 1024 * 1024,
  allowedMimeTypes: [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/avif",
  ],
} as const;

type StorageEnvironment = Record<string, string | undefined>;

function requireEnvironmentValue(
  env: StorageEnvironment,
  name: string,
): string {
  const value = env[name]?.trim();

  if (!value) {
    throw new Error(`${name} is not set.`);
  }

  return value;
}

function parseStorageUrl(rawUrl: string): string {
  let parsedUrl: URL;

  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    throw new Error("SUPABASE_URL must be a valid URL.");
  }

  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    throw new Error("SUPABASE_URL must use http or https.");
  }

  return rawUrl;
}

export function getStorageConfig(
  env: StorageEnvironment = process.env,
): StorageConfig {
  const url = requireEnvironmentValue(env, "SUPABASE_URL");
  const secretKey = requireEnvironmentValue(env, "SUPABASE_SECRET_KEY");
  const bucket = requireEnvironmentValue(env, "SUPABASE_STORAGE_BUCKET");

  return {
    url: parseStorageUrl(url),
    secretKey,
    bucket,
  };
}
