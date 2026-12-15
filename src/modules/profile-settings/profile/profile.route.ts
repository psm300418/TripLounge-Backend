import { Router } from "express";
import { validate } from "../../../middlewares/validate.middleware.js";
import { asyncHandler } from "../../../utils/asyncHandler.js";
import { profileController } from "./profile.controller.js";
import { updateProfileSchema } from "./profile.schema.js";
import { receiveAvatar } from "./avatar.middleware.js";
import { changeAvatar } from "./avatar.controller.js";
export const profileRouter = Router();
// 로그인 사용자의 사진 한 장을 업로드하고 프로필 사진 주소를 저장한다.
profileRouter.post("/me/avatar", receiveAvatar, asyncHandler(changeAvatar));
// 현재 사용자 프로필을 조회하는 경로를 등록한다.
profileRouter.get("/me", asyncHandler(profileController.getMe));
// 변경 본문을 스키마로 검증한 뒤 현재 사용자 프로필을 갱신한다.
profileRouter.patch("/me", validate({ body: updateProfileSchema }), asyncHandler(profileController.updateMe));
