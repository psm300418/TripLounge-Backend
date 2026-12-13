import { z } from "zod";

// post.schema.ts 역할
// 게시글 작성과 수정 요청에 필요한 데이터 형식과 검증 규칙을 정의한다.

// 이미지 스키마
const photoSchema = z.object({
  imageUrl: z.string().url("유효한 이미지 URL이 필요합니다."),
  // optional은 필드 생략을 허용하고, nullable은 명시적인 null 입력을 허용한다.
  takenAt: z.string().datetime().optional(),                        // 촬영 시간 
  placeName: z.string().max(255).optional(),                        // 장소명 
  address: z.string().max(255).nullable().optional(),               // 주소
  latitude: z.number().min(-90).max(90).nullable().optional(),      // 위도 
  longitude: z.number().min(-180).max(180).nullable().optional(),   // 경도 
  orderIndex: z.number().int().default(0),                          // 사진 순서
});

// 하루 일기 스키마
const daySchema = z.object({
  dayNumber: z.number().int().positive(),             // 일차
  date: z.string().date("YYYY-MM-DD 형식이 필요합니다."),
  title: z.string().min(1, "제목을 입력해주세요.").max(255),
  content: z.string().min(1, "내용을 입력해주세요."), 
  photos: z.array(photoSchema).default([]),
});

// 게시글 작성 스키마
export const createPostSchema = z.object({
  startDate: z.string().date("YYYY-MM-DD 형식이 필요합니다."),
  endDate: z.string().date("YYYY-MM-DD 형식이 필요합니다."),
  visibility: z.enum(["PUBLIC", "FRIENDS", "MEMBERS_ONLY", "PRIVATE"]).default("PUBLIC"),
  memberIds: z.array(z.string().uuid()).default([]),  // 함께한 친구 목록
  days: z.array(daySchema).min(1, "최소 1일치 일기가 필요합니다."),
});

// 게시글 수정 스키마 
export const updatePostSchema = z.object({
  startDate: z.string().date("YYYY-MM-DD 형식이 필요합니다.").optional(),
  endDate: z.string().date("YYYY-MM-DD 형식이 필요합니다.").optional(),
  visibility: z.enum(["PUBLIC", "FRIENDS", "MEMBERS_ONLY", "PRIVATE"]).optional(),
  // 생략하면 기존 동행 멤버를 유지하고, 빈 배열을 보내면 동행 멤버를 모두 제거한다.
  memberIds: z.array(z.string().uuid()).optional(),
  // 생략하면 기존 일차별 기록을 유지하고, 전달하면 일차별 기록과 사진을 교체한다.
  days: z.array(daySchema).min(1, "수정 시 최소 1일치 일기가 필요합니다.").optional(),
});

export type UpdatePostInput = z.infer<typeof updatePostSchema>;

export type CreatePostInput = z.infer<typeof createPostSchema>;
