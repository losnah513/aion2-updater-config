window.ArcanaApp = window.ArcanaApp || {};

ArcanaApp.gearPlan = {
  gearNames: {
    Helmet:'투구', Shoulder:'견갑', Torso:'흉갑', Pants:'각반', Gloves:'장갑', Boots:'장화',
    Cape:'망토', Necklace:'목걸이', Earring1:'귀걸이 1', Earring2:'귀걸이 2'
  },

  read(snapshot, classKey) {
    const sources = snapshot.skillSources;
    if (!Array.isArray(sources?.parts)) return null;
    const data = ArcanaApp.classSelector.resolveClassSkillData(classKey);
    const norm = value => value.normalize('NFKC').replace(/\s+/g,'');
    const names = new Map([...data.active,...data.passive].map(name => [norm(name),name]));
    const rings = { ring1:[], ring2:[] }, cards = {}, gear = {}, stats = {};
    const types = ArcanaApp.state.arcanaTypes;
    const issues = [];
    for (const part of sources.parts) {
      const key = part.slot;
      const slots = part.skills.map(s => ({skill:names.get(norm(s.name)) || s.name, level:Number(s.level)}));
      if (key === 'Ring1' || key === 'Ring2') {
        rings[key.toLowerCase()] = slots;
        if (slots.some(s => !data.active.includes(s.skill) || s.level !== 1) || slots.length > 6) issues.push(part.name);
      } else if (Object.hasOwn(this.gearNames,key)) {
        gear[key] = slots;
        stats[key] = part.stats || [];
      } else if (/^Arcana\d+$/.test(key)) {
        const type = types.find(name => part.name.endsWith(name)) || types[Number(key.slice(6))-1];
        if (!type) { if (slots.length) issues.push(part.name); continue; }
        if (cards[type] || slots.length > 4) issues.push(part.name);
        cards[type] = slots;
      }
    }
    const pool = ArcanaApp.classSelector.buildArcanaSkillRules(data.active,data.passive);
    for (const [card,slots] of Object.entries(cards)) {
      if (slots.some(s => !pool[card].includes(s.skill) || s.level < 1 || s.level > 4) ||
          new Set(slots.map(s=>s.skill)).size !== slots.length ||
          slots.reduce((v,s)=>v+s.level-1,0)>5) issues.push(card);
    }
    if (issues.length) throw new Error('장착 옵션을 확인할 수 없어요. ' + issues.join(', '));
    return { rings, cards, gear, stats };
  },

  // Enumerate one skill's legal distribution, then fit all selected skills
  // into the same card slots and growth points. Unselected options stay when possible.
  solve({cards, rings, gear, stats = {}, targets, pools, types, manual = false, limit = 1600000}) {
    const parts = [...types,'ring1','ring2'];
    const original = parts.map(k => (cards[k] || rings[k] || []).filter(x=>x.skill));
    const caps = original.map((list,i) => i<6 ? 4 : (list.length || (manual ? 6 : 0)));
    const baseline = original.map(list => new Map(list.map(x=>[x.skill,x.level])));
    const names = new Set(targets.map(t=>t.skill));
    const other = original.map(list=>list.filter(s=>!names.has(s.skill)).sort((a,b)=>a.level-b.level));
    const gearKeys = Object.keys(this.gearNames).filter(k=>gear[k]);
    // Lexicographic cost: total edits, other equipment edits, ring edits.
    // One fewer edit always wins, even over keeping every equipped item.
    const ringRadix = caps[6] + caps[7] + 1;
    const gearRadix = gearKeys.length * targets.filter(t=>t.passive).length + 1;
    const cost = (count, gearCount, ringCount) =>
      (count * gearRadix + gearCount) * ringRadix + ringCount;
    const activeNeed = targets.filter(t=>!t.passive).reduce((n,t)=>n+Math.max(0,t.goal-t.base),0);
    let shared = 0;
    const tasks = [];
    for (const t of targets) {
      const {skill,passive,goal,base}=t;
      const wearing = gearKeys.filter(k=>gear[k].some(s=>s.skill===skill));
      const eligible = parts.map((p,i)=>i).filter(i=>i<6 ? pools[parts[i]]?.includes(skill) : !passive && caps[i]);
      const need = Math.max(0,goal-base);
      const required = passive ? Math.max(0,need-gearKeys.length) : need;
      const max = base + (passive?gearKeys.length:0) + eligible.reduce((s,i)=>s+(i<6?4:1),0);
      if (max<goal) return {reason:skill+' 기준 '+base+'에서 현재 부위로 가능한 상한은 '+max+'레벨이에요.'};
      if (passive) shared += Math.max(0,required-4);
      const options = [];
      const values = parts.map(()=>0);
      function enumerate(j,total) {
        if (j<eligible.length) {
          const i=eligible[j];
          for(let v=0;v<=(i<6?4:1);v++){
            values[i]=v;
            enumerate(j+1,total+v);
          }
          values[i]=0;
          return;
        }
        if(total<required) return;
        const add = passive ? Math.max(0,need-total-wearing.length) : 0;
        const excess = total + (passive ? wearing.length + add : 0) - need;
        // Surplus is useful only for preserving existing options.
        if(excess>0 && values.some((v,i)=>v && v!==baseline[i].get(skill))) return;
        const put = [], lost = [];
        for(let i=0;i<parts.length;i++){
          if(values[i]) put.push([i,values[i]]);
          if(baseline[i].has(skill) && values[i]!==baseline[i].get(skill)) lost.push(i);
        }
        const added = put.filter(([i,v])=>baseline[i].get(skill)!==v).length;
        const lostRings = lost.filter(i=>i>=6).length;
        const newRings = put.filter(([i,v])=>i>=6 && baseline[i].get(skill)!==v).length;
        options.push({put,add,excess,
          lower:cost(add+lost.length,add,lostRings),
          score:cost(add+Math.max(lost.length,added),add,Math.max(lostRings,newRings))});
      }
      enumerate(0,0);
      options.sort((a,b)=>a.score-b.score || a.excess-b.excess || a.put.length-b.put.length);
      tasks.push({...t,options,wearing});
    }
    const ceiling = 36 + caps[6]+caps[7]-shared;
    if(activeNeed>ceiling) return {reason:'액티브에 '+activeNeed+'점이 필요해요. 반지 '+(caps[6]+caps[7])+'칸과 카드 36점 중 패시브가 공용 카드에서 최소 '+shared+'점을 써서 최대 '+ceiling+'점까지 가능해요.'};
    tasks.sort((a,b)=>a.options.length-b.options.length);
    const used = parts.map(()=>0), growth = parts.map(()=>0), chosen=[];
    let best=null, attempts=0, limited=false;
    // Preserve the original optimum search before exploring trade-offs.
    let exploring=false, extraLimit=0;
    const frontier=[];
    const dominates=(a,b)=>a.cardCount<=b.cardCount && a.ringCount<=b.ringCount && a.gearCount<=b.gearCount;
    function keep(candidate) {
      if (frontier.some(p=>dominates(p,candidate) &&
          (p.score!==candidate.score || p.pieces<=candidate.pieces)))return;
      for(let i=frontier.length-1;i>=0;i--)if(dominates(candidate,frontier[i]))frontier.splice(i,1);
      frontier.push(candidate);
    }
    const shouldSkip=bound=>exploring ? bound>=extraLimit : bound>=(best?.score??Infinity);
    const minimum = [0];
    for(const t of tasks.slice().reverse()) minimum.unshift(minimum[0]+Math.min(...t.options.map(o=>o.lower)));
    // Upper bound per remaining destination (one slot per skill). This
    // prunes e.g. two compass skills that cannot spend all nine points.
    const availability = tasks.map((_,index)=>parts.map((k,i)=>tasks.slice(index)
      .filter(t=>i<6 ? pools[k]?.includes(t.skill) : !t.passive).length));
    const demand = tasks.map((_,index)=>tasks.slice(index).reduce((n,t)=>
      n+Math.max(0,t.goal-t.base-(t.passive?gearKeys.length:0)),0));
    const full=original.every((list,i)=>list.length===caps[i]);
    const memo=tasks.map(()=>new Map());
    function visit(index,lower) {
      if(limited || shouldSkip(lower+minimum[index])) return;
      if(index===tasks.length) {
        let cardCount=0,ringCount=0,pieces=0;
        const result=parts.map((p,i)=>{
          const list=[];
          for(let j=0;j<tasks.length;j++) {
            const pair=chosen[j].put.find(([k])=>k===i);
            if(pair)list.push({skill:tasks[j].skill,level:pair[1]});
          }
          let left=5-growth[i];
          for(const slot of other[i]){
            if(list.length===caps[i])break;
            if(slot.level-1<=left){ list.push(slot); left-=slot.level-1; }
          }
          const edits=Math.max(original[i].length,list.length)-list.filter(x=>baseline[i].get(x.skill)===x.level).length;
          if(edits)pieces++;
          if(i<6)cardCount+=edits;
          else ringCount+=edits;
          return list;
        });
        const gearCount=chosen.reduce((n,o)=>n+o.add,0);
        const count=cardCount+ringCount+gearCount;
        const score=cost(count,gearCount,ringCount);
        const candidate={score,count,cardCount,ringCount,gearCount,pieces,result,chosen:chosen.slice()};
        if(!best || score<best.score)best=candidate;
        keep(candidate);
        return;
      }
      let room=0, hash=0;
      for(let i=0;i<parts.length;i++){
        const free=Math.min(caps[i]-used[i],availability[index][i]);
        room+=free+(i<6?Math.min(free*3,5-growth[i]):0);
        hash=hash*40+used[i]*6+growth[i];
      }
      if(room<demand[index])return;
      if(full && exploring){
        // Prefixes with different ring or gear edits can lead to distinct routes.
        hash=hash*gearRadix*ringRadix+(lower%(gearRadix*ringRadix));
      }
      if(full){
        if((memo[index].get(hash)??Infinity)<=lower)return;
        memo[index].set(hash,lower);
      }
      for(const opt of tasks[index].options){
        if(++attempts>limit){limited=true;return;}
        const bound=lower+opt.lower;
        if(shouldSkip(bound+minimum[index+1]))continue;
        if(opt.put.some(([i,v])=>used[i]>=caps[i] || growth[i]+v-1>5)) continue;
        for(const [i,v] of opt.put){used[i]++;growth[i]+=v-1;}
        chosen[index]=opt;
        visit(index+1,bound);
        for(const [i,v] of opt.put){used[i]--;growth[i]-=v-1;}
        if(limited || (!exploring && best?.score===minimum[0]))return;
      }
    }
    visit(0,0);
    if(!best)return {reason:limited?'탐색 한도 안에서 조합을 찾지 못했어요. 목표 수를 줄여 다시 확인해 주세요.':'카드별 스킬 종류와 성장 한도 안에서 동시에 달성할 수 없어요.'};
    const allowance=best.count<=3?1:2;
    const firstLimited=limited;
    if(best.count && !limited){
      exploring=true;
      extraLimit=cost(best.count+allowance+1,0,0);
      memo.forEach(m=>m.clear());
      attempts=0;
      visit(0,0);
    }
    const describe=best=>{
    const advice=[], edits=[], affected={cards:0,rings:0,armor:0,accessories:0};
    const changedGear=new Set(), reserved=new Map();
    const labelGear=k=>['Necklace','Earring1','Earring2'].includes(k)?'accessories':'armor';
    const candidates=k=>(stats[k]||[]).filter(x=>x.name).slice().sort((a,b)=>{
      // Prefer a utility option as a candidate. This is not an automatic reroll.
      const priority=x=>/저항|받는 치유량/.test(x.name)?0:/방어력|내성|철벽/.test(x.name)?1:2;
      return priority(a)-priority(b);
    });
    const note=(part,from,to)=>{edits.push({part,from,to});advice.push(part+' · '+from+' → '+to);};
    const rows=tasks.map((t,j)=>{
      const opt=best.chosen[j];
      if(opt.add){
        const available=gearKeys.filter(k=>!t.wearing.includes(k)).sort((a,b)=>
          Number(changedGear.has(b))-Number(changedGear.has(a)) || gear[a].length-gear[b].length);
        for(const k of available.slice(0,opt.add)){
          if(!changedGear.has(k))affected[labelGear(k)]++;
          changedGear.add(k);
          const idx=reserved.get(k)||0;
          reserved.set(k,idx+1);
          const stat=candidates(k)[idx];
          const from=stat ? [stat.name,stat.value].filter(v=>v!=null).join(' ')+' (후보)' : '교체 가능 옵션 확인';
          note(this.gearNames[k],from,t.skill+' +1');
        }
      }
      const equipment=t.passive?t.wearing.length+opt.add:opt.put.filter(([i])=>i>=6).length;
      const total=opt.put.reduce((n,[i,v])=>n+(i<6?v:0),0);
      const owned=baseline.slice(0,6).reduce((sum,map)=>sum+(map.get(t.skill)||0),0);
      const finalLevel=t.base+equipment+total;
      return {skill:t.skill,targetLevel:t.goal,current:t.learned,bonus:t.board,equipment,owned,cardTotal:total,recommended:total-owned,finalLevel,achieved:finalLevel>=t.goal,over:Math.max(0,finalLevel-t.goal),shortage:0};
    });
    const format=x=>x.skill+' +'+x.level;
    for(let i=0;i<parts.length;i++){
      const list=best.result[i],old=original[i];
      const diff=(a,b)=>a.filter(x=>!b.some(y=>x.skill===y.skill&&x.level===y.level));
      const before=diff(old,list),after=diff(list,old);
      if(!before.length&&!after.length)continue;
      const name=i<6?parts[i]:'반지 '+(i-5);
      affected[i<6?'cards':'rings']++;
      // Pair level adjustments with the same skill before matching replacements.
      for(const oldSlot of before.slice()){
        const j=after.findIndex(s=>s.skill===oldSlot.skill);
        if(j<0)continue;
        note(name,format(oldSlot),format(after.splice(j,1)[0]));
        before.splice(before.indexOf(oldSlot),1);
      }
      for(let j=0;j<Math.max(before.length,after.length);j++){
        note(name,before[j]?format(before[j]):'빈 슬롯',after[j]?format(after[j]):'슬롯 비우기');
      }
    }
    const label=Object.entries({cards:'아르카나',rings:'반지',armor:'방어구',accessories:'장신구'})
      .filter(([key])=>affected[key]).map(([key,name])=>name+' '+affected[key]+'개').join(' / ') || '현재 세팅 유지';
    advice.unshift(best.count
      ? (firstLimited?'탐색 한도 내 제안':'변경 제안')+' · 옵션 '+best.count+'곳 변경'
        +' (아르카나 '+best.cardCount+' · 반지 '+best.ringCount+' · 기타 장비 '+best.gearCount+')'
      : '현재 옵션을 모두 유지해도 목표를 달성해요.');
    advice.push('입력한 반지 칸 수와 장착 부위 기준이에요. 장비 +1은 기존 옵션을 교체할 수 있다는 가정이며, 재설정 비용은 포함하지 않아요.');
    return {cards:Object.fromEntries(types.map((k,i)=>[k,best.result[i]])),meta:{rows,advice,ok:true,gearPlan:true,edits,label,affected,
      changes:{total:best.count,cards:best.cardCount,rings:best.ringCount,gear:best.gearCount}},limited:firstLimited||limited};
    };
    const routes=[];
    for(const candidate of frontier.sort((a,b)=>a.score-b.score)){
      if(candidate.count>best.count+allowance)continue;
      const route=describe(candidate);
      if(routes.some(r=>r.meta.label===route.meta.label))continue;
      if(route.meta.rows.every(r=>r.achieved))routes.push(route);
      if(routes.length===3)break;
    }
    return {...routes[0],routes};
  }
};

