import { env } from "../../config/env.js";

// post.geocoding.ts 역할
// 사진의 GPS 좌표로 네이버 역지오코딩 API를 요청해 도로명 주소를 조회한다.

type NaverReverseGeocodingResponse = {
  results?: Array<{
    name?: string;
    region?: {
      area1?: { name?: string };
      area2?: { name?: string };
      area3?: { name?: string };
    };
    land?: {
      name?: string;
      number1?: string;
    };
  }>;
};

export async function findRoadAddress(
  latitude: number,
  longitude: number
): Promise<string | null> {
  try {
    // 네이버 역지오코딩 요청 URL에 좌표계와 조회 유형을 설정한다.
    const url = new URL(
      "https://maps.apigw.ntruss.com/map-reversegeocode/v2/gc"
    );
    url.searchParams.set("coords", `${longitude},${latitude}`);
    url.searchParams.set("sourcecrs", "EPSG:4326");
    url.searchParams.set("orders", "roadaddr");
    url.searchParams.set("output", "json");

    // 환경 변수의 인증 정보로 네이버 API를 호출한다.
    const response = await fetch(url, {
      headers: {
        "x-ncp-apigw-api-key-id": env.naverMapsApiKeyId,
        "x-ncp-apigw-api-key": env.naverMapsApiKey,
      },
      signal: AbortSignal.timeout(5000),
    });

    // 주소 조회 실패가 이미지 업로드 실패로 이어지지 않도록 미확정 주소를 반환한다.
    if (!response.ok) {
      return null;
    }

    // 응답에서 도로명 주소 결과를 찾아 필요한 주소 요소를 읽는다.
    const result =
      (await response.json()) as NaverReverseGeocodingResponse;
    const roadResult = result.results?.find(
      (item) => item.name === "roadaddr"
    );

    const region = roadResult?.region;
    const area3 = region?.area3?.name;
    const roadName = roadResult?.land?.name;
    const buildingNumber = roadResult?.land?.number1;

    // 도로명과 건물 번호가 모두 있어야 저장할 도로명 주소로 반환한다.
    if (!roadName || !buildingNumber) {
      return null;
    }

    // 시·도와 시·군·구, 도로명, 건물 번호를 조합한다.
    const addressParts = [
      region?.area1?.name,
      region?.area2?.name,
      // 읍/면은 도로명 주소에 포함되지만 도심의 동 이름은 보통 제외한다.
      area3 && /(읍|면)$/.test(area3) ? area3 : undefined,
      `${roadName} ${buildingNumber}`,
    ].filter((part): part is string => Boolean(part));

    // 조합한 도로명 주소를 반환한다.
    return addressParts.join(" ");
  } catch {
    // 네이버 API 요청 중 오류가 발생해도 사진 업로드는 계속되도록 주소를 미확정 처리한다.
    return null;
  }
}
