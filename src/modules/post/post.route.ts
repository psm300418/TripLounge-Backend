import { Router } from "express";
import { postController } from "./post.controller.js";
import { createPostSchema, updatePostSchema } from "./post.schema.js";
import { authMiddleware } from "../../middlewares/auth.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { upload } from "../../middlewares/upload.middleware.js";
import { asyncHandler } from "../../utils/asyncHandler.js";

// post.route.ts 역할
// 게시글 API 경로와 요청 처리 순서를 정의하고, 인증과 요청 검증을 거친 뒤 컨트롤러를 실행한다.

export const postRouter = Router();

// 모든 게시글 요청은 인증 후 처리하며, 작성과 수정 요청은 본문 검증을 거친다.

// POST 요청 /posts (게시글 작성)
postRouter.post(
  "/",
  authMiddleware,                        
  validate({ body: createPostSchema }),  
  asyncHandler(postController.createPost) 
);

// POST 요청 /posts/images (이미지 단건 업로드)
postRouter.post(
  "/images",
  authMiddleware,                 
  upload.single("image"),         
  asyncHandler(postController.uploadImage)
);

// DELETE 요청 /posts/:id (게시글 삭제)
postRouter.delete(
  "/:id",
  authMiddleware,
  asyncHandler(postController.deletePost)
);

// PATCH 요청 /posts/:id (게시글 수정)
postRouter.patch(
  "/:id",
  authMiddleware,
  validate({ body: updatePostSchema }),
  asyncHandler(postController.updatePost)
);

// GET 요청 /posts/:id (게시글 조회) 홈 피드의 게시글 조회와 역할이 겹쳐서 주석 처리
/*postRouter.get(
  "/:id",
  authMiddleware,
  asyncHandler(postController.getPost)
);*/