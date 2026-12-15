import { AppError } from "../../../middlewares/error.middleware.js";
import type { FeedInput, FeedFilter } from "./feed.schema.js";
import type { FeedRepository } from "./feed.repository.js";
export class FeedService {
  constructor(private readonly repository: FeedRepository) {}
  // 목록 조건과 조회 처리를 저장소 계층에 위임한다.
  async list(input: FeedInput) { return this.repository.list(input); }
  // 조회 결과가 없으면 게시글 미존재 오류를 반환해 컨트롤러 응답을 통일한다.
  async getPostById(postId: number) {
    const post = await this.repository.findPostById(postId);
    if (!post) throw new AppError(404, "POST_NOT_FOUND", "게시글을 찾을 수 없습니다.");
    return post;
  }
  // 게시글 존재 여부를 먼저 확인한 뒤 해당 게시글의 일차 데이터를 찾는다.
  async day(postId: number, dayNumber: number) {
    await this.getPostById(postId);
    const day = await this.repository.findDay(postId, dayNumber);
    if (!day) throw new AppError(404, "DAY_NOT_FOUND", "해당 일차를 찾을 수 없습니다.");
    return day;
  }
  // 기준 게시글을 먼저 확인한 다음 같은 필터 조건으로 주변 목록을 조회한다.
  async neighbors(postId: number, filter: FeedFilter) {
    await this.getPostById(postId);
    return this.repository.neighbors(postId, filter);
  }
}
