import { z } from "zod";
// 프로필 입력의 길이, 형식, HTTPS 주소를 검증하고 허용되지 않은 필드를 거부한다.
export const updateProfileSchema = z.object({
  // 닉네임 공백을 정리하고 2자 이상 12자 이하일 때만 허용한다.
  nickname: z.string().trim().min(2).max(12).optional(),
  // 한 줄 소개의 공백을 정리하고 최대 60자까지 허용한다.
  bio: z.string().trim().max(60).optional(),
  // 프로필 사진은 HTTPS URL만 허용하고 사진 삭제를 위한 null도 허용한다.
  avatarUrl: z.string().url().max(2048).refine(value => value.startsWith("https://"), "HTTPS URL required").nullable().optional(),
// 변경 필드가 없는 빈 PATCH 요청은 저장할 내용이 없으므로 거부한다.
}).strict().refine(value => Object.keys(value).length > 0);
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
