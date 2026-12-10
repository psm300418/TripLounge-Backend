(() => {
  "use strict";

  const state = { accessToken: null, file: null };
  const $ = (id) => document.getElementById(id);
  const elements = {
    notice: $("notice"), sessionStatus: $("session-status"), loginPanel: $("login-panel"),
    workspace: $("workspace"), fileInput: $("image-file"), dropArea: $("drop-area"),
    selection: $("selection"), preview: $("image-preview"), fileName: $("file-name"),
    fileDetails: $("file-details"), uploadButton: $("upload-button"), resultPanel: $("result-panel"),
    resultStatus: $("result-status"), takenAt: $("taken-at"), coordinates: $("coordinates"),
    mapLink: $("map-link"), address: $("address"), addressNote: $("address-note"), imageUrl: $("image-url"),
  };

  function showNotice(message, isError = false) {
    elements.notice.textContent = message;
    elements.notice.classList.toggle("is-error", isError);
    elements.notice.hidden = false;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function formatSize(bytes) {
    return bytes < 1024 * 1024
      ? `${(bytes / 1024).toFixed(0)} KB`
      : `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  async function readResponse(response) {
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(payload?.error?.message || payload?.message || `요청 실패 (${response.status})`);
    }
    return payload?.data;
  }

  function setSession(session) {
    state.accessToken = session.accessToken;
    elements.sessionStatus.textContent = session.user?.email || "로그인됨";
    elements.sessionStatus.classList.add("is-online");
    elements.loginPanel.hidden = true;
    elements.workspace.hidden = false;
    elements.uploadButton.disabled = !state.file;
  }

  async function refreshSession() {
    const response = await fetch("/auth/web/session/refresh", {
      method: "POST",
      credentials: "include",
    });
    const session = await readResponse(response);
    setSession(session);
    return session;
  }

  async function apiUpload(canRetry = true) {
    if (!state.accessToken) await refreshSession();

    const formData = new FormData();
    formData.append("image", state.file);
    const response = await fetch("/posts/images", {
      method: "POST",
      headers: { Authorization: `Bearer ${state.accessToken}` },
      credentials: "include",
      body: formData,
    });

    if (response.status === 401 && canRetry) {
      state.accessToken = null;
      await refreshSession();
      return apiUpload(false);
    }
    return readResponse(response);
  }

  function clearResult() {
    elements.resultPanel.hidden = true;
    elements.resultStatus.classList.remove("is-partial");
    elements.mapLink.hidden = true;
  }

  function showResult(result) {
    const hasCoordinates = Number.isFinite(result.latitude) && Number.isFinite(result.longitude);
    const hasAddress = typeof result.address === "string" && result.address.length > 0;
    elements.takenAt.textContent = result.takenAt ? new Date(result.takenAt).toLocaleString("ko-KR") : "촬영 시각 정보 없음";

    if (hasCoordinates) {
      const lat = Number(result.latitude);
      const lon = Number(result.longitude);
      elements.coordinates.textContent = `${lat.toFixed(6)}, ${lon.toFixed(6)}`;
      elements.mapLink.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lon}`)}`;
      elements.mapLink.hidden = false;
    } else {
      elements.coordinates.textContent = "GPS 좌표 없음";
    }

    if (hasAddress) {
      elements.address.textContent = result.address;
      elements.addressNote.textContent = "네이버 역지오코딩 완료";
    } else {
      elements.address.textContent = "도로명 주소 미확정";
      elements.addressNote.textContent = hasCoordinates
        ? "주소 결과 없음 또는 네이버 API 요청 실패"
        : "사진에 GPS 좌표가 없어 역지오코딩을 요청하지 않음";
    }

    elements.imageUrl.href = result.imageUrl;
    elements.imageUrl.textContent = result.imageUrl;
    elements.resultStatus.textContent = hasCoordinates && hasAddress ? "위치 확인 완료" : "일부 정보 없음";
    elements.resultStatus.classList.toggle("is-partial", !(hasCoordinates && hasAddress));
    elements.resultPanel.hidden = false;
    elements.resultPanel.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function selectFile(file) {
    if (!file) return;
    clearResult();
    if (!file.type.startsWith("image/")) {
      showNotice("이미지 파일만 선택할 수 있습니다.", true);
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showNotice("파일 크기는 10MB 이하여야 합니다.", true);
      return;
    }

    state.file = file;
    const reader = new FileReader();
    reader.onload = () => {
      elements.preview.src = String(reader.result);
      elements.selection.hidden = false;
    };
    reader.onerror = () => showNotice("사진 미리보기를 불러오지 못했습니다.", true);
    reader.readAsDataURL(file);
    elements.fileName.textContent = file.name;
    elements.fileDetails.textContent = `${file.type || "이미지"} · ${formatSize(file.size)}`;
    elements.uploadButton.disabled = !state.accessToken;
    elements.notice.hidden = true;
  }

  async function uploadPhoto() {
    if (!state.file) return;
    elements.uploadButton.disabled = true;
    elements.uploadButton.textContent = "업로드 및 위치 확인 중…";
    elements.notice.hidden = true;
    try {
      const result = await apiUpload();
      showNotice("사진 업로드와 위치정보 확인이 완료됐습니다.");
      showResult(result);
    } catch (error) {
      showNotice(error.message, true);
    } finally {
      elements.uploadButton.disabled = !state.accessToken || !state.file;
      elements.uploadButton.textContent = "업로드하고 위치 확인";
    }
  }

  elements.fileInput.addEventListener("change", () => selectFile(elements.fileInput.files?.[0]));
  elements.uploadButton.addEventListener("click", uploadPhoto);
  elements.dropArea.addEventListener("dragover", (event) => {
    event.preventDefault();
    elements.dropArea.classList.add("is-dragging");
  });
  elements.dropArea.addEventListener("dragleave", () => elements.dropArea.classList.remove("is-dragging"));
  elements.dropArea.addEventListener("drop", (event) => {
    event.preventDefault();
    elements.dropArea.classList.remove("is-dragging");
    const file = event.dataTransfer?.files?.[0];
    if (file) selectFile(file);
  });

  async function initialize() {
    try {
      await refreshSession();
    } catch {
      elements.sessionStatus.textContent = "로그인 필요";
      elements.loginPanel.hidden = false;
      elements.workspace.hidden = true;
    }
  }

  initialize();
})();
