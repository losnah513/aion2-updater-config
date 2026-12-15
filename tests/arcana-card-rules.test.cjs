const assert = require('node:assert/strict');
global.window=global;
global.localStorage={getItem:()=>null};
for (const moduleName of ['state','api','classService','classSelector','skillTargetRules','gearPlan']) {
  require('../arcana/js/'+moduleName+'.js');
}
const a=ArcanaApp,s=a.state;
Object.assign(s,a.api.getFallbackData());
assert.equal(a.classService.list.length,9);
for (const {key} of a.classService.list) {
  const {active,passive}=a.classSelector.resolveClassSkillData(key);
  const groups=a.classSelector.buildArcanaSkillRules([...active].reverse(),[...passive].reverse(),key);
  for (const [first,second,source,count] of [['양피지','나침반',active,6],['종','거울',passive,5]]) {
    assert.equal(groups[first].length,count,key);
    assert.equal(groups[second].length,count,key);
    assert.deepEqual([...groups[first],...groups[second]].sort(),[...source].sort(),key);
  }
  for(const type of ['성배','천칭']) assert.equal(groups[type].length,22);
}
for(const [key,type,skills] of [
  ['cleric','양피지',['단죄']],['cleric','나침반',['재생의 빛']],
  ['templar','종',['격앙']],['templar','거울',['생존 의지']],
  ['ranger','양피지',['파열 화살','폭발의 덫','속사']],['ranger','나침반',['조준 화살','제압 화살','광풍 화살']],
  ['elementalist','양피지',['공간 지배']],['elementalist','나침반',['영혼의 절규']],
  ['elementalist','종',['정령 교감','원소 결집']],['elementalist','거울',['연속 역류','회생의 계약']]
]) {
  a.classSelector.applyClassSkillData(key);
  for(const skill of skills) assert.ok(s.skillsByArcana[type].includes(skill),key+' '+skill);
}
s.currentClassKey='cleric';
a.classSelector.applyClassSkillData('cleric');
const parts=[
  {slot:'Arcana2',name:'활력의 양피지',skills:[{name:'단죄',level:2},{name:'재생의 빛',level:1}]},
  {slot:'Arcana3',name:'나침반',skills:[{name:'벼락 난사',level:1}]},
  {slot:'Arcana7',name:'주사위',skills:[]},
  {slot:'Ring1',name:'반지',skills:[{name:'단죄',level:1}]}
];
const equipped=a.gearPlan.read({skillSources:{parts}},'cleric');
assert.equal(equipped.issues.length,1);
assert.match(equipped.issues[0],/활력의 양피지.*재생의 빛.*나침반/);
assert.deepEqual(equipped.heldCards,['양피지']);
s.importedCharacter={equipped,levels:{단죄:14},breakdown:{단죄:{equipment:1,learned:10,board:4}},rows:[]};
s.ownedCards=equipped.cards;
s.equipmentOptions=equipped.rings;
s.selectedTargetSkills=['단죄'];
s.targetSkillLevels={단죄:20};
s.passiveTargets=[];
for (const route of a.gearPlan.generate().routes) {
  assert.deepEqual(route.cards.양피지,[{skill:'단죄',level:2}]);
  assert.ok(!route.meta.edits.some(e=>e.part==='양피지'));
  const row=route.meta.rows[0];
  assert.equal(row.finalLevel,20);
  assert.equal(row.finalLevel,14+row.cardTotal+row.equipment);
}
console.log('9 classes, 16 corrected assignments and partial import checks passed');
