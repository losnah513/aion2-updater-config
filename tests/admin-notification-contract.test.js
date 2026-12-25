const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = relative => fs.readFileSync(path.join(root, relative), 'utf8');

const authUi = read('core/kinojo-auth-ui.js');
const bridge = read('ui/kinojo-admin-notifications.js');

assert.ok(authUi.includes('id="kinojoCodeRequestPanel"'), 'member code request submission panel must remain');
for (const removed of [
  'checkPendingCodeRequests',
  'openCodeRequestNotice',
  'checkPendingSanctuaryRequests',
  'openSanctuaryRequestNotice_',
  'kinojoCodeRequestNoticeModal',
  'kinojoSanctuaryRequestNoticeModal',
]) {
  assert.equal(authUi.includes(removed), false, `legacy central admin notice path must be removed: ${removed}`);
}
assert.ok(authUi.includes('kinojo-admin-notifications.js?cache=2026082901'), 'auth UI must load the latest shared admin notification bridge');

for (const expected of [
  "const SEEN_KEY='kinojo_admin_notification_seen_v444'",
  "const LEGACY_SUPPORT_SEEN_KEY='kinojo_support_notice_seen_v316'",
  'latestCodeRequest',
  'latestSupportRequest',
  'latestImageRequest',
  'memberImageRequestPendingCount',
  "title:'코드 요청'",
  "title:'포스 지원'",
  "title:'참고 이미지 제작 요청'",
  "eventKey:'CODE_REQUEST:'",
  "eventKey:'FORCE_REQUEST:'",
  "eventKey:'IMAGE_REQUEST:'",
  "tone:'code'",
  "tone:'support'",
  "tone:'request'",
  'border-radius:17px',
  'localStorage.setItem(owner',
  'background:#fff',
  'translateY(10px)',
  "adminHref('#requests')",
  "adminHref('#sanctuary/requests')",
  "adminHref('#members/character-images')",
  "name==='notificationSummary'",
]) {
  assert.ok(bridge.includes(expected), `admin notification bridge contract missing: ${expected}`);
}

assert.ok(bridge.includes('linear-gradient(115deg,#172f54,#235bb2)'));
assert.ok(bridge.includes("setAttribute('aria-live','polite')"));
assert.ok(bridge.includes('notice-actions'));
assert.ok(bridge.includes('>확인</button>'));
assert.ok(bridge.includes('kinojo-admin-notification-accent'), 'character name must use the notification type accent inside the message');
assert.equal(bridge.includes('kinojo-admin-notification-character'), false, 'character name must not be duplicated as a standalone body row');
assert.ok(bridge.includes("badge.textContent=total>99?'99+':String(total);badge.hidden=total<1"), 'admin red badge must continue to use server totalCount only');
assert.ok(bridge.includes('Date.now()-lastSummaryAt<35000'), 'bridge must reuse common polling and only fall back when summary polling is absent');
assert.ok(bridge.includes("sessionStorage.setItem(LEGACY_SUPPORT_SEEN_KEY,String(id))"), 'legacy support-only toast must be suppressed before common renderer resumes');
assert.ok(bridge.includes('관리자 페이지 새 창 열기'), 'notification card must expose administrator-page hover/focus affordance');
assert.equal(bridge.includes('location.href=item.href'),false,'current page must stay open');
assert.ok(bridge.includes('target="_blank" rel="noopener noreferrer"'));
assert.ok(bridge.includes('link.click()'),'new tab must open synchronously in user gesture');

assert.ok(bridge.includes('function isAdminPage()'), 'bridge must identify administrator routes');
assert.ok(bridge.includes("path==='/admin'||path.startsWith('/admin/')||path==='/m/admin'||path.startsWith('/m/admin/')"), 'desktop and mobile administrator route families must suppress notification cards');
assert.ok(bridge.includes('if(!summary||summary.ok!==true||isAdminPage())return;'), 'administrator pages must skip notification enqueue');
assert.ok(bridge.includes('if(isAdminPage()){clearRenderer();return;}'), 'administrator pages must fail closed before rendering while keeping summary processing available');

assert.equal(bridge.includes('hideTimer'), false, 'administrator notifications must not keep an automatic hide timer');
assert.equal(bridge.includes('8500'), false, 'administrator notifications must never auto-close after 8.5 seconds');
assert.ok(bridge.includes('aria-label="알림 닫기"'));
assert.ok(bridge.includes('finish(item,true)'));
assert.ok(bridge.includes('@media(prefers-reduced-motion:reduce)'));
assert.ok(bridge.includes("event.key===' '"), 'native link also supports Space');
assert.ok(bridge.includes('#kinojoAdminNotificationHost :focus-visible'));
for (const removed of ['latestCharacterImageUpload', 'latestReferenceUpload', "title:'캐릭터 이미지 업로드'", "eventKey:'CHARACTER_IMAGE:'", 'memberImagePendingCount']) {
  assert.equal(bridge.includes(removed), false, `generic character-image notification path must be removed: ${removed}`);
}

console.log('admin notification contract: PASS');
