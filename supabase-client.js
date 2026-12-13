import "react-native-url-polyfill/auto";
import { createClient, processLock } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const URL = "https://akkyhxgpyzfnaqajfmfo.supabase.co";
const PUBLISHABLE = "sb_publishable_WznGs2TqkvJkZUyva0RCOQ_mzjEFy_y";
// Store auth tokens in the native keychain, not alongside spending records.
const keychain = {
  async getItem(key) {
    const count = Number(await SecureStore.getItemAsync(key + ".n"));
    if (!Number.isInteger(count) || count <= 0 || count > 80) return null;
    const chunks = await Promise.all(Array.from({ length: count }, (_, i) =>
      SecureStore.getItemAsync(key + "." + i),
    ));
    return chunks.includes(null) ? null : chunks.join("");
  },
  async setItem(key, value) {
    const oldCount = Number(await SecureStore.getItemAsync(key + ".n")) || 0;
    const chunks = value.match(/[\s\S]{1,800}/gu) ?? [];
    if (!chunks.length || chunks.length > 80) throw Error("Session does not fit safely");
    // Invalidate the old index first. On interrupted writes, asking the user
    // to sign in again is safer than returning a partially written token.
    await SecureStore.deleteItemAsync(key + ".n");
    for (let i = 0; i < chunks.length; i++) {
      await SecureStore.setItemAsync(key + "." + i, chunks[i], {
        keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
      });
    }
    for (let i = chunks.length; i < Math.min(oldCount, 80); i++) {
      await SecureStore.deleteItemAsync(key + "." + i);
    }
    await SecureStore.setItemAsync(key + ".n", String(chunks.length), {
      keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    });
  },
  async removeItem(key) {
    const count = Number(await SecureStore.getItemAsync(key + ".n")) || 0;
    await SecureStore.deleteItemAsync(key + ".n");
    for (let i = 0; i < Math.min(count, 80); i++) {
      await SecureStore.deleteItemAsync(key + "." + i);
    }
  },
};
export const cloud = createClient(URL, PUBLISHABLE, {
  auth: {
    storage: Platform.OS === "web" ? undefined : keychain,
    persistSession: Platform.OS !== "web",
    autoRefreshToken: true,
    detectSessionInUrl: false,
    lock: processLock,
  },
});
