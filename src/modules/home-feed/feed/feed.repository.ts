import type { SupabaseClient } from "@supabase/supabase-js";
import { likeRepository } from "../../like/like.repository.js";
import { checkDb } from "../../../utils/database.js";
import type { FeedInput, FeedFilter } from "./feed.schema.js";
export class FeedRepository {
  constructor(private readonly supabase: SupabaseClient, private readonly userId: string) {}
  // 검색, 정렬, 공개 범위 처리는 DB 함수에 맡기고 페이지 번호를 행 시작 위치로 바꾼다.
  async list(input: FeedInput) {
    const { data, error } = await this.supabase.rpc("list_feed", {
      p_sort: input.sort, p_scope: input.scope, p_query: input.q,
      p_limit: input.limit, p_offset: (input.page - 1) * input.limit,
    });
    checkDb(error); return data as unknown;
  }
  // 게시글과 메이트 ID, 날짜별 일정, 일정별 사진을 함께 조회한다.
  async findPostById(postId: number) {
    const { data, error } = await this.supabase.from("posts")
      .select("id,user_id,start_date,end_date,visibility,created_at,updated_at,post_members(user_id),post_days(id,day_number,date,title,content,post_photos(id,image_url,taken_at,place_name,address,latitude,longitude,order_index))")
      .eq("id", postId).order("day_number", { referencedTable: "post_days" })
      .order("order_index", { referencedTable: "post_days.post_photos" })
      .order("id", { referencedTable: "post_days.post_photos" }).maybeSingle();
    checkDb(error);
    // 게시글이 없으면 작성자와 좋아요 추가 조회를 생략하고 미존재를 반환한다.
    if (!data) return null;
    // users 조회 권한을 넓히지 않고 게시글 작성자와 메이트 정보를 별도 함수로 조회한다.
    const people = await this.supabase.rpc("get_post_people", { p_post_id: postId });
    checkDb(people.error);
    // 현재 사용자의 좋아요 여부와 게시글의 좋아요 수를 함께 확인한다.
    const summary = await likeRepository.findLikeSummary(postId, this.userId, this.supabase);
    return { ...data, ...(people.data as { author: unknown; mates: unknown[] } | null), ...summary, like_count: summary.likeCount, liked: summary.likedByMe };
  }
  // 지정한 게시글과 일차에 속한 일정, 사진만 읽고 사진 순서를 유지한다.
  async findDay(postId: number, dayNumber: number) {
    const { data, error } = await this.supabase.from("post_days")
      .select("id,post_id,day_number,date,title,content,post_photos(id,image_url,taken_at,place_name,address,latitude,longitude,order_index)")
      .eq("post_id", postId).eq("day_number", dayNumber)
      .order("order_index", { referencedTable: "post_photos" })
      .order("id", { referencedTable: "post_photos" }).maybeSingle();
    checkDb(error); return data as unknown;
  }
  // 현재 게시글 주변 목록을 필터링하는 DB 함수를 호출한다.
  async neighbors(postId: number, filter: FeedFilter) {
    const { data, error } = await this.supabase.rpc("feed_neighbors_filtered", { p_post_id: postId, p_scope: filter.scope, p_sort: filter.sort, p_query: filter.q });
    checkDb(error); return data as unknown;
  }
}
