import { Router } from "express";
import { validate } from "../../../middlewares/validate.middleware.js";
import { asyncHandler } from "../../../utils/asyncHandler.js";
import { postIdSchema } from "../../../utils/schema.js";
import { feedController } from "./feed.controller.js";
import { feedSchema, neighborsSchema, dayParamsSchema } from "./feed.schema.js";
export const feedRouter = Router();
// 피드 검색어, 정렬, 공개 범위, 페이지 입력을 검증한 뒤 목록을 조회한다.
feedRouter.get("/", validate({ query: feedSchema }), asyncHandler(feedController.list));
// 주변 목록 경로에 게시글 ID와 조회 조건을 적용해 목록을 반환한다.
feedRouter.get("/:id/neighbors", validate({ params: postIdSchema, query: neighborsSchema }), asyncHandler(feedController.neighbors));
// 게시글 ID와 일차 번호를 검증한 뒤 일정 상세를 조회한다.
feedRouter.get("/:id/days/:dayNumber", validate({ params: dayParamsSchema }), asyncHandler(feedController.day));
// 게시글 ID를 검증한 뒤 게시글 상세를 조회한다.
feedRouter.get("/:id", validate({ params: postIdSchema }), asyncHandler(feedController.detail));
