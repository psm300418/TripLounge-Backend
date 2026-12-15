import { z } from "zod";
import { paginationSchema } from "../../utils/schema.js";
// 친구 검색어의 공백, 최대 길이와 페이지 입력을 함께 검증한다.
export const friendQuerySchema = paginationSchema.extend({ q: z.string().trim().max(100).default("") });
// 요청 목록의 방향과 상태를 허용된 열거값으로 제한한다.
export const friendRequestQuerySchema = paginationSchema.extend({
  direction: z.enum(["RECEIVED", "SENT"]).default("RECEIVED"),
  status: z.enum(["PENDING", "ACCEPTED", "REJECTED", "CANCELLED"]).default("PENDING"),
});
// 친구 코드를 대문자로 정규화하고 영문 대문자, 숫자 7자리인지 확인한다.
export const createFriendRequestSchema = z.object({ friendCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{7}$/) }).strict();
// 요청 상태를 승인, 거절, 취소 중 하나로 제한하고 추가 필드를 거부한다.
export const respondFriendRequestSchema = z.object({ status: z.enum(["ACCEPTED", "REJECTED", "CANCELLED"]) }).strict();
// 런타임 검증 스키마에서 요청 조회 입력 타입을 자동으로 도출한다.
export type FriendRequestQuery = z.infer<typeof friendRequestQuerySchema>;
export type FriendRequestStatus = z.infer<typeof respondFriendRequestSchema>["status"];
