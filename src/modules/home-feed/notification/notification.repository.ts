import type { SupabaseClient } from "@supabase/supabase-js";
import { checkDb } from "../../../utils/database.js";
export type Notification = { id: string; type: string; post_id: number | null; friend_request_id: string | null; read_at: string | null };
export class NotificationRepository {
  constructor(private readonly supabase: SupabaseClient, private readonly userId: string) {}
  // 현재 사용자 소유 알림만 최신순으로 페이지 조회하고 전체 개수를 계산한다.
  async list(page: number, limit: number) {
    const { data, error, count } = await this.supabase.from("notifications").select("*", { count: "exact" })
      .eq("user_id", this.userId).order("created_at", { ascending: false }).order("id")
      .range((page - 1) * limit, page * limit - 1);
    checkDb(error); return { items: data as unknown, total: count, page, limit };
  }
  // 알림 ID와 사용자 ID를 함께 조건으로 사용해 다른 사용자의 알림을 읽지 않는다.
  async find(id: string) {
    const { data, error } = await this.supabase.from("notifications").select("id,type,post_id,friend_request_id,read_at")
      .eq("id", id).eq("user_id", this.userId).maybeSingle();
    checkDb(error); return data as Notification | null;
  }
  // 현재 사용자가 소유한 읽지 않은 알림에만 읽은 시각을 기록한다.
  async markAllRead() {
    const { error } = await this.supabase.from("notifications").update({ read_at: new Date().toISOString() })
      .eq("user_id", this.userId).is("read_at", null);
    checkDb(error);
  }
  // 지정 알림이 현재 사용자 소유이고 미확인 상태일 때만 읽은 시각을 기록한다.
  async markRead(id: string) {
    const { error } = await this.supabase.from("notifications").update({ read_at: new Date().toISOString() })
      .eq("id", id).eq("user_id", this.userId).is("read_at", null);
    checkDb(error);
  }
}
