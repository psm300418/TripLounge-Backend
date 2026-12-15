import type { Request, Response } from "express";
import { getAuth } from "../../../utils/context.js";
import { ProfileRepository } from "./profile.repository.js";
import { ProfileService } from "./profile.service.js";
import type { UpdateProfileInput } from "./profile.schema.js";
// 인증 컨텍스트에서 사용자 ID와 RLS 적용 DB 클라이언트를 받아 서비스에 전달한다.
const service = (res: Response) => {
  const { supabase, userId } = getAuth(res); return new ProfileService(new ProfileRepository(supabase, userId));
};
export class ProfileController {
  // 로그인 사용자의 저장 프로필을 조회해 공통 성공 응답으로 반환한다.
  getMe = async (_req: Request, res: Response): Promise<void> => { res.json({ success: true, data: await service(res).getMe() }); };
  // 검증된 변경 입력을 서비스에 전달하고 저장된 프로필을 응답한다.
  updateMe = async (req: Request, res: Response): Promise<void> => {
    res.json({ success: true, data: await service(res).updateMe(req.body as UpdateProfileInput) });
  };
}
export const profileController = new ProfileController();
