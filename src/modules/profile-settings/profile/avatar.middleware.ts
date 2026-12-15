import multer from "multer";
import type { RequestHandler } from "express";
import { AppError } from "../../../middlewares/error.middleware.js";
import { avatarMaxBytes } from "./avatar.schema.js";

// 사진을 메모리에 받고 파일 하나 5MiB, 추가 폼 필드 없음으로 요청 크기를 제한한다.
const receive = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: avatarMaxBytes, files: 1, fields: 0, parts: 1 },
}).single("image");

// Multer 오류를 API 오류로 변환하고 나머지 오류는 공통 오류 처리기에 전달한다.
export const receiveAvatar: RequestHandler = (req, res, next) => {
  // multipart 요청 결과를 확인해 파일 크기 초과와 잘못된 입력을 구분한다.
  receive(req, res, (error: unknown) => {
    if (error instanceof multer.MulterError) {
      next(new AppError(error.code === "LIMIT_FILE_SIZE" ? 413 : 400,
        error.code === "LIMIT_FILE_SIZE" ? "IMAGE_TOO_LARGE" : "INVALID_REQUEST",
        error.code === "LIMIT_FILE_SIZE" ? "프로필 사진은 5MB 이하여야 합니다." : "image 항목에 사진 한 장만 보내주세요."));
      return;
    }
    next(error);
  });
};
