import { randomUUID } from "node:crypto";
import { AppError } from "../../../middlewares/error.middleware.js";
import { inspectAvatar, avatarMaxBytes, type AvatarImage } from "./avatar.schema.js";
import type { AvatarRepository } from "./avatar.repository.js";

export class AvatarService {
  constructor(private readonly repository: Pick<AvatarRepository, "userId" | "upload" | "setAvatar" | "removeUpload" | "currentAvatar">) {}

  // 파일 존재, 용량, 실제 이미지 구조를 확인한 뒤 Storage와 프로필 URL을 순서대로 갱신한다.
  async change(file?: Pick<Express.Multer.File, "buffer">) {
    // 파일이 없거나 내용이 비어 있으면 업로드 전에 잘못된 입력으로 거부한다.
    if (!file?.buffer.length) throw new AppError(400, "INVALID_REQUEST", "프로필 사진을 선택해주세요.");
    // 미들웨어 검사와 별도로 서비스에서도 최대 용량을 다시 확인한다.
    if (file.buffer.length > avatarMaxBytes) throw new AppError(413, "IMAGE_TOO_LARGE", "프로필 사진은 5MB 이하여야 합니다.");
    let image: AvatarImage;
    try {
      // 클라이언트가 보낸 형식 이름 대신 실제 바이트를 검사해 확장자를 결정한다.
      image = inspectAvatar(file.buffer);
    } catch {
      throw new AppError(400, "INVALID_IMAGE", "정상적인 JPG, PNG, WebP 사진을 선택해주세요. 최대 2,500만 화소까지 지원합니다.");
    }
    // 사용자별 폴더와 새 UUID 경로를 사용해 기존 사진 파일을 보존한다.
    const path = `${this.repository.userId}/${randomUUID()}.${image.extension}`;
    const avatarUrl = await this.repository.upload(path, file.buffer, image.contentType);
    try {
      // Storage 업로드 뒤 DB 프로필이 새 사진 URL을 가리키도록 저장한다.
      return await this.repository.setAvatar(avatarUrl);
    } catch (error) {
      // DB 저장 결과가 불분명할 때 현재 URL을 확인해 참조 중인 사진을 보존한다.
      try {
        // 현재 DB 주소를 다시 읽어 저장은 성공했지만 응답만 유실됐는지 확인한다.
        const current = await this.repository.currentAvatar();
        if (current?.avatar_url === avatarUrl) return { id: current.id, avatar_url: avatarUrl };
        // 프로필에서 참조하지 않는 새 업로드만 제거해 고아 파일을 정리한다.
        await this.repository.removeUpload(path);
      }
      // 정리 실패는 기록하고 원래 발생한 프로필 저장 오류를 그대로 전달한다.
      catch { console.error("AVATAR_CLEANUP_FAILED", { path }); }
      throw error;
    }
  }
}
