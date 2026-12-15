import type { SupabaseClient } from "@supabase/supabase-js";
import { checkDb } from "../../utils/database.js";
import type { FriendRequestQuery, FriendRequestStatus } from "./friend.schema.js";
export class FriendRepository {
  constructor(private readonly supabase: SupabaseClient, private readonly userId: string) {}
  // 현재 사용자 ID로 저장된 친구 코드를 읽어 가입 때 발급된 값을 반환한다.
  async code() {
    const { data, error } = await this.supabase.from("friend_codes").select("friend_code").eq("user_id", this.userId).single();
    checkDb(error); return { friendCode: (data as { friend_code: string }).friend_code };
  }
  // 검색어와 페이지 위치를 DB 검색 함수에 전달해 DB에서 검색과 권한을 적용한다.
  async list(page: number, limit: number, q: string) {
    const { data, error } = await this.supabase.rpc("search_friends", { p_query: q, p_limit: limit, p_offset: (page - 1) * limit });
    checkDb(error); return data as unknown;
  }
  // 방향, 상태, 페이지 조건을 DB 함수에 전달해 참여자 확인과 상대 프로필 결합을 수행한다.
  async requests(input: FriendRequestQuery) {
    const { data, error } = await this.supabase.rpc("list_friend_requests", {
      p_direction: input.direction, p_status: input.status,
      p_limit: input.limit, p_offset: (input.page - 1) * input.limit,
    });
    checkDb(error);
    // DB 함수 결과에 API가 사용하는 페이지 번호와 페이지 크기를 덧붙인다.
    const result = data as { items: unknown[]; total: number };
    return { items: result.items, total: result.total, page: input.page, limit: input.limit };
  }
  // 코드 검증, 중복 확인, 요청과 알림 생성을 담당하는 DB 함수를 호출한다.
  async createRequest(friendCode: string) {
    const { data, error } = await this.supabase.rpc("create_friend_request", { p_friend_code: friendCode });
    checkDb(error); return data as unknown;
  }
  // 요청 참여자 권한을 확인하고 승인 시 친구 관계를 만드는 DB 함수를 호출한다.
  async respond(id: string, status: FriendRequestStatus) {
    const { data, error } = await this.supabase.rpc("respond_friend_request", { p_request_id: id, p_status: status });
    checkDb(error); return data as unknown;
  }
  // 현재 사용자와 지정한 친구 사이의 관계를 DB 함수로 삭제한다.
  async remove(friendId: string) {
    const { error } = await this.supabase.rpc("remove_friend", { p_friend_id: friendId }); checkDb(error);
  }
}
