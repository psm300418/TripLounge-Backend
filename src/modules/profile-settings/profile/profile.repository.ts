import type { SupabaseClient } from "@supabase/supabase-js";
import { checkDb } from "../../../utils/database.js";
import type { UpdateProfileInput } from "./profile.schema.js";
export class ProfileRepository {
  constructor(private readonly supabase: SupabaseClient, private readonly userId: string) {}
  // 현재 사용자 ID에 해당하는 닉네임, 소개, 사진을 조회해 다른 프로필은 읽지 않는다.
  async find() {
    const { data, error } = await this.supabase.from("users").select("id,nickname,avatar_url,bio,created_at,updated_at").eq("id", this.userId).maybeSingle();
    checkDb(error); return data as unknown;
  }
  // 전달받은 필드만 DB 컬럼에 매핑해 생략된 프로필 값은 유지한다.
  async update(input: UpdateProfileInput) {
    const values: Record<string, unknown> = {};
    if (input.nickname !== undefined) values.nickname = input.nickname;
    if (input.bio !== undefined) values.bio = input.bio;
    // API camelCase 사진 필드를 DB snake_case 컬럼으로 변환한다.
    if (input.avatarUrl !== undefined) values.avatar_url = input.avatarUrl;
    // 현재 사용자 ID 조건으로 본인 행만 갱신하고 변경된 프로필 값을 다시 조회한다.
    const { data, error } = await this.supabase.from("users").update(values).eq("id", this.userId)
      .select("id,nickname,avatar_url,bio,created_at,updated_at").maybeSingle();
    checkDb(error); return data as unknown;
  }
}