Object.assign(ArcanaApp.gearPlan, {
  render() {
    const a=ArcanaApp, s=a.state, panel=document.getElementById('arcanaPassivePanel');
    const sw=document.getElementById('arcanaSwitchSkills');
    if(!panel || !sw)return;
    const passive=Boolean(s.showPassive);
    document.getElementById('arcanaSaveCharacterLevels').textContent=passive
      ? (s.characterSkillsSaved?'액티브 수정':'액티브 저장')
      : (document.getElementById('arcanaSaveCharacterLevels').dataset.editMode==='saved'?'수정하기':'스킬 선택 저장');
    const picked=s.passiveTargets || (s.passiveTargets=[]);
    sw.textContent=passive?'패시브 ⇄ 액티브':'액티브 ⇄ 패시브';
    sw.setAttribute('aria-pressed',String(passive));
    sw.setAttribute('aria-label',passive?'액티브 스킬로 전환':'패시브 스킬로 전환');
    sw.onclick=()=>{s.showPassive=!passive;this.render();};
    panel.hidden=!passive;
    document.getElementById('arcanaTargetSkillList').hidden=passive;
    document.getElementById('arcanaTargetCountText').hidden=passive;
    const list=document.getElementById('arcanaPassives');
    list.replaceChildren();
    if(!passive)return;
    const hint=document.getElementById('arcanaPassiveHint');
    hint.textContent=(s.importedCharacter?'장착 부위 기준':'직접 입력 · 방어구·장신구 10부위 가정')+' · 액티브와 함께 분석해요.';
    for(const skill of s.passiveSkills){
      const row=s.importedCharacter?.rows.find(r=>r.name===skill && r.category==='Passive');
      const index=picked.indexOf(skill);
      const button=document.createElement('button');
      button.type='button';
      button.className='arcana-choice plan-passive';
      button.setAttribute('aria-pressed',String(index>=0));
      button.disabled=Boolean(s.importedCharacter && !row?.valid);
      const label=document.createElement('span'),level=document.createElement('small');
      label.textContent=skill;
      level.textContent=(row?'현재 '+row.official:'기준 14')+(index>=0?' → '+(index===0?36:32):'');
      button.append(label,level);
      button.onclick=()=>{
        if(index>=0)picked.splice(index,1);
        else if(picked.length<2)picked.push(skill);
        else {hint.textContent='패시브 목표는 두 개까지 선택해요.';return;}
        this.render();
        a.app.resetRecommendation();
        a.app.updateRecommendationButtonState();
      };
      list.append(button);
    }
  },

  generate() {
    const a=ArcanaApp, s=a.state, profile=s.importedCharacter;
    const targets=s.selectedTargetSkills.map(skill=>({
      skill,goal:s.targetSkillLevels[skill],base:a.skillTargetRules.basis(skill),
      learned:profile?.breakdown[skill]?.learned??10,board:profile?.breakdown[skill]?.board??4
    }));
    for(const [index,skill] of (s.passiveTargets||[]).entries()){
      const row=profile?.rows.find(r=>r.category==='Passive'&&r.name===skill);
      if(profile && !row?.valid)throw new Error(skill+'의 기준 레벨을 확인해 주세요.');
      targets.push({skill,passive:true,goal:index===0?36:32,base:row?.basis??14,learned:row?.learned??10,board:row?.board??4});
    }
    const gear=profile?.equipped?.gear || Object.fromEntries(Object.keys(this.gearNames).map(k=>[k,[]]));
    const plan=this.solve({cards:s.ownedCards,rings:s.equipmentOptions,gear,stats:profile?.equipped?.stats,targets,pools:s.skillsByArcana,types:s.arcanaTypes,manual:!profile});
    if(plan.reason) throw new Error(plan.reason);
    for(const route of plan.routes){
    if(profile && s.passiveTargets?.length) {
      route.meta.advice.unshift(...route.meta.rows.filter(row => row.targetLevel>20).map(row =>
        row.skill+' · 기준 '+(row.current+row.bonus)+' + 장비 '+row.equipment+' + 카드 '+row.owned+' = '+row.finalLevel));
    }
    if(!profile)route.meta.advice.push('직접 입력은 장비 10부위와 미입력 반지당 6칸을 가정해요.');
    }
    return plan;
  }
});
