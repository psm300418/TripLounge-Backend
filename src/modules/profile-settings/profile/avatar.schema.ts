// 업로드 미들웨어와 서비스가 함께 사용할 최대 파일 크기를 5MiB로 정의한다.
export const avatarMaxBytes = 5 * 1024 * 1024;
// 프로필 사진 저장에 사용할 Supabase Storage 버킷 이름을 한 곳에서 관리한다.
export const avatarBucket = "profile-avatars";
export type AvatarImage = { extension: "jpg" | "png" | "webp"; contentType: "image/jpeg" | "image/png" | "image/webp" };

// 가로, 세로가 양수이고 총 화소 수가 2,500만 이하인지 확인한다.
function dimensions(width: number, height: number): void {
  if (width < 1 || height < 1 || width * height > 25000000) throw new Error("invalid dimensions");
}

// 클라이언트가 보낸 이름, MIME 대신 실제 바이트 구조를 검사하며 픽셀 디코딩은 수행하지 않는다.
export function inspectAvatar(bytes: Buffer): AvatarImage {
  // PNG 시그니처와 IHDR 크기를 확인해 화소 수와 헤더 형식을 검증한다.
  if (bytes.length >= 33 && bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))) {
    if (bytes.readUInt32BE(8) !== 13 || bytes.toString("ascii", 12, 16) !== "IHDR") throw new Error("invalid PNG header");
    dimensions(bytes.readUInt32BE(16), bytes.readUInt32BE(20));
    // PNG 청크 길이를 따라 실제 이미지 데이터와 정상 종료 청크가 있는지 확인한다.
    let imageData = false;
    for (let offset = 8; offset + 12 <= bytes.length;) {
      const size = bytes.readUInt32BE(offset);
      const type = bytes.toString("ascii", offset + 4, offset + 8);
      const end = offset + 12 + size;
      if (end > bytes.length || type === "acTL") throw new Error("invalid PNG chunk");
      if (type === "IDAT" && size > 0) imageData = true;
      if (type === "IEND") {
        if (size !== 0 || end !== bytes.length || !imageData) throw new Error("invalid PNG end");
        return { extension: "png", contentType: "image/png" };
      }
      offset = end;
    }
    throw new Error("truncated PNG");
  }
  // JPEG 시작, 종료 마커와 세그먼트 길이를 검사해 잘린 파일을 거부한다.
  if (bytes.length >= 12 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    if (bytes.readUInt16BE(bytes.length - 2) !== 0xffd9) throw new Error("truncated JPEG");
    let hasFrame = false;
    for (let offset = 2; offset + 4 <= bytes.length;) {
      if (bytes[offset++] !== 0xff) throw new Error("invalid JPEG marker");
      while (offset < bytes.length && bytes[offset] === 0xff) offset++;
      const marker = bytes[offset++];
      if (offset + 2 > bytes.length) break;
      const size = bytes.readUInt16BE(offset);
      if (size < 2 || offset + size > bytes.length - 2) throw new Error("invalid JPEG segment");
      // 지원 JPEG 프레임 헤더에서 폭과 높이를 읽어 화소 제한을 적용한다.
      if ([0xc0, 0xc1, 0xc2].includes(marker)) {
        if (size < 8) throw new Error("invalid JPEG frame");
        dimensions(bytes.readUInt16BE(offset + 5), bytes.readUInt16BE(offset + 3));
        hasFrame = true;
      }
      // 이미지 프레임과 스캔 데이터가 확인된 시점에 JPEG로 판정한다.
      if (marker === 0xda) {
        if (!hasFrame || size < 6 || offset + size >= bytes.length - 2) throw new Error("invalid JPEG scan");
        return { extension: "jpg", contentType: "image/jpeg" };
      }
      offset += size;
    }
    throw new Error("missing JPEG scan");
  }
  // RIFF 길이와 WEBP 식별자를 확인하고 청크 경계가 파일 끝까지 맞는지 검사한다.
  if (bytes.length >= 20 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") {
    if (bytes.readUInt32LE(4) + 8 !== bytes.length) throw new Error("invalid WebP size");
    let frames = 0;
    let offset = 12;
    while (offset + 8 <= bytes.length) {
      const type = bytes.toString("ascii", offset, offset + 4);
      const size = bytes.readUInt32LE(offset + 4);
      const start = offset + 8;
      const end = start + size + (size % 2);
      if (end > bytes.length || type === "ANIM" || type === "ANMF") throw new Error("invalid WebP chunk");
      // VP8X 확장 헤더에서 애니메이션을 거부하고 이미지 크기를 확인한다.
      if (type === "VP8X") {
        if (size !== 10 || (bytes[start] & 2)) throw new Error("animated WebP");
        dimensions(bytes.readUIntLE(start + 4, 3) + 1, bytes.readUIntLE(start + 7, 3) + 1);
      } else if (type === "VP8 ") {
        // VP8 손실 프레임 시작 코드와 이미지 크기를 검증한다.
        if (size < 10 || (bytes[start] & 1) || bytes.readUIntLE(start + 3, 3) !== 0x2a019d) throw new Error("invalid WebP frame");
        dimensions(bytes.readUInt16LE(start + 6) & 0x3fff, bytes.readUInt16LE(start + 8) & 0x3fff);
        frames++;
      } else if (type === "VP8L") {
        // VP8L 무손실 헤더와 버전을 확인한 뒤 크기 정보를 계산한다.
        if (size < 5 || bytes[start] !== 0x2f) throw new Error("invalid lossless WebP");
        const bits = bytes.readUInt32LE(start + 1);
        if (bits >>> 29) throw new Error("unsupported WebP version");
        dimensions((bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1);
        frames++;
      }
      offset = end;
    }
    // 파일 전체가 소비되고 프레임이 하나일 때만 정적 WebP로 허용한다.
    if (offset !== bytes.length || frames !== 1) throw new Error("invalid WebP frame count");
    return { extension: "webp", contentType: "image/webp" };
  }
  // 지원 목록에 없는 파일 형식은 명시적으로 거부한다.
  throw new Error("unsupported image");
}
