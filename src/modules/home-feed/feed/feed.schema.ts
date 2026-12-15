import { z } from "zod";
import { paginationSchema } from "../../../utils/schema.js";
// 목록 입력에 허용된 정렬, 공개 범위와 길이 제한이 있는 검색어를 정의한다.
export const feedSchema = paginationSchema.extend({
  sort: z.enum(["LATEST", "POPULAR"]).default("LATEST"),
  scope: z.enum(["ALL", "MATES", "ME"]).default("ALL"),
  q: z.string().trim().max(100).default(""),
});
// 주변 게시글 조회에는 정렬, 공개 범위, 검색어 조건만 전달한다.
export const neighborsSchema = feedSchema.pick({ scope: true, sort: true, q: true });
// 게시글 번호와 일차 번호를 양의 정수 범위로 변환하고 검증한다.
export const dayParamsSchema = z.object({ id: z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER), dayNumber: z.coerce.number().int().positive().max(3660) });
export type FeedFilter = z.infer<typeof neighborsSchema>;
export type FeedInput = z.infer<typeof feedSchema>;
