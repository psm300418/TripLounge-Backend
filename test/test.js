(() => {
  "use strict";

  const PAGE_SIZE = 20;
  const state = { accessToken: null, user: null, postId: null, offset: 0, total: 0, appleEnabled: false, expandedReplies: new Set() };
  const $ = (id) => document.getElementById(id);

  const elements = {
    notice: $("notice"), sessionStatus: $("session-status"), loginPanel: $("login-panel"),
    workspace: $("workspace"), provider: $("provider-select"), loginButton: $("login-button"),
    logoutButton: $("logout-button"), apiBase: $("api-base"), postForm: $("post-form"),
    postId: $("post-id"), postSummary: $("post-summary"), postLookupForm: $("post-lookup-form"),
    commentForm: $("comment-form"), commentContent: $("comment-content"), commentLength: $("comment-length"),
    createCommentButton: $("create-comment-button"), commentsList: $("comments-list"),
    commentTotal: $("comment-total"), previousPage: $("previous-page"), nextPage: $("next-page"), pageLabel: $("page-label"),
  };

  elements.apiBase.value = window.location.origin;
  setTodayDefaults();

  function setTodayDefaults() {
    const today = new Date();
    const value = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    $("start-date").value = value;
    $("end-date").value = value;
  }

  function baseUrl() {
    return elements.apiBase.value.trim().replace(/\/+$/, "");
  }

  function showNotice(message, isError = false) {
    elements.notice.textContent = message;
    elements.notice.classList.toggle("is-error", isError);
    elements.notice.hidden = false;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function hideNotice() {
    elements.notice.hidden = true;
    elements.notice.classList.remove("is-error");
  }

  function setSession(session) {
    state.accessToken = session.accessToken;
    state.user = session.user;
    elements.sessionStatus.textContent = session.user?.email || session.user?.id || "로그인됨";
    elements.sessionStatus.classList.add("is-online");
    elements.loginPanel.hidden = true;
    elements.workspace.hidden = false;
    elements.logoutButton.hidden = false;
    updateCommentFormState();
  }

  function clearSession() {
    state.accessToken = null;
    state.user = null;
    elements.sessionStatus.textContent = "로그아웃 상태";
    elements.sessionStatus.classList.remove("is-online");
    elements.loginPanel.hidden = false;
    elements.workspace.hidden = true;
    elements.logoutButton.hidden = true;
  }

  async function readResponse(response) {
    if (response.status === 204) return null;
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const message = payload?.error?.message || payload?.message || `요청 실패 (${response.status})`;
      throw new Error(message);
    }
    return payload?.data;
  }

  async function refreshSession() {
    const response = await fetch(`${baseUrl()}/auth/web/session/refresh`, {
      method: "POST",
      credentials: "include",
    });
    const session = await readResponse(response);
    setSession(session);
    return session;
  }

  async function api(path, options = {}, canRetry = true) {
    if (!state.accessToken) await refreshSession();

    const headers = new Headers(options.headers || {});
    headers.set("Authorization", `Bearer ${state.accessToken}`);
    if (options.body !== undefined) headers.set("Content-Type", "application/json");

    const response = await fetch(`${baseUrl()}${path}`, {
      ...options,
      headers,
      credentials: "include",
    });

    if (response.status === 401 && canRetry) {
      state.accessToken = null;
      await refreshSession();
      return api(path, options, false);
    }
    return readResponse(response);
  }

  async function finishOAuthCallback() {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const authError = params.get("error_description") || params.get("error");
    if (authError) {
      showNotice(`로그인에 실패했습니다: ${authError}`, true);
      window.history.replaceState({}, document.title, window.location.pathname);
      return true;
    }
    if (!code) return false;

    showNotice("로그인 세션을 연결하고 있습니다.");
    const response = await fetch(`${baseUrl()}/auth/web/session`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ code }),
    });
    const session = await readResponse(response);
    setSession(session);
    window.history.replaceState({}, document.title, window.location.pathname);
    showNotice("로그인되었습니다.");
    return true;
  }

  async function loadAuthConfig() {
    try {
      const response = await fetch(`${baseUrl()}/auth/web/config`, { credentials: "include" });
      const config = await readResponse(response);
      state.appleEnabled = Boolean(config?.appleEnabled);
      const appleOption = elements.provider.querySelector('option[value="apple"]');
      appleOption.disabled = !state.appleEnabled;
      if (!state.appleEnabled && elements.provider.value === "apple") elements.provider.value = "google";
    } catch {
      // 설정 조회 실패는 로그인 시 API 오류로 안내
    }
  }

  async function startLogin() {
    hideNotice();
    try {
      const provider = elements.provider.value;
      const response = await fetch(`${baseUrl()}/auth/oauth/${encodeURIComponent(provider)}`, {
        credentials: "include",
      });
      const result = await readResponse(response);
      if (!result?.url) throw new Error("로그인 주소를 받지 못했습니다.");
      window.location.assign(result.url);
    } catch (error) {
      showNotice(error.message, true);
    }
  }

  async function logout() {
    try {
      const response = await fetch(`${baseUrl()}/auth/web/logout`, {
        method: "POST",
        credentials: "include",
      });
      await readResponse(response);
      clearSession();
      showNotice("로그아웃되었습니다.");
    } catch (error) {
      showNotice(error.message, true);
    }
  }

  async function createPost(event) {
    event.preventDefault();
    hideNotice();
    const startDate = $("start-date").value;
    const endDate = $("end-date").value;
    const title = $("post-title").value.trim();
    const content = $("post-content").value.trim();
    if (endDate < startDate) {
      showNotice("종료일은 시작일보다 빠를 수 없습니다.", true);
      return;
    }

    const button = $("create-post-button");
    button.disabled = true;
    try {
      const post = await api("/posts", {
        method: "POST",
        body: JSON.stringify({
          startDate,
          endDate,
          visibility: $("visibility").value,
          memberIds: [],
          days: [{ dayNumber: 1, date: startDate, title, content, photos: [] }],
        }),
      });
      elements.postId.value = post.id;
      state.postId = Number(post.id);
      state.offset = 0;
      await loadPostAndComments();
      showNotice(`게시글 ${post.id}번을 작성했습니다.`);
    } catch (error) {
      showNotice(error.message, true);
    } finally {
      button.disabled = false;
    }
  }

  async function loadPostAndComments() {
    const postId = Number(elements.postId.value);
    if (!Number.isSafeInteger(postId) || postId <= 0) throw new Error("유효한 게시글 ID를 입력하세요.");
    if (state.postId !== postId) state.expandedReplies.clear();
    state.postId = postId;
    const post = await api(`/posts/${postId}`);
    renderPost(post);
    await loadComments();
  }

  function renderPost(post) {
    const firstDay = post.post_days?.[0];
    elements.postSummary.replaceChildren();
    const title = document.createElement("strong");
    title.textContent = firstDay?.title || `게시글 ${post.id}`;
    const details = document.createElement("span");
    details.textContent = ` · ID ${post.id} · ${post.start_date} ~ ${post.end_date} · ${post.visibility}`;
    elements.postSummary.append(title, details);
    elements.postSummary.hidden = false;
    elements.createCommentButton.disabled = false;
  }

  async function loadComments() {
    if (!state.postId) return;
    const params = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(state.offset) });
    const result = await api(`/posts/${state.postId}/comments?${params}`);
    state.total = Number(result.total) || 0;
    const items = result.items || [];
    for (const commentId of state.expandedReplies) {
      if (!items.some((comment) => comment.id === commentId)) state.expandedReplies.delete(commentId);
    }
    renderComments(items);
    updatePagination();
    await Promise.all([...state.expandedReplies].map((commentId) => {
      const card = elements.commentsList.querySelector(`[data-comment-id="${commentId}"]`);
      const comment = items.find((item) => item.id === commentId);
      return card && comment ? loadReplies(comment, card) : Promise.resolve();
    }));
  }

  function makeAvatar(author) {
    if (author?.avatarUrl) {
      const image = document.createElement("img");
      image.className = "avatar";
      image.src = author.avatarUrl;
      image.alt = "";
      image.referrerPolicy = "no-referrer";
      image.addEventListener("error", () => image.replaceWith(makeFallbackAvatar(author)));
      return image;
    }
    return makeFallbackAvatar(author);
  }

  function makeFallbackAvatar(author) {
    const fallback = document.createElement("span");
    fallback.className = "avatar avatar-fallback";
    fallback.textContent = (author?.nickname || "?").slice(0, 1);
    return fallback;
  }

  function formatDate(value) {
    if (!value) return "";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "" : date.toLocaleString("ko-KR", { dateStyle: "short", timeStyle: "short" });
  }

  function renderComments(items) {
    elements.commentsList.replaceChildren();
    elements.commentTotal.textContent = `댓글 스레드 ${state.total}개`;
    if (!items.length) {
      const empty = document.createElement("p");
      empty.className = "empty-state";
      empty.textContent = state.total ? "이 페이지에 표시할 댓글이 없습니다." : "아직 댓글이 없습니다. 첫 댓글을 작성해보세요.";
      elements.commentsList.append(empty);
      return;
    }

    for (const comment of items) elements.commentsList.append(makeCommentCard(comment, false));
  }

  function makeCommentCard(comment, isReply) {
    const card = document.createElement("article");
    card.className = isReply ? "reply-card" : "comment-card";
    card.dataset.commentId = String(comment.id);

    const meta = document.createElement("div");
    meta.className = "comment-meta";
    const authorBox = document.createElement("div");
    authorBox.className = "comment-author";
    const authorName = document.createElement("strong");
    authorName.textContent = comment.author?.nickname || (comment.deletedAt ? "삭제된 사용자" : "알 수 없는 사용자");
    const date = document.createElement("span");
    date.className = "comment-date";
    date.textContent = `${formatDate(comment.createdAt)}${comment.updatedAt !== comment.createdAt && !comment.deletedAt ? " · 수정됨" : ""}`;
    authorBox.append(authorName, date);
    meta.append(makeAvatar(comment.author), authorBox);
    if (comment.isMine && !comment.deletedAt) {
      const mine = document.createElement("span");
      mine.className = "mine-badge";
      mine.textContent = "내 댓글";
      meta.append(mine);
    }

    const content = document.createElement("p");
    content.className = `comment-content${comment.deletedAt ? " comment-deleted" : ""}`;
    content.textContent = comment.content;
    card.append(meta, content);

    const actions = document.createElement("div");
    actions.className = "comment-actions";
    if (comment.isMine && !comment.deletedAt) {
      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "small-button";
      edit.textContent = "수정";
      edit.addEventListener("click", () => editComment(comment));
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "small-button danger";
      remove.textContent = "삭제";
      remove.addEventListener("click", () => deleteComment(comment.id));
      actions.append(edit, remove);
    }

    if (!isReply) {
      const replyCount = Number(comment.replyCount) || 0;
      const replyToggle = document.createElement("button");
      replyToggle.type = "button";
      replyToggle.className = "small-button reply-toggle";
      replyToggle.textContent = state.expandedReplies.has(comment.id)
        ? "대댓글 숨기기"
        : replyCount > 0 ? `대댓글 ${replyCount}개 보기` : "대댓글 달기";
      replyToggle.addEventListener("click", () => toggleReplies(comment, card));
      actions.append(replyToggle);
    }

    if (actions.childElementCount > 0) card.append(actions);
    return card;
  }

  async function toggleReplies(comment, card) {
    if (state.expandedReplies.has(comment.id)) {
      state.expandedReplies.delete(comment.id);
      card.querySelector(".replies-section")?.remove();
      const toggle = card.querySelector(".reply-toggle");
      if (toggle) toggle.textContent = Number(comment.replyCount) > 0 ? `대댓글 ${comment.replyCount}개 보기` : "대댓글 달기";
      return;
    }

    state.expandedReplies.add(comment.id);
    const toggle = card.querySelector(".reply-toggle");
    if (toggle) toggle.textContent = "대댓글 숨기기";
    try {
      await loadReplies(comment, card);
    } catch (error) {
      state.expandedReplies.delete(comment.id);
      if (toggle) toggle.textContent = Number(comment.replyCount) > 0 ? `대댓글 ${comment.replyCount}개 보기` : "대댓글 달기";
      showNotice(error.message, true);
    }
  }

  async function loadReplies(comment, card) {
    card.querySelector(".replies-section")?.remove();
    const section = document.createElement("section");
    section.className = "replies-section";
    const result = await api(`/comments/${comment.id}/replies?limit=50&offset=0`);
    const list = document.createElement("div");
    list.className = "replies-list";
    if (result.items.length) {
      for (const reply of result.items) list.append(makeCommentCard(reply, true));
    } else {
      const empty = document.createElement("p");
      empty.className = "reply-empty";
      empty.textContent = "아직 대댓글이 없습니다.";
      list.append(empty);
    }
    section.append(list);

    let nextOffset = result.items.length;
    if (nextOffset < result.total) {
      const more = document.createElement("button");
      more.type = "button";
      more.className = "small-button reply-more";
      more.textContent = `대댓글 ${result.total - nextOffset}개 더 불러오기`;
      more.addEventListener("click", async () => {
        more.disabled = true;
        try {
          const params = new URLSearchParams({ limit: "50", offset: String(nextOffset) });
          const nextPage = await api(`/comments/${comment.id}/replies?${params}`);
          for (const reply of nextPage.items) list.append(makeCommentCard(reply, true));
          nextOffset += nextPage.items.length;
          if (nextOffset >= nextPage.total) more.remove();
          else more.textContent = `대댓글 ${nextPage.total - nextOffset}개 더 불러오기`;
        } catch (error) {
          showNotice(error.message, true);
        } finally {
          more.disabled = false;
        }
      });
      section.append(more);
    }

    if (!comment.deletedAt) {
      const form = document.createElement("form");
      form.className = "reply-form";
      const input = document.createElement("textarea");
      input.rows = 2;
      input.maxLength = 2000;
      input.placeholder = "대댓글을 입력하세요. (최대 2,000자)";
      input.required = true;
      const submit = document.createElement("button");
      submit.type = "submit";
      submit.className = "small-button reply-submit";
      submit.textContent = "대댓글 작성";
      form.append(input, submit);
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        submit.disabled = true;
        try {
          await api(`/posts/${state.postId}/comments`, {
            method: "POST",
            body: JSON.stringify({ content: input.value.trim(), parentCommentId: comment.id }),
          });
          await loadComments();
          showNotice("대댓글을 작성했습니다.");
        } catch (error) {
          showNotice(error.message, true);
        } finally {
          submit.disabled = false;
        }
      });
      section.append(form);
    }

    card.append(section);
  }

  function updatePagination() {
    const page = Math.floor(state.offset / PAGE_SIZE) + 1;
    const pages = Math.max(1, Math.ceil(state.total / PAGE_SIZE));
    elements.pageLabel.textContent = `${page} / ${pages}`;
    elements.previousPage.disabled = state.offset <= 0;
    elements.nextPage.disabled = state.offset + PAGE_SIZE >= state.total;
  }

  async function editComment(comment) {
    const content = window.prompt("수정할 댓글 내용을 입력하세요.", comment.content);
    if (content === null) return;
    try {
      await api(`/comments/${comment.id}`, {
        method: "PATCH",
        body: JSON.stringify({ content }),
      });
      await loadComments();
      showNotice("댓글을 수정했습니다.");
    } catch (error) {
      showNotice(error.message, true);
    }
  }

  async function deleteComment(commentId) {
    if (!window.confirm("삭제할까요? 대댓글이 있는 부모 댓글은 삭제 안내 문구로 남고, 나머지는 완전히 삭제됩니다.")) return;
    try {
      await api(`/comments/${commentId}`, { method: "DELETE" });
      await loadComments();
      showNotice("댓글을 삭제했습니다.");
    } catch (error) {
      showNotice(error.message, true);
    }
  }

  function updateCommentFormState() {
    elements.createCommentButton.disabled = !state.accessToken || !state.postId;
  }

  async function createComment(event) {
    event.preventDefault();
    if (!state.postId) {
      showNotice("먼저 게시글을 불러오세요.", true);
      return;
    }
    const content = elements.commentContent.value.trim();
    if (!content) return;
    elements.createCommentButton.disabled = true;
    try {
      await api(`/posts/${state.postId}/comments`, {
        method: "POST",
        body: JSON.stringify({ content }),
      });
      elements.commentContent.value = "";
      updateCharacterCount();
      state.offset = 0;
      await loadComments();
      showNotice("댓글을 작성했습니다.");
    } catch (error) {
      showNotice(error.message, true);
    } finally {
      updateCommentFormState();
    }
  }

  function updateCharacterCount() {
    elements.commentLength.textContent = `${elements.commentContent.value.length.toLocaleString("ko-KR")} / 2,000`;
  }

  elements.loginButton.addEventListener("click", startLogin);
  elements.logoutButton.addEventListener("click", logout);
  elements.postForm.addEventListener("submit", createPost);
  elements.postLookupForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    hideNotice();
    try {
      await loadPostAndComments();
      showNotice(`게시글 ${state.postId}번을 불러왔습니다.`);
    } catch (error) {
      showNotice(error.message, true);
    }
  });
  elements.commentForm.addEventListener("submit", createComment);
  elements.commentContent.addEventListener("input", updateCharacterCount);
  elements.previousPage.addEventListener("click", async () => {
    state.offset = Math.max(0, state.offset - PAGE_SIZE);
    try { await loadComments(); } catch (error) { showNotice(error.message, true); }
  });
  elements.nextPage.addEventListener("click", async () => {
    state.offset += PAGE_SIZE;
    try { await loadComments(); } catch (error) { showNotice(error.message, true); }
  });
  elements.apiBase.addEventListener("change", loadAuthConfig);

  async function initialize() {
    const callbackStarted = await finishOAuthCallback().catch((error) => {
      showNotice(error.message, true);
      return true;
    });
    await loadAuthConfig();
    if (!callbackStarted) {
      try {
        await refreshSession();
        hideNotice();
      } catch {
        clearSession();
      }
    }
    updateCharacterCount();
  }

  initialize();
})();
