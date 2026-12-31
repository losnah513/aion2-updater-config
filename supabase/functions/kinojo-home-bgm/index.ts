const bucket = "kinojo-home-bgm";
const maxAudioBytes = 10 * 1024 * 1024;
const maxLyricsBytes = 24 * 1024;
const maxCoverBytes = 128 * 1024;
const origins = new Set(["https://kinojo.info", "https://www.kinojo.info"]);
const mime = { mp3: "audio/mpeg", m4a: "audio/mp4", ogg: "audio/ogg" } as const;
type Extension = keyof typeof mime;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const errors: Record<string, string> = {
  ADMIN_ACCESS_REQUIRED: "관리자 로그인과 권한을 확인해 주세요.",
  LIKE_IP_UNAVAILABLE: "접속 IP를 확인할 수 없어 좋아요를 저장할 수 없습니다.",
  TRACK_LIMIT: "최대 20곡까지 등록할 수 있습니다. 기존 곡을 먼저 삭제해 주세요.",
  TRACK_UNAVAILABLE: "곡을 찾을 수 없거나 아직 업로드 중입니다. 목록을 다시 불러와 주세요.",
  INVALID_INPUT: "곡 제목, 파일 형식 또는 재생 순서를 확인해 주세요.",
  INVALID_YOUTUBE_URL: "YouTube 영상 주소를 입력해 주세요. 연결을 해제하려면 주소를 비워 주세요.",
  SIZE_LIMIT: "음원 파일당 최대 10 MiB입니다.",
  INVALID_AUDIO: "MP3, M4A 또는 OGG 음원 파일을 선택해 주세요.",
  INST_UNAVAILABLE: "다른 반주 업로드가 진행 중이거나 곡을 찾을 수 없습니다. 잠시 후 목록을 확인해 주세요.",
  INVALID_LYRICS: "24 KiB 이하의 UTF-8 일반 가사 또는 LRC를 입력해 주세요.",
  INVALID_COVER: "커버 이미지를 처리할 수 없습니다. 움직이지 않는 JPG·PNG·WebP 이미지를 다시 선택해 주세요.",
  COVER_UNAVAILABLE: "앨범 커버를 찾을 수 없습니다.",
  R2_FAILED: "R2 저장 또는 검증에 실패했습니다. 파일을 다시 선택해 주세요.",
  AUDIO_BUSY: "다른 변경이 먼저 진행됐습니다. 목록을 새로고침해 주세요.",
  UPLOAD_FAILED: "업로드를 완료하지 못했습니다. 목록을 확인한 뒤 다시 시도해 주세요.",
  DELETE_FAILED: "저장소 정리 대기 중입니다. 자동 재시도 후에도 남으면 목록에서 다시 정리해 주세요.",
  SERVER_ERROR: "BGM 요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.",
};
class BgmError extends Error {
  constructor(readonly code: string, readonly status = 400) { super(code); }
}
function reply(request: Request, data: unknown, status = 200) {
  const origin = request.headers.get("origin") || "";
  const headers = new Headers({
    "content-type": "application/json",
    "cache-control": "no-store",
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "apikey, authorization, content-type, x-client-info, x-kinojo-session, x-bgm-title, x-bgm-extension, x-bgm-device",
    vary: "Origin",
  });
  if (origins.has(origin)) headers.set("access-control-allow-origin", origin);
  return new Response(status === 204 ? null : JSON.stringify(data), { status, headers });
}
async function bytes(request: Request, limit: number): Promise<Uint8Array<ArrayBuffer>> {
  if (Number(request.headers.get("content-length")) > limit) throw new BgmError("SIZE_LIMIT", 413);
  const reader = request.body?.getReader();
  if (!reader) throw new BgmError("INVALID_INPUT");
  let size = 0;
  const parts: Uint8Array[] = [];
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) {
        await reader.cancel();
        throw new BgmError("SIZE_LIMIT", 413);
      }
      parts.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const result = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) { result.set(part, offset); offset += part.length; }
  return result;
}
function matchesAudio(data: Uint8Array, ext: Extension) {
  const at = (offset: number, word: string) =>
    [...word].every((letter, i) => data[offset + i] === letter.charCodeAt(0));
  if (data.length < 16) return false;
  if (ext === "mp3") return at(0, "ID3") || (data[0] === 255 && (data[1] & 224) === 224 && (data[1] & 6) !== 0);
  if (ext === "ogg") return at(0, "OggS") && data[4] === 0;
  return at(4, "ftyp") && ["M4A ", "M4B ", "isom", "mp42", "mp41"].some((brand) => at(8, brand));
}
function title(value: unknown) {
  if (typeof value !== "string" || !value.trim() || [...value.trim()].length > 100 || /[\x00-\x1f\x7f]/.test(value)) {
    throw new BgmError("INVALID_INPUT");
  }
  return value.trim();
}

