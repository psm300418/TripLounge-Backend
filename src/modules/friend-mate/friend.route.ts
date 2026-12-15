import { Router } from "express";
import { validate } from "../../middlewares/validate.middleware.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { uuidIdSchema } from "../../utils/schema.js";
import { rateLimit } from "../../middlewares/rateLimit.middleware.js";
import { friendController } from "./friend.controller.js";
import { friendQuerySchema, friendRequestQuerySchema, createFriendRequestSchema, respondFriendRequestSchema } from "./friend.schema.js";
// 친구 코드, 친구 목록, 친구 삭제 경로를 관리하는 라우터를 생성한다.
export const friendRouter = Router();
// 친구 요청 조회, 생성, 응답 경로를 관리하는 라우터를 생성한다.
export const friendRequestRouter = Router();
friendRouter.get("/code", asyncHandler(friendController.code));
// 검색어와 페이지 입력을 검증한 뒤 친구 목록 컨트롤러를 실행한다.
friendRouter.get("/", validate({ query: friendQuerySchema }), asyncHandler(friendController.list));
// 친구 ID의 UUID 형식을 확인한 뒤 친구 관계 삭제를 실행한다.
friendRouter.delete("/:id", validate({ params: uuidIdSchema }), asyncHandler(friendController.remove));
friendRequestRouter.get("/", validate({ query: friendRequestQuerySchema }), asyncHandler(friendController.requests));
// 1분 요청 횟수를 제한하고 친구 코드 형식을 검증한 뒤 요청을 생성한다.
friendRequestRouter.post("/", rateLimit(20, 60000, true), validate({ body: createFriendRequestSchema }), asyncHandler(friendController.createRequest));
// 요청 ID와 처리 상태를 검증한 뒤 실제 응답 권한은 DB에서 확인한다.
friendRequestRouter.patch("/:id", validate({ params: uuidIdSchema, body: respondFriendRequestSchema }), asyncHandler(friendController.respond));
