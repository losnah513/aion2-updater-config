const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

async function verify(entry) {
  const src = read(entry).match(/src="([^"]+\/js\/admin\.js\?[^"]+)"/)[1];
  const href = new URL(entry, 'https://example.test/').href;
  const requested = [];
  const document = {
    currentScript: {src: new URL(src.replaceAll('&amp;', '&'), href).href},
    createElement: () => ({}),
    head: {
      appendChild(script) {
        const name = new URL(script.src).pathname.slice(1);
        requested.push(name);
        // Test module resolution only. Never start a login or connect to the server.
        if (name !== 'admin/js/admin-bootstrap.js') {
          vm.runInContext(read(name), context, {filename: name});
        }
        script.onload();
      }
    }
  };
  const context = vm.createContext({document, location: {href}, URL, console, window: {}});
  vm.runInContext(read('admin/js/admin.js'), context);
  await new Promise(resolve => setImmediate(resolve));
  const admin = context.window.KinojoAdmin;
  assert.deepEqual(requested, ['admin/js/admin-shared.js', 'admin/js/admin-bootstrap.js']);
  await Promise.all(['schedule', 'requests'].map(tab => admin.ensureFeatureModules('sanctuary', tab)));
  for (const name of ['loadSanctuaryScheduleConsole', 'loadSanctuarySupportRequests',
    'resetSanctuaryScheduleEditor', 'saveSanctuarySchedule', 'changeSanctuaryScheduleStatus',
    'handleSanctuarySupportRequest']) {
    assert.equal(typeof admin[name], 'function', entry + ' ' + name);
  }
  assert.equal(admin.ensureFeatureModules('sanctuary'), null);
  assert.deepEqual(requested.slice(2), ['admin/js/admin-sanctuary.js']);
  assert.equal(admin.runSanctuarySync, undefined);
}
Promise.all(['admin/index.html', 'm/admin/index.html'].map(verify))
  .then(() => console.log('Admin sanctuary lazy loading OK (desktop and mobile)'));
