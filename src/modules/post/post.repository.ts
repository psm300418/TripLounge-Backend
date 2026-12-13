import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "../../config/supabase.js";
import { AppError } from "../../middlewares/error.middleware.js";
import type { CreatePostInput, UpdatePostInput } from "./post.schema.js";

// post.repository.ts 역할
// Supabase를 이용해 게시글과 일차별 기록, 사진 데이터를 저장·조회·수정·삭제한다.

export class PostRepository {

  // 게시글 저장 posts -> post_members -> post_days -> post_photos
  async createPost(userId: string, input: CreatePostInput, client: SupabaseClient = supabase) {

    // posts 테이블에 기본 정보 저장
    const { data: post, error: postError } = await client
      .from("posts")
      .insert({
        user_id: userId,
        start_date: input.startDate,
        end_date: input.endDate,
        visibility: input.visibility,
      })
      .select()
      .single();

    // 부모 게시글 저장에 실패하면 하위 데이터가 참조할 게시글 ID가 없으므로 저장을 중단한다.
    if (postError || !post) {
      console.error("Supabase post insert error:", postError);
      throw new AppError(500, "POST_CREATE_FAILED", "게시글 생성에 실패했습니다.");
    }

    // post_members 테이블에 함께한 친구 저장
    if (input.memberIds.length > 0) {
      const membersData = input.memberIds.map((memberId) => ({
        post_id: post.id,
        user_id: memberId,
      }));

      const { error: membersError } = await client
        .from("post_members")
        .insert(membersData);

      // 동행 멤버 저장 실패를 호출 계층에 전달해 게시글 생성 처리를 중단한다.
      if (membersError) {
        console.error("Supabase post_members insert error:", membersError);
        throw new AppError(500, "POST_MEMBERS_CREATE_FAILED", "동행 멤버 저장에 실패했습니다.");
      }
    }

    // 각 일차마다 post_days에 저장
    for (const day of input.days) {

      // post_days 테이블에 일차별 제목, 본문 저장
      const { data: postDay, error: dayError } = await client
        .from("post_days")
        .insert({
          post_id: post.id,
          day_number: day.dayNumber,
          date: day.date,
          title: day.title,
          content: day.content,
        })
        .select()
        .single();

      // 일차 저장에 실패하면 해당 일차의 사진을 연결할 ID가 없으므로 저장을 중단한다.
      if (dayError || !postDay) {
        console.error("Supabase post_days insert error:", dayError);
        throw new AppError(500, "POST_DAY_CREATE_FAILED", `${day.dayNumber}일차 저장에 실패했습니다.`);
      }

      // 해당 일차의 사진 저장 
      if (day.photos.length > 0) {
        const photosData = day.photos.map((photo) => ({
          post_day_id: postDay.id,
          image_url: photo.imageUrl,
          taken_at: photo.takenAt,
          place_name: photo.placeName,
          address: photo.address ?? null,
          latitude: photo.latitude,
          longitude: photo.longitude,
          order_index: photo.orderIndex,
        }));

        const { error: photosError } = await client
          .from("post_photos")
          .insert(photosData);

        // 사진 저장 실패를 호출 계층에 전달해 게시글 생성 처리를 중단한다.
        if (photosError) {
          console.error("Supabase post_photos insert error:", photosError);
          throw new AppError(500, "POST_PHOTOS_CREATE_FAILED", `${day.dayNumber}일차 사진 저장에 실패했습니다.`);
        }
      }
    }

    // 모든 하위 데이터 저장이 끝나면 생성된 게시글을 반환한다.
    return post;
  }



  // 이미지 업로드
  async uploadImageToStorage(fileName: string, fileBuffer: Buffer, mimeType: string, client: SupabaseClient = supabase): Promise<string> {
    // 이미지를 post-images 버킷에 저장한다.
    const { error } = await client.storage
      .from("post-images")
      .upload(fileName, fileBuffer, {
        contentType: mimeType,
        upsert: false,
      });

    // 스토리지 오류를 게시글 기능에서 사용하는 애플리케이션 오류로 변환한다.
    if (error) {
      throw new AppError(500, "IMAGE_UPLOAD_FAILED", "이미지 업로드에 실패했습니다.");
    }

    // 저장된 이미지의 공개 URL을 만들어 반환한다.
    const { data } = client.storage
      .from("post-images")
      .getPublicUrl(fileName);

    return data.publicUrl;
  }

  // 게시글 테이블 4개 묶어서 한번에 조회
  async findPostById(postId: number, client: SupabaseClient = supabase) {
    // 게시글과 동행 멤버, 일차, 사진을 관계 데이터로 함께 조회한다.
    const { data: post, error } = await client
      .from("posts")
      .select(`
        id,
        user_id,
        start_date,
        end_date,
        visibility,
        created_at,
        updated_at,
        post_members (
          user_id
        ),
        post_days (
          id,
          day_number,
          date,
          title,
          content,
          post_photos (
            id,
            image_url,
            taken_at,
            place_name,
            address,
            latitude,
            longitude,
            order_index
          )
        )
      `)
      .eq("id", postId)
      .single();

    // 조회 오류가 있거나 게시글이 없으면 null을 반환한다.
    if (error || !post) {
      return null;
    }

    // 조회된 게시글과 하위 데이터를 반환한다.
    return post;
  }


