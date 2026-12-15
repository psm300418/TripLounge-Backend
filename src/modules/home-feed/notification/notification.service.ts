import { AppError } from "../../../middlewares/error.middleware.js";
import type { FeedService } from "../feed/feed.service.js";
import type { NotificationRepository } from "./notification.repository.js";
export class NotificationService {
  constructor(private readonly repository: NotificationRepository, private readonly feedService: FeedService) {}
  // 페이지 조건을 저장소에 전달해 알림 목록을 조회한다.
  async list(page: number, limit: number) { return this.repository.list(page, limit); }
  // 현재 사용자의 알림을 찾고 없거나 접근할 수 없으면 같은 미존재 오류를 반환한다.
  private async find(id: string) {
    const item = await this.repository.find(id);
    if (!item) throw new AppError(404, "NOTIFICATION_NOT_FOUND", "알림을 찾을 수 없습니다.");
    return item;
  }
  // 알림 종류에 따라 이동 대상을 만들고 유효하지 않은 대상은 오류로 처리한다.
  async target(id: string) {
    const item = await this.find(id);
    // 게시글 조회 서비스로 대상 접근성을 확인한 뒤 게시글 경로를 만든다.
    if (item.post_id !== null) {
      await this.feedService.getPostById(item.post_id);
      return { type: "POST", postId: item.post_id, path: `/posts/${item.post_id}` };
    }
    if (item.friend_request_id) return { type: "FRIEND_REQUEST", friendRequestId: item.friend_request_id, path: "/friend-requests" };
    throw new AppError(404, "TARGET_NOT_FOUND", "알림 대상이 삭제되었습니다.");
  }
  // 현재 사용자의 모든 미확인 알림을 저장소에서 읽음 처리한다.
  async markAllRead() { await this.repository.markAllRead(); }
  // 알림 소유권과 존재 여부를 먼저 확인한 뒤 해당 알림을 읽음 처리한다.
  async markRead(id: string) { await this.find(id); await this.repository.markRead(id); }
}
