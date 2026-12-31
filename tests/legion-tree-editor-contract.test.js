const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const rootDir = path.resolve(__dirname, '..');
const editorPath = path.join(rootDir, 'legion-tree/js/legion-tree-editor.js');
const editorScript = fs.readFileSync(editorPath, 'utf8');
const pageScript = fs.readFileSync(path.join(rootDir, 'legion-tree/js/legion-tree.js'), 'utf8');
const css = fs.readFileSync(path.join(rootDir, 'legion-tree/css/legion-tree.css'), 'utf8');
const pc = fs.readFileSync(path.join(rootDir, 'legion-tree/index.html'), 'utf8');
const mobile = fs.readFileSync(path.join(rootDir, 'm/legion-tree/index.html'), 'utf8');
const featureScript = fs.readFileSync(path.join(rootDir, 'core/kinojo-supabase-features.js'), 'utf8');
const edgeScript = fs.readFileSync(path.join(rootDir, 'supabase/functions/kinojo-legion-tree/index.ts'), 'utf8');
const migration = fs.readFileSync(path.join(rootDir, 'supabase/migrations/20260831041509_legion_tree_atomic_save_v453.sql'), 'utf8');
const affiliationMigration = fs.readFileSync(path.join(rootDir, 'supabase/migrations/20260901003000_legion_tree_unaffiliated_departments_v459.sql'), 'utf8');
const terminalAffiliationMigration = fs.readFileSync(path.join(rootDir, 'supabase/migrations/20260901042000_legion_tree_terminal_default_affiliation_v460.sql'), 'utf8');

const document = {
  activeElement: null,
  querySelector() { return null; },
  querySelectorAll() { return []; },
  addEventListener() {},
  removeEventListener() {},
  body: { classList: { add() {}, remove() {} } }
};
const window = {};
const context = { window, document, console, Map, Set, Array, Object, Number, String };
vm.createContext(context);
vm.runInContext(editorScript, context, { filename: editorPath });

const api = window.KinojoLegionTreeEditor;
assert(api, 'organization editor API must be exported');

function member(characterId, characterName) {
  return {
    characterId,
    characterName,
    className: '검성',
    isMain: true,
    mainCharacterId: characterId,
    mainCharacterName: characterName,
    serverId: 2002,
    serverName: '지켈',
    listRow: characterId + 2
  };
}

const legion = {
  legionName: '깡',
  revision: 7,
  fallbackApplied: true,
  organizationConfigured: false,
  stages: [
    {
      stageNo: 1,
      stageName: '군단장',
      roles: [{
        roleKey: 'stage-1-commander',
        roleName: '군단장',
        slotNo: 1,
        maxMembers: 1,
        groups: [{ groupKey: 'leader', parentRoleKey: '', members: [member(1, '대장')] }]
      }]
    },
    {
      stageNo: 2,
      stageName: '엘리트장교',
      roles: [
        { roleKey: 'stage-2-a', roleName: '부대장', slotNo: 1, maxMembers: null, groups: [] },
        { roleKey: 'stage-2-b', roleName: '행동대장', slotNo: 2, maxMembers: null, groups: [] }
      ]
    },
    {
      stageNo: 3,
      stageName: '군단병',
      roles: [{
        roleKey: 'stage-3-member',
        roleName: '조원',
        slotNo: 1,
        maxMembers: null,
        groups: [{
          groupKey: 'stage-2-a',
          parentRoleKey: 'stage-2-a',
          members: [member(2, '조원하나')]
        }]
      }]
    }
  ],
  unassignedMembers: [member(3, '미배치원')]
};

const draft = api.createEditorDraft(legion);
assert.strictEqual(draft.legionName, '깡');
assert.strictEqual(draft.revision, 7);
assert.strictEqual(draft.stageCount, 3);
assert.strictEqual(draft.members.length, 3);
assert.strictEqual(draft.assignments.length, 2);
assert.strictEqual(draft.assignments[1].parentRoleKey, 'stage-2-a');

const initialValidation = api.validateDraft(draft);
assert.strictEqual(initialValidation.ok, true);
assert.deepStrictEqual(Array.from(initialValidation.errors), []);

