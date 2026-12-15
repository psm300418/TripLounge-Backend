import type { FriendRepository } from "./friend.repository.js";
import type { FriendRequestQuery, FriendRequestStatus } from "./friend.schema.js";
import { AppError } from "../../middlewares/error.middleware.js";
export class FriendService {
  constructor(private readonly repository: FriendRepository, private readonly userId: string) {}
  // 가입 시 저장된 친구 코드를 저장소 계층에서 조회한다.
  async code() { return this.repository.code(); }
  // 검증된 검색 조건을 저장소에 전달해 친구 목록을 조회한다.
  async list(page: number, limit: number, q: string) { return this.repository.list(page, limit, q); }
  // 검증된 요청 목록 조건을 저장소에 전달한다.
  async requests(input: FriendRequestQuery) { return this.repository.requests(input); }
  // 본인 친구 코드로 자기 요청을 보내지 못하게 먼저 확인하고 나머지는 DB에 맡긴다.
  async createRequest(friendCode: string) {
    const own = await this.repository.code();
    if (own.friendCode === friendCode) throw new AppError(400, "INVALID_REQUEST", "자신에게 친구 요청을 보낼 수 없습니다.");
    return this.repository.createRequest(friendCode);
  }
  // 상태 변경 권한과 요청 처리는 DB 함수에 위임한다.
  async respond(id: string, status: FriendRequestStatus) { return this.repository.respond(id, status); }
  // 자기 자신을 친구에서 삭제하는 요청을 서비스 단계에서 차단한다.
  async remove(friendId: string) {
    if (friendId === this.userId) throw new AppError(400, "INVALID_REQUEST", "자신을 삭제할 수 없습니다.");
    await this.repository.remove(friendId);
  }
}
