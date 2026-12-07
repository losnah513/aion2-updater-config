const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const origin = 'https://kinojo.info';
const pairs = [
  '/', '/hof/', '/ranking/', '/legion-roster/', '/legion-tree/',
  '/pages/about.html', '/pages/contact.html', '/pages/privacy.html', '/pages/terms.html',
];
const restricted = ['/admin/', '/sanctuary/', '/sanctuary-schedule/', '/sanctuary-management/'];
const aliases = {
  '/desktop/': '/',
  '/desktop/arcana/': '/arcana/',
  '/desktop/hall-of-fame/': '/hof/',
  '/desktop/sanctuary/': '/sanctuary/',
  '/desktop/pages/about.html': '/pages/about.html',
  '/desktop/pages/contact.html': '/pages/contact.html',
  '/desktop/pages/privacy.html': '/pages/privacy.html',
  '/desktop/pages/terms.html': '/pages/terms.html',
  '/hall-of-fame/': '/hof/',
  '/m/arcana/': '/arcana/',
};

function read(path) {
  return readFileSync(join(__dirname, '..', path), 'utf8');
}

function page(route) {
  return read(route.slice(1) + (route.endsWith('/') ? 'index.html' : ''));
}

function canonical(html) {
  return Array.from(html.matchAll(/<link rel="canonical" href="([^"]+)"/g), match => match[1]);
}

function execute(script, path, options = {}) {
  const url = new URL(path, origin);
  const navigations = [];
  const session = new Map(Object.entries(options.session || {}));
  const attributes = options.attributes || {};
  runInNewContext(script, {
    URL,
    URLSearchParams,
    navigator: { userAgent: options.userAgent || 'Desktop' },
    window: {
      location: {
        href: url.href, pathname: url.pathname, search: url.search, hash: url.hash,
        replace: value => navigations.push(value),
      },
      innerWidth: options.width || 1280,
      matchMedia: () => ({ matches: Boolean(options.coarse) }),
    },
    document: {
      documentElement: { classList: { toggle() {} } },
      currentScript: {
        getAttribute: name => attributes[name] ?? null,
        hasAttribute: name => Object.hasOwn(attributes, name),
      },
    },
    sessionStorage: options.storageBlocked ? {
      getItem() { throw new Error('storage blocked'); },
      setItem() { throw new Error('storage blocked'); },
    } : {
      getItem: key => session.get(key),
      setItem: (key, value) => session.set(key, value),
    },
  });
  return navigations;
}

test('sitemap lists only the canonical, indexable routes', () => {
  const xml = read('sitemap.xml');
  const entries = Array.from(xml.matchAll(/<url><loc>([^<]+)<\/loc><\/url>/g), match => match[1]);
  assert.equal((xml.match(/<loc>/g) || []).length, entries.length);
  assert.deepEqual(entries.sort(), [...pairs, '/arcana/'].map(route => origin + route).sort());
  for (const url of entries) {
    const html = page(new URL(url).pathname);
    assert.deepEqual(canonical(html), [url]);
    assert.doesNotMatch(html, /noindex|http-equiv="refresh"/i);
  }
  for (const route of restricted) {
    assert.match(page(route), /<meta name="robots"[^>]*noindex/);
    assert.match(page('/m' + route), /<meta name="robots"[^>]*noindex/);
  }
  assert.match(read('robots.txt'), /^Sitemap: https:\/\/kinojo\.info\/sitemap\.xml$/m);
  assert.doesNotMatch(read('robots.txt'), /^Disallow:/m);
});

test('desktop and mobile equivalents share one canonical and have direct view links', () => {
  for (const route of pairs) {
    const mobile = '/m' + route;
    const desktopPages = route === '/' ? [page(route), page('/home.html')] : [page(route)];
    for (const html of desktopPages) {
      assert.deepEqual(canonical(html), [origin + route]);
      assert.ok(html.includes('rel="alternate" media="only screen and (max-width: 820px)" href="' + origin + mobile + '"'), route);
      assert.match(html, /data-mobile-path="[^"]+" data-mobile-explicit/);
      assert.ok(html.includes('href="' + mobile + '">모바일 화면</a>'), route);
    }
    const mobileHtml = page(mobile);
    assert.deepEqual(canonical(mobileHtml), [origin + route]);
    assert.doesNotMatch(mobileHtml, /noindex|http-equiv="refresh"|kinojo-device-router/);
    assert.ok(mobileHtml.includes('href="' + route + '?view=desktop">PC 화면</a>'), mobile);
  }
  assert.doesNotMatch(page('/arcana/'), /data-mobile-path|rel="alternate"/);
});

test('public device router respects the current URL unless mobile is explicitly requested', () => {
  const script = read('ui/kinojo-device-router.js');
  const attributes = { 'data-mobile-path': '../m/ranking/', 'data-mobile-explicit': '' };
  const mobile = { attributes, userAgent: 'Mozilla/5.0 (Linux; Android 13) Mobile' };
  const googlebot = { ...mobile, userAgent: mobile.userAgent + ' (compatible; Googlebot/2.1)' };
  assert.deepEqual(execute(script, '/ranking/', { attributes }), []);
  assert.deepEqual(execute(script, '/ranking/', mobile), []);
  assert.deepEqual(execute(script, '/ranking/', googlebot), []);
  assert.deepEqual(execute(script, '/ranking/', { attributes, coarse: true, width: 390 }), []);
  assert.deepEqual(execute(script, '/ranking/', { ...mobile, session: { kinojoPreferredView: 'mobile' } }), []);
  assert.deepEqual(execute(script, '/ranking/?view=desktop#list', mobile), []);
  assert.deepEqual(execute(script, '/ranking/?x=1&view=mobile#list', { attributes, storageBlocked: true }), [
    origin + '/m/ranking/?x=1&view=mobile#list',
  ]);
  assert.deepEqual(execute(script, '/ranking/?device=mobile#list', { attributes }), [
    origin + '/m/ranking/?device=mobile#list',
  ]);
  assert.deepEqual(execute(script, '/m/ranking/?view=mobile', mobile), []);
  assert.deepEqual(execute(script, '/desktop/ranking/?view=mobile', mobile), []);
  assert.deepEqual(execute(script, '/arcana/?view=mobile', { ...mobile, attributes: {} }), []);
  const admin = { ...mobile, attributes: { 'data-mobile-path': '../m/admin/' } };
  assert.deepEqual(execute(script, '/admin/', admin), [origin + '/m/admin/']);
  assert.deepEqual(execute(script, '/admin/', { ...admin, session: { kinojoPreferredView: 'desktop' } }), []);
});

test('legacy redirects agree with their canonicals and preserve deep links', () => {
  for (const [alias, target] of Object.entries(aliases)) {
    const html = page(alias);
    assert.deepEqual(canonical(html), [origin + target]);
    const [, code] = html.match(/<script>([\s\S]*?)<\/script>/);
    const input = alias + '?q=a%20b&view=mobile#fragment';
    const expected = new URL(target, origin);
    expected.search = new URL(input, origin).search;
    expected.hash = '#fragment';
    const fallback = new URL(target, origin);
    if (alias.startsWith('/desktop/')) {
      expected.searchParams.set('view', 'desktop');
      fallback.searchParams.set('view', 'desktop');
    }
    assert.deepEqual(execute(code, input), [expected.href]);
    const [, refresh] = html.match(/<noscript><meta http-equiv="refresh" content="0; url=([^"]+)"><\/noscript>/);
    assert.equal(new URL(refresh, origin + alias).href, fallback.href);
  }
});
