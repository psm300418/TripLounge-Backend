import type { Request, Response } from "express";
import { getAuth } from "../../../utils/context.js";
import { AvatarRepository } from "./avatar.repository.js";
import { AvatarService } from "./avatar.service.js";

// 인증 사용자 전용 저장소와 서비스로 사진을 처리하고 결과를 공통 응답으로 반환한다.
export const changeAvatar = async (req: Request, res: Response): Promise<void> => {
  const { supabase, userId } = getAuth(res);
  const data = await new AvatarService(new AvatarRepository(supabase, userId)).change(req.file);
  res.json({ success: true, data });
};
