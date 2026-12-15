import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "../../../middlewares/error.middleware.js";
import { checkDb } from "../../../utils/database.js";
import { avatarBucket, type AvatarImage } from "./avatar.schema.js";

export class AvatarRepository {
  constructor(private readonly supabase: SupabaseClient, readonly userId: string) {}

  // 검증된 사진 바이트를 지정 버킷에 업로드하고 공개 URL을 반환한다.
  async upload(path: string, bytes: Buffer, contentType: AvatarImage["contentType"]): Promise<string> {
    const bucket = this.supabase.storage.from(avatarBucket);
    // 새 UUID 경로에만 저장하고 upsert를 꺼서 기존 파일 덮어쓰기를 방지한다.
    const { error } = await bucket.upload(path, bytes, {
      contentType, cacheControl: "31536000", upsert: false,
    });
    if (error) throw new AppError(502, "AVATAR_UPLOAD_FAILED", "프로필 사진을 업로드하지 못했습니다.");
    return bucket.getPublicUrl(path).data.publicUrl;
  }

  // 현재 사용자 프로필의 사진 주소를 갱신해 DB가 새 Storage 파일을 가리키게 한다.
  async setAvatar(avatarUrl: string): Promise<{ id: string; avatar_url: string }> {
    const { data, error } = await this.supabase.from("users")
      .update({ avatar_url: avatarUrl }).eq("id", this.userId)
      .select("id,avatar_url").maybeSingle();
    checkDb(error);
    if (!data) throw new AppError(404, "USER_NOT_FOUND", "프로필을 찾을 수 없습니다.");
    return data as { id: string; avatar_url: string };
  }

  // 프로필에 연결되지 않은 업로드 파일을 Storage에서 제거한다.
  async removeUpload(path: string): Promise<void> {
    const { error } = await this.supabase.storage.from(avatarBucket).remove([path]);
    if (error) throw new AppError(502, "AVATAR_CLEANUP_FAILED", "업로드 파일 정리에 실패했습니다.");
  }

  // 현재 프로필의 사진 주소를 다시 읽어 DB 반영 여부를 확인한다.
  async currentAvatar(): Promise<{ id: string; avatar_url: string | null } | null> {
    const { data, error } = await this.supabase.from("users").select("id,avatar_url")
      .eq("id", this.userId).maybeSingle();
    checkDb(error);
    return data as { id: string; avatar_url: string | null } | null;
  }
}
