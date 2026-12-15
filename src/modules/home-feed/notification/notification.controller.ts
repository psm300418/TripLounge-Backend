import type { Request, Response } from "express";
import { getAuth } from "../../../utils/context.js";
import { FeedRepository } from "../feed/feed.repository.js";
import { FeedService } from "../feed/feed.service.js";
import { NotificationRepository } from "./notification.repository.js";
import { NotificationService } from "./notification.service.js";
// 알림과 게시글 이동에 같은 인증 사용자 및 RLS 적용 클라이언트를 사용한다.
const service = (res: Response) => {
  const { supabase, userId } = getAuth(res);
  return new NotificationService(new NotificationRepository(supabase, userId), new FeedService(new FeedRepository(supabase, userId)));
};
export class NotificationController {
  // 검증된 페이지 조건에 해당하는 알림을 공통 응답 형식으로 반환한다.
  list = async (_req: Request, res: Response): Promise<void> => {
    const { page, limit } = res.locals.query as { page: number; limit: number };
    res.json({ success: true, data: await service(res).list(page, limit) });
  };
  // 알림 대상 게시글 또는 친구 요청의 화면 이동 정보를 반환한다.
  target = async (_req: Request, res: Response): Promise<void> => {
    res.json({ success: true, data: await service(res).target((res.locals.params as { id: string }).id) });
  };
  // 현재 사용자의 미확인 알림을 모두 읽음 처리하고 본문 없는 완료 응답을 보낸다.
  markAllRead = async (_req: Request, res: Response): Promise<void> => {
    await service(res).markAllRead(); res.status(204).end();
  };
  // 지정한 알림을 현재 사용자가 읽음 처리하도록 요청한다.
  markRead = async (_req: Request, res: Response): Promise<void> => {
    await service(res).markRead((res.locals.params as { id: string }).id); res.status(204).end();
  };
}
export const notificationController = new NotificationController();
