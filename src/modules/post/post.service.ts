import { randomUUID } from "node:crypto";
import path from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { postRepository } from "./post.repository.js";
import { AppError } from "../../middlewares/error.middleware.js";
import type { CreatePostInput, UpdatePostInput } from "./post.schema.js";
import { findRoadAddress } from "./post.geocoding.js";
import { likeService } from "../like/like.service.js";
import { commentService } from "../comment/comment.service.js";

// post.service.ts 역할
// 게시글의 업무 규칙을 처리하고, 데이터 저장과 조회는 repository에 맡긴다.

export class PostService {

  // 게시글 작성
  async createPost(userId: string, input: CreatePostInput, client?: SupabaseClient) {
    // 입력된 여행 날짜를 기준으로 기간을 계산한다.
    const start = new Date(input.startDate);
    const end = new Date(input.endDate);
    const diffDays = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));

    // 종료일이 시작일보다 빠르거나 여행 기간이 30일을 초과하면 요청을 거부한다.
    if (diffDays < 0) {
      throw new AppError(400, "INVALID_DATE_RANGE", "종료일은 시작일 이후여야 합니다.");
    }
    if (diffDays > 30) {
      throw new AppError(400, "EXCEED_MAX_DAYS", "여행 기간은 최대 30일까지 가능합니다.");
    }

    // 검증된 게시글 데이터를 repository에 전달해 저장한다.
    return await postRepository.createPost(userId, input, client);
  }
  


  // 이미지 업로드 + 사진 메타데이터 추출
  async uploadImage(file: Express.Multer.File | undefined, client?: SupabaseClient): Promise<{
  imageUrl: string;
  takenAt?: string;
  latitude?: number;
  longitude?: number;
  address: string | null;
}> {
  if (!file) {
    // 이미지가 없으면 메타데이터 추출과 Storage 저장을 진행할 수 없으므로 요청을 거부한다.
    throw new AppError(400, "INVALID_REQUEST", "업로드할 이미지 파일이 필요합니다.");
  }

  // 이미지 파일에서 촬영 시각과 GPS 좌표를 추출할 변수를 준비한다.
  let takenAt: string | undefined;
  let latitude: number | undefined;
  let longitude: number | undefined;

  try {
    const exifr = await import("exifr");
    const [exif, gps] = await Promise.all([
      exifr.default.parse(file.buffer).catch(() => null),
      exifr.default.gps(file.buffer).catch(() => null),
    ]);

    // EXIF 촬영 시각과 GPS가 있으면 업로드 결과에 사용할 값으로 보관한다.
    if (exif?.DateTimeOriginal) {
      takenAt = new Date(exif.DateTimeOriginal).toISOString();
    }

    if (gps) {
      latitude = gps.latitude;
      longitude = gps.longitude;
    }
  } catch {
    // 사진의 날짜나 GPS를 읽지 못해도 이미지 자체는 업로드할 수 있으므로 처리를 계속한다.
  }

  // 원본 파일 이름과 충돌하지 않도록 고유한 저장 파일 이름을 만든다.
  const fileExtension = path.extname(file.originalname) || ".jpg";
  const uniqueFileName = `${Date.now()}_${randomUUID()}${fileExtension}`;

  // GPS 좌표가 있을 때만 도로명 주소를 조회한다.
  const addressPromise =
    latitude !== undefined && longitude !== undefined
      ? findRoadAddress(latitude, longitude)
      : Promise.resolve(null);

  // 이미지 저장과 주소 조회를 함께 처리해 업로드 결과를 구성한다.
  const [imageUrl, address] = await Promise.all([
    postRepository.uploadImageToStorage(
      uniqueFileName,
      file.buffer,
      file.mimetype,
      client
    ),
    addressPromise,
  ]);

  // 저장 URL과 추출한 사진 정보를 반환한다.
  return { imageUrl, takenAt, latitude, longitude, address };
}



  // 게시글 조회
  async getPostById(postId: number, userId: string, client: SupabaseClient) {
    // 게시글과 일차별 기록, 사진 정보를 조회한다.
    const post = await postRepository.findPostById(postId, client);

    // 게시글을 조회하지 못하면 상세 정보를 구성할 수 없으므로 찾을 수 없음 오류를 반환한다.
    if (!post) {
      throw new AppError(404, "POST_NOT_FOUND", "게시글을 찾을 수 없습니다.");
    }

    // 좋아요 요약과 댓글 수를 동시에 조회한다.
    const [likeSummary, commentCount] = await Promise.all([
      likeService.getLikeSummary(postId, userId, client),
      commentService.countComments(postId, client),
    ]);

    // 게시글 정보에 좋아요 요약과 댓글 수를 합쳐 반환한다.
    return { ...post, ...likeSummary, commentCount };
  }



  // 게시글 삭제
  async deletePost(postId: number, userId: string, client?: SupabaseClient) {
    // 삭제 권한을 확인하기 위해 게시글을 먼저 조회한다.
    const post = await postRepository.findPostById(postId, client);

    // 게시글을 조회하지 못하면 삭제를 중단한다.
    if (!post) {
      throw new AppError(404, "POST_NOT_FOUND", "게시글을 찾을 수 없습니다.");
    }

    // 게시글 삭제는 작성자 본인에게만 허용한다.
    if (post.user_id !== userId) {
      throw new AppError(403, "FORBIDDEN", "본인의 게시글만 삭제할 수 있습니다.");
    }

    // 권한 확인이 끝나면 repository에 삭제를 맡긴다.
    await postRepository.deletePostById(postId, client);
  }



  // 게시글 수정
  async updatePost(postId: number, userId: string, input: UpdatePostInput, client?: SupabaseClient) {
    // 수정 권한과 기존 여행 날짜를 확인하기 위해 게시글을 조회한다.
    const post = await postRepository.findPostById(postId, client);

    // 게시글을 조회하지 못하면 수정을 중단한다.
    if (!post) {
      throw new AppError(404, "POST_NOT_FOUND", "게시글을 찾을 수 없습니다.");
    }

    // 게시글 수정은 작성자 본인에게만 허용한다.
    if (post.user_id !== userId) {
      throw new AppError(403, "FORBIDDEN", "본인의 게시글만 수정할 수 있습니다.");
    }

    // 수정 요청에서 빠진 날짜는 기존 값으로 보완해 최종 여행 기간을 검증한다.
    const startDate = input.startDate || post.start_date;
    const endDate = input.endDate || post.end_date;
    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      const diffDays = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));

      if (diffDays < 0) {
        throw new AppError(400, "INVALID_DATE_RANGE", "종료일은 시작일 이후여야 합니다.");
      }
      if (diffDays > 30) {
        throw new AppError(400, "EXCEED_MAX_DAYS", "여행 기간은 최대 30일까지 가능합니다.");
      }
    }

    // 권한과 여행 기간을 확인한 뒤 repository에 수정을 맡긴다.
    return await postRepository.updatePost(postId, input, client);
  }

} 

export const postService = new PostService();