function youtubeId(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 1024) throw new BgmError("INVALID_YOUTUBE_URL");
  const link = value.trim();
  if (!link) return null;

  const url = URL.parse(link);
  if (!url || !["http:", "https:"].includes(url.protocol) || url.username || url.password || url.port) {
    throw new BgmError("INVALID_YOUTUBE_URL");
  }
  let id: string | null | undefined;
  if (url.hostname === "youtu.be") {
    id = url.pathname.match(/^\/([^/]+)\/?$/)?.[1];
  } else if (["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com"].includes(url.hostname)) {
    id = url.pathname === "/watch" ? url.searchParams.get("v") : url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)\/?$/)?.[1];
  }
  if (!id || !/^[A-Za-z0-9_-]{11}$/.test(id)) throw new BgmError("INVALID_YOUTUBE_URL");
  return id;
}

async function likeIpKey(request: Request, secret: string) {
  // The hosted Cloudflare gateway sets this header. Forwarded-For and client data are never used.
  const address = request.headers.get("cf-connecting-ip")?.trim() || "";
  if (!/^(?:[\da-f:.]+)$/i.test(address) || address.length > 45) return null;
  try {
    let normalized: string;
    if (address.includes(":")) {
      normalized = new URL("http://[" + address + "]/").hostname;
      const mapped = normalized.match(/^\[::ffff:([\da-f]+):([\da-f]+)\]$/);
      if (mapped) {
        const high = parseInt(mapped[1], 16), low = parseInt(mapped[2], 16);
        normalized = [high >>> 8, high & 255, low >>> 8, low & 255].join(".");
      }
    } else {
      if (!/^\d{1,3}(?:\.\d{1,3}){3}$/.test(address)) return null;
      const parts = address.split(".").map(Number);
      if (parts.some(part => part > 255)) return null;
      normalized = parts.join(".");
    }
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey("raw", encoder.encode(secret),
      { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const hash = await crypto.subtle.sign("HMAC", key, encoder.encode("kinojo-bgm-like:v1:" + normalized));
    return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
  } catch {
    return null;
  }
}

function isCover(data: Uint8Array<ArrayBuffer>) {
  if (data.length < 30) return false;
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const code = (offset: number) => view.getUint32(offset);
  if (code(0) !== 0x52494646 || code(8) !== 0x57454250 || view.getUint32(4, true) !== data.length - 8) return false;
  const uint24 = (offset: number) => data[offset] | data[offset + 1] << 8 | data[offset + 2] << 16;
  const allowedSize = (width: number, height: number) => width >= 1 && height >= 1 && width <= 640 && height <= 640;
  let canvasWidth = 0, canvasHeight = 0, width = 0, height = 0;
  for (let offset = 12; offset < data.length;) {
    const start = offset + 8;
    if (start > data.length) return false;
    const kind = code(offset);
    const size = view.getUint32(offset + 4, true);
    const end = start + size;
    const next = end + (size % 2);
    if (next > data.length || (size % 2 && data[end] !== 0)) return false;
    if (kind === 0x56503858) { // VP8X extended canvas header.
      if (offset !== 12 || size !== 10 || (data[start] & 0x02)) return false;
      canvasWidth = uint24(start + 4) + 1;
      canvasHeight = uint24(start + 7) + 1;
      if (!allowedSize(canvasWidth, canvasHeight)) return false;
    } else if (kind === 0x414e494d || kind === 0x414e4d46) { // ANIM or ANMF.
      return false;
    } else if (kind === 0x56503820 || kind === 0x5650384c) { // VP8 or VP8L still frame.
      if (width) return false;
      if (kind === 0x56503820) {
        if (size < 10 || data[start + 3] !== 0x9d || data[start + 4] !== 0x01 || data[start + 5] !== 0x2a) return false;
        width = view.getUint16(start + 6, true) & 0x3fff;
        height = view.getUint16(start + 8, true) & 0x3fff;
      } else {
        if (size < 5 || data[start] !== 0x2f) return false;
        const dimensions = view.getUint32(start + 1, true);
        width = (dimensions & 0x3fff) + 1;
        height = ((dimensions >>> 14) & 0x3fff) + 1;
      }
      if (!allowedSize(width, height)) return false;
    } else if (!canvasWidth) return false;
    offset = next;
  }
  return width > 0 && (!canvasWidth || (canvasWidth === width && canvasHeight === height));
}

// Public GETs only. Never pool a Response stream, session, playback or write.
// Keep no settled result, so realtime refreshes see the current publication.
const publicReads = new Map<string, Promise<unknown>>();
function sharePublic<T>(key: string, read: () => Promise<T>): Promise<T> {
  const existing = publicReads.get(key);
  if (existing) return existing as Promise<T>;
  if (publicReads.size >= 32) return read();
  const result = read().finally(() => {
    if (publicReads.get(key) === result) publicReads.delete(key);
  });
  publicReads.set(key, result);
  return result;
}

// The original seven instrumental copies predate revision-suffixed object keys.
const verifiedAudio = new Map(Object.entries({
  "7497bb2a-23d0-4012-953d-029f4605fa80.inst-1": "e5317fdf-942c-4be7-a339-a70543ea042d",
  "2867cc6c-9c15-419e-b18c-eb21f5655883.inst-1": "1c1ff52a-064d-4556-bdc2-dd4188373456",
  "ae9d05d3-8d68-4e13-9a82-6509e8269c82.inst-1": "51d949ae-347f-413f-993e-b36a611197e9",
  "63e59aad-8fd1-4353-853a-cca51bfa272f.inst-1": "6a5b0a64-cd56-45e5-9e1c-c920f18b76d4",
  "78658e57-95a2-40a7-9e6b-1e3dc5505763.inst-1": "230c7437-3945-4f9b-b41e-d27148491b93",
  "c83f6013-dc06-4407-a952-aca870f97eb3.inst-1": "8ca09e3b-6e24-4e67-a32e-bb6196709120",
  "4f87dd14-ab75-48a4-b295-96853dec1347.inst-1": "b5162c08-244d-40ac-8cd4-52ef3738df38"
}));
const signedAudio = new Map<string, { url: string; until: number }>();
type Song = {
  id: string; extension: string; instSlot?: number; instVersion?: string;
  audioSlot?: number; audioVersion?: string;
};
const env = (name: string) => Deno.env.get(name)?.trim() || "";
function r2Base() {
  const endpoint = env("R2_ENDPOINT").replace(/\/+$/, "");
  if (!/^https:\/\/[a-f0-9]{32}\.r2\.cloudflarestorage\.com$/.test(endpoint)) throw Error("R2 endpoint");
  return endpoint + "/kinojo-music/";
}
async function r2Client(role: "UPLOAD" | "PLAYBACK") {
  const accessKeyId = env("R2_" + role + "_ACCESS_KEY_ID");
  const secretAccessKey = env("R2_" + role + "_SECRET_ACCESS_KEY");
  if (!accessKeyId || !secretAccessKey) throw Error("R2 keys");
  const { AwsClient } = await import("npm:aws4fetch@1.0.20");
  return new AwsClient({ accessKeyId, secretAccessKey, region: "auto", service: "s3", retries: 0 });
}
async function storeAudio(name: string, data: Uint8Array<ArrayBuffer>, type: string) {
  const url = r2Base() + name;
  const writer = await r2Client("UPLOAD");
  const reader = await r2Client("PLAYBACK");
  const digest = async (input: ArrayBuffer | Uint8Array<ArrayBuffer>) =>
    Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", input)), b => b.toString(16).padStart(2, "0")).join("");
  const hash = await digest(data);
  const put = await writer.fetch(url, {
    method: "PUT", body: data, redirect: "error", signal: AbortSignal.timeout(16000),
    headers: { "Content-Type": type, "Cache-Control": "private, max-age=3600",
      "If-None-Match": "*", "x-amz-content-sha256": hash },
    aws: { allHeaders: true },
  });
  if (!put.ok) throw Error("R2 write");
  const read = await reader.fetch(url, { redirect: "error", signal: AbortSignal.timeout(16000) });
  if (read.status !== 200 || read.headers.get("content-type") !== type ||
      Number(read.headers.get("content-length")) !== data.length || await digest(await read.arrayBuffer()) !== hash) {
    throw Error("R2 verification");
  }
}
async function playbackLinks(songs: Song[]) {
  const base = r2Base();
  const client = await r2Client("PLAYBACK");
  // Public playlist only. The client looks up logical slot names. Sign the immutable revision.
  const keys = new Map<string, string>();
  for (const song of songs) {
    if (!uuid.test(song.id) || !Object.hasOwn(mime, song.extension)) continue;
    const original = song.id + "." + song.extension;
    if (song.audioVersion && uuid.test(song.audioVersion) && [1,2].includes(song.audioSlot || 0)) {
      const slot = song.id + ".audio-" + song.audioSlot;
      keys.set(slot, slot + "." + song.audioVersion);
      keys.set(original, slot + "." + song.audioVersion);
    } else keys.set(original, original);
    if (song.instVersion && uuid.test(song.instVersion) && [1,2].includes(song.instSlot || 0)) {
      const inst = song.id + ".inst-" + song.instSlot;
      keys.set(inst, verifiedAudio.get(inst) === song.instVersion ? inst : inst + "." + song.instVersion);
    }
  }
  if (signedAudio.size > 80) signedAudio.clear();
  const now = Date.now();
  const urls: Record<string, string> = {};
  let ttl = 5400;
  await Promise.all([...keys].map(async ([alias, name]) => {
    let link = signedAudio.get(name);
    if (!link || link.until < now + 3600000) {
      const request = await client.sign(base + name + "?X-Amz-Expires=7200", {
        aws: { signQuery: true },
      });
      link = { url: request.url, until: now + 7200000 };
      signedAudio.set(name, link);
    }
    ttl = Math.min(ttl, Math.floor((link.until - now) / 1000) - 900);
    urls[alias] = link.url;
  }));
  return { urls, ttl };
}

// R2 keeps immutable revisions. Only paths owned by this UUID are deletable.
// A partial listing or unexpected response is not evidence of an empty bucket.
type ObjectInfo = {name:string; bytes:number};
type AudioTrack = {id:string; extension:string; state:string; audio_slot?:number; audio_version?:string; inst_slot?:number; inst_version?:string};
function ownedAudio(name:string, id:string, extension:string) {
  if (!uuid.test(id) || !name.startsWith(id + ".") || !Object.hasOwn(mime,extension)) return false;
  const parts=name.slice(id.length+1).split(".");
  if (parts.length===1) return parts[0]===extension || /^inst-[12]$/.test(parts[0]);
  return parts.length===2 && /^(audio|inst)-[12]$/.test(parts[0]) && uuid.test(parts[1]);
}
async function inventoryR2(prefix=""):Promise<ObjectInfo[]> {
  const writer=await r2Client("UPLOAD");
  const url=new URL(r2Base());
  url.searchParams.set("list-type","2");
  url.searchParams.set("encoding-type","url");
  if(prefix)url.searchParams.set("prefix",prefix);
  const res=await writer.fetch(url.href,{method:"GET",redirect:"error",signal:AbortSignal.timeout(4500)});
  if(!res.ok)throw Error("R2_LIST");
  const xml=await res.text();
  if(!xml.includes("<ListBucketResult") || !xml.includes("</ListBucketResult>") ||
     !xml.includes("<IsTruncated>false</IsTruncated>"))throw Error("R2_PARTIAL");
  const rows=Array.from(xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g),m=>{
    const key=/<Key>([^<]+)<\/Key>/.exec(m[1])?.[1];
    const size=/<Size>(\d+)<\/Size>/.exec(m[1])?.[1];
    if(!key||!size)throw Error("R2_ROW");
    return {name:decodeURIComponent(key),bytes:Number(size)};
  });
  const count=/<KeyCount>(\d+)<\/KeyCount>/.exec(xml);
  if(!count||Number(count[1])!==rows.length)throw Error("R2_COUNT");
  return rows;
}
async function inventoryStorage(base:string,service:Record<string,string>,prefix=""):Promise<ObjectInfo[]>{
  const res=await fetch(base+"/storage/v1/object/list/"+bucket,{
    method:"POST",headers:{...service,"content-type":"application/json"},
    body:JSON.stringify({prefix:"",search:prefix,limit:1000,offset:0}),signal:AbortSignal.timeout(4500)
  });
  if(!res.ok)throw Error("STORAGE_LIST");
  const rows=await res.json();
  if(!Array.isArray(rows)||rows.length>=1000)throw Error("STORAGE_PARTIAL");
  return rows.map(r=>({name:r.name,bytes:Number(r.metadata?.size||0)}));
}
async function cleanAudio(track:AudioTrack,base:string,service:Record<string,string>){
  const {id,extension}=track;
  if(!uuid.test(id)||track.state!=="DELETING"||!Object.hasOwn(mime,extension))throw Error("NOT_RESERVED");
  const mine=(o:ObjectInfo)=>ownedAudio(o.name,id,extension);
  const objects=(await inventoryR2(id+".")).filter(mine);
  const writer=await r2Client("UPLOAD");
  for(let i=0;i<objects.length;i+=4){
    await Promise.all(objects.slice(i,i+4).map(async o=>{
      const res=await writer.fetch(r2Base()+o.name,{method:"DELETE",redirect:"error",signal:AbortSignal.timeout(4500)});
      if(!res.ok&&res.status!==404)throw Error("R2_DELETE");
      signedAudio.delete(o.name);
    }));
  }
  if((await inventoryR2(id+".")).some(mine))throw Error("R2_REMAINS");
  const prefixes=[id+"."+extension,id+".inst-1",id+".inst-2",id+".audio-1",id+".audio-2"];
  const removed=await fetch(base+"/storage/v1/object/"+bucket,{
    method:"DELETE",signal:AbortSignal.timeout(8000),headers:{...service,"content-type":"application/json"},
    body:JSON.stringify({prefixes})
  });
  if(!removed.ok||(await inventoryStorage(base,service,id)).some(o=>prefixes.includes(o.name)))throw Error("STORAGE_DELETE");
}

type Check = {ok:boolean; ms:number; count?:number; bytes?:number; missing?:number; unassigned?:number; mismatch?:number; fresh?:boolean; blocked?:boolean};
function summarize(rows:ObjectInfo[],tracks:AudioTrack[],r2:boolean) {
  const ids=new Set(tracks.map(t=>t.id));
  const expected=new Set<string>();
  for(const t of tracks.filter(t=>t.state==="READY")){
    const original=t.id+"."+t.extension;
    if(t.audio_version&&t.audio_slot){
      const slot=t.id+".audio-"+t.audio_slot;
      expected.add(r2?slot+"."+t.audio_version:slot);
    }else expected.add(original);
    if(t.inst_version&&t.inst_slot){
      const slot=t.id+".inst-"+t.inst_slot;
      expected.add(r2&&verifiedAudio.get(slot)!==t.inst_version?slot+"."+t.inst_version:slot);
    }
  }
  const keys=new Set(rows.filter(o=>o.bytes>0).map(o=>o.name));
  const missing=[...expected].filter(k=>!keys.has(k)).length;
  const unassigned=rows.filter(o=>uuid.test(o.name.split(".")[0])&&!ids.has(o.name.split(".")[0])).length;
  return {count:rows.length,bytes:rows.reduce((n,o)=>n+o.bytes,0),missing,unassigned};
}
let recentHealth:{until:number;value:Promise<unknown>}|undefined;
async function diagnostics(base:string,service:Record<string,string>,tracks:AudioTrack[]){
  const checkedAt=new Date().toISOString();
  const measure=async(fn:()=>Promise<object>):Promise<Check>=>{
    const start=Date.now();
    try{return {...await fn(),ok:true,ms:Date.now()-start}}
    catch{return {ok:false,ms:Date.now()-start}}
  };
  const [r2,storage,worker,jobs]=await Promise.all([
    measure(async()=>summarize(await inventoryR2(),tracks,true)),
    measure(async()=>summarize(await inventoryStorage(base,service),tracks,false)),
    measure(async()=>{
      const res=await fetch("https://kinojo-alerts.kinojo-info.workers.dev/v1/gate",{redirect:"error",signal:AbortSignal.timeout(4000)});
      const data=await res.json();
      if(!res.ok||data.fresh!==true||typeof data.blocked!=="boolean")throw Error("WORKER");
      return {fresh:true,blocked:data.blocked};
    }),
    measure(async()=>{
      const res=await fetch(base+"/rest/v1/rpc/kinojo_ops_snapshot_v1",{method:"POST",headers:{...service,"content-type":"application/json"},body:"{}",signal:AbortSignal.timeout(4000)});
      if(!res.ok)throw Error("JOBS");
      const data=await res.json();
      if(!Number.isInteger(data.samples))throw Error("JOBS");
      return data;
    })
  ]);
  return {ok:true,checkedAt,r2,storage,worker,jobs,pending:tracks.filter(t=>t.state==="DELETING").length};
}

Deno.serve(async (request: Request) => {
  try {
    const origin = request.headers.get("origin");
    if (origin && !origins.has(origin)) return reply(request, { ok: false }, 403);
    if (request.method === "OPTIONS") return reply(request, null, 204);
    const base = Deno.env.get("SUPABASE_URL");
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!base || !key) throw new BgmError("SERVER_ERROR", 503);
    const service = { apikey: key, authorization: "Bearer " + key };
    const session = request.headers.get("x-kinojo-session");
    const rpc = async (action: string, track: Record<string, unknown> = {}) => {
      const response = await fetch(base + "/rest/v1/rpc/kinojo_home_bgm_v1", {
        method: "POST", signal: AbortSignal.timeout(8000),
        headers: { ...service, "content-type": "application/json" },
        body: JSON.stringify({ p_action: action, p_session_token: ["playlist", "lyrics", "record-play"].includes(action) ? null : session, p_track: track }),
      });
      const result = await response.json();
      if (!response.ok) throw new BgmError("SERVER_ERROR", 502);
      if (!result.ok) throw new BgmError(result.code, result.code === "ADMIN_ACCESS_REQUIRED" ? 403 :
        action === "record-play" && result.code === "TRACK_UNAVAILABLE" ? 404 : 409);
      return result;
    };
    const params = new URL(request.url).searchParams;
    const action = params.get("action");
    if ((action === "hearts" || action === "unheart") && request.method === "POST") {
      const device = request.headers.get("x-bgm-device");
      const vote = params.get("id");
      const remove = params.get("remove");
      if (action === "unheart" ? (!vote || (remove !== "device" && remove !== "member")) : remove !== null) {
        throw new BgmError("INVALID_INPUT");
      }
      if ((device !== null && !uuid.test(device)) || (vote !== null && (!uuid.test(vote) || !device))) {
        throw new BgmError("INVALID_INPUT");
      }
      if (session && !/^kws_[A-Za-z0-9_-]{40,80}$/.test(session)) throw new BgmError("SESSION_EXPIRED", 401);
      const response = await fetch(base + "/rest/v1/rpc/kinojo_bgm_hearts_v3", {
        method: "POST", signal: AbortSignal.timeout(8000),
        headers: { ...service, "content-type": "application/json" },
        body: JSON.stringify({ p_device: device, p_session_token: session || null, p_vote: vote, p_remove: remove }),
      });
      if (!response.ok) throw new BgmError("SERVER_ERROR", 502);
      const result = await response.json();
      if (!result.ok) throw new BgmError(result.code, result.code === "SESSION_EXPIRED" ? 401 : 403);
      return reply(request, result);
    }
    if ((request.method === "GET" && ["covers", "cover"].includes(action || "")) ||
        (request.method === "POST" && action === "cover-upload")) {
      const catalog = action === "covers";
      const saving = action === "cover-upload";
      const id = catalog ? null : params.get("id") || "";
      const version = action === "cover" ? params.get("v") || "" : null;
      if (id !== null && !uuid.test(id) || version !== null && !uuid.test(version)) throw new BgmError("INVALID_INPUT");
      let image = null;
      if (saving) {
        if (!session || !/^kws_[A-Za-z0-9_-]{40,80}$/.test(session)) throw new BgmError("ADMIN_ACCESS_REQUIRED", 401);
        if (request.headers.get("content-type") !== "image/webp") throw new BgmError("INVALID_COVER");
        const data = await bytes(request, maxCoverBytes);
        if (!isCover(data)) throw new BgmError("INVALID_COVER");
        let binary = "";
        for (let i = 0; i < data.length; i += 8192) binary += String.fromCharCode(...data.subarray(i, i + 8192));
        image = btoa(binary);
      }
      const readCover = async () => {
        const response = await fetch(base + "/rest/v1/rpc/kinojo_home_bgm_covers_v1", {
          method: "POST", signal: AbortSignal.timeout(8000),
          headers: { ...service, "content-type": "application/json" },
          body: JSON.stringify({ p_action: catalog ? "catalog" : saving ? "save" : "get",
            p_id: id, p_version: version, p_session_token: saving ? session : null, p_image: image }),
        });
        if (!response.ok) throw new BgmError("SERVER_ERROR", 502);
        return await response.json();
      };
      const result = saving ? await readCover() :
        await sharePublic(catalog ? "catalog" : "cover:" + id + ":" + version, readCover);
      if (!result.ok) throw new BgmError(result.code, result.code === "ADMIN_ACCESS_REQUIRED" ? 403 : 404);
      if (catalog || saving) return reply(request, result);
      return new Response(Uint8Array.from(atob(result.image), value => value.charCodeAt(0)), {
        headers: { "content-type": "image/webp", "cache-control": "public, max-age=300", "x-content-type-options": "nosniff" },
      });
    }
    if (action === "likes" && (request.method === "GET" || request.method === "POST")) {
      const id = params.get("id") || "";
      if (!uuid.test(id)) throw new BgmError("INVALID_INPUT");
      const vote = request.method === "POST";
      const ipKey = await likeIpKey(request, key);
      if (vote && !ipKey) throw new BgmError("LIKE_IP_UNAVAILABLE", 503);
      const response = await fetch(base + "/rest/v1/rpc/kinojo_home_bgm_likes_v1", {
        method: "POST", signal: AbortSignal.timeout(8000),
        headers: { ...service, "content-type": "application/json" },
        body: JSON.stringify({ p_id: id, p_ip_key: ipKey, p_vote: vote }),
      });
      if (!response.ok) throw new BgmError("SERVER_ERROR", 502);
      const result = await response.json();
      if (!result.ok) throw new BgmError(result.code, result.code === "TRACK_UNAVAILABLE" ? 404 : 400);
      return reply(request, result);
    }
    if (request.method === "GET" && action === "playlist") {
      const list = await sharePublic("playlist", () => rpc("playlist"));
      if (request.headers.get("accept") === "application/vnd.kinojo.playback+json") {
        // Keep the normal playlist available during a key rotation or signer failure.
        const playback = await playbackLinks(list.library || list.tracks).catch(() => undefined);
        return reply(request, { ...list, playback });
      }
      return reply(request, list);
    }
    if (request.method === "POST" && action === "record-play") {
      if (!origin || !origins.has(origin)) return reply(request, { ok: false }, 403);
      const id = params.get("id") || "";
      if (!uuid.test(id)) throw new BgmError("INVALID_INPUT");
      return reply(request, await rpc("record-play", { id }));
    }
    if (request.method === "GET" && action === "lyrics") {
      const id = new URL(request.url).searchParams.get("id") || "";
      if (!uuid.test(id)) throw new BgmError("INVALID_INPUT");
      return reply(request, await rpc("lyrics", { id }));
    }
    if (request.method !== "POST" || !["list", "upload", "upload-inst", "replace-audio", "update", "update-lyrics", "delete", "diagnostics"].includes(action || "")) {
      throw new BgmError("INVALID_INPUT", 405);
    }
    if (!session || !/^kws_[A-Za-z0-9_-]{40,80}$/.test(session)) throw new BgmError("ADMIN_ACCESS_REQUIRED", 401);
    if (action === "diagnostics") {
      // Authentication always precedes reuse. Never cache credentials or track metadata.
      const {tracks}=await rpc("list");
      if(!recentHealth||recentHealth.until<=Date.now()){
        recentHealth={until:Date.now()+30000,value:diagnostics(base,service,tracks)};
      }
      return reply(request,await recentHealth.value);
    }
    if (action === "list") return reply(request, await rpc("list"));
    if (action === "upload" || action === "upload-inst" || action === "replace-audio") {
      await rpc("authorize");
      const ext = request.headers.get("x-bgm-extension") as Extension;
      if (!Object.hasOwn(mime, ext) || request.headers.get("content-type") !== mime[ext]) {
        throw new BgmError("INVALID_AUDIO");
      }
      const data = await bytes(request, maxAudioBytes);
      if (!matchesAudio(data, ext)) throw new BgmError("INVALID_AUDIO");
      if (action !== "upload") {
        const id = params.get("id") || "";
        const original = action === "replace-audio";
        const expected = params.get("expected");
        if (!uuid.test(id) || (expected && !uuid.test(expected))) throw new BgmError("INVALID_INPUT");
        const version = crypto.randomUUID();
        const { slot } = await rpc(original ? "reserve-audio" : "reserve-inst", { id, version, expected });
        if (slot !== 1 && slot !== 2) throw new BgmError("UPLOAD_FAILED", 502);
        const key = id + (original ? ".audio-" : ".inst-") + slot;
        try {
          await storeAudio(key + "." + version, data, mime[ext]);
        } catch {
          await rpc("cancel-inst", { id, version });
          throw new BgmError("R2_FAILED", 502);
        }
        try {
          const uploaded = await fetch(base + "/storage/v1/object/" + bucket + "/" + key, {
            method: "POST", signal: AbortSignal.timeout(25000),
            headers: { ...service, "content-type": mime[ext], "cache-control": "max-age=0", "x-upsert": "true" },
            body: data,
          });
          if (!uploaded.ok) {
            await rpc("cancel-inst", { id, version });
            throw new BgmError("UPLOAD_FAILED", 502);
          }
          return reply(request, await rpc(original ? "publish-audio" : "publish-inst", { id, version, extension: ext, bytes: data.length }));
        } catch {
          // Keep an uncertain write reserved until the upload timeout window has passed.
          throw new BgmError("UPLOAD_FAILED", 502);
        }
      }
      let name: string;
      try { name = title(decodeURIComponent(request.headers.get("x-bgm-title") || "")); }
      catch { throw new BgmError("INVALID_INPUT"); }
      const id = crypto.randomUUID();
      await rpc("reserve", { id, extension: ext, title: name, bytes: data.length });
      try {
        await storeAudio(id + "." + ext, data, mime[ext]);
      } catch {
        await rpc("cancel-upload", { id });
        throw new BgmError("R2_FAILED", 502);
      }
      try {
        const uploaded = await fetch(base + "/storage/v1/object/" + bucket + "/" + id + "." + ext, {
          method: "POST", signal: AbortSignal.timeout(25000),
          headers: { ...service, "content-type": mime[ext], "cache-control": "max-age=60" },
          body: data,
        });
        if (!uploaded.ok) throw new BgmError("UPLOAD_FAILED", 502);
        return reply(request, await rpc("publish", { id }));
      } catch {
        // Keep the reservation recoverable if Storage or DB committed before a connection failure.
        throw new BgmError("UPLOAD_FAILED", 502);
      }
    }
    let track;
    try { track = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(await bytes(request, action === "update-lyrics" ? 65536 : 4096))); }
    catch { throw new BgmError(action === "update-lyrics" ? "INVALID_LYRICS" : "INVALID_INPUT"); }
    if (!track || typeof track.id !== "string" || !uuid.test(track.id)) throw new BgmError("INVALID_INPUT");
    if (action === "update") {
      if (!Number.isInteger(track.sort_order) || track.sort_order < 0 || track.sort_order > 9999) {
        throw new BgmError("INVALID_INPUT");
      }
      const update: Record<string, unknown> = { id: track.id, title: title(track.title), sort_order: track.sort_order };
      if (Object.hasOwn(track, "youtubeUrl")) update.youtube_id = youtubeId(track.youtubeUrl);
      return reply(request, await rpc("update", update));
    }
    if (action === "update-lyrics") {
      if (typeof track.lyrics !== "string" || new TextEncoder().encode(track.lyrics).length > maxLyricsBytes ||
          /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(track.lyrics)) throw new BgmError("INVALID_LYRICS");
      const lyrics: string = track.lyrics.replace(/\r\n?/g, "\n").trim();
      const timed = lyrics.split("\n").some((line) => {
        const prefix = line.match(/^\s*(?:\[\d{1,3}:[0-5]\d(?:\.\d{1,3})?\])+/)?.[0];
        return prefix && line.slice(prefix.length).replace(/<\d{1,3}:[0-5]\d(?:\.\d{1,3})?>/g, "").trim();
      });
      if (!timed && /^\s*\[(?:\d{1,3}:|offset\s*:)/im.test(lyrics)) throw new BgmError("INVALID_LYRICS");
      return reply(request, await rpc("update-lyrics", { id: track.id, lyrics }));
    }
    const {track:deleting}=await rpc("begin-delete",{id:track.id});
    if(deleting?.id!==track.id)throw new BgmError("TRACK_UNAVAILABLE",409);
    recentHealth=undefined;
    // DELETING survives failures. Re-list on retry, never broaden the target.
    const cleanup=async()=>{
      await cleanAudio(deleting,base,service);
      const done=await rpc("finish-delete",{id:deleting.id});
      recentHealth=undefined;
      return done;
    };
    try { return reply(request,await cleanup()); }
    catch {
      const runtime=(globalThis as unknown as {EdgeRuntime?:{waitUntil:(p:Promise<void>)=>void}}).EdgeRuntime;
      if(runtime){
        runtime.waitUntil((async()=>{
          await new Promise(resolve=>setTimeout(resolve,3000));
          try {await cleanup()}catch {console.warn("BGM cleanup pending")}
        })());
      }
      throw new BgmError("DELETE_FAILED",502);
    }
  } catch (error) {
    const failure = error instanceof BgmError ? error : new BgmError("SERVER_ERROR", 500);
    return reply(request, { ok: false, code: failure.code, message: errors[failure.code] || errors.SERVER_ERROR }, failure.status);
  }
});
