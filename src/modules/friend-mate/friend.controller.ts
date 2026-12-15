import type { Request, Response } from "express";
import { getAuth } from "../../utils/context.js";
import { FriendRepository } from "./friend.repository.js";
import { FriendService } from "./friend.service.js";
import type { FriendRequestQuery, FriendRequestStatus } from "./friend.schema.js";
// 인증 미들웨어가 확인한 사용자와 JWT 연결 클라이언트를 주입해 요청별 서비스를 구성한다.
const service = (res: Response) => {
  const { supabase, userId } = getAuth(res); return new FriendService(new FriendRepository(supabase, userId), userId);
};
export class FriendController {
  // 현재 사용자의 친구 코드를 조회해 공통 성공 응답으로 반환한다.
  code = async (_req: Request, res: Response): Promise<void> => { res.json({ success: true, data: await service(res).code() }); };
  // 검증된 페이지, 검색 조건을 서비스에 전달해 친구 목록을 반환한다.
  list = async (_req: Request, res: Response): Promise<void> => {
    const { page, limit, q } = res.locals.query as { page: number; limit: number; q: string };
    res.json({ success: true, data: await service(res).list(page, limit, q) });
  };
  // 검증된 방향, 상태, 페이지 조건으로 친구 요청 목록을 조회한다.
  requests = async (_req: Request, res: Response): Promise<void> => {
    res.json({ success: true, data: await service(res).requests(res.locals.query as FriendRequestQuery) });
  };
  // 요청 본문의 친구 코드로 요청을 생성하고 새 리소스 응답 상태를 반환한다.
  createRequest = async (req: Request, res: Response): Promise<void> => {
    res.status(201).json({ success: true, data: await service(res).createRequest((req.body as { friendCode: string }).friendCode) });
  };
  // 요청 ID와 처리 상태를 사용해 승인, 거절, 취소를 수행한다.
  respond = async (req: Request, res: Response): Promise<void> => {
    res.json({ success: true, data: await service(res).respond((res.locals.params as { id: string }).id, (req.body as { status: FriendRequestStatus }).status) });
  };
  // 지정한 친구 관계를 삭제하고 본문 없는 완료 응답을 반환한다.
  remove = async (_req: Request, res: Response): Promise<void> => {
    await service(res).remove((res.locals.params as { id: string }).id); res.status(204).end();
  };
}
export const friendController = new FriendController();
