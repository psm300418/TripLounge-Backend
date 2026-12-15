import { z } from "zod";
import { paginationSchema } from "../../../utils/schema.js";
// 알림 목록은 공통 페이지 번호와 페이지 크기 규칙을 사용한다.
export const notificationQuerySchema = paginationSchema;
// 읽음 변경 요청은 isRead가 true인 경우만 받고 추가 필드를 거부한다.
export const notificationUpdateSchema = z.object({ isRead: z.literal(true) }).strict();
