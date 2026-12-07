import * as SecureStore from "expo-secure-store";
import { createClient } from "@supabase/supabase-js";
import { Platform } from "react-native";

const isBrowser = typeof window !== "undefined";

const ExpoSecureStoreAdapter = {
  getItem: (key: string) => {
    if (Platform.OS === "web") {
      return Promise.resolve(isBrowser ? window.localStorage.getItem(key) : null);
    }
    return SecureStore.getItemAsync(key);
  },
  setItem: (key: string, value: string) => {
    if (Platform.OS === "web") {
      if (isBrowser) window.localStorage.setItem(key, value);
      return Promise.resolve();
    }
    return SecureStore.setItemAsync(key, value);
  },
  removeItem: (key: string) => {
    if (Platform.OS === "web") {
      if (isBrowser) window.localStorage.removeItem(key);
      return Promise.resolve();
    }
    return SecureStore.deleteItemAsync(key);
  },
};

const supabaseUrl =
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
  "https://wqcdmlclamsfvqvcltnb.supabase.co";

const supabaseAnonKey =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  "sb_publishable_Gvl7B00RDFxLHtoZM3pUrw_2T5vhGd4";

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: ExpoSecureStoreAdapter,
    autoRefreshToken: isBrowser || Platform.OS !== "web",
    persistSession: isBrowser || Platform.OS !== "web",
    detectSessionInUrl: false,
  },
});





/*
import * as SQLite from "expo-sqlite";
import { createClient } from "@supabase/supabase-js";
import { Platform } from "react-native";

const isBrowser = typeof window !== "undefined";

// Inisialisasi database SQLite lokal untuk native (Android/iOS)
let db: SQLite.SQLiteDatabase | null = null;

if (Platform.OS !== "web") {
  db = SQLite.openDatabaseSync("budgetin_auth.db");
  db.execSync(`
    CREATE TABLE IF NOT EXISTS auth_storage (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );
  `);
}

const ExpoSQLiteAdapter = {
  getItem: async (key: string): Promise<string | null> => {
    if (Platform.OS === "web") {
      return isBrowser ? window.localStorage.getItem(key) : null;
    }
    if (!db) return null;

    const row = db.getFirstSync<{ value: string }>(
      "SELECT value FROM auth_storage WHERE key = ?",
      [key]
    );
    return row ? row.value : null;
  },

  setItem: async (key: string, value: string): Promise<void> => {
    if (Platform.OS === "web") {
      if (isBrowser) window.localStorage.setItem(key, value);
      return;
    }
    if (!db) return;

    db.runSync(
      "INSERT OR REPLACE INTO auth_storage (key, value) VALUES (?, ?)",
      [key, value]
    );
  },

  removeItem: async (key: string): Promise<void> => {
    if (Platform.OS === "web") {
      if (isBrowser) window.localStorage.removeItem(key);
      return;
    }
    if (!db) return;

    db.runSync("DELETE FROM auth_storage WHERE key = ?", [key]);
  },
};

const supabaseUrl =
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
  "https://wqcdmlclamsfvqvcltnb.supabase.co";

const supabaseAnonKey =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  "sb_publishable_Gvl7B00RDFxLHtoZM3pUrw_2T5vhGd4";

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: ExpoSQLiteAdapter,
    autoRefreshToken: isBrowser || Platform.OS !== "web",
    persistSession: isBrowser || Platform.OS !== "web",
    detectSessionInUrl: false,
  },
});*/