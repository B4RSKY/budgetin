export type MissionStatus = "pending" | "completed";

export interface StatTarget {
  id: string;
  user_id: string;
  title: string;
  reward_points: number;
  status: MissionStatus;
  created_at: string;
}

export interface CreateStatTargetInput {
  title: string;
  reward_points: number;
}