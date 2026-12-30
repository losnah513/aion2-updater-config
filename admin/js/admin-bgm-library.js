// The parent owns the admin session and the existing file/lyrics endpoints.
window.KinojoBgmLibrary = function ({
  request,
  prepareCover,
  openLyrics,
  list,
  form,
  refresh,
}) {
  const card = form.closest(".admin-card");
  const frame = document.createElement("iframe");
  frame.title = "BGM 관리";
  frame.style.cssText = "border:0;display:block;width:100%;background:#f4f7fc";

  function fit() {
    if (frame.getClientRects().length)
      frame.style.height =
        Math.max(245, innerHeight - frame.getBoundingClientRect().top - 4) +
        "px";
  }
  new ResizeObserver(fit).observe(card.parentElement);
  window.addEventListener("resize", fit);
  const loaded = new Promise((resolve, reject) => {
    frame.onload = () =>
      frame.contentWindow.mountLibrary
        ? resolve()
        : reject(new Error("관리 화면을 새로고침해 주세요."));
  });
  frame.src = "/admin/bgm/library.html?v=2026123002";
  card.before(frame);
  const client = window.KinojoSupabaseClientCore;
  async function library(payload = {}) {
    const session = window.KinojoAuthSessionCore.getToken();
    if (!session) throw Error("다시 로그인해 주세요.");
    const config = await client.ensureConfig();
    const headers = new Headers(client.headers(config));
    headers.set("Content-Type", "application/json");
    const res = await fetch(config.url + "/rest/v1/rpc/kinojo_bgm_library_v1", {
      method: "POST",
      headers,
      body: JSON.stringify({ p_session_token: session, ...payload }),
      signal: AbortSignal.timeout(20000),
    });
    const result = await res.json();
    if (!res.ok || !result.ok)
      throw Error(
        result.code === "CONFLICT"
          ? "다른 변경이 먼저 저장됐습니다. 새로고침 후 다시 시도하세요."
          : result.code === "ADMIN_ACCESS_REQUIRED"
            ? "관리자 권한을 확인하세요."
            : "분류와 공개 설정을 저장하거나 불러올 수 없습니다.",
      );
    return result;
  }
  async function update(t, files, creating, old, manualOrder) {
    const extension = (file) => file.name.split(".").pop().toLowerCase();
    const cover = files.picture ? await prepareCover(files.picture) : null;
    if (creating) {
      const { track } = await request(
        "upload",
        { title: t.title, extension: extension(files.audio) },
        files.audio,
      );
      t.id = track.id;
      t.created = track.created_at || t.created;
      if (!manualOrder) t.order = track.sort_order;
    }
    if (!creating && files.audio) {
      const expected = old.audioVersion ? "&expected=" + encodeURIComponent(old.audioVersion) : "";
      await request("replace-audio" + expected, { id: t.id, extension: extension(files.audio) }, files.audio);
    }
    if (
      creating ||
      old.title !== t.title ||
      old.order !== t.order ||
      old.video !== t.video
    )
      await request("update", {
        id: t.id,
        title: t.title,
        sort_order: t.order,
        youtubeUrl: t.video,
      });
    if (files.inst)
      await request(
        "upload-inst",
        { id: t.id, extension: extension(files.inst) },
        files.inst,
      );
    if (cover) await request("cover-upload", { id: t.id }, cover);
    if (t.lyrics !== (old?.lyrics || ""))
      await request("update-lyrics", { id: t.id, lyrics: t.lyrics });
  }
  const api = {
    update,
    refresh,
    async read(tracks) {
      const config = await client.ensureConfig();
      const [libraryState, catalog] = await Promise.all([
        library(),
        fetch(config.url + "/functions/v1/kinojo-home-bgm?action=covers", {
          headers: client.headers(config),
          signal: AbortSignal.timeout(10000),
        })
          .then((r) => r.json())
          .catch(() => ({})),
      ]);
      return {
        ...libraryState,
        tracks,
        base: config.url,
        covers: catalog.covers || {},
      };
    },
    async save(rev, data) {
      return (await library({ p_revision: rev, p_data: data })).revision;
    },
    lyrics: async (id) => (await request("lyrics", { id })).lyrics || "",
    style: (id) =>
      openLyrics(list.querySelector('[data-track="' + id + '"] [data-lyrics]')),
    remove: (id) => request("delete", { id }),
  };
  const dialog = document.getElementById("adminBgmLyricsDialog");
  card.after(dialog);
  const observer = new MutationObserver(() => {
    if (!frame.getClientRects().length)
      frame.contentWindow.document.querySelector("audio")?.pause();
  });
  for (let el = frame.parentElement; el; el = el.parentElement)
    observer.observe(el, {
      attributes: true,
      attributeFilter: ["class", "hidden"],
    });
  return async (tracks) => {
    await loaded;
    card.style.display = "none";
    fit();
    await frame.contentWindow.mountLibrary(api, tracks);
  };
};