const soleChainLegion = JSON.parse(JSON.stringify(legion));
soleChainLegion.stages[1].roles = [soleChainLegion.stages[1].roles[0]];
soleChainLegion.stages[2].roles[0].groups[0].parentRoleKey = '';
soleChainLegion.stages[2].roles[0].groups[0].groupKey = 'default:stage-3-member';
const soleChainDraft = api.createEditorDraft(soleChainLegion);
assert.strictEqual(soleChainDraft.assignments.find(item => item.characterId === 2).parentRoleKey, 'stage-2-a');
assert.strictEqual(api.assignMember(soleChainDraft, 3, 'stage-2-a').ok, true);
assert.strictEqual(soleChainDraft.assignments.find(item => item.characterId === 3).parentRoleKey, 'stage-1-commander');
soleChainDraft.members.push(member(4, '직속군단병'));
assert.strictEqual(api.assignMember(soleChainDraft, 4, 'stage-3-member').ok, true);
assert.strictEqual(soleChainDraft.assignments.find(item => item.characterId === 4).parentRoleKey, 'stage-2-a');
assert.strictEqual(api.setParentRole(soleChainDraft, 4, '').ok, true);
assert.strictEqual(soleChainDraft.assignments.find(item => item.characterId === 4).parentRoleKey, 'stage-2-a');
assert.strictEqual(api.validateDraft(soleChainDraft).ok, true);
const soleChainSerialized = api.serializeDraft(soleChainDraft);
assert.strictEqual(soleChainSerialized.assignments.find(item => item.characterId === 2).parentRoleKey, 'stage-2-a');
assert.strictEqual(soleChainSerialized.assignments.find(item => item.characterId === 3).parentRoleKey, 'stage-1-commander');
assert.strictEqual(soleChainSerialized.assignments.find(item => item.characterId === 4).parentRoleKey, 'stage-2-a');

const multipleUpperDraft = api.createEditorDraft(legion);
multipleUpperDraft.stages[0].roles.push({roleKey:'stage-1-council',roleName:'공동 군단장',slotNo:2,maxMembers:null});
assert.strictEqual(api.assignMember(multipleUpperDraft, 3, 'stage-2-a').ok, true);
assert.strictEqual(multipleUpperDraft.assignments.find(item => item.characterId === 3).parentRoleKey, null);
const multipleUpperValidation = api.validateDraft(multipleUpperDraft);
assert.strictEqual(multipleUpperValidation.ok, false);
assert(multipleUpperValidation.errors.some(error => error.code === 'PARENT_REQUIRED'));
assert.strictEqual(api.setParentRole(multipleUpperDraft, 3, 'stage-1-council').ok, true);
assert.strictEqual(api.validateDraft(multipleUpperDraft).ok, true);

const addStage = api.setStageCount(draft, 4);
assert.strictEqual(addStage.ok, true);
assert.strictEqual(draft.stages.length, 4);
assert.strictEqual(draft.stages[3].stageName, '4단계');
assert.strictEqual(draft.stages[3].roles.length, 1);

const removeEmptyStage = api.setStageCount(draft, 3);
assert.strictEqual(removeEmptyStage.ok, true);
assert.strictEqual(draft.stages.length, 3);

const removeOccupiedStage = api.setStageCount(draft, 2);
assert.strictEqual(removeOccupiedStage.ok, false);
assert.strictEqual(removeOccupiedStage.code, 'STAGE_IN_USE');
assert.strictEqual(draft.stages.length, 3);

const addedRole = api.addRole(draft, 2);
assert.strictEqual(addedRole.ok, true);
assert.strictEqual(draft.stages[1].roles.length, 3);
assert.strictEqual(addedRole.role.roleName, '새 직급');

const occupiedRoleDraft = api.createEditorDraft(legion);
const occupiedRole = api.addRole(occupiedRoleDraft, 2).role;
assert.strictEqual(api.assignMember(occupiedRoleDraft, 3, occupiedRole.roleKey).ok, true);
assert.strictEqual(api.deleteRole(occupiedRoleDraft, occupiedRole.roleKey).code, 'ROLE_OCCUPIED');

