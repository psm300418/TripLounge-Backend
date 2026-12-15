import type { ProfileRepository } from "./profile.repository.js";
import type { UpdateProfileInput } from "./profile.schema.js";
import { AppError } from "../../../middlewares/error.middleware.js";
export class ProfileService {
  constructor(private readonly repository: ProfileRepository) {}
  // 저장소에서 현재 프로필을 읽고 행이 없으면 사용자 미존재 오류를 반환한다.
  async getMe() {
    const profile = await this.repository.find();
    if (!profile) throw new AppError(404, "USER_NOT_FOUND", "프로필을 찾을 수 없습니다.");
    return profile;
  }
  // 검증된 입력을 저장하고 갱신 대상이 없으면 사용자 미존재 오류를 반환한다.
  async updateMe(input: UpdateProfileInput) {
    const profile = await this.repository.update(input);
    if (!profile) throw new AppError(404, "USER_NOT_FOUND", "프로필을 찾을 수 없습니다.");
    return profile;
  }
}
