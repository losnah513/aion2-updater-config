declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Response | Promise<Response>): void;
};

type JsonRecord = Record<string, unknown>;

const SERVICE_NAME = 'lookup-sheet-bridge';
const API_VERSION = '51-router';
const MAX_REQUEST_BYTES = 524_288;
const encoder = new TextEncoder();
const CORS_HEADERS: Record<string, string> = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type, x-kinojo-roster-token',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-expose-headers': 'x-kinojo-bridge-router, x-kinojo-bridge-target, x-kinojo-sheet-boundary, x-kinojo-sheet-api',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'x-kinojo-bridge-router': 'LOOKUP_SHEET_BRIDGE_COMPAT_V51',
};

const ROUTES = new Map<string, string>([
  ['webSanctuaryRosterV312', 'sanctuary-roster-bridge'],
  ['serverSanctuaryRosterMutationV309', 'sanctuary-roster-bridge'],
  ['serverSanctuaryRosterMutationV310', 'sanctuary-roster-bridge'],
  ['serverSanctuaryRosterMembershipV311', 'sanctuary-roster-bridge'],
  ['adminBridgePing', 'sanctuary-sheet-bridge'],
  ['adminSanctuarySheetSync', 'sanctuary-sheet-bridge'],
  ['readSanctuarySheet', 'sanctuary-sheet-bridge'],
  ['prepareList', 'lookup-list-prepare'],
  ['syncList', 'lookup-list-sync'],
]);

function text(value: unknown, max = 5_000): string {
  return String(value ?? '').trim().slice(0, max);
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'content-type': 'application/json; charset=utf-8',
      ...headers,
    },
  });
}

function serviceContext(): { url: string; key: string } {
  const url = text(Deno.env.get('SUPABASE_URL'), 500).replace(/\/$/, '');
  let key = text(Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'), 5_000);
  if (!key) {
    try {
      const secretKeys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}') as JsonRecord;
      key = text(secretKeys.default, 5_000);
    } catch {
      key = '';
    }
  }
  if (!url || !key) throw new Error('BRIDGE_ROUTER_NOT_CONFIGURED');
  return { url, key };
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_HEADERS });
  if (request.method !== 'POST') return json({ ok: false, code: 'METHOD_NOT_ALLOWED', message: 'POST만 허용됩니다.' }, 405);

  try {
    const raw = await request.text();
    if (encoder.encode(raw).byteLength > MAX_REQUEST_BYTES) {
      return json({ ok: false, code: 'REQUEST_TOO_LARGE', message: '브릿지 요청 크기가 허용 범위를 초과했습니다.' }, 413);
    }

    let body: JsonRecord;
    try {
      body = raw ? JSON.parse(raw) as JsonRecord : {};
    } catch {
      return json({ ok: false, code: 'JSON_REQUIRED', message: 'JSON 요청만 허용됩니다.' }, 415);
    }

    const action = text(body.action, 100);
    if (action === 'health') {
      return json({
        ok: true,
        service: SERVICE_NAME,
        apiVersion: API_VERSION,
        mode: 'COMPATIBILITY_ROUTER_ONLY',
        heavyWorkloads: false,
        directTargets: [...new Set(ROUTES.values())],
        routes: Object.fromEntries(ROUTES),
      });
    }

    const target = ROUTES.get(action);
    if (!target) {
      return json({ ok: false, code: 'UNKNOWN_ACTION', message: `알 수 없는 action입니다: ${action}` }, 400);
    }

    if (target === 'sanctuary-roster-bridge' || target === 'sanctuary-sheet-bridge') {
      const roster = target === 'sanctuary-roster-bridge';
      return json({ok:false,code:roster?'SANCTUARY_ROSTER_BRIDGE_RETIRED':'SANCTUARY_SHEET_BRIDGE_RETIRED',
        message:roster?'기존 성역 편성 Bridge는 종료되었습니다.':'성역 시트 동기화는 종료되었습니다.',
        replacement:'/sanctuary/',retiredAt:'2026-08-29'},410,{'x-kinojo-bridge-target':target});
    }
    const { url, key } = serviceContext();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort('timeout'), 195_000);
    try {
      const headers: Record<string, string> = {
        apikey: key,
        authorization: `Bearer ${key}`,
        'content-type': 'application/json',
        'x-client-info': `${SERVICE_NAME}/${API_VERSION}`,
      };
      const rosterToken = text(request.headers.get('x-kinojo-roster-token'), 5_000);
      if (rosterToken) headers['x-kinojo-roster-token'] = rosterToken;

      const response = await fetch(`${url}/functions/v1/${target}`, {
        method: 'POST',
        headers,
        body: raw || '{}',
        signal: controller.signal,
      });
      const responseText = await response.text();
      const resultHeaders: Record<string, string> = {
        ...CORS_HEADERS,
        'content-type': response.headers.get('content-type') || 'application/json; charset=utf-8',
        'x-kinojo-bridge-target': target,
      };
      for (const name of ['x-kinojo-sheet-boundary', 'x-kinojo-sheet-api']) {
        const value = response.headers.get(name);
        if (value) resultHeaders[name] = value;
      }
      return new Response(responseText, { status: response.status, headers: resultHeaders });
    } finally {
      clearTimeout(timer);
    }
  } catch (error) {
    const code = error instanceof Error ? error.message : 'BRIDGE_ROUTER_ERROR';
    return json({
      ok: false,
      code: code === 'BRIDGE_ROUTER_NOT_CONFIGURED' ? code : 'BRIDGE_ROUTER_ERROR',
      message: '브릿지 호환 라우팅 중 오류가 발생했습니다.',
    }, 500);
  }
});

export {};