assert.strictEqual(api.setRoleMaxMembers(draft, 'stage-3-member', 2).ok, true);
assert.strictEqual(draft.stages[2].roles[0].maxMembers, 2);
assert.strictEqual(api.setRoleMaxMembers(draft, 'stage-3-member', 0).code, 'MAX_MEMBERS_INVALID');
assert.strictEqual(api.setRoleMaxMembers(draft, 'stage-3-member', 2147483648).code, 'MAX_MEMBERS_INVALID');

const maxMemberGuard = api.assignMember(draft, 3, 'stage-1-commander');
assert.strictEqual(maxMemberGuard.ok, false);
assert.strictEqual(maxMemberGuard.code, 'MAX_MEMBERS_EXCEEDED');

const assignUnassigned = api.assignMember(draft, 3, 'stage-3-member');
assert.strictEqual(assignUnassigned.ok, true);
assert.strictEqual(draft.assignments.length, 3);
assert.strictEqual(api.validateDraft(draft).ok, true, 'terminal member without a separate parent must use its role as the default affiliation');
assert.strictEqual(draft.assignments.find(item => item.characterId === 3).parentRoleKey, null);
assert.strictEqual(draft.assignments.find(item => item.characterId === 3).unaffiliated, false);
assert.strictEqual(api.setRoleMaxMembers(draft, 'stage-3-member', 1).code, 'MAX_MEMBERS_BELOW_OCCUPANCY');
assert.strictEqual(api.setRoleMaxMembers(draft, 'stage-3-member', '').ok, true);
assert.strictEqual(draft.stages[2].roles[0].maxMembers, null);
assert.strictEqual(api.assignMember(draft, 9999, 'stage-3-member').code, 'CHARACTER_NOT_IN_LEGION');

const parentUpdated = api.setParentRole(draft, 3, 'stage-2-b');
assert.strictEqual(parentUpdated.ok, true);
assert.strictEqual(draft.assignments.find(item => item.characterId === 3).parentRoleKey, 'stage-2-b');

const independentUpdated = api.setParentRole(draft, 3, '__unaffiliated__');
assert.strictEqual(independentUpdated.ok, true);
assert.strictEqual(draft.assignments.find(item => item.characterId === 3).parentRoleKey, null);
assert.strictEqual(draft.assignments.find(item => item.characterId === 3).unaffiliated, true);
assert.strictEqual(api.validateDraft(draft).ok, true);
assert.strictEqual(api.setParentRole(draft, 3, 'stage-2-b').ok, true);
assert.strictEqual(draft.assignments.find(item => item.characterId === 3).unaffiliated, false);

const invalidParent = api.setParentRole(draft, 3, 'stage-3-member');
assert.strictEqual(invalidParent.ok, false);
assert.strictEqual(invalidParent.code, 'PARENT_NOT_IMMEDIATE_STAGE');

const skippedParent = api.setParentRole(draft, 3, 'stage-1-commander');
assert.strictEqual(skippedParent.ok, false);
assert.strictEqual(skippedParent.code, 'PARENT_NOT_IMMEDIATE_STAGE');

const occupiedDelete = api.deleteRole(draft, 'stage-3-member');
assert.strictEqual(occupiedDelete.ok, false);
assert.strictEqual(occupiedDelete.code, 'LAST_ROLE');

const parentDelete = api.deleteRole(draft, 'stage-2-b');
assert.strictEqual(parentDelete.ok, false);
assert.strictEqual(parentDelete.code, 'ROLE_IS_PARENT');

assert.strictEqual(api.setParentRole(draft, 3, '').ok, true);
assert.strictEqual(api.deleteRole(draft, 'stage-2-b').ok, true);
assert.strictEqual(draft.stages[1].roles.length, 2);

