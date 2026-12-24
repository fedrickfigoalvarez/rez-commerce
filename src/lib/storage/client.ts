import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getStorageConfig } from "@/lib/storage/config";

type StorageGlobal = {
  supabaseStorageClient?: SupabaseClient;
};

const globalForStorage = globalThis as unknown as StorageGlobal;

function createStorageClient(): SupabaseClient {
  const { url, secretKey } = getStorageConfig();

  return createClient(url, secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export function getStorageClient(): SupabaseClient {
  if (!globalForStorage.supabaseStorageClient) {
    globalForStorage.supabaseStorageClient = createStorageClient();
  }

  return globalForStorage.supabaseStorageClient;
}
