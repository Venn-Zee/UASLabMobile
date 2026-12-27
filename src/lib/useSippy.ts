import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import { configured, supabase } from "./supabase";

export type Reminder = { id: number; time: string; enabled: boolean };
export type Drink = { id: number; ml: number; logged_at: string };
export type Profile = {
  name: string;
  goal: number;
  glass_size: number;
  reminder_enabled: boolean;
  frequency: string;
};

const defaults: Profile = {
  name: "Friend", goal: 8, glass_size: 250,
  reminder_enabled: true, frequency: "Every day",
};

async function fetchDrinks() {
  const all: Drink[] = [];
  // Supabase membatasi jumlah baris per request, jadi ambil per halaman
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from("drink_logs").select("id, ml, logged_at")
      .order("id").range(from, from + 999);
    if (error) throw error;
    all.push(...data);
    if (data.length < 1000) return all;
  }
}

export function useSippy() {
  const [profile, setProfile] = useState<Profile>(defaults);
  const [drinks, setDrinks] = useState<Drink[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      if (!configured) throw new Error("Isi .env.local dulu (URL dan anon key).");
      const { data: s } = await supabase.auth.getSession();
      if (!s.session) {
        const { error } = await supabase.auth.signInAnonymously();
        if (error) throw error;
      }
      const created = await supabase.from("profiles")
        .upsert({}, { onConflict: "id", ignoreDuplicates: true });
      if (created.error) throw created.error;
      const [p, r, d] = await Promise.all([
        supabase.from("profiles").select("*").single(),
        supabase.from("reminders").select("id, time, enabled").order("time"),
        fetchDrinks(),
      ]);
      if (p.error) throw p.error;
      if (r.error) throw r.error;
      setProfile(p.data);
      setReminders(r.data);
      setDrinks(d);
      setError("");
    } catch (e: any) {
      setError(e.message ?? "Gagal memuat data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    // Muat ulang saat app dibuka lagi (termasuk kalau sudah ganti hari)
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") load();
    });
    return () => sub.remove();
  }, [load]);

  // Semua operasi tulis: jalankan, cek error, lalu muat ulang
  const run = async (query: PromiseLike<{ error: { message: string } | null }>) => {
    const { error } = await query;
    if (error) {
      setError(error.message);
      return false;
    }
    await load();
    return true;
  };

  return {
    profile, drinks, reminders, loading, error, reload: load,
    updateProfile: async (patch: Partial<Profile>) => {
      const { data: s } = await supabase.auth.getSession();
      return run(supabase.from("profiles").update(patch).eq("id", s.session?.user.id ?? ""));
    },
    addDrink: () => run(supabase.from("drink_logs").insert({ ml: profile.glass_size })),
    addReminder: (time: string) => run(supabase.from("reminders").insert({ time })),
    updateReminder: (id: number, patch: Partial<Reminder>) =>
      run(supabase.from("reminders").update(patch).eq("id", id)),
    deleteReminder: (id: number) => run(supabase.from("reminders").delete().eq("id", id)),
  };
}