const batchDraft = api.createEditorDraft(legion);
batchDraft.members.push(member(4, '미배치둘'));
const batchRole = batchDraft.stages[1].roles.find(role => role.roleKey === 'stage-2-b');
assert.strictEqual(api.setRoleMaxMembers(batchDraft, batchRole.roleKey, 1).ok, true);
const beforeCapacityFailure = JSON.stringify(batchDraft.assignments);
assert.strictEqual(api.assignMembers(batchDraft, [3, 4], batchRole.roleKey).code, 'MAX_MEMBERS_EXCEEDED');
assert.strictEqual(JSON.stringify(batchDraft.assignments), beforeCapacityFailure, 'capacity failure must be atomic');
assert.strictEqual(api.setRoleMaxMembers(batchDraft, batchRole.roleKey, '').ok, true);
const beforeOutsideFailure = JSON.stringify(batchDraft.assignments);
assert.strictEqual(api.assignMembers(batchDraft, [3, 9999], batchRole.roleKey).code, 'CHARACTER_NOT_IN_LEGION');
assert.strictEqual(JSON.stringify(batchDraft.assignments), beforeOutsideFailure, 'outside-member failure must be atomic');
const batchAssigned = api.assignMembers(batchDraft, [3, 4, 3], batchRole.roleKey);
assert.strictEqual(batchAssigned.ok, true);
assert.strictEqual(batchAssigned.count, 2);
assert.strictEqual(batchDraft.assignments.filter(item => item.roleKey === batchRole.roleKey).length, 2);
let batchValidation = api.validateDraft(batchDraft);
assert.strictEqual(batchValidation.ok, true);
assert.strictEqual(batchDraft.assignments.find(item => item.characterId === 3).parentRoleKey, 'stage-1-commander');
assert.strictEqual(batchDraft.assignments.find(item => item.characterId === 4).parentRoleKey, 'stage-1-commander');
assert.strictEqual(api.validateDraft(batchDraft).ok, true);

const invalidDraft = api.createEditorDraft(legion);
invalidDraft.assignments.push({ characterId: 9999, roleKey: 'stage-2-a', parentRoleKey: 'stage-1-commander' });
invalidDraft.stages[2].roles[0].maxMembers = 1;
invalidDraft.assignments.push({ characterId: 3, roleKey: 'stage-3-member', parentRoleKey: 'stage-2-a' });
const invalidValidation = api.validateDraft(invalidDraft);
assert.strictEqual(invalidValidation.ok, false);
assert(invalidValidation.errors.some(error => error.code === 'CHARACTER_NOT_IN_LEGION'));
assert(invalidValidation.errors.some(error => error.code === 'MAX_MEMBERS_EXCEEDED'));

const serialized = api.serializeDraft(draft);
assert.strictEqual(serialized.legionName, '깡');
assert.strictEqual(serialized.expectedRevision, 7);
assert.strictEqual(serialized.stageCount, 3);
assert.strictEqual(serialized.stages[1].roles.length, 2);
assert.strictEqual(serialized.assignments.length, 3);
assert(serialized.assignments.every(item => Object.prototype.hasOwnProperty.call(item, 'parentRoleKey')));
assert(serialized.assignments.every(item => Object.prototype.hasOwnProperty.call(item, 'unaffiliated')));
assert.deepStrictEqual(Array.from(api.searchLegionMembers(draft, '조원'), item => item.characterName), ['조원하나']);
assert.strictEqual(api.searchLegionMembers(draft, '없는이름').length, 0);

for (const html of [pc, mobile]) {
  assert(html.includes('id="legionTreeEditorRoot"'));
  assert(html.includes('legion-tree-editor.js?cache=2026090105'));
  assert(html.includes('legion-tree.js?cache=2026090802'));
  assert(html.includes('legion-tree.css?cache=2026090707'));
  assert(html.includes('kinojo-supabase-features.js?cache=2026103101'));
  assert(html.indexOf('legion-tree-editor.js?cache=2026090105') < html.indexOf('legion-tree.js?cache=2026090802'));
}

for (const token of [
  'role="dialog"',
  'aria-modal="true"',
  '레기온 선택',
  '단계 수',
  '같은 단계 직급 추가',
  '직급 삭제',
  '구성원 조회',
  '최대 인원',
  'data-editor-member-query',
  'data-editor-member-search',
  'data-editor-assign-result',
  'data-editor-legion',
  '상위 소속',
  '자동 직속',
  '무소속 (상위 부서 없음)',
  '소속 외 (독립 부서)',
  '기본 조직도로 초기화',
  'data-editor-cancel',
  'data-editor-save ',
  "event.key==='Escape'",
  "event.key==='Enter'&&event.target?.id==='legionTreeEditorStageCount'",
  "event.key!=='Tab'",
  "document.body.classList.add('legion-tree-editor-open')",
  'Server가 권한·revision·조직 무결성을 다시 확인하고 한 transaction으로 반영합니다.',
  'readbackVerified',
  'saveLegionTreeOrganization',
  'PARENT_NOT_IMMEDIATE_STAGE',
  'CHARACTER_NOT_IN_LEGION',
  'MAX_MEMBERS_BELOW_OCCUPANCY',
  'const validation=validateDraft(draft)',
  'focusValidationError(validation.errors[0])',
  "behavior:reduceMotion?'auto':'smooth'"
]) {
  assert(editorScript.includes(token), 'editor contract missing: '+token);
}

