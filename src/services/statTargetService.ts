import { supabase } from "../lib/supabase";
import { CreateStatTargetInput, MissionStatus, StatTarget } from "../types/statTarget";

const FALLBACK_MISSIONS: StatTarget[] = [
  {
    id: "local-1",
    user_id: "guest-user",
    title: "Catat semua pengeluaran harian",
    reward_points: 50,
    status: "completed",
    created_at: new Date().toISOString(),
  },
  {
    id: "local-2",
    user_id: "guest-user",
    title: "Hemat jajan di bawah Rp 30.000 hari ini",
    reward_points: 100,
    status: "pending",
    created_at: new Date().toISOString(),
  },
  {
    id: "local-3",
    user_id: "guest-user",
    title: "Sisihkan tabungan mingguan",
    reward_points: 150,
    status: "pending",
    created_at: new Date().toISOString(),
  },
];

let localFallbackStore: StatTarget[] = [...FALLBACK_MISSIONS];

async function resolveUserId(providedUserId?: string | null): Promise<string | null> {
  if (providedUserId) return providedUserId;
  const { data } = await supabase.auth.getUser();
  return data?.user?.id ?? null;
}

export async function fetchUserStatTargets(providedUserId?: string | null): Promise<StatTarget[]> {
  try {
    const userId = await resolveUserId(providedUserId);

    if (!userId) {
      return [...localFallbackStore];
    }

    const { data, error } = await supabase
      .from("missions")
      .select("id, user_id, title, reward_points, status, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error) {
      console.warn("Gagal fetch missions dari Supabase, pakai fallback lokal:", error.message);
      return [...localFallbackStore];
    }

    return (data ?? []) as StatTarget[];
  } catch {
    return [...localFallbackStore];
  }
}

export async function createUserStatTarget(
  input: CreateStatTargetInput,
  providedUserId?: string | null
): Promise<StatTarget> {
  const userId = await resolveUserId(providedUserId);

  if (!userId) {
    const newItem: StatTarget = {
      id: `local-${Date.now()}`,
      user_id: "guest-user",
      title: input.title,
      reward_points: input.reward_points,
      status: "pending",
      created_at: new Date().toISOString(),
    };
    localFallbackStore = [newItem, ...localFallbackStore];
    return newItem;
  }

  const { data, error } = await supabase
    .from("missions")
    .insert({
      user_id: userId,
      title: input.title,
      reward_points: input.reward_points,
      status: "pending" as MissionStatus,
    })
    .select("id, user_id, title, reward_points, status, created_at")
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data as StatTarget;
}

export async function toggleStatTargetStatus(
  id: string,
  currentStatus: MissionStatus,
  providedUserId?: string | null
): Promise<MissionStatus> {
  const nextStatus: MissionStatus = currentStatus === "pending" ? "completed" : "pending";
  const userId = await resolveUserId(providedUserId);

  if (!userId || id.startsWith("local-")) {
    localFallbackStore = localFallbackStore.map((item) =>
      item.id === id ? { ...item, status: nextStatus } : item
    );
    return nextStatus;
  }

  const { error } = await supabase
    .from("missions")
    .update({ status: nextStatus })
    .eq("id", id)
    .eq("user_id", userId);

  if (error) {
    throw new Error(error.message);
  }

  return nextStatus;
}

export async function deleteStatTargetById(
  id: string,
  providedUserId?: string | null
): Promise<void> {
  const userId = await resolveUserId(providedUserId);

  if (!userId || id.startsWith("local-")) {
    localFallbackStore = localFallbackStore.filter((item) => item.id !== id);
    return;
  }

  const { error } = await supabase
    .from("missions")
    .delete()
    .eq("id", id)
    .eq("user_id", userId);

  if (error) {
    throw new Error(error.message);
  }
}