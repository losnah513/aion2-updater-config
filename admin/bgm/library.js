const $ = (s) => document.querySelector(s),
  get = (id) => document.getElementById(id);
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const icon = (n, size = 17) =>
  n
    ? `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${icons[n]}</svg>`
    : "";
const btn = (a, n, t = "", k = "", label = "") =>
  `<button type="button" data-a="${esc(a)}" class="${k} ${t ? "" : "icon"}" ${label ? 'title="' + esc(label) + '" aria-label="' + esc(label) + '"' : ""}>${icon(n)}${t}</button>`;
const field = (l, html) =>
  html.startsWith('<div class="choiceSet"')
    ? `<div class="formlabel">${l}${html}</div>`
    : `<label class="field">${l}${html}</label>`;
const input = (id, v = "", props = "") =>
  `<input id="${id}" value="${esc(v)}" ${props}>`;
const select = (id, opts, val, lab = "") => {
  if (opts.length > 12)
    return `<select id="${id}" aria-label="${esc(lab || id)}">${opts.map(([v, k]) => `<option value="${esc(v)}" ${String(v) === String(val) ? "selected" : ""}>${esc(k)}</option>`).join("")}</select>`;
  const selected = opts.some(([v]) => v === val) ? val : (opts[0]?.[0] ?? "");
  return `<div class="choiceSet" role="group" aria-label="${esc(lab || id)}">${input(id, selected, 'type="hidden"')}${opts.map(([v, k]) => `<button type="button" data-choice="${id}" value="${esc(v)}" aria-pressed="${v === selected}">${esc(k)}</button>`).join("")}</div>`;
};
function choose(id, value) {
  const el = get(id);
  el.value = value;
  if (el.type === "hidden") {
    for (const b of el.parentElement.querySelectorAll("[data-choice]"))
      b.setAttribute("aria-pressed", String(b.value === value));
  }
  el.dispatchEvent(new Event("change", { bubbles: true }));
}
const sw = (a, value, yes = "공개", no = "비공개", lab = "공개") =>
  a.startsWith("pub:")
    ? `<button type="button" class="publish" aria-pressed="${value}" aria-label="${esc(lab)}" title="${value ? "비공개로 변경" : "공개로 변경"}" data-a="${a}">${value ? yes : no}</button>`
    : `<button type="button" role="switch" aria-checked="${value}" aria-label="${esc(lab)}" data-a="${a}" class="toggle"><i></i>${value ? yes : no}</button>`;
const id = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const groupsOfTags = {
  장르: "팝 K-POP 발라드 댄스 록 메탈 힙합 R&B 소울 일렉트로닉 재즈 블루스 포크 컨트리 트로트 클래식 국악 레게 라틴 펑크(Funk) 디스코 뉴에이지 앰비언트",
  스타일:
    "EDM 신스팝 시티팝 인디팝 팝록 인디록 모던록 팝펑크 하드록 록발라드 딥하우스 하우스 테크노 트랜스 트랩 드럼앤베이스 덥스텝 로파이 재즈힙합 신스웨이브 칩튠 오케스트라 시네마틱 어쿠스틱 보사노바 댄스팝 일렉트로팝",
  분위기:
    "신나는 경쾌한 유쾌한 웅장한 몽환적 감성 잔잔한 긴장감 어두운 강렬한 희망찬 애절한 아련한 따뜻한 청량한 신비로운 코믹한 비장한 로맨틱한 평화로운",
  보컬: "여성보컬 남성보컬 혼성보컬 솔로 듀엣 합창 랩 보컬샘플 보코더 연주곡",
  악기: "피아노 바이올린 현악기 첼로 신시사이저 어쿠스틱기타 일렉기타 베이스 드럼 전자드럼 플루트 색소폰 금관악기 오르간 가야금",
  템포: "느린템포 미디엄템포 빠른템포 템포전환",
  "게임 주제":
    "데바 전투 사냥 레이드 성역 어비스 레기온 강화 소환 보스전 파티 던전 PVP PVE 힐러 딜러 탱커 응원",
  기타: "",
};
const types = Object.keys(groupsOfTags),
  classLabel = "클래스";
const jobs = [
  "검성",
  "수호성",
  "살성",
  "궁성",
  "마도성",
  "정령성",
  "치유성",
  "호법성",
  "권성",
];
const alias = {
  록: ["rock", "락"],
  "R&B": ["rnb", "r&b", "알앤비"],
  EDM: ["이디엠"],
  팝: ["pop"],
  "K-POP": ["케이팝", "kpop"],
  로파이: ["lofi", "로우파이"],
  힙합: ["hiphop"],
  일렉트로닉: ["electronic", "일렉트로니카"],
  팝록: ["팝락"],
  댄스: ["dance"],
  재즈: ["jazz"],
  신스팝: ["synthpop"],
  시티팝: ["citypop"],
  하우스: ["house"],
  딥하우스: ["deephouse"],
  드럼앤베이스: ["dnb", "drumandbass"],
  신시사이저: ["신스", "synth"],
  연주곡: ["인스트루멘탈", "instrumental"],
  여성보컬: ["여자보컬"],
  남성보컬: ["남자보컬"],
  피아노: ["piano"],
  바이올린: ["violin"],
  트랩: ["trap"],
  발라드: ["ballad"],
  어쿠스틱: ["acoustic"],
};
const keyOf = (s) =>
  s
    .trim()
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s#_-]+/g, "");
const namesOf = (t) =>
  [t, ...(Object.hasOwn(alias, t) ? alias[t] : [])].map(keyOf);
const matches = (t, q) => namesOf(t).some((s) => s.includes(keyOf(q)));
const eqTag = (a, b) => namesOf(a).some((s) => namesOf(b).includes(s));
const seedTypes = Object.fromEntries(
  types.flatMap((g) =>
    groupsOfTags[g]
      .split(" ")
      .filter(Boolean)
      .map((t) => [t, g]),
  ),
);
let dictType = "전체",
  pickType = "장르",
  filterType = "장르",
  classFilter = [],
  pendingClasses = [];
const tagKind = (t) => db.kinds[":" + t] || "기타";
const classCount = (v) => db.tracks.filter((t) => t.classes.includes(v)).length;
const lyricsClasses = (t) => jobs.filter((v) => t.lyrics?.includes(v));
const flip = (a, x) => (a.includes(x) ? a.filter((v) => v !== x) : a.concat(x));
function tabsFor(a, items, current) {
  return `<div class="typeBar">${items.map((v) => btn(a + ":" + v, "", v, current === v ? "primary" : "ghost")).join("")}</div>`;
}
function jobButtons(a, values) {
  return `<div class="jobGrid">${jobs.map((v, k) => `<button type="button" data-a="${a}:${k}" aria-pressed="${values.includes(v)}" class="${values.includes(v) ? "jobOn" : ""}">${values.includes(v) ? icon("Check", 14) : ""}${v}</button>`).join("")}</div>`;
}
function jobBox() {
  const suggested = lyricsClasses(draft).filter(
    (v) => !draft.classes.includes(v),
  );
  return `<div class="row"><b>아이온2 클래스</b><small>${draft.classes.length}개 선택 · 별도 집계</small></div>${jobButtons("job", draft.classes)}${suggested.length ? `<div class="row classHint"><span>가사에 등장 · ${suggested.join(", ")}</span>${btn("lyricJobs", "Plus", "추가", "subtle")}</div>` : ""}`;
}
function classChips(t) {
  return t.classes.length
    ? `<div class="classChips">${t.classes
        .slice(0, 2)
        .map((v) =>
          btn(
            "jobFilter:" + jobs.indexOf(v),
            "",
            v,
            "classChip",
            v + " 곡 필터",
          ),
        )
        .join(
          "",
        )}${t.classes.length > 2 ? btn("edit:" + t.id, "", "+" + (t.classes.length - 2), "classChip", "클래스 편집") : ""}</div>`
    : "";
}

let api,
  db,
  base,
  revision,
  snapshot,
  locked = false,
  unfinished = [];
function notifyPlayers() {
  try {
    localStorage.setItem("kinojo-bgm-changed", String(Date.now()));
  } catch {
    /* Other devices also poll. */
  }
}
window.mountLibrary = async function (service, tracks) {
  api = service;
  try {
    const reloading = !!db;
    const info = await api.read(tracks);
    base = info.base;
    revision = info.revision;
    const data = info.library;
    unfinished = tracks.filter((t) => t.state !== "READY");
    db = {
      ...data,
      tags: data.tags || Object.keys(seedTypes),
      kinds:
        data.kinds ||
        Object.fromEntries(
          Object.entries(seedTypes).map(([v, k]) => [":" + v, k]),
        ),
      tracks: tracks
        .filter((t) => t.state === "READY")
        .map((row) => {
          const id = row.id,
            meta = data.tracks[id] || {
              cat: data.settings.main,
              public: false,
              skip: false,
              tags: [],
              classes: [],
            };
          return {
            id,
            cat: meta.cat,
            public: meta.public,
            skip: meta.skip,
            classes: meta.classes,
            tags: meta.tags,
            title: row.title,
            order: row.sort_order,
            created: row.created_at || "",
            plays: row.play_count,
            likes: row.like_count,
            inst: row.inst_version ? "등록된 반주" : "",
            audioVersion: row.audio_version || null,
            audio: row.audio_version
              ? id + ".audio-" + row.audio_slot + "?v=" + encodeURIComponent(row.audio_version)
              : id + "." + row.extension,
            lyrics: row.hasLyrics ? "등록됨" : "",
            video: row.youtube_id ? "https://youtu.be/" + row.youtube_id : "",
            image: info.covers[id]
              ? base +
                "/functions/v1/kinojo-home-bgm?action=cover&id=" +
                id +
                "&v=" +
                info.covers[id]
              : "",
          };
        }),
    };
    snapshot = structuredClone(db);
    selection.clear();
    if (!cat(category)) category = "";
    if (modal.open) modal.close();
    render();
    if (reloading) notifyPlayers();
  } catch (e) {
    get("content").textContent = e.message;
    get("hero").innerHTML = btn("reload", "RotateCcw", "다시 불러오기");
    $("nav").innerHTML = "";
  }
};
function lock(on) {
  locked = on;
  get("screen").inert = on;
  modal.inert = on;
  document.body.classList.toggle("saving", on);
}
get("modal").addEventListener("cancel", (e) => {
  if (locked) e.preventDefault();
});
async function commit(msg, editWork) {
  lock(true);
  const focus = document.activeElement?.dataset.a;
  try {
    if (editWork) await editWork();
    const { cats, settings, tags, kinds } = db;
    const tracks = Object.fromEntries(
      db.tracks.map(({ id, cat, public: visible, skip, tags, classes }) => [
        id,
        { cat, public: visible, skip, tags, classes },
      ]),
    );
    revision = await api.save(revision, {
      cats,
      settings,
      tags,
      kinds,
      tracks,
    });
    notifyPlayers();
    snapshot = structuredClone(db);
    if (modal.open) modal.close();
    selection.clear();
    filter = filter.filter((t) => tags.includes(t));
    if (!cat(category)) category = "";
    if (editWork) await api.refresh();
    else render();
    say(msg);
  } catch (e) {
    db = structuredClone(snapshot);
    if (modal.open) modal.close();
    if (editWork) await api.refresh().catch(() => render());
    else render();
    say(e.message + (editWork ? " · 파일과 저장 상태를 확인하세요." : ""));
  } finally {
    lock(false);
    if (focus?.startsWith("pub:"))
      document
        .querySelector('[data-a="' + focus + '"]')
        ?.focus({ preventScroll: true });
  }
}
async function removeSong(t) {
  lock(true);
  let msg = "곡을 삭제했습니다.";
  try {
    await api.remove(t.id);
    notifyPlayers();
  } catch (e) {
    msg = e.message;
  } finally {
    modal.close();
    await api.refresh().catch(() => say("목록을 다시 불러오세요."));
    lock(false);
    say(msg);
  }
}
async function loadEdit(i, focus) {
  const t = track(i);
  if (!t?.lyrics) return edit(i, focus);
  lock(true);
  try {
    t.lyrics = await api.lyrics(i);
    edit(i, focus);
  } catch (e) {
    say(e.message);
  } finally {
    lock(false);
  }
}
let tab = 0,
  category = "",
  search = "",
  filter = [],
  sort = "order",
  status = "",
  selection = new Set(),
  tagSearch = "",
  draft,
  saveHandler,
  timer,
  filterDraft,
  pending = {},
  modal = get("modal"),
  audio = get("audio");
const track = (i) => db.tracks.find((t) => t.id === i),
  cat = (i) => db.cats.find((c) => c.id === i),
  tagCount = (t) => db.tracks.filter((x) => x.tags.includes(t)).length;
const inside = (c) => db.tracks.filter((t) => t.cat === c);
const available = (t) => t.public && cat(t.cat)?.public;
const recentFirst = (a, b) => b.created.localeCompare(a.created) || b.id.localeCompare(a.id);
const priorityFirst = (a, b) => b.order - a.order || recentFirst(a, b);
const queue = (prefs = db.settings) =>
  db.tracks
    .filter((t) => t.cat === prefs.main && available(t) && !t.skip)
    .sort(priorityFirst);
const showCover = (t) => {
  let src = t.image;
  return `<span class="cover">${src && (src.startsWith(base + "/functions/") || /^data:image\/(png|webp|jpeg);base64,/.test(src)) ? `<img alt="" src="${esc(src)}">` : icon("Music2", 25)}</span>`;
};
const categories = () => db.cats.map((c) => [c.id, c.name]);
const tagIndex = (t) => db.tags.indexOf(t);
const pill = (c) =>
  `<span class="pill cat ${c.id === "a" ? "" : c.id === "g" ? "g" : "custom"}">${esc(c.name)}</span>`;
function say(msg) {
  clearTimeout(timer);
  get("toast").textContent = msg;
  timer = setTimeout(() => (get("toast").textContent = ""), 2700);
}
function resetFilter() {
  classFilter = [];
  category = "";
  search = "";
  filter = [];
  status = "";
  sort = "order";
  selection.clear();
}
function artwork() {
  let stars = "",
    bars = "",
    lines = "";
  for (let i = 1; i <= 95; i++) {
    let x = (i * 109.87) % 1240,
      y = (i * i * 37.1) % 116,
      r = i % 8 === 1 ? 2 : 1;
    stars += `<circle cx="${x}" cy="${y}" r="${r}" fill="white" opacity=".${(i % 6) + 1}"/>`;
    if (i % 10 === 2)
      stars += `<path d="M${x - 5} ${y}l4 -1 1 -5 1 5 4 1 -4 1 -1 5 -1 -5Z" fill="#e5f5ff" opacity=".65"/>`;
  }
  for (let i = 0; i < 107; i++) {
    let x = 440 + i * 6,
      h =
        (6 +
          65 *
            Math.pow(Math.sin(i * 0.09), 4) *
            (0.5 + 0.5 * Math.sin(i * 0.79) ** 2) +
          10 * Math.sin(i) ** 2) *
        Math.sin((Math.PI * i) / 107);
    bars += `<rect x="${x}" y="${58 - h / 2}" width="3.4" height="${h}" rx="1.7" fill="#a0dcff" opacity="${0.55 * Math.sin((i / 107) * Math.PI)}"/>`;
  }
  for (let i = 0; i < 11; i++)
    lines += `<path d="M260 ${97 + i * 3} C490 ${-41 + i * 5} 580 ${164 - i * 5} 740 ${71 + i} S1010 ${4 + i * 9} 1260 ${97 + i * 5}" fill="none" stroke="#8acbff" opacity=".16"/>`;
  return `<svg class="art" viewBox="0 0 1240 116" preserveAspectRatio="none">${lines + stars + bars}</svg>`;
}
function render() {
  get("hero").innerHTML =
    artwork() +
    `<div class="heroicon">${icon("Headphones", 32)}</div><div><h1>BGM 관리</h1><p>기본 재생 · ${esc(cat(db.settings.main).name)} · ${queue().length}곡</p></div>${btn("new", "Plus", "음원 등록", "right add")}`;
  $("nav").innerHTML = [
    ["LibraryBig", "음원 관리"],
    ["FolderClosed", "카테고리"],
    ["Tags", "태그 관리"],
    ["SlidersHorizontal", "재생 설정"],
  ]
    .map(([n, t], i) => btn("tab:" + i, n, t, i === tab ? "active" : ""))
    .join("");
  const oldTop = get("songlist")?.scrollTop || 0;
  get("content").classList.toggle("libraryView", tab === 0);
  get("content").innerHTML = [library, groups, tagsPage, settings][tab]();
  if (tab === 0) {
    rows();
    get("songlist").scrollTop = oldTop;
  } else get("content").scrollTop = 0;
}
function library() {
  const total = db.tracks.length,
    pub = db.tracks.filter(available).length;
  return `<section class="card"><div class="top">
 <div class="row"><div class="total"><h2>음원 목록</h2><span class="count"><b>${total}</b> / 20곡</span><div class="meter pc"><i style="width:${total * 5}%"></i></div></div><div class="stats"><span class="pub">공개 <b>${pub}</b></span><span>비공개 <b>${total - pub}</b></span><span class="vline"></span>${btn("reload", "RotateCcw", "", "ghost", "새로고침")}</div></div>
 ${unfinished.length ? `<div class="inline">처리 중 · ${unfinished.map((t) => (t.canDelete ? btn("retry:" + t.id, "Trash2", esc(t.title) + " 정리") : esc(t.title))).join(" ")}</div>` : ""}
 <div class="tools"><div class="chips">${btn("cat:", "", `전체 <span>${total}</span>`, !category ? "primary" : "")}${db.cats.map((c) => btn("cat:" + c.id, "", (c.id === db.settings.main ? '<b class="s">' + icon("Star", 14) + "</b>" : "") + esc(c.name) + " <span>" + inside(c.id).length + "</span>", category === c.id ? "primary" : "")).join("")}</div>
 <div class="search searchbox right">${icon("Search", 18)}${input("q", search, 'type="search" placeholder="곡 제목, 태그, 클래스 검색" aria-label="곡 제목, 태그 검색"')}</div>
 ${btn("filters", "ListFilter", '<span class="pc">태그 필터</span>' + (filter.length || classFilter.length || status ? " " + (filter.length + classFilter.length + Number(!!status)) : ""), "tagBtn " + (filter.length || classFilter.length || status ? "on" : ""), "태그 및 상태 필터")}
 </div><div class="sortBar">${select(
   "sort",
   [
     ["order", "목록순"],
     ["recent", "최신순"],
     ["name", "가나다순"],
     ["plays", "재생순"],
     ["likes", "좋아요순"],
   ],
   sort,
   "정렬",
 )}
 </div>${filter.length || classFilter.length || status ? `<div class="inline activeFilters">${classFilter.map((v) => btn("jobFilter:" + jobs.indexOf(v), "", v + icon("X", 13), "classChip")).join("")}${filter.map((t) => btn("off:" + tagIndex(t), "", esc(t) + icon("X", 13), "on pill")).join("")}${status ? btn("stateoff", "", esc(stateNames[status]) + icon("X", 13), "on pill") : ""}${btn("clear", "RotateCcw", "초기화", "ghost")}</div>` : ""}</div><div id="rows"></div></section>`;
}
const stateNames = {
  public: "공개",
  hidden: "비공개",
  base: "기본 재생",
  skip: "기본 재생 제외",
  noLyrics: "가사 없음",
  noInst: "반주 없음",
};
function filtered() {
  const q = search.trim().toLowerCase().replace(/^#/, "");
  return db.tracks
    .filter(
      (t) =>
        (!category || category === t.cat) &&
        (!status ||
          {
            public: available(t),
            hidden: !available(t),
            base: queue().includes(t),
            skip: t.skip,
            noLyrics: !t.lyrics,
            noInst: !t.inst,
          }[status]) &&
        filter.every((f) => t.tags.includes(f)) &&
        (!classFilter.length ||
          classFilter.some((v) => t.classes.includes(v))) &&
        (!q || [t.title, ...t.classes, ...t.tags].some((v) => matches(v, q))),
    )
    .sort(
      (a, b) =>
        ({
          order: priorityFirst(a, b),
          recent: recentFirst(a, b),
          name: a.title.localeCompare(b.title, "ko"),
          plays: b.plays - a.plays,
          likes: b.likes - a.likes,
        })[sort],
    );
}
function rows() {
  const prev = get("songlist")?.scrollTop || 0;
  const ts = filtered(),
    sel = selection.size,
    all = ts.length && ts.every((t) => selection.has(t.id));
  const check = `<input type="checkbox" id="all" aria-label="검색 결과 전체 선택" ${all ? "checked" : ""} ${ts.length ? "" : "disabled"}>`;
  get("rows").innerHTML =
    `<div class="mob row" style="padding:0 14px 10px"><label class="small flex">${check.replace('id="all"', 'id="allm"')} 전체 선택</label><span class="small">${ts.length}곡</span></div>
 ${sel ? `<div class="batch"><b>${sel}곡 선택</b>${btn("move", "FolderInput", "이동") + btn("multitag", "Tags", "태그") + btn("multijob", "ShieldCheck", "클래스") + btn("multipub", "Eye", "공개 설정") + btn("unselect", "X", "", "ghost right", "선택 해제")}</div>` : ""}
 <div class="grid thead">${check}<span>곡 정보 · ${ts.length}곡</span><span>카테고리</span><span>스타일 · 클래스</span><span>공개 설정</span><span style="text-align:center">관리</span></div>
 <div id="songlist" tabindex="0" role="region" aria-label="음원 목록 스크롤">${ts.map(song).join("") || `<div class="empty">${icon("Search", 30)}<p>조건에 맞는 곡이 없습니다.</p>${btn("clear", "RotateCcw", "전체 목록 보기")}</div>`}
 <div class="listfoot"><span>총 <b class="blue">${ts.length}</b>곡</span><span class="muted">${icon("Star", 14)} 기본 재생 카테고리</span></div></div>`;
  get("songlist").scrollTop = prev;
  get("all").indeterminate = get("allm").indeterminate = !!sel && !all;
}
function song(t) {
  let c = cat(t.cat),
    i = t.id;
  const tags = t.tags
    .slice(0, 3)
    .map((v, n) =>
      btn(
        "tag:" + tagIndex(v),
        "",
        "#" + esc(v),
        "pill " +
          (n === 2 ? "tagmore " : "") +
          (filter.includes(v) ? "on" : ""),
        "#" + v + " 필터",
      ),
    )
    .join("");
  return `<div class="grid song ${selection.has(i) ? "selected" : ""}">
 <input type="checkbox" aria-label="${esc(t.title)} 선택" data-id="${i}" ${selection.has(i) ? "checked" : ""}>
 <div class="songmain">${showCover(t)}<div class="grow"><div class="name" title="${esc(t.title)}">${esc(t.title)}</div>
 <div class="meta"><span title="재생 수">${icon("Play", 13)}${t.plays}</span><span title="좋아요">${icon("Heart", 13)}${t.likes}</span><i></i>${t.lyrics ? "<span>" + icon("FileText", 13) + "가사</span>" : ""}${t.inst ? "<span>" + icon("Mic2", 13) + "반주</span>" : ""}${t.skip ? "<span>기본 제외</span>" : ""}</div></div></div>
 <div class="pc">${pill(c)}</div><div class="tagset"><div class="tagrow genre"><span class="mob">${pill(c)}</span>${tags || "<small>태그 없음</small>"}${t.tags.length > 3 ? btn("edit:" + i, "", "+" + (t.tags.length - 3), "pill plus pc", "전체 태그 편집") : ""}${t.tags.length > 2 ? btn("edit:" + i, "", "+" + (t.tags.length - 2), "pill plus mob", "전체 태그 편집") : ""}</div>${classChips(t)}</div>
 ${c.public ? sw("pub:" + i, t.public, "공개", "비공개", t.title + " 공개 설정") : '<span class="small">분류 비공개</span>'}
 <div class="actions">${btn("play:" + i, "Play", "", "listen", t.title + " 미리듣기") + btn("edit:" + i, "Pencil", '<span class="mob">수정</span>', "edit icon", "곡 정보 수정 · " + t.title) + btn("more:" + i, "Ellipsis", "", "ghost", "더보기 · " + t.title)}</div></div>`;
}

function groups() {
  return `<div class="sections"><section class="card pad"><div class="row"><h2>카테고리 <span class="count">${db.cats.length}개</span></h2>${btn("group:", "FolderPlus", "카테고리 추가", "primary")}</div><div class="hint">곡마다 한 곳에 배정합니다. 화살표로 표시 순서를 바꿀 수 있습니다.</div>
 ${db.cats.map((c, n) => `<div class="block row"><div class="grow"><div class="inline"><strong style="overflow-wrap:anywhere">${esc(c.name)}</strong>${c.id === db.settings.main ? '<span class="badge">' + icon("Star", 13) + "기본</span>" : ""}</div><div class="hint">${inside(c.id).length}곡 · ${c.public ? "공개" : "비공개"}</div></div><div class="actions">${n ? btn("up:" + c.id, "ArrowUp", "", "ghost", "위로 이동") : ""}${n < db.cats.length - 1 ? btn("down:" + c.id, "ArrowDown", "", "ghost", "아래로 이동") : ""}${btn("cat:" + c.id, "ListMusic", "", "ghost", "이 분류의 곡 보기") + btn("group:" + c.id, "Pencil", "", "", "카테고리 수정") + btn("delcat:" + c.id, "Trash2", "", "ghost danger", "카테고리 삭제")}</div></div>`).join("")}</section>
 <section class="card pad stack"><div class="previewhead"><div class="flex">${icon("Star", 21)}<h2>${esc(cat(db.settings.main).name)}</h2></div><p class="hint">기본 재생 대상 ${queue().length}곡</p></div><h3>공개와 기본 재생의 차이</h3><p class="muted">공개 카테고리의 공개 곡만 전체 목록에 표시됩니다. 기본 재생은 그중 지정한 한 카테고리에서만 시작합니다.</p><p class="soft">카테고리를 비공개로 바꿔도 곡별 공개 설정은 유지됩니다. 카테고리를 삭제할 때는 소속 곡을 먼저 다른 분류로 옮깁니다.</p>${btn("tab:3", "SlidersHorizontal", "기본 재생 설정")}</section></div>`;
}

function tagsPage() {
  const count = db.tags.length;
  return `<section class="card pad stack"><div class="row tags-title"><h2>태그 사전 <span class="count">음악·주제 ${count}개 · 클래스 ${jobs.length}개</span></h2>${btn("tagEdit:", "Plus", "태그 추가", "primary")}</div>
 <div class="search">${icon("Search") + input("tagSearch", tagSearch, 'type="search" placeholder="태그 또는 클래스 검색 · 록, R&B, 치유성" aria-label="태그 검색"')}</div>
 ${tabsFor("dict", ["전체", classLabel, ...types], dictType)}
 <p class="hint">곡마다 음악·주제 태그를 최대 10개까지 저장할 수 있습니다. 클래스는 따로 선택합니다.</p><div id="taggrid">${allTags()}</div></section>`;
}
function allTags() {
  const q = tagSearch.trim();
  return (
    [classLabel, ...types]
      .filter((g) => dictType === "전체" || g === dictType)
      .map((g) => {
        const isJob = g === classLabel;
        const ts = (
          isJob ? jobs : db.tags.filter((t) => tagKind(t) === g)
        ).filter((t) => matches(t, q));
        if (!ts.length) return "";
        return `<div class="tagSection"><div class="flex"><h3>${isJob ? "아이온2 클래스" : g}</h3><small>${ts.length}개</small>${isJob ? '<small class="right">선택하면 해당 곡 보기</small>' : ""}</div>
 <div class="taggrid">${ts.map((t) => btn(isJob ? "jobSongs:" + jobs.indexOf(t) : "tagEdit:" + tagIndex(t), isJob ? "ShieldCheck" : "Tag", `<span>#${esc(t)}</span><small class="right">${isJob ? classCount(t) : tagCount(t)}곡</small>${icon("ChevronRight", 15)}`, isJob ? "jobCard" : "")).join("")}</div></div>`;
      })
      .join("") || '<p class="hint">검색 결과가 없습니다.</p>'
  );
}
function settings() {
  draft = { ...db.settings };
  return `<div class="sections"><section class="card pad">
 <div class="row"><h2>기본 재생 정책</h2><span class="badge">웹 플레이어</span></div>
 <p class="hint">첫 방문 시 재생할 수 있는 곡의 범위를 정합니다.</p>
 <p class="soft">저장한 설정은 웹 플레이어를 새로 열 때 적용됩니다. 마지막 선택 기억을 켜면 방문자가 선택한 카테고리와 필터가 우선합니다.</p>
 <div class="block">${field(
   "기본 재생 카테고리",
   select(
     "main",
     db.cats.filter((c) => c.public).map((c) => [c.id, c.name]),
     draft.main,
     "기본 재생 카테고리",
   ),
 )}</div>
 <div id="policies">${policies()}</div><div class="spacer"></div>
 <div class="soft">변경한 설정은 저장 후 적용됩니다.</div>
 <div class="spacer"></div><div class="row">${btn("undoSettings", "RotateCcw", "변경 취소", "ghost") + btn("saveSettings", "Save", "설정 저장", "primary")}</div></section>
 <section class="card pad" id="queue">${preview()}</section></div>`;
}
function policies() {
  return [
    [
      "choose",
      "카테고리 선택 허용",
      "방문자가 다른 공개 카테고리로 전환할 수 있습니다.",
    ],
    [
      "all",
      "전체 곡 재생 허용",
      "공개된 모든 분류의 곡을 한 목록으로 재생할 수 있습니다.",
    ],
    [
      "remember",
      "마지막 선택 기억",
      "재방문하면 기기에 저장된 선택을 먼저 사용합니다.",
    ],
    ["shuffle", "기본 셔플", "현재 재생 범위 안에서 순서를 섞습니다."],
  ]
    .map(
      ([k, l, h]) =>
        `<div class="row block"><div class="grow"><strong>${l}</strong><p class="hint">${h}</p></div>${sw("setting:" + k, draft[k], "켜짐", "꺼짐", l)}</div>`,
    )
    .join("");
}
function preview() {
  const q = queue(draft);
  return `<div class="previewhead"><p class="small">첫 방문 기준 · 재생 대상 미리보기</p><div class="row"><h2>${esc(cat(draft.main).name)} · ${q.length}곡</h2>${icon(draft.shuffle ? "Shuffle" : "ListMusic", 21)}</div></div>
 <div class="queue">${q.map((t) => `<div class="flex block">${showCover(t)}<div class="grow"><div class="name">${esc(t.title)}</div><small>${esc(t.tags.slice(0, 3).join(" · "))}</small></div></div>`).join("") || '<div class="soft">재생할 곡이 없습니다. 공개 곡을 추가하거나 다른 분류를 선택해 주세요.</div>'}</div><div class="hint">${draft.all ? "전체 재생 가능 · " + db.tracks.filter(available).length + "곡" : "전체 재생 꺼짐"} · ${draft.choose ? "선택 가능 분류 " + db.cats.filter((c) => c.public).length + "개" : "분류 선택 꺼짐"}</div>`;
}
function sheet(title, html, save, callback, slim = false, extra = "") {
  saveHandler = callback;
  modal.className = slim ? "slim" : "";
  modal.innerHTML = `<form id="form"><div class="sheetheader"><h2 id="mt">${esc(title)}</h2>${btn("close", "X", "", "ghost", "닫기")}</div><div class="sheetbody">${html}<div class="err" role="alert" id="error"></div></div>${save ? `<div class="sheetfoot">${extra}<div class="right flex">${btn("close", "", "취소")}<button class="${save.includes("삭제") ? "delete" : "primary"}" type="submit">${esc(save)}</button></div></div>` : ""}</form>`;
  if (!modal.open) modal.showModal();
  get("form").onsubmit = async (e) => {
    e.preventDefault();
    if (!saveHandler) return;
    const el = e.currentTarget.querySelector("button[type=submit]");
    try {
      el.disabled = true;
      await saveHandler();
    } catch (err) {
      error(err.message);
    } finally {
      el.disabled = false;
    }
  };
}
function error(msg) {
  get("error").textContent = msg;
  get("error").scrollIntoView({ block: "nearest" });
  return false;
}
function confirmBox(title, msg, run, save = "확인") {
  sheet(title, "<p>" + esc(msg) + "</p>", save, run, true);
}
function group(i) {
  const c = cat(i);
  sheet(
    c ? "카테고리 수정" : "카테고리 추가",
    `<div class="stack">${field("카테고리 이름", input("cname", c?.name || "", 'maxlength="20" required placeholder="예: OST"'))}<label class="flex"><input type="checkbox" id="cpub" ${c && !c.public ? "" : "checked"}>카테고리 공개</label><label class="flex"><input type="checkbox" id="cmain" ${i === db.settings.main ? "checked disabled" : ""}>기본 재생 카테고리로 지정</label><div class="hint">기본 분류는 공개 상태여야 합니다. 곡이 없으면 기본 재생은 대기 상태가 됩니다.</div></div>`,
    "저장",
    () => {
      let name = get("cname").value.trim(),
        pub = get("cpub").checked,
        main = get("cmain").checked;
      if (
        !name ||
        db.cats.some((x) => x.id !== i && norm(x.name) === norm(name))
      )
        return error("다른 카테고리 이름을 입력해 주세요.");
      if (main && !pub)
        return error("기본 카테고리는 비공개로 바꿀 수 없습니다.");
      const row = c || { id: id() };
      Object.assign(row, { name, public: pub });
      if (!c) db.cats.push(row);
      if (main) db.settings.main = row.id;
      commit("카테고리를 저장했습니다.");
    },
    true,
  );
}
function delcat(i) {
  const c = cat(i),
    n = inside(i).length;
  if (i === db.settings.main)
    return say("재생 설정에서 기본 카테고리를 먼저 변경해 주세요.");
  sheet(
    "카테고리 삭제",
    `<div class="stack"><p>‘${esc(c.name)}’ 분류를 삭제할까요?</p>${
      n
        ? field(
            n + "곡을 이동할 카테고리",
            select(
              "target",
              categories().filter(([x]) => x !== i),
              "",
              "이동 대상",
            ),
          ) +
          '<p class="soft">음원과 가사, 태그는 유지됩니다. 이동한 곡에는 대상 분류의 공개 설정이 적용됩니다.</p>'
        : ""
    }</div>`,
    n ? "이동 후 삭제" : "삭제",
    () => {
      inside(i).forEach((t) => (t.cat = get("target").value));
      db.cats = db.cats.filter((t) => t.id !== i);
      commit("카테고리를 삭제했습니다.");
    },
    true,
  );
}
const norm = (t) =>
  t.trim().normalize("NFKC").toLowerCase().replace(/\s+/g, " ");
const clean = (t) => t.trim().replace(/^#+/, "").trim().replace(/\s+/g, " ");
function tagEdit(i) {
  let t = i === "" ? "" : db.tags[i];
  sheet(
    t ? "태그 관리" : "태그 추가",
    `<div class="stack">${field("태그 이름", input("tagName", t, 'required maxlength="24" placeholder="장르 또는 스타일"'))}${field(
      "태그 유형",
      select(
        "tagKind",
        types.map((k) => [k, k]),
        t ? tagKind(t) : types.includes(dictType) ? dictType : "기타",
        "태그 유형",
      ),
    )}${t ? '<p class="soft">이 태그를 쓰는 ' + tagCount(t) + '곡에 함께 반영됩니다.</p><div class="row">' + btn("tagSongs:" + i, "ListMusic", "사용 곡 보기") + btn("merge:" + i, "Replace", "다른 태그로 통합") + "</div>" : ""}</div>`,
    "저장",
    () => {
      const next = clean(get("tagName").value);
      if (
        !keyOf(next) ||
        /[,#]/.test(next) ||
        jobs.some((v) => eqTag(v, next)) ||
        db.tags.some((v) => v !== t && eqTag(v, next))
      )
        return error(
          "중복되거나 잘못된 이름입니다. 다른 이름을 입력해 주세요.",
        );
      if (t) delete db.kinds[":" + t];
      db.kinds[":" + next] = get("tagKind").value;
      dictType = "전체";
      if (t) {
        db.tags[i] = next;
        db.tracks.forEach(
          (x) => (x.tags = x.tags.map((v) => (v === t ? next : v))),
        );
      } else db.tags.push(next);
      tagSearch = "";
      commit("태그를 저장했습니다.");
    },
    true,
    t ? btn("delTag:" + i, "Trash2", "삭제", "danger ghost") : "",
  );
}
function replaceTag(i, next) {
  const old = db.tags[i];
  delete db.kinds[":" + old];
  db.tracks.forEach(
    (t) =>
      (t.tags = [
        ...new Set(t.tags.map((v) => (v === old ? next : v)).filter(Boolean)),
      ]),
  );
  db.tags.splice(i, 1);
  commit(next ? "태그를 통합했습니다." : "태그를 삭제했습니다.");
}
function tagEditor() {
  pickType = "장르";
  return `<div class="stack"><div class="row"><b>음악 · 주제 태그</b><small id="num"></small></div><div class="tagbox"><span id="selectedTags" class="inline"></span>${input("tagInput", "", 'maxlength="100" placeholder="검색 또는 입력 후 Enter" list="hints" autocomplete="off" aria-label="태그 입력"')}<datalist id="hints">${db.tags.map((t) => `<option value="${esc(t)}">`).join("")}</datalist>${btn("addTag", "Plus", "", "subtle", "태그 입력 완료")}</div><div id="tagError" class="dangertext small" role="alert"></div><div id="musicTabs"></div><div class="inline picks" id="suggestions"></div></div>`;
}
function tagRender() {
  get("num").textContent = draft.tags.length + " / 10";
  get("selectedTags").innerHTML = draft.tags
    .map((t, i) =>
      btn("remove:" + i, "", "#" + esc(t) + icon("X", 13), "on", t + " 제외"),
    )
    .join("");
  const q = norm(clean(get("tagInput").value));

  get("musicTabs").innerHTML = tabsFor("pickType", types, pickType);
  const results = db.tags.filter((t) =>
    q ? matches(t, q) : tagKind(t) === pickType,
  );
  get("suggestions").innerHTML =
    results
      .map((t) =>
        btn(
          "suggest:" + tagIndex(t),
          "",
          "#" + esc(t),
          "pill " + (draft.tags.includes(t) ? "on" : ""),
        ),
      )
      .join("") ||
    "<small>일치하는 태그가 없습니다. 새 태그는 입력 후 Enter로 추가하세요.</small>";
}
function addTag(text) {
  const arr = [...draft.tags];
  for (const item of text.split(/[,，\n]/)) {
    let t = clean(item);
    if (!t) continue;
    if (jobs.some((v) => eqTag(v, t))) {
      get("tagError").textContent =
        "클래스는 별도 클래스 선택란에서 지정해 주세요.";
      return false;
    }
    if (!keyOf(t) || t.includes("#") || t.length > 24) {
      get("tagError").textContent =
        "태그는 #을 빼고 24자 이내로 입력해 주세요.";
      return false;
    }
    if (arr.some((v) => eqTag(v, t))) continue;
    if (arr.length >= 10) {
      get("tagError").textContent =
        "태그는 한 곡에 10개까지 저장할 수 있습니다.";
      return false;
    }
    arr.push(db.tags.find((v) => eqTag(v, t)) || t);
  }
  draft.tags = arr;
  get("tagInput").value = "";
  get("tagError").textContent = "";
  tagRender();
  return true;
}
function saveTags(tags) {
  for (let t of tags) if (!db.tags.includes(t)) db.tags.push(t);
}

function edit(i, focus = "") {
  const t = track(i);
  if (!t && db.tracks.length + unfinished.length >= 20)
    return say("등록 한도 20곡에 도달했습니다.");
  draft = t
    ? { ...t, tags: [...t.tags], classes: [...t.classes] }
    : {
        classes: [],
        id: id(),
        created: new Date().toISOString(),
        title: "",
        cat: category || db.settings.main,
        tags: [],
        public: true,
        skip: false,
        video: "",
        order: Math.min(
          9999,
          Math.max(0, ...db.tracks.map((x) => x.order)) + 1,
        ),
        audio: "",
        inst: "",
        image: "",
        likes: 0,
        plays: 0,
        lyrics: "",
      };
  pending = {};
  sheet(
    t ? "곡 정보 수정" : "음원 등록",
    `<div class="upload"><div id="coverBox">${showCover(draft)}</div><div class="grow stack">${field("곡 제목", input("name", draft.title, 'maxlength="100" required placeholder="곡 제목을 입력하세요"'))}<div class="flex">${btn("pickCover", "Image", t ? "커버 변경" : "커버 추가", "subtle") + btn("removeCover", "X", "선택 취소", "ghost")}<input type="file" id="picture" hidden accept="image/jpeg,image/png,image/webp"></div></div></div>
 <div class="two stackphone filePair">${["audio", "inst"].map((k, j) => field((k === "inst" ? "반주 파일 (선택)" : t ? "원곡 교체 (선택)" : "원곡 파일") + `<small class="clip" id="${k}label">${esc(t && k === "audio" ? "등록된 원곡" : draft[k] || "미등록")}</small>`, `<input type="file" id="${k}file" accept=".mp3,.ogg,.m4a" ${!j && !t ? "required" : ""}>`)).join("")}</div>
 <p class="small">MP3 · M4A · OGG · 파일당 최대 10 MiB</p>
 <div class="two songCategory">${field("카테고리", select("category", categories(), draft.cat, "카테고리")) + field("우선순위 (큰 수 먼저)", input("order", draft.order, 'type="number" min="0" max="9999" required'))}</div>
 <div id="jobBox" class="jobBox">${jobBox()}</div>
 ${tagEditor()}
 <div class="row wrapline"><label class="flex"><input type="checkbox" id="public" ${draft.public ? "checked" : ""}>곡 공개</label><label class="flex"><input type="checkbox" id="skip" ${draft.skip ? "checked" : ""}>기본 재생에서 제외</label></div>
 <div class="hint" id="visibility"></div>
 <div class="stack divider" style="padding-top:16px">${field("YouTube 주소 (선택)", input("video", draft.video, 'type="url" placeholder="https://youtu.be/…"'))}
 <label class="field">가사 · 싱크 편집<small>색상과 파트는 곡 메뉴의 가사 편집에서 설정하세요.</small><textarea class="lyr" id="lyrics" placeholder="[00:12.00] 첫 번째 가사">${esc(draft.lyrics)}</textarea></label></div>`,
    t ? "변경 저장" : "음원 등록",
    async () => {
      if (!addTag(get("tagInput").value)) return get("tagInput").focus();
      let name = get("name").value.trim();
      if (!name) return error("곡 제목을 입력해 주세요.");
      if (pending.image) await pending.image;
      if (pending.invalid) return error("파일을 다시 확인해 주세요.");
      Object.assign(draft, {
        title: name,
        order: +get("order").value,
        cat: get("category").value,
        video: get("video").value.trim(),
        lyrics: get("lyrics").value.trim(),
        public: get("public").checked,
        skip: get("skip").checked,
      });
      if (
        draft.video &&
        !/^https?:\/\/(www\.|m\.|music\.)?(youtube\.com|youtu\.be)\//i.test(
          draft.video,
        )
      )
        return error("YouTube 영상 주소를 입력해 주세요.");
      if (!draft.audio) return error("원곡을 선택해 주세요.");
      const files = {
        audio: pending.audio,
        inst: pending.inst,
        picture: get("picture").files[0],
      };
      await commit(
        t ? "곡 정보를 저장했습니다." : "음원을 등록했습니다.",
        async () => {
          await api.update(draft, files, !t, t, +get("order").value !== +get("order").defaultValue);
          saveTags(draft.tags);
          if (t) Object.assign(t, draft);
          else db.tracks.push(draft);
          tab = 0;
          resetFilter();
          if (!t) sort = "order";
        },
      );
    },
  );
  tagRender();
  visibility();
  if (focus)
    setTimeout(() => {
      get(focus)?.scrollIntoView({ block: "center" });
      get(focus)?.focus({ preventScroll: true });
      if (focus === "picture") get("coverBox")?.scrollIntoView();
    }, 80);
}
function visibility() {
  get("visibility").textContent =
    !get("public").checked || !cat(get("category").value).public
      ? "방문자 목록에서 숨겨집니다."
      : get("category").value === db.settings.main && !get("skip").checked
        ? "첫 방문 기본 재생과 전체 목록에 포함됩니다."
        : "전체 목록에 공개되며 기본 재생에서는 제외됩니다.";
}
function readCover(file) {
  const editing = draft,
    st = pending;
  if (
    file.size > 10485760 ||
    !["image/jpeg", "image/png", "image/webp"].includes(file.type)
  ) {
    error("10 MiB 이하의 JPG, PNG, WebP를 선택해 주세요.");
    return;
  }
  const url = URL.createObjectURL(file),
    image = new Image();
  image.src = url;
  st.removed = false;
  st.image = image
    .decode()
    .then(() => {
      if (st.removed) return;
      const c = document.createElement("canvas"),
        s = Math.min(image.width, image.height);
      c.width = c.height = 360;
      c.getContext("2d").drawImage(
        image,
        (image.width - s) / 2,
        (image.height - s) / 2,
        s,
        s,
        0,
        0,
        360,
        360,
      );
      editing.image = c.toDataURL("image/webp", 0.8);
      if (get("coverBox") && editing === draft)
        get("coverBox").innerHTML = showCover(editing);
    })
    .catch(() => {
      if (get("error")) error("이미지 파일을 읽지 못했습니다.");
    })
    .finally(() => URL.revokeObjectURL(url));
}
function actions(i) {
  const t = track(i);
  sheet(
    t.title,
    `<div class="stack">${[
      ["play", "CirclePlay", "미리듣기"],
      ["edit", "Pencil", "곡 정보 수정"],
      ["lyrics", "FileText", t.lyrics ? "가사 수정" : "가사 등록"],
      ["picture", "Image", "커버 이미지"],
      ["instfile", "Mic2", t.inst ? "반주 교체" : "반주 추가"],
      [
        "exclude",
        "ListMusic",
        t.skip ? "기본 재생 제외 해제" : "기본 재생에서 제외",
      ],
      ["del", "Trash2", "곡 삭제"],
    ]
      .map(([a, n, l]) =>
        btn(a + ":" + i, n, l, "choice " + (a === "del" ? "danger" : "")),
      )
      .join("")}</div>`,
    "",
    null,
    true,
  );
}
function listen(i) {
  const t = track(i);
  sheet(
    "미리듣기",
    `<div class="stack"><div class="flex">${showCover(t)}<div class="grow"><h3>${esc(t.title)}</h3>${pill(cat(t.cat))}</div></div><div id="player"></div>
 <p class="small">미리듣기는 재생 수에 포함되지 않습니다.</p></div>`,
    "",
    null,
    true,
  );
  audio.controls = true;
  audio.className = "previewaudio";
  audio.src = base + "/storage/v1/object/public/kinojo-home-bgm/" + t.audio;
  get("player").append(audio);
  audio.play().catch(() => {});
}
modal.addEventListener("close", () => {
  audio.pause();
  audio.removeAttribute("src");
  audio.load();
  modal.innerHTML = "";
});
function filters() {
  pendingClasses = classFilter.slice();
  filterDraft = filter.slice();
  filterType = "장르";
  sheet(
    "태그 및 상태 필터",
    `<div class="stack">${field("곡 상태", select("state", [["", "모든 상태"], ...Object.entries(stateNames)], status, "곡 상태"))}
 <div id="filtertags" class="stack"></div></div>`,
    "필터 적용",
    () => {
      classFilter = pendingClasses.slice();
      filter = filterDraft.slice();
      status = get("state").value;
      selection.clear();
      modal.close();
      render();
    },
    false,
    btn("clearFilters", "RotateCcw", "초기화", "ghost"),
  );
  drawFilters();
}
function drawFilters() {
  const list = db.tags.filter((t) => tagKind(t) === filterType);
  get("filtertags").innerHTML =
    `<div class="jobBox"><b>아이온2 클래스</b><p class="hint">선택한 클래스 중 하나라도 포함된 곡</p>${jobButtons("jobQuery", pendingClasses)}</div>
 <div><b>음악 · 주제 태그</b><p class="hint">선택한 태그를 모두 포함한 곡</p></div>
 ${filterDraft.length ? '<div class="inline">' + filterDraft.map((t) => btn("f:" + tagIndex(t), "", esc(t) + icon("X", 13), "pill on")).join("") + "</div>" : ""}
 ${tabsFor("filterType", types, filterType)}
 <div class="inline picks">${list.map((t) => btn("f:" + tagIndex(t), "", "#" + esc(t), "pill " + (filterDraft.includes(t) ? "on" : ""))).join("") || "<small>등록된 태그가 없습니다.</small>"}</div>`;
}
const selected = () => db.tracks.filter((t) => selection.has(t.id));
function bulk(k) {
  const n = selection.size;
  if (k === "multijob") {
    pendingClasses = [];
    sheet(
      n + "곡 클래스 일괄 변경",
      `<div class="stack">${field(
        "변경 방식",
        select(
          "jobMethod",
          [
            ["add", "추가"],
            ["remove", "선택 클래스 해제"],
            ["replace", "기존 클래스 전체 교체"],
          ],
          "add",
          "변경 방식",
        ),
      )}<div id="bulkset">${jobButtons("jobBulk", pendingClasses)}</div><p class="hint">음악 및 주제 태그와 카테고리는 그대로 유지됩니다.</p></div>`,
      "적용",
      () => {
        if (!pendingClasses.length)
          return error("클래스를 하나 이상 선택해 주세요.");
        const method = get("jobMethod").value;
        for (const t of selected())
          t.classes =
            method === "add"
              ? [...new Set([...t.classes, ...pendingClasses])]
              : method === "remove"
                ? t.classes.filter((v) => !pendingClasses.includes(v))
                : [...pendingClasses];
        commit(n + "곡의 클래스를 변경했습니다.");
      },
    );
    return;
  }
  if (k === "multitag") {
    draft = { tags: [] };
    sheet(
      n + "곡 태그 일괄 변경",
      `<div class="stack">${field(
        "변경 방식",
        select(
          "method",
          [
            ["append", "추가"],
            ["subtract", "선택 태그 제거"],
            ["replace", "기존 태그 전체 교체"],
          ],
          "append",
          "변경 방식",
        ),
      )}</div>${tagEditor()}`,
      "적용",
      () => {
        if (!addTag(get("tagInput").value)) return;
        if (!draft.tags.length) return error("태그를 하나 이상 선택해 주세요.");
        let rows = selected().map((t) => [
          t,
          get("method").value === "append"
            ? [...new Set(t.tags.concat(draft.tags))]
            : get("method").value === "replace"
              ? [...draft.tags]
              : t.tags.filter((x) => !draft.tags.includes(x)),
        ]);
        let fail = rows.find((x) => x[1].length > 10);
        if (fail)
          return error(
            "‘" +
              fail[0].title +
              "’의 태그가 10개를 초과합니다. 적용하지 않았습니다.",
          );
        for (let [t, x] of rows) {
          t.tags = x;
          saveTags(x);
        }
        commit(n + "곡의 태그를 변경했습니다.");
      },
    );
    tagRender();
    return;
  }
  const move = k === "move";
  sheet(
    n + "곡 " + (move ? "카테고리 이동" : "공개 설정"),
    `<div class="stack">${field(
      move ? "이동할 카테고리" : "변경할 상태",
      select(
        "target",
        move
          ? categories()
          : [
              ["yes", "공개"],
              ["no", "비공개"],
            ],
        move ? db.settings.main : "yes",
        "일괄 변경",
      ),
    )}<p class="soft">선택한 ${n}곡에 동시에 적용됩니다.</p></div>`,
    "적용",
    () => {
      for (let t of selected())
        if (move) t.cat = get("target").value;
        else t.public = get("target").value === "yes";
      commit(n + "곡을 변경했습니다.");
    },
    true,
  );
}
document.addEventListener("click", (e) => {
  const choice = e.target.closest("[data-choice]");
  if (choice && !locked) return choose(choice.dataset.choice, choice.value);
  const el = e.target.closest("[data-a]");
  if (!el) return;
  if (locked) return;
  let [a, i] = el.dataset.a.split(":"),
    t = db && track(i),
    c = db && cat(i);
  if (get("error")) get("error").textContent = "";
  switch (a) {
    case "reload":
      api.refresh().catch((e) => say(e.message));
      break;
    case "retry":
      confirmBox(
        "미완료 파일 정리",
        "해당 파일을 삭제할까요?",
        () => removeSong(unfinished.find((t) => t.id === i)),
        "정리",
      );
      break;
    case "close":
      modal.close();
      break;
    case "tab":
      dictType = "전체";
      tab = +i;
      resetFilter();
      tagSearch = "";
      render();
      break;
    case "cat":
      tab = 0;
      category = i;
      selection.clear();
      render();
      get("songlist").scrollTop = 0;
      break;
    case "new":
      edit("");
      break;
    case "edit":
      loadEdit(i);
      break;
    case "more":
      actions(i);
      break;
    case "play":
      listen(i);
      break;
    case "lyrics":
      modal.close();
      api.style(i);
      break;
    case "picture":
    case "instfile":
      loadEdit(i, a);
      break;
    case "pickCover":
      get("picture").click();
      break;
    case "removeCover":
      pending.removed = true;
      get("picture").value = "";
      draft.image = track(draft.id)?.image || "";
      get("coverBox").innerHTML = showCover(draft);
      break;
    case "del":
      confirmBox(
        "곡 삭제",
        "‘" + t.title + "’ 곡과 파일을 삭제할까요?",
        () => removeSong(t),
        "삭제",
      );
      break;
    case "pub":
      t.public = !t.public;
      commit(t.public ? "곡을 공개했습니다." : "곡을 비공개로 변경했습니다.");
      break;
    case "exclude":
      t.skip = !t.skip;
      commit("재생 대상을 변경했습니다.");
      break;
    case "unselect":
      selection.clear();
      rows();
      break;
    case "multijob":
    case "move":
    case "multipub":
    case "multitag":
      bulk(a);
      break;
    case "group":
      group(i);
      break;
    case "delcat":
      delcat(i);
      break;
    case "up":
    case "down": {
      let n = db.cats.indexOf(c),
        m = n + (a === "up" ? -1 : 1);
      if (db.cats[m]) {
        [db.cats[n], db.cats[m]] = [db.cats[m], db.cats[n]];
        commit("표시 순서를 변경했습니다.");
      }
      break;
    }
    case "tagEdit":
      tagEdit(i);
      break;
    case "tagSongs":
      modal.close();
      resetFilter();
      tab = 0;
      filter = [db.tags[i]];
      render();
      break;
    case "merge":
      if (db.tags.length < 2) return error("통합할 다른 태그가 없습니다.");
      sheet(
        "태그 통합",
        `<div class="stack">${field(
          "‘#" + esc(db.tags[i]) + "’를 대체할 태그",
          select(
            "target",
            db.tags.filter((v) => v !== db.tags[i]).map((v) => [v, "#" + v]),
            "",
            "대체 태그",
          ),
        )}<div class="soft">${tagCount(db.tags[i])}곡에 적용합니다. 두 태그가 모두 있는 곡은 하나로 정리합니다.</div></div>`,
        "통합",
        () => replaceTag(i, get("target").value),
        true,
      );
      break;
    case "delTag":
      confirmBox(
        "태그 삭제",
        "#" +
          db.tags[i] +
          " 태그를 사전과 " +
          tagCount(db.tags[i]) +
          "곡에서 삭제할까요?",
        () => replaceTag(i, ""),
        "삭제",
      );
      break;
    case "tag":
    case "off": {
      const v = db.tags[i];
      filter = filter.includes(v)
        ? filter.filter((x) => x !== v)
        : [...filter, v];
      selection.clear();
      render();
      break;
    }
    case "filters":
      filters();
      break;
    case "f": {
      let v = db.tags[i];
      filterDraft = filterDraft.includes(v)
        ? filterDraft.filter((x) => x !== v)
        : [...filterDraft, v];
      drawFilters();
      break;
    }
    case "clearFilters":
      pendingClasses = [];
      filterDraft = [];
      choose("state", "");
      drawFilters();
      break;
    case "stateoff":
      status = "";
      selection.clear();
      render();
      break;
    case "clear":
      resetFilter();
      render();
      break;
    case "remove":
      draft.tags.splice(+i, 1);
      get("tagError").textContent = "";
      tagRender();
      break;
    case "addTag":
      addTag(get("tagInput").value);
      get("tagInput").focus();
      break;
    case "suggest":
      if (draft.tags.includes(db.tags[i])) {
        draft.tags = draft.tags.filter((x) => x !== db.tags[i]);
        get("tagError").textContent = "";
        tagRender();
      } else addTag(db.tags[i]);
      break;
    case "dict":
      dictType = i;
      render();
      break;
    case "pickType":
      pickType = i;
      get("tagInput").value = "";
      tagRender();
      break;
    case "job":
      draft.classes = flip(draft.classes, jobs[i]);
      get("jobBox").innerHTML = jobBox();
      break;
    case "lyricJobs":
      draft.classes = [...new Set(draft.classes.concat(lyricsClasses(draft)))];
      get("jobBox").innerHTML = jobBox();
      break;
    case "jobSongs":
      resetFilter();
      tab = 0;
      classFilter = [jobs[i]];
      render();
      break;
    case "jobFilter":
      classFilter = flip(classFilter, jobs[i]);
      selection.clear();
      render();
      break;
    case "jobBulk":
      pendingClasses = flip(pendingClasses, jobs[i]);
      get("bulkset").innerHTML = jobButtons("jobBulk", pendingClasses);
      break;
    case "jobQuery":
      pendingClasses = flip(pendingClasses, jobs[i]);
      drawFilters();
      break;
    case "filterType":
      filterType = i;
      drawFilters();
      break;
    case "setting":
      draft[i] = !draft[i];
      get("policies").innerHTML = policies();
      get("queue").innerHTML = preview();
      break;
    case "undoSettings":
      render();
      break;
    case "saveSettings": {
      const save = () => {
        db.settings = { ...draft };
        commit("재생 설정을 저장했습니다.");
      };
      if (!queue(draft).length)
        confirmBox(
          "기본 재생 대상이 없습니다",
          "첫 방문 시 음악이 재생되지 않습니다. 이 설정을 저장할까요?",
          save,
          "설정 저장",
        );
      else save();
      break;
    }
  }
});
document.addEventListener("input", (e) => {
  let el = e.target;
  if (el.id === "q") {
    search = el.value;
    selection.clear();
    rows();
    get("songlist").scrollTop = 0;
  }
  if (el.id === "lyrics") {
    draft.lyrics = el.value;
    get("jobBox").innerHTML = jobBox();
  }
  if (el.id === "tagSearch") {
    tagSearch = el.value;
    get("taggrid").innerHTML = allTags();
  }
  if (el.id === "tagInput" && !e.isComposing) {
    get("tagError").textContent = "";
    if (/[,，]/.test(el.value)) addTag(el.value);
    else tagRender();
  }
});
document.addEventListener("keydown", (e) => {
  if (
    e.target.id === "tagInput" &&
    !e.isComposing &&
    e.keyCode !== 229 &&
    e.key === "Enter"
  ) {
    e.preventDefault();
    addTag(e.target.value);
  }
});
document.addEventListener("change", (e) => {
  let el = e.target,
    k = el.id;
  if (k === "sort") {
    sort = el.value;
    rows();
  }
  if (k === "all" || k === "allm") {
    selection = new Set(el.checked ? filtered().map((t) => t.id) : []);
    rows();
  }
  if (el.dataset.id) {
    if (el.checked) selection.add(el.dataset.id);
    else selection.delete(el.dataset.id);
    rows();
  }
  if (k === "main") {
    draft.main = el.value;
    get("queue").innerHTML = preview();
  }
  if (["skip", "category", "public"].includes(k)) visibility();
  if (k === "picture" && el.files[0]) readCover(el.files[0]);
  if (["audiofile", "instfile"].includes(k) && el.files[0]) {
    let file = el.files[0],
      slot = k.replace("file", "");
    if (!/\.(mp3|m4a|ogg)$/i.test(file.name) || file.size > 10485760) {
      el.value = "";
      return error("10 MiB 이하의 MP3, M4A, OGG 파일을 선택해 주세요.");
    }
    pending[slot] = file;
    draft[slot] = file.name;
    get(slot + "label").textContent = file.name;
    if (slot === "audio" && !get("name").value)
      get("name").value = file.name.replace(/\.[^.]+$/, "").slice(0, 100);
  }
});

get("screen").addEventListener(
  "wheel",
  (e) => {
    const target = get("songlist") || get("content");
    if (
      e.ctrlKey ||
      e.shiftKey ||
      target.contains(e.target) ||
      e.target.closest("input,select,textarea,.chips,.activeFilters,.batch")
    )
      return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      target.scrollTop += e.deltaY * (e.deltaMode === 1 ? 18 : 1);
      e.preventDefault();
    }
  },
  { passive: false },
);