assert(pageScript.includes('window.KinojoLegionTreeEditor?.setModel?.(model)'));
assert(pageScript.includes('window.KinojoLegionTreeEditor.open({opener:event.currentTarget})'));
assert(pageScript.includes('syncManagementControls()'));
assert(pageScript.includes('if(!canManageLegionTree())'));
assert(editorScript.includes('window.KinojoSupabase'));
assert(!editorScript.includes('invokeEdgeFunction'));
assert(!editorScript.includes('fetch('));
assert(editorScript.indexOf('const validation=validateDraft(draft)') < editorScript.indexOf('saveRunning=true'), 'local pre-save validation must run before save lock/network');
assert(featureScript.includes("action:'organization-save'"));
assert(featureScript.includes("action:'organization-reset'"));
assert(featureScript.includes('saveLegionTreeOrganization'));
for (const token of [
  "const API_VERSION='1.13'",
  "const ORGANIZATION_DATABASE_CONTRACT='460'",
  "actions:['character-search','character-add','organization-save','organization-reset','family-search','family-load','family-save','family-plan']",
  "rpc('kinojo_legion_tree_organization_save_v460'",
  'organizationReadbackConnected:true'
]) assert(edgeScript.includes(token), 'Edge organization contract missing: '+token);
for (const token of [
  'kinojo_legion_tree_save_core_v453',
  'kinojo_legion_tree_organization_save_v453',
  'kinojo_legion_tree_configured_stages_v453',
  'stage_names jsonb',
  "'REVISION_CONFLICT'",
  "'RESET_TO_DEFAULT'",
  "'ORGANIZATION_SAVED'",
  'delete from private.legion_tree_assignments',
  "grant execute on function public.kinojo_web_get_legion_tree() to anon, authenticated, service_role"
]) assert(migration.includes(token), 'DB453 organization contract missing: '+token);
for (const token of [
  'kinojo_legion_tree_save_core_v459',
  'kinojo_legion_tree_organization_save_v459',
  "'AFFILIATION_CONFLICT'",
  "'UNAFFILIATED_NOT_ALLOWED_TOP_STAGE'",
  "'affiliationContract', 'immediate_upper_or_explicit_unaffiliated'",
  'set parent_role_id = null',
  'grant execute on function public.kinojo_legion_tree_organization_save_v459'
]) assert(affiliationMigration.includes(token), 'DB459 affiliation contract missing: '+token);
for (const token of [
  'is_unaffiliated boolean not null default false',
  'kinojo_legion_tree_save_core_v460',
  'kinojo_legion_tree_organization_save_v460',
  'kinojo_legion_tree_configured_stages_v460',
  "'defaultAffiliation', g.parent_role_id is null and not g.is_unaffiliated",
  "v_role_stage = p_stage_count",
  "'affiliationContract', 'immediate_upper_or_terminal_default_or_explicit_unaffiliated'",
  'grant execute on function public.kinojo_legion_tree_organization_save_v460'
]) assert(terminalAffiliationMigration.includes(token), 'DB460 terminal default affiliation contract missing: '+token);
assert(css.includes('.legion-tree-editor-root{position:fixed;inset:0;z-index:50020'));
assert(css.includes('.legion-tree-editor-dialog{position:relative;width:min(560px,100%)'));
assert(css.includes('@media(max-width:760px)'));
assert(css.includes('.legion-tree-editor-dialog :is(button,input,select):focus-visible'));
assert(css.includes('.legion-tree-editor-member-search'));
assert(css.includes('.legion-tree-editor-parent[data-parent-mode="automatic"] select'));
assert(css.includes('[aria-invalid="true"]'));
assert(css.includes('@media(prefers-reduced-motion:reduce)'));

console.log('legion-tree editor contract: PASS');