  // 게시글 삭제 
  async deletePostById(postId: number, client: SupabaseClient = supabase) {
    // 게시글 ID에 해당하는 데이터를 삭제한다.
    const { error } = await client
      .from("posts")
      .delete()
      .eq("id", postId);

    // DB 오류를 게시글 기능에서 사용하는 애플리케이션 오류로 변환한다.
    if (error) {
      console.error("Supabase post delete error:", error);
      throw new AppError(500, "POST_DELETE_FAILED", "게시글 삭제에 실패했습니다.");
    }
  }



  // 게시글 수정
  async updatePost(postId: number, input: UpdatePostInput, client: SupabaseClient = supabase) {
    // 수정 시각과 요청에 포함된 게시글 기본 정보를 준비한다.
    const updateData: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (input.startDate) updateData.start_date = input.startDate;
    if (input.endDate) updateData.end_date = input.endDate;
    if (input.visibility) updateData.visibility = input.visibility;

    // 게시글 기본 정보를 수정한다.
    const { error: postError } = await client
      .from("posts")
      .update(updateData)
      .eq("id", postId);

    // DB 오류를 게시글 기능에서 사용하는 애플리케이션 오류로 변환한다.
    if (postError) {
      console.error("Supabase post update error:", postError);
      throw new AppError(500, "POST_UPDATE_FAILED", "게시글 기본 정보 수정에 실패했습니다.");
    }

    // 동행 멤버가 생략되면 기존 목록을 유지하고, 전달되면 기존 목록을 새 목록으로 교체한다.
    if (input.memberIds !== undefined) {
      const { error: memberDeleteError } = await client
        .from("post_members")
        .delete()
        .eq("post_id", postId);

      // 기존 멤버 삭제에 실패하면 새 목록을 저장하지 않고 수정을 중단한다.
      if (memberDeleteError) {
        console.error("Supabase post_members delete error:", memberDeleteError);
        throw new AppError(500, "POST_MEMBERS_UPDATE_FAILED", "동행 멤버 수정에 실패했습니다.");
      }

      if (input.memberIds.length > 0) {
        const membersData = input.memberIds.map((memberId) => ({
          post_id: postId,
          user_id: memberId,
        }));
        const { error: memberError } = await client.from("post_members").insert(membersData);
        // 동행 멤버 수정 실패를 호출 계층에 전달해 이후 수정을 중단한다.
        if (memberError) {
          throw new AppError(500, "POST_MEMBERS_UPDATE_FAILED", "동행 멤버 수정에 실패했습니다.");
        }
      }
    }

    // 일차 정보가 생략되면 기존 일차와 사진을 유지하고, 전달되면 기존 내용을 새 내용으로 교체한다.
    if (input.days !== undefined) {
      const { error: daysDeleteError } = await client
        .from("post_days")
        .delete()
        .eq("post_id", postId);

      // 기존 일차 삭제에 실패하면 새 일차를 추가하지 않고 수정을 중단한다.
      if (daysDeleteError) {
        console.error("Supabase post_days delete error:", daysDeleteError);
        throw new AppError(500, "POST_DAYS_UPDATE_FAILED", "일차별 기록 수정에 실패했습니다.");
      }

      for (const day of input.days) {
        const { data: postDay, error: dayError } = await client
          .from("post_days")
          .insert({
            post_id: postId,
            day_number: day.dayNumber,
            date: day.date,
            title: day.title,
            content: day.content,
          })
          .select()
          .single();

        // 일차 저장에 실패하면 해당 일차의 사진을 연결할 ID가 없으므로 수정을 중단한다.
        if (dayError || !postDay) {
          throw new AppError(500, "POST_DAY_UPDATE_FAILED", `${day.dayNumber}일차 수정에 실패했습니다.`);
        }

        if (day.photos.length > 0) {
          const photosData = day.photos.map((photo) => ({
            post_day_id: postDay.id,
            image_url: photo.imageUrl,
            taken_at: photo.takenAt,
            place_name: photo.placeName,
            address: photo.address ?? null,
            latitude: photo.latitude,
            longitude: photo.longitude,
            order_index: photo.orderIndex,
          }));

          const { error: photoError } = await client.from("post_photos").insert(photosData);
          // 사진 수정 실패를 호출 계층에 전달해 게시글 수정 처리를 중단한다.
          if (photoError) {
            throw new AppError(500, "POST_PHOTOS_UPDATE_FAILED", `${day.dayNumber}일차 사진 수정에 실패했습니다.`);
          }
        }
      }
    }

    // 수정된 게시글과 하위 데이터를 다시 조회해 반환한다.
    return await this.findPostById(postId, client);
  }
  
}

export const postRepository = new PostRepository();
