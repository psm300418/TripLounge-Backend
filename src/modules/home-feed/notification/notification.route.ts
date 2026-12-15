import { Router } from "express";
import { validate } from "../../../middlewares/validate.middleware.js";
import { asyncHandler } from "../../../utils/asyncHandler.js";
import { uuidIdSchema } from "../../../utils/schema.js";
import { notificationQuerySchema, notificationUpdateSchema } from "./notification.schema.js";
import { notificationController } from "./notification.controller.js";
export const notificationRouter = Router();
// 공통 페이지 조건을 검증한 뒤 현재 사용자의 알림 목록을 조회한다.
notificationRouter.get("/", validate({ query: notificationQuerySchema }), asyncHandler(notificationController.list));
// 알림 ID 형식을 확인한 뒤 연결된 화면 이동 정보를 조회한다.
notificationRouter.get("/:id/target", validate({ params: uuidIdSchema }), asyncHandler(notificationController.target));
// 읽음 상태만 담긴 본문을 검증한 뒤 전체 읽음 처리를 요청한다.
notificationRouter.patch("/", validate({ body: notificationUpdateSchema }), asyncHandler(notificationController.markAllRead));
// 알림 ID와 읽음 상태를 검증한 뒤 단건 읽음 처리를 요청한다.
notificationRouter.patch("/:id", validate({ params: uuidIdSchema, body: notificationUpdateSchema }), asyncHandler(notificationController.markRead));
