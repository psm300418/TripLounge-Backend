import type { Request, Response } from "express";
import { getAuth } from "../../../utils/context.js";
import { FeedRepository } from "./feed.repository.js";
import { FeedService } from "./feed.service.js";
import type { FeedInput, FeedFilter } from "./feed.schema.js";
// 인증된 사용자 ID와 RLS 적용 클라이언트를 사용해 피드 서비스를 구성한다.
const service = (res: Response) => new FeedService(new FeedRepository(getAuth(res).supabase, getAuth(res).userId));
export class FeedController {
  // 검증된 검색, 정렬, 공개 범위, 페이지 조건으로 피드 목록을 조회한다.
  list = async (_req: Request, res: Response): Promise<void> => {
    res.json({ success: true, data: await service(res).list(res.locals.query as FeedInput) });
  };
  // 검증된 게시글 ID로 상세 내용과 작성자 정보를 조회한다.
  detail = async (_req: Request, res: Response): Promise<void> => {
    const { id } = res.locals.params as { id: number };
    res.json({ success: true, data: await service(res).getPostById(id) });
  };
  // 게시글 ID와 일차 번호로 해당 여행 일정과 사진을 조회한다.
  day = async (_req: Request, res: Response): Promise<void> => {
    const { id, dayNumber } = res.locals.params as { id: number; dayNumber: number };
    res.json({ success: true, data: await service(res).day(id, dayNumber) });
  };
  // 게시글 주변 목록에 적용할 공개 범위, 정렬, 검색 조건을 전달한다.
  neighbors = async (_req: Request, res: Response): Promise<void> => {
    const { id } = res.locals.params as { id: number };
    const filter = res.locals.query as FeedFilter;
    res.json({ success: true, data: await service(res).neighbors(id, filter) });
  };
}
export const feedController = new FeedController();
