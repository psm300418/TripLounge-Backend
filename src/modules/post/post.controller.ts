import type { Request, Response } from "express";
import { postService } from "./post.service.js";
import type { CreatePostInput, UpdatePostInput } from "./post.schema.js";
import { AppError } from "../../middlewares/error.middleware.js";
import { getAuth } from "../../utils/context.js";

// post.controller.ts 역할
// 요청에서 필요한 정보를 확인해 서비스를 호출하고, 처리 결과를 응답으로 반환한다.

export class PostController {

  // 게시글 작성 요청
  createPost = async (req: Request, res: Response): Promise<void> => {
    // 요청 본문과 인증 사용자 정보를 가져온다.
    const body = req.body as CreatePostInput;
    const { userId, supabase: userClient } = getAuth(res);

    // 게시글 생성을 서비스에 요청한다.
    const newPost = await postService.createPost(userId, body, userClient);

    // 생성된 게시글을 응답으로 반환한다.
    res.status(201).json({
      success: true,
      data: newPost,
    });
  };



  // 이미지 업로드 요청
  uploadImage = async (req: Request, res: Response): Promise<void> => {
    // 업로드된 파일과 인증 사용자 정보를 가져온다.
    const file = req.file;
    const { supabase: userClient } = getAuth(res);

    // 이미지 처리를 서비스에 요청한다.
    const result = await postService.uploadImage(file, userClient);

    // 이미지 처리 결과를 응답으로 반환한다.
    res.status(201).json({
      success: true,
      data: result,
    });
  };



  // 게시글 조회 요청 
  getPost = async (req: Request, res: Response): Promise<void> => {
    // 요청 경로의 게시글 ID를 숫자로 변환한다.
    const postId = Number(req.params.id);

    // ID를 숫자로 변환할 수 없으면 서비스에 전달하지 않고 요청을 거부한다.
    if (Number.isNaN(postId)) {
      throw new AppError(400, "INVALID_REQUEST", "유효한 게시글 ID가 아닙니다.");
    }

    // 인증 사용자 정보로 게시글을 조회한다.
    const { userId, supabase: userClient } = getAuth(res);
    const post = await postService.getPostById(postId, userId, userClient);

    // 조회 결과를 응답으로 반환한다.
    res.status(200).json({
      success: true,
      data: post,
    });
  };



  // 게시글 삭제 요청
  deletePost = async (req: Request, res: Response): Promise<void> => {
    // 요청 경로의 게시글 ID를 숫자로 변환한다.
    const postId = Number(req.params.id);

    // ID를 숫자로 변환할 수 없으면 서비스에 전달하지 않고 요청을 거부한다.
    if (Number.isNaN(postId)) {
      throw new AppError(400, "INVALID_REQUEST", "유효한 게시글 ID가 아닙니다.");
    }

    // 인증 사용자의 게시글 삭제를 서비스에 요청한다.
    const { userId, supabase: userClient } = getAuth(res);
    await postService.deletePost(postId, userId, userClient);

    // 삭제 완료 응답을 반환한다.
    res.status(200).json({
      success: true,
      data: null,
    });
  };
  


  // 게시글 수정 요청
  updatePost = async (req: Request, res: Response): Promise<void> => {
    // 요청 경로의 게시글 ID를 숫자로 변환한다.
    const postId = Number(req.params.id);

    // ID를 숫자로 변환할 수 없으면 서비스에 전달하지 않고 요청을 거부한다.
    if (Number.isNaN(postId)) {
      throw new AppError(400, "INVALID_REQUEST", "유효한 게시글 ID가 아닙니다.");
    }

    // 인증 사용자 정보와 수정 요청 본문을 가져온다.
    const { userId, supabase: userClient } = getAuth(res);
    const body = req.body as UpdatePostInput;

    // 게시글 수정을 서비스에 요청한다.
    const updatedPost = await postService.updatePost(postId, userId, body, userClient);

    // 수정된 게시글을 응답으로 반환한다.
    res.status(200).json({
      success: true,
      data: updatedPost,
    });
  };

}

export const postController = new PostController();
