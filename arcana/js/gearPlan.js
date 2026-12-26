window.ArcanaApp = window.ArcanaApp || {};

ArcanaApp.gearPlan = {
  gearNames: {
    Helmet:'투구', Shoulder:'견갑', Torso:'흉갑', Pants:'각반', Gloves:'장갑', Boots:'장화',
    Cape:'망토', Necklace:'목걸이', Earring1:'귀걸이 1', Earring2:'귀걸이 2'
  },

  // Only observed options are spendable. Expansion is a separate ring-only prerequisite.
  ringPlan(item,n){
    const name=item?.name||'',grade=item?.grade;
    const crafted=/룡왕의 반지$/.test(name);
    const standard=/^(흩어진 광휘|비상하는 데바|초월하는 데바|용암 심장|아티엘|고뇌하는 바카르마|아칸 천부장|아칸 백부장|침식된 잔영)의 반지$/.test(name);
    const base=(grade==='Unique'?4:grade==='Epic'?5:0);
    const expected=base?base+Number(crafted&&base===5):0;
    if(!item||n!==item.capacity||n<4||n>7)return {capacity:n};
    if(grade==='Unique'&&n===5||item.expanded===true||n===7||expected&&n===expected+1&&(standard||crafted))
      return {capacity:n,expanded:true};
    const confirmed=item.expanded===false&&!!base && [4,5,6].includes(n) && (!base||n===base||n===base+1);
    const inferred=!!base&&n===expected&&(standard||crafted||n===4||n===5&&base===5);
    return {capacity:n+Number(n<7&&(confirmed||inferred)),expanded:false};
  },

  // Lower values are spent first. Match whole stat names, not critical
  // resistance, damage amplification, or the separate attack increase stat.
  statRank(label){
    const name=String(label).normalize('NFKC').replace(/\s*[+-]?[\d,.]+%?\s*$/,'').replace(/\s/g,'');
    return name==='공격력'?3:name==='치명타'?2:name==='명중'?1:0;
  },

  // Preserve the chosen skill totals and stat priority, then place the
  // surviving stats on transferable-risk slots instead of new skills.
  placeSkills(meta,input,caps){
    const suffix=' (추가 슬롯)',notes=[],risk=[],kept=[];
    const display=e=>e.part+' · '+e.from+' → '+e.to;
    const requested=new Set(input.targets.map(t=>t.skill+' +1'));
    const mapSlots=(part,slots,ring)=>{
      if(!slots.some(s=>s.added))return;
      const changes=meta.edits.filter(e=>e.part===part);
      for(const edit of changes){
        const slot=slots.find(s=>!s.edit&&s.source===edit.from);
        if(slot)slot.edit=edit;
      }
      for(const extra of slots.filter(s=>s.added)){
        const skill=extra.edit?.to??extra.label;
        // Existing options cost nothing to keep. Never pay for a swap
        // solely to relocate an equipped skill, even on a locked ring.
        if(!extra.edit || skill===extra.label){
          if(!extra.stat)kept.push(part+' · '+skill.replace(/ \+\d+$/,''));
          continue;
        }
        if(!requested.has(skill))continue;
        const regular=slots.filter(s=>!s.added&&!s.edit&&s.stat)
          .sort((a,b)=>this.statRank(b.label)-this.statRank(a.label))[0];
        if(!regular){
          risk.push(part+' · '+skill.replace(/ \+1$/,''));
          continue;
        }
        const prior=extra.edit;
        meta.advice=meta.advice.filter(v=>v!==display(prior));
        const move={part,from:regular.source,to:skill};
        regular.edit=move;
        const stat=regular.label==='빈 슬롯'?'슬롯 비우기':regular.label;
        const back={part,from:extra.source,to:stat};
        const replacement=stat===extra.label?[move]:[move,back];
        meta.edits.splice(meta.edits.indexOf(prior),1,...replacement);
        meta.advice.push(...replacement.map(display));
        notes.push(part);
        if(ring&&!meta.replacement.includes(part))meta.replacement.push(part);
      }
    };
    for(const [i,key] of ['ring1','ring2'].entries()){
      const item=input.ringItems?.[key];
      if(!item?.options)continue;
      const labels=item.options.slice(),expanded=this.ringPlan(item,labels.length).expanded;
      if(labels.length<caps[i])labels.push('확장 슬롯');
      const extra=item.extraIndex??(expanded?labels.length-1:-1);
      mapSlots('반지 '+(i+1),labels.map((label,j)=>({
        label,source:(j+1)+'번 · '+label,stat:!input.rings[key].some(x=>label===x.skill+' +'+x.level),
        added:label==='확장 슬롯'||j===extra
      })),true);
    }
    for(const [key,part] of Object.entries(this.gearNames)){
      const slot=(label,added,stat)=>({label,source:label+(added?suffix:''),added,stat});
      mapSlots(part,[
        ...(input.gear?.[key]||[]).map(x=>slot(x.skill+' +'+x.level,x.added,false)),
        ...(input.stats?.[key]||[]).map(x=>slot([x.name,x.value].filter(v=>v!=null).join(' '),x.added,true))
      ],false);
    }
    if(risk.length||kept.length){
      meta.slotWarning='계승 시 사라질 수 있는 확장 슬롯 스킬 · '+[...kept,...risk].join(', ');
      meta.advice.unshift(meta.slotWarning);
    }
    if(notes.length){
      const edits=meta.edits.filter(e=>!input.types.includes(e.part));
      const count=re=>new Set(edits.filter(e=>re.test(e.part)).map(e=>e.part)).size;
      meta.affected.rings=count(/^반지 /);
      meta.affected.accessories=count(/^(귀걸이 |목걸이)/);
      meta.affected.armor=count(/^(?!반지 |귀걸이 |목걸이)/);
      meta.changes.rings=edits.filter(e=>e.part.startsWith('반지 ')).length;
      meta.changes.gear=edits.length-meta.changes.rings;
      meta.changes.total=meta.edits.length;
      meta.label=meta.label.replace(/현재 반지 유지|반지 옵션 \d+곳 변경/,meta.changes.rings?'반지 옵션 '+meta.changes.rings+'곳 변경':'현재 반지 유지').replace(' · 변경 없음','');
      meta.advice=meta.advice.filter(v=>!/^(변경 제안|탐색 한도 내 제안) · 옵션 |^현재 옵션/.test(v));
      meta.advice.unshift([...new Set(notes)].join(', ')+' · 계승을 고려해 스킬은 일반 슬롯에, 능력치는 확장 슬롯에 배치했어요. 능력치 수치는 기존 옵션 기준이에요.');
    }
    return risk.length;
  },


  priorities(key,job=ArcanaApp.state.currentClassKey){
    const core={
      Helmet:['강타','공격력 증가'],Shoulder:['치명타 피해 증폭','공격력 증가'],
      Torso:['피해 증폭','강타'],Gloves:['전투 속도','완벽'],Boots:['이동 속도','완벽'],
      Pants:['공격력 증가','완벽','피해 내성'],Cape:['강타','공격력 증가','완벽'],
      Necklace:['공격력 증가'],Earring:['완벽','공격력']
    };
    const slot=key.replace(/[12]$/,'');
    const keep=core[slot].slice();
    const third={Helmet:['cleric','sorcerer'].includes(job)?'받는 치유량':'공격력',
      Torso:'공격력',Shoulder:'공격력',Gloves:job==='templar'?'민첩':'공격력',Boots:'공격력'};
    if(slot==='Necklace'){
      keep.push(job==='ranger'?'치명타':'공격력');
      if(job==='templar')keep.push('막기');
      else if(['ranger','cleric','chanter','brawler'].includes(job))third.Necklace='명중';
      else if(job==='sorcerer')third.Necklace='치명타';
    }
    if(slot==='Earring'){
      if(job==='templar')keep.push('막기');
      else if(['cleric','ranger','sorcerer','brawler'].includes(job))third.Earring='치명타';
      else if(job==='chanter')third.Earring='명중';
    }
    return {keep,third:third[slot]};
  },

  read(snapshot, classKey) {
    const sources = snapshot.skillSources;
    if (!Array.isArray(sources?.parts)) return null;
    const data = ArcanaApp.classSelector.resolveClassSkillData(classKey);
    const norm = value => value.normalize('NFKC').replace(/\s+/g,'');
    const names = new Map([...data.active,...data.passive].map(name => [norm(name),name]));
    const ringItems = {}, rings = { ring1:[], ring2:[] }, cards = {}, gear = {}, stats = {}, gearMeta = {};
    const types = ArcanaApp.state.arcanaTypes;
    const issues = [], heldCards = [], cardNames = {};
    const pool = ArcanaApp.classSelector.buildArcanaSkillRules(data.active,data.passive,classKey);
    const seen = new Set();
    for (const part of sources.parts) {
      const key = part.slot;
      const slots = (Array.isArray(part.skills) ? part.skills : []).map(s => {
        const name = String(s?.name || '').trim();
        return {skill:names.get(norm(name)) || name, level:Number(s?.level),...(Object.hasOwn(this.gearNames,key)&&s?.added===true?{added:true}:{})};
      });
      if (Object.hasOwn(this.gearNames,key)) {
        gear[key] = slots;
        gearMeta[key]={grade:part.grade,slots:slots.length+(part.engravingStats||part.stats||[]).length};
        if(/^(Earring[12]|Necklace)$/.test(key)){
          if(part.name)gearMeta[key].name=String(part.name);
          if(/^https:\/\/assets\.playnccdn\.com\//.test(part.icon))gearMeta[key].icon=part.icon;
        }
        stats[key] = part.engravingStats || part.stats || [];
        // Older snapshots may have the slot count but no per-option flag.
        if(part.grade==='Unique' && gearMeta[key].slots===5 &&
           ![...slots,...stats[key]].some(x=>x.added)){
          if(stats[key].length)stats[key]=stats[key].map((x,i)=>i===stats[key].length-1?{...x,added:true}:x);
          else slots.at(-1).added=true;
        }
        continue;
      }
      const ring = key==='Ring1' || key==='Ring2';
      if (!ring && !/^Arcana\d+$/.test(key)) continue;
      const label = String(part.name || key).trim();
      const type = ring ? key.toLowerCase() : types.find(name=>label.endsWith(name)) || types[Number(key.slice(6))-1];
      const valid = [], used = new Set();
      let growth = 0;
      const warn = (skill,reason)=>{
        issues.push(label+' · '+(skill || '스킬명 없음')+' · '+reason);
        if (!ring && type && !heldCards.includes(type)) heldCards.push(type);
      };
      if (!type && !slots.length) continue; // Full snapshots include non-skill relics.
      if (!type || seen.has(type)) {
        warn(slots.map(s=>s.skill).join(', '),type?'같은 부위가 두 번 전달됐어요.':'카드 종류를 확인할 수 없어요.');
        continue;
      }
      seen.add(type);
      if(!ring && label.endsWith(type))cardNames[type]=label;
      if (!Array.isArray(part.skills)) warn('', '옵션 목록이 없어요.');
      for (const slot of slots) {
        const {skill,level} = slot;
        const max = ring ? 1 : 4;
        if (!(ring ? data.active : pool[type]).includes(skill)) {
          const other = !ring && ['양피지','나침반','종','거울'].find(k=>pool[k].includes(skill));
          warn(skill, other ? '현재 '+other+' 옵션으로 분류돼요.' : '현재 부위의 스킬 목록에 없어요.');
        } else if (!Number.isInteger(level) || level<1 || level>max) {
          warn(skill,'옵션 레벨 '+level+'이 허용 범위를 벗어났어요.');
        } else if (used.has(skill)) warn(skill,'중복 옵션이에요.');
        else if (valid.length >= (ring ? 7 : 4)) warn(skill,'슬롯 수를 초과했어요.');
        else if (growth+level-1>5) warn(skill,'성장 포인트가 5점을 넘어요.');
        else {
          valid.push(slot);
          used.add(skill);
          growth+=level-1;
        }
      }
      if (ring) {
        rings[type]=valid;
        const extras=part.ringStats || part.stats || [];
        const options=[...slots.map(x=>x.skill+' +'+x.level),...extras.map(x=>[x.name,x.value].join(' ').trim())];
        const flags=[...part.skills||[],...extras];
        const expanded=flags.some(x=>x.added===true)?true:flags.length&&flags.every(x=>x.added===false)?false:null;
        // The API groups skills and stats separately. Restore the added
        // option at the end before assigning display and edit numbers.
        let extraIndex=flags.findIndex(x=>x.added===true);
        if(extraIndex>=0){
          options.push(...options.splice(extraIndex,1));
          extraIndex=options.length-1;
        }
        ringItems[type]={expanded,...(extraIndex>=0?{extraIndex}:{}),options,capacity:options.length,statCount:extras.length,name:String(part.name || '').trim(),itemId:part.itemId,grade:part.grade||ArcanaApp.equipmentEditor?.ringCatalog?.[part.name]?.[0],icon:part.icon};
      }
      else cards[type]=valid;
    }
    stats.slotLayout=gearMeta;
    return { rings, cards, gear, stats, gearMeta, issues, heldCards, cardNames, ringItems };
  },

  // Use a class's own denominator. Ring and earring pairs count twice.
  pvePolicy() {
    const key=ArcanaApp.state.currentClassKey;
    const sample=ArcanaApp.pveSample?.[key];
    if(!sample)return null;
    const normalize=name=>String(name).normalize('NFKC').replace(/\s/g,'');
    const index=counts=>new Map(Object.entries(counts).map(([k,v])=>[normalize(k),v]));
    const passive=index(sample.passives), ring=index(sample.ringSkills);
    const data=ArcanaApp.classSelector.resolveClassSkillData(key);
    const known=new Set(data.passive.map(normalize));
    const high=0.8;
    const stats=new Map(Object.entries(sample.stats).map(([name,counts])=>[name,index(counts)]));
    return {
      n:sample.n, high,
      passive(skill){
        const name=normalize(skill);
        if(!known.has(name))return null;
        const count=passive.get(name)??0, total=sample.n*10;
        return {count,total,high:count/total>=high};
      },
      keepScore(skill){
        const name=normalize(skill);
        return known.has(name)?(passive.get(name)??0)/(10*sample.n):(ring.get(name)??0)/(2*sample.n);
      },
      stat(part,name){
        const slot=part.replace(/ [12]$/,'');
        const counts=stats.get(slot);
        if(!counts)return null;
        const total=sample.n*(['귀걸이','반지'].includes(slot)?2:1);
        const count=counts.get(normalize(name))??0;
        return {count,total,high:count/total>=high};
      }
    };
  },

  // Keep one cheapest physical assignment for each pair of passive gains.
  // A slot can be spent once, and a passive cannot be duplicated on one item.
  gearAllocation({gear,stats,gearMeta=stats?.slotLayout,targets,collect,policy=this.pvePolicy()}) {
    const skills=targets.filter(t=>t.passive).sort((a,b)=>b.goal-a.goal).map(t=>t.skill);
    // For several passives, reserve disjoint eligible options in target order.
    // All assignments are subsets of the same per-item reservation. Do not
    // enumerate the Cartesian product of 10 equipment counts per skill.
    if(!collect&&skills.length>2){
      const slots=skills.map(()=>[]);
      const worn=skills.map(skill=>Object.keys(this.gearNames).filter(k=>gear[k]?.some(x=>x.skill===skill)).length);
      const needs=skills.map((s,i)=>{const t=targets.find(t=>t.skill===s);return Math.max(0,t.goal-t.base-worn[i])});
      const available=Object.entries(gear).filter(([k])=>this.gearNames[k]).map(([key,items])=>{
        const options=[];
        this.gearAllocation({gear:{[key]:items},stats,gearMeta,targets,policy,collect:options});
        return {key,items,options};
      });
      for(const [i,skill] of skills.entries()){
        const eligible=available.filter(p=>p.options.length&&!p.items.some(x=>x.skill===skill));
        eligible.sort((a,b)=>Number(!!a.options[0].added)-Number(!!b.options[0].added)||a.options[0].cost-b.options[0].cost);
        for(const {key,options} of eligible.slice(0,needs[i])){
          const opt=options.shift();
          slots[i].push({key,skill,cost:opt.cost+(opt.added?10000000:0)+1,from:opt.from+(opt.added?' (추가 슬롯)':''),caution:opt.caution});
        }
      }
      const frontier=[Object.fromEntries(skills.map((s,i)=>[s,worn[i]+slots[i].length]))];
      return {skills,frontier,plans:{get(key){
        const counts=key.split(',').map(Number);
        if(counts.some((n,i)=>n>slots[i].length))return;
        const edits=counts.flatMap((n,i)=>slots[i].slice(0,n));
        return {counts,edits,cost:edits.reduce((s,e)=>s+e.cost,0)};
      }}};
    }
    const protectedNames=new Set(targets.map(t=>t.skill));
    const worn=skills.map(()=>0);
    let plans=new Map([[worn.join(','),{counts:worn.slice(),cost:0,edits:[]}]]);
    for(const key of Object.keys(this.gearNames)){
      if(!gear[key])continue;
      const missing=[], options=[];
      skills.forEach((skill,i)=>{
        if(gear[key].some(x=>x.skill===skill))worn[i]++;
        else missing.push(i);
      });
      if(!missing.length)continue;
      // Partial input without a full equipment snapshot has no reliable slot layout.
      if(!gearMeta?.[key]){
      const utility=['비행력','정신력자연회복','생명력자연회복','치명타저항','치명타방어력','막기','방어력','생명력'];
        for(const {skill,level} of gear[key]){
          if(!skill || level!==1 || protectedNames.has(skill))continue;
          const rate=policy?.passive(skill);
          if(!rate)continue;
          const label=rate.high?'주의 · 자주 쓰는 스킬':'목표 외 스킬';
          // A higher tier outweighs all lower-tier differences over 20 edits.
          options.push({from:skill+' +1 ('+label+' '+rate.count+'/'+rate.total+')',
            cost:(rate.high?100000000:0)+rate.count*10, caution:rate.high});
        }
        for(const {name,value} of stats[key]||[]){
          const index=utility.indexOf(String(name).replace(/\s/g,''));
          if(index<0)continue;
          const rate=policy?.stat(this.gearNames[key],name);
          if(!rate || rate.high || (ArcanaApp.state.currentClassKey==='templar' && utility[index]==='막기'))continue;
          const label=[name,value].filter(v=>v!=null).join(' ');
          const tier=index<3?100000:3000000;
          options.push({from:label+' (보조 옵션 '+rate.count+'/'+rate.total+')',
            cost:tier+Math.round(rate.count/rate.total*1000)+index});
        }
        options.sort((a,b)=>a.cost-b.cost);
      }else{
      const {keep,third}=this.priorities(key);
      const clean=x=>String(x||'').normalize('NFKC').replace(/\s/g,'');
      const core=keep.map(clean),attrs=stats?.[key]||[];
      const totalSlots=gearMeta[key].slots;
      if(totalSlots!==attrs.length+gear[key].length)continue;
      const actualBase=totalSlots-attrs.concat(gear[key]).filter(x=>x.added).length;
      const maxBase=Math.max(0,actualBase-core.length);
      const baseUsed=gear[key].filter(x=>!x.added&&protectedNames.has(x.skill)).length;
      for(const {skill,level,added} of gear[key]){
        if(!skill||level!==1||protectedNames.has(skill))continue;
        const rate=policy?.passive(skill);
        if(!rate)continue;
        options.push({from:skill+' +1',added,caution:rate.high,existingSkill:true,
          cost:(rate.high?100000:0)+Math.round(rate.count/rate.total*1000)});
      }
      for(const {name,value,added} of attrs){
        if(!clean(name)||core.includes(clean(name)))continue;
        const rate=policy?.stat(this.gearNames[key],name);
        if(!rate)continue;
        options.push({from:[name,value].filter(v=>v!=null).join(' '),added,
          // At most 20 edits in the two-passive search. One higher stat
          // outweighs all lower tiers, including added-slot penalties.
          cost:1e9*21**this.statRank(name)+(clean(name)===clean(third)?30000:0)+Math.round(rate.count/rate.total*1000)});
      }
      // Missing core stats may restrict new skill slots, but replacing an
      // existing non-target skill never consumes another slot.
      const free=Math.max(0,totalSlots-core.length-gear[key].filter(x=>protectedNames.has(x.skill)).length);
      const replacements=options.filter(o=>o.existingSkill);
      const regularSpace=Math.max(0,maxBase-baseUsed-replacements.filter(o=>!o.added).length);
      const order=(a,b)=>a.cost-b.cost || Number(!!a.added)-Number(!!b.added);
      const regular=options.filter(o=>!o.existingSkill&&!o.added).sort(order).slice(0,regularSpace);
      const extra=options.filter(o=>!o.existingSkill&&o.added);
      const attrsToSpend=regular.concat(extra).sort(order).slice(0,Math.max(0,free-replacements.length));
      options.splice(0,options.length,...replacements.sort(order),...attrsToSpend);
      }
      if(collect){collect.push(...options);continue}
      const next=new Map(plans);
      for(const plan of plans.values()){
        for(let mask=1;mask<(1<<missing.length);mask++){
          const picked=missing.filter((_,i)=>mask&(1<<i));
          if(picked.length>options.length)continue;
          const counts=plan.counts.slice(), edits=plan.edits.slice();
          let cost=plan.cost+1;
          picked.forEach((i,j)=>{
            counts[i]++;
            cost+=options[j].cost+(options[j].added?10000000:0);
            edits.push({key,skill:skills[i],from:options[j].from+(options[j].added?" (추가 슬롯)":""),caution:options[j].caution});
          });
          const id=counts.join(',');
          if(cost<(next.get(id)?.cost??Infinity))next.set(id,{counts,cost,edits});
        }
      }
      plans=next;
    }
    const all=[...plans.values()];
    const frontier=all.filter(p=>!all.some(q=>q!==p && p.counts.every((n,i)=>n<=q.counts[i])))
      .map(p=>Object.fromEntries(skills.map((skill,i)=>[skill,worn[i]+p.counts[i]])));
    return {skills,plans,frontier};
  },

  // Use the same priorities for feasibility, gear alternatives and ring comparisons.
  stages(targets){
    const steps=targets.map((t,i)=>({i,level:t.goal}));
    return steps.sort((a,b)=>this.priority(targets[a.i])-this.priority(targets[b.i]));
  },

  priority(t){
    return t.passive ? 100-t.goal : t.goal===20 ? 0 : 1;
  },

  compareLevels(steps,left,right){
    for(const {i,level} of steps){
      const value=n=>Math.min(level,n);
      const diff=value(left[i])-value(right[i]);
      if(diff)return diff;
    }
    return 0;
  },

  // Prove each prefix independently. A new skill may move every earlier
  // assignment, but cannot reduce a higher priority skill's attained level.
  fit(input, caps, budget) {
    const steps=this.stages(input.targets);
    if(input.allocation && !input.gearLimits){
      let best;
      for(const gearLimits of input.allocation.frontier){
        const trial=this.fit({...input,gearLimits},caps,budget);
        if(!best || this.compareLevels(steps,trial.targets.map(t=>t.goal),best.targets.map(t=>t.goal))>0)best=trial;
        if(budget.left<0 || best.targets.every(t=>t.goal===t.requested))break;
      }
      return {...best,limited:budget.left<0};
    }
    const {types, pools, gear, targets} = input;
    const gearCount=Object.keys(this.gearNames).filter(k=>gear[k]).length;
    const capacity=[4,4,4,4,4,4,...caps];
    const jobs=targets.map(t=>{
      const allowed=types.map((k,i)=>pools[k]?.includes(t.skill)?i:-1).filter(i=>i>=0);
      if(!t.passive)for(const i of [6,7])if(capacity[i])allowed.push(i);
      const base=t.base+(t.passive?(input.gearLimits?.[t.skill]??gearCount):0);
      const need=Math.max(0,t.goal-base);
      const byLevel=Array.from({length:need+1},()=>[]);
      const put=[];
      function list(index,n){
        if(n>need)return;
        if(index===allowed.length){byLevel[n].push(put.slice());return;}
        const i=allowed[index];
        for(let v=i<6?4:1;v>=0;v--){
          if(v)put.push([i,v]);
          list(index+1,n+v);
          if(v)put.pop();
        }
      }
      list(0,0);
      // Prefer +4/+2 on each shared card. For two passives in the same
      // exclusive pool, one +2 can become +3 to respect the five-point cap.
      const shared=t.passive && [36,32].includes(t.goal)
        ? allowed.filter(i=>types[i]==='성배'||types[i]==='천칭') : [];
      const deviation=put=>shared.reduce((n,i)=>{
        const v=put.find(([k])=>k===i)?.[1]||0;
        return n+(v-(t.goal===36?4:2))**2;
      },0);
      for(const variants of byLevel)variants.sort((a,b)=>deviation(a)-deviation(b)||a.length-b.length);
      return {t,base,allowed,byLevel,need,level:0};
    });
    const find=()=>{
      const order=jobs.filter(j=>j.level).sort((a,b)=>b.level-a.level || a.byLevel[a.level].length-b.byLevel[b.level].length);
      const left=capacity.slice(), growth=[5,5,5,5,5,5,0,0], chosen=new Map();
      const cache=order.map(()=>new Set());
      // Group interchangeable cards by which remaining skills they accept.
      const suffix=order.map((_,i)=>{
        const remaining=order.slice(i);
        const masks=remaining.map(j=>j.allowed.reduce((m,k)=>m|(1<<k),0));
        const groups=new Map();
        for(let k=0;k<8;k++){
          const key=(k<6?'c':'r')+masks.map(m=>Number(Boolean(m&(1<<k)))).join('');
          if(!groups.has(key))groups.set(key,[]);
          groups.get(key).push(k);
        }
        const cuts=[...new Set([...masks,255])].map(mask=>{
          const subset=remaining.filter((j,n)=>(masks[n]&mask)===masks[n]);
          return {need:subset.reduce((n,j)=>n+j.level,0),
            slots:left.map((_,k)=>subset.filter(j=>j.allowed.includes(k)).length)};
        });
        return {groups:[...groups.values()],cuts};
      });
      function visit(i){
        if(i===order.length)return true;
        const {groups,cuts}=suffix[i];
        for(const cut of cuts){
          let room=0;
          for(let k=0;k<8;k++){
            const n=Math.min(cut.slots[k],left[k]);
            room+=n+Math.min(n*3,growth[k]);
          }
          if(room<cut.need)return false;
        }
        const key=groups.map(g=>g.map(k=>left[k]*6+growth[k]).sort().join(',')).join('|');
        if(cache[i].has(key))return false;
        cache[i].add(key);
        const job=order[i];
        for(const variant of job.byLevel[job.level]){
          if(--budget.left<0)return false;
          if(variant.some(([k,v])=>!left[k]||growth[k]<v-1))continue;
          for(const [k,v] of variant){left[k]--;growth[k]-=v-1;}
          if(visit(i+1)){chosen.set(job.t.skill,variant);return true;}
          for(const [k,v] of variant){left[k]++;growth[k]+=v-1;}
        }
        return false;
      }
      return visit(0)?chosen:null;
    };
    let witness=new Map();
    for(const {i,level} of steps){
      const job=jobs[i];
      const previous=job.level;
      const wanted=Math.max(0,level-job.base);
      for(let n=wanted;n>previous;n--){
        job.level=n;
        const candidate=find();
        if(candidate){witness=candidate;break;}
        job.level=previous;
        if(budget.left<0)break;
      }
      if(budget.left<0)break;
    }
    return {witness,limited:budget.left<0,targets:jobs.map(j=>({...j.t,
      goal:Math.min(j.t.goal,j.base+j.level),requested:j.t.goal}))};
  },

  // Only suggest a trade if recalculating it improves this skill without
  // reducing any other target that was already attainable.
  trade(input,caps,match,index,budget){
    const rows=match.targets;
    const target=rows[index];
    for(let j=index-1;j>=0 && budget.left>0;j--){
      const donor=rows[j];
      if(donor.passive || donor.goal<=donor.base)continue;
      const reduced=donor.goal>16?16:donor.base;
      const trial=rows.map((t,i)=>({...t,goal:i===j?reduced:t.requested}));
      const check=this.fit({...input,targets:trial},caps,budget);
      if(check.limited || check.targets[index].goal<=target.goal ||
         check.targets.some((t,k)=>k!==j && t.goal<rows[k].goal))continue;
      const action=donor.goal>16?'20 → 16':'목표 해제';
      return donor.skill+' '+action+' 시 '+target.skill+' '+check.targets[index].goal+'레벨 가능';
    }
    return '';
  },

  // Keep requested levels intact. Only the working copy is reduced.
  reserveActives(scenario,trial,ringCaps){
    let joint;
    for(const t of trial)if(t.passive)t.goal=Math.min(t.base,t.requested);
    joint=ArcanaApp.jointFit({...scenario,targets:trial},ringCaps);
    if(joint)for(const t of trial.filter(t=>t.passive).sort((a,b)=>b.requested-a.requested)){
      let lo=t.goal,hi=t.requested;
      while(lo<hi){
        t.goal=Math.ceil((lo+hi)/2);
        const next=ArcanaApp.jointFit({...scenario,targets:trial},ringCaps);
        if(next){lo=t.goal;joint=next}
        else hi=t.goal-1;
      }
      t.goal=lo;
    }
    return joint;
  },

  recommend(input) {
    const {rings,manual}=input;
    const hasPassives=input.targets.some(t=>t.passive);
    const targets=[...input.targets].sort((a,b)=>this.priority(a)-this.priority(b));
    const protected20=targets.filter(t=>!t.passive&&t.goal===20);
    const steps=this.stages(targets);
    input={...input,targets,policy:this.pvePolicy()};
    if(!manual && input.stats && targets.some(t=>t.passive)){
      input={...input,allocation:this.gearAllocation(input)};
    }
    const expansions=[];
    const caps=['ring1','ring2'].map((key,i)=>{
      const item=input.ringItems?.[key];
      const n=ArcanaApp.kinoCaps?.[key]??(item?.capacity||Math.max(ArcanaApp.rules?.defaultSlots??6,rings[key].length));
      const cap=manual?n:this.ringPlan(item,n).capacity;
      if(cap>n)expansions.push('반지 '+(i+1)+' '+n+' → '+cap+'칸');
      return cap;
    });
    const original=[rings.ring1,rings.ring2];
    const blank=manual && original.every(slots=>!slots.length);
    // Move locked bonuses into the fixed equipment total exactly once.
    // Neither feasibility, optimization nor trade advice may spend a locked slot.
    const search=mask=>{
      const locked=original.map((_,i)=>!blank && !(mask & (1<<i)));
      const ringCaps=locked.map((lock,i)=>{
        if(lock)return 0;
        return caps[i];
      });
      const scenario={...input,
        rings:{ring1:locked[0]?[]:rings.ring1,ring2:locked[1]?[]:rings.ring2},
        targets:targets.map(t=>{
          const bonus=t.passive?0:original.reduce((n,list,i)=>
            n+(locked[i]?(list.find(x=>x.skill===t.skill)?.level||0):0),0);
          return {...t,base:t.base+bonus,fixed:(t.fixed||0)+bonus};
        })
      };
      let match=this.fit(scenario,ringCaps,{left:900000});
      if(hasPassives && match.targets.some(t=>t.goal<t.requested)){
        // A fixed gear reservation may miss an exchange. Prove each passive
        // against the whole active set before accepting a reduced solution.
        let trial=scenario.targets.map(t=>({...t,requested:t.goal}));
        let joint=ArcanaApp.jointFit({...scenario,targets:trial},ringCaps);
        if(!joint && protected20.length){
          joint=this.reserveActives(scenario,trial,ringCaps);
        }
        if(joint && this.compareLevels(steps,trial.map(t=>t.goal),match.targets.map(t=>t.goal))>=0){
          Object.assign(scenario,joint);
          match={targets:trial,witness:joint.witness};
        }
      }
      const plan=this.solve({...scenario,targets:match.targets,ringCaps,witness:match.witness,limit:650000});
      if(!plan.routes)throw new Error(plan.reason);
      const candidates=[];
      for(const route of plan.routes){
        const m=route.meta;
        locked.forEach((lock,i)=>{if(lock)route.rings[i]=original[i].map(x=>({...x}));});
        if(!blank && m.affected.rings!==locked.filter(v=>!v).length)continue;
        m.rows.sort((a,b)=>targets.findIndex(t=>t.skill===a.skill)-targets.findIndex(t=>t.skill===b.skill));
        m.rows.forEach((r,i)=>{r.priority=i+1;});
        m.done=m.rows.filter(r=>r.achieved).length;
        m.ok=m.done===targets.length;
        m.summary=m.done+' / '+targets.length+'개 달성';
        m.ranking=['액티브 20 우선 → 나머지 액티브 목표 → 패시브 목표', ...m.rows.map(r=>
          r.priority+'순위 '+r.skill+' · 예상 '+r.finalLevel+' / 목표 '+r.targetLevel+' · '+(r.achieved?'달성':r.shortage+' 부족'))];
        m.replacement=[];
        let ringStatLoss=0;
        if(!blank){
          m.label=[mask?'반지 옵션 '+m.changes.rings+'곳 변경':'현재 반지 유지',
            ...m.label.split(' / ').filter(x=>!x.startsWith('반지 ')&&x!=='현재 세팅 유지')].join(' · ');
          if(!mask && !m.changes.total)m.label='현재 반지 유지 · 변경 없음';
          route.rings.forEach((slots,i)=>{
            if(locked[i])return;
            const name='반지 '+(i+1);
            m.replacement.push(name);
            const key='ring'+(i+1);
            const item=input.ringItems?.[key];
            const existing=[...(item?.options || original[i].map(x=>x.skill+' +'+x.level))];
            const firstStat=item?.statCount==null?0:existing.length-item.statCount-
              Number(item.extraIndex===existing.length-1 && original[i].some(y=>existing.at(-1)===y.skill+' +'+y.level));
            if(existing.length<caps[i])existing.push('확장 슬롯');
            const edits=m.edits.filter(e=>e.part===name);
            const used=new Set();
            for(const edit of edits){
              const line=m.advice.indexOf(name+' · '+edit.from+' → '+edit.to);
              let pos=existing.findIndex((x,n)=>x===edit.from&&!used.has(n));
              if(edit.from==='빈 슬롯'){
                pos=existing.findIndex((x,n)=>x==='확장 슬롯'&&!used.has(n));
                if(pos<0)pos=existing.findIndex((x,n)=>x==='빈 슬롯'&&!used.has(n));
                if(pos<0){
                  for(const [n,x] of existing.entries()){
                    if(used.has(n)||original[i].some(y=>x===y.skill+' +'+y.level))continue;
                    if(n<firstStat)continue;
                    if(pos<0||this.statRank(x)<this.statRank(existing[pos]))pos=n;
                  }
                  if(pos>=0)ringStatLoss+=15**this.statRank(existing[pos]);
                }
                if(pos>=0)edit.from=existing[pos];
              }
              if(pos>=0){
                used.add(pos);
                edit.from=(pos+1)+'번 · '+edit.from;
              }
              if(line>=0)m.advice[line]=name+' · '+edit.from+' → '+edit.to;
            }
          });
        }
        const slotRisk=this.placeSkills(m,input,caps);
        candidates.push({route,scenario,match,ringCaps,ringStatLoss,slotRisk});
      }
      return candidates;
    };
    const compare=(a,b)=>{
      const x=a.route.meta,y=b.route.meta;
      const priority=this.compareLevels(steps,y.rows.map(r=>r.finalLevel),x.rows.map(r=>r.finalLevel));
      return priority || a.slotRisk-b.slotRisk || x.changes.gear-y.changes.gear || x.changes.cards-y.changes.cards ||
        x.changes.total-y.changes.total || a.ringStatLoss-b.ringStatLoss;
    };
    const base=search(0);
    const selected=blank?base:[base[0]];
    if(!blank && targets.some(t=>!t.passive) && (!base[0].route.meta.ok || base[0].route.meta.changes.total)){
      // Evaluate both physical rings before choosing the best single replacement.
      for(const masks of [[1,2],[3]]){
        const best=masks.flatMap(search).sort(compare)[0];
        if(!best)continue;
        if(best && compare(best,selected[selected.length-1])<0)selected.push(best);
        if(selected.at(-1).route.meta.ok && !selected.at(-1).route.meta.changes.cards &&
           !selected.at(-1).route.meta.changes.gear)break;
      }
    }
    if(protected20.length||expansions.length)selected.sort(compare);
    // Do not show cheaper ring variants that break a protected active.
    const kept=c=>protected20.every((t,i)=>c.route.meta.rows[i].finalLevel>=20);
    const eligible=selected.filter(kept);
    const choices=eligible.length?eligible:[selected[0]];
    const routes=choices.map(x=>x.route);
    for(const {route,scenario,match,ringCaps} of choices){
        const m=route.meta, budget={left:160000};
        if(!blank)for(const [i,r] of m.rows.entries()){
          const before=routes[0].meta.rows[i].finalLevel;
          if(route!==routes[0] && r.finalLevel!==before)
            m.advice.push(r.skill+' · 변경 전 '+before+' → 변경 후 '+r.finalLevel+'레벨');
          if(route===routes[0] && r.shortage){
            const gains=routes.slice(1).filter(x=>x.meta.rows[i].finalLevel>before);
            if(gains.length)r.upgrade=gains.map(x=>'반지 옵션 변경 시 '+x.meta.rows[i].finalLevel+'레벨').join(' / ');
          }
        }
        if(match.limited||route.limited)m.advice.unshift('탐색 한도 내에서 찾은 제안이에요. 더 좋은 조합이 있을 수 있어요.');

        for(const [i,r] of m.rows.entries()){
          if(!r.shortage)continue;
          const t=targets[i], why=[];

          for(const k of input.types){
            if(!input.pools[k]?.includes(r.skill))continue;
            const slots=route.cards[k], own=slots.find(x=>x.skill===r.skill);
            const used=slots.reduce((n,x)=>n+x.level-1,0);
            const reason=own?.level===4?'+4 상한':!own&&slots.length===4?'4칸 사용':own&&used===5?'성장 5/5':'';
            if(reason)why.push(k+' '+reason);
          }
          if(!t.passive){
            const count=route.rings.filter(list=>list.some(x=>x.skill===r.skill)).length;
            why.push('반지 2개 중 '+count+'개에 적용');
          }else {
            why.push('방어구·장신구 +'+r.equipment);
            if(input.allocation)why.push('PvE 핵심 옵션을 유지하고 교체 가능한 칸만 계산했어요');
          }
          if(t.passive && input.allocation && !match.limited){
            const blocked=Object.entries({Pants:'각반',Cape:'망토'}).filter(([k])=>{
              const slots=input.gear[k],attrs=input.stats[k];
              return slots&&attrs&&slots.length+attrs.length===4&&!slots.some(x=>x.skill===r.skill)&&
                targets.some(x=>x.passive&&x.skill!==r.skill&&m.rows.find(y=>y.skill===x.skill)?.equipment===10);
            }).map(([,name])=>name);
            if(blocked.length)why.push(blocked.join('· ')+' 기본 4칸은 핵심 3개와 첫 패시브가 사용해요');
          }
          const tips=r.upgrade?[r.upgrade]:[];
          const gap=Math.min(r.shortage,Math.max(0,10-t.learned));
          if(gap)tips.push('기본 투자 '+t.learned+' → '+(t.learned+gap)+' 확인');
          if(t.board<4)tips.push('데바니온 현재 +'+t.board+' · 추가 노드 확인');
          const trade=!protected20.length && !hasPassives && this.trade(scenario,ringCaps,match,i,budget);
          if(trade)tips.push(trade);
          if(t.passive && protected20.length && kept({route})){
            why.unshift('액티브 20레벨 '+protected20.length+'개 유지');
            tips.push('이 구성에서 '+r.skill+' 목표를 '+r.finalLevel+'레벨로 조정할 수 있어요');
          }else if(!t.passive && t.goal===20){
            why.unshift('현재 반지와 카드로 액티브 20레벨 목표를 모두 달성할 수 없어요');
          }
          if(!tips.length)tips.push(hasPassives?'장비 옵션과 카드별 성장 한도를 확인해 주세요.':'이 조합에서 '+r.finalLevel+'레벨을 유지하거나 목표 해제');
          if(match.limited)why.unshift('탐색 한도 내 예상치');
          r.reason=why.join(' · ');
          r.tip=tips.join(' / ');
          m.advice.push(r.skill+' '+r.shortage+' 부족 · '+r.reason+' / '+r.tip);
        }
    }
    if(expansions.length)for(const {meta} of routes){
      meta.label=meta.label.replace('현재 반지 유지','반지 확장').replace('변경 없음','옵션 유지');
      meta.expansion='선행 조건 · 반지 영혼각인 필수 — '+expansions.join(' / ');
      meta.advice.unshift(meta.expansion);
    }
    return {...routes[0],routes};
  },

  // Enumerate one skill's legal distribution, then fit all selected skills
  // into the same card slots and growth points. Unselected options stay when possible.
  solve({cards, rings, ringItems, gear, allocation, policy, targets, pools, types, manual = false, ringCaps, witness, limit = 1600000}) {
    const parts = [...types,'ring1','ring2'];
    const original = parts.map(k => (cards[k] || rings[k] || []).filter(x=>x.skill));
    const caps = original.map((list,i) => i<6 ? 4 : (ringCaps?.[i-6] ?? (list.length || (manual ? 6 : 0))));
    const baseline = original.map(list => new Map(list.map(x=>[x.skill,x.level])));
    // Do not keep an optional ring skill at the expense of a stat slot.
    const keepCaps=parts.map((part,i)=>i<6?caps[i]:Math.max(0,caps[i]-(ringItems?.[part]?.statCount||0)));
    const names = new Set(targets.map(t=>t.skill));
    // Keep high-adoption unselected skills when equally costly slots compete.
    const keepScore=new Map(original.flat().map(s=>[s.skill,policy?.keepScore(s.skill)??0]));
    const other = original.map(list=>list.filter(s=>!names.has(s.skill))
      .sort((a,b)=>a.level-b.level || keepScore.get(b.skill)-keepScore.get(a.skill)));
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
    // With up to six active goals and two empty six-slot rings the
    // single +1 for each skill can always go on the first ring.
    const interchangeable=!original[6].length && !original[7].length &&
      caps[6]===6 && caps[7]===6 && targets.filter(t=>!t.passive).length<=6;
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
      // The edit minimizer must not move a reserved passive to save a reroll.
      const reserved=passive && witness && [36,32].includes(t.requested)
        ? new Map(witness.get(skill)||[]) : null;
      function enumerate(j,total) {
        if (j<eligible.length) {
          const i=eligible[j];
          const pinned=reserved && (parts[i]==='성배'||parts[i]==='천칭');
          const fixed=reserved?.get(i)??0;
          for(let v=pinned?fixed:0;v<=(pinned?fixed:i<6?4:1);v++){
            values[i]=v;
            enumerate(j+1,total+v);
          }
          values[i]=0;
          return;
        }
        if(total<required || (interchangeable && values[7] && !values[6])) return;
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
        const empty=put.filter(([i])=>!original[i].length).length;
        const emptyRings=put.filter(([i])=>i>=6&&!original[i].length).length;
        const lostRings = lost.filter(i=>i>=6).length;
        const newRings = put.filter(([i,v])=>i>=6 && baseline[i].get(skill)!==v).length;
        options.push({put,add,excess,
          lower:cost(add+lost.length+empty,add,lostRings+emptyRings),
          score:cost(add+Math.max(lost.length,added),add,Math.max(lostRings,newRings))});
      }
      enumerate(0,0);
      options.sort((a,b)=>a.score-b.score || a.excess-b.excess || a.put.length-b.put.length);
      tasks.push({...t,options,wearing});
    }
    const ceiling = 36 + caps[6]+caps[7]-shared;
    if(!witness && activeNeed>ceiling) return {reason:'액티브에 '+activeNeed+'점이 필요해요. 반지 '+(caps[6]+caps[7])+'칸과 카드 36점 중 패시브가 공용 카드에서 최소 '+shared+'점을 써서 최대 '+ceiling+'점까지 가능해요.'};
    tasks.sort((a,b)=>a.options.length-b.options.length);
    const passiveIndices=allocation?.skills.map(skill=>tasks.findIndex(t=>t.skill===skill));
    const used = parts.map(()=>0), growth = parts.map(()=>0), chosen=[];
    let best=null, attempts=0, limited=false;
    // Preserve the original optimum search before exploring trade-offs.
    let exploring=false, extraLimit=0;
    const frontier=[];
    const dominates=(a,b)=>a.cardCount<=b.cardCount && a.ringCount<=b.ringCount && a.gearCount<=b.gearCount;
    const tieBreak=(a,b)=>(a.assignment?.cost??0)-(b.assignment?.cost??0) || a.lostUsage-b.lostUsage || a.pieces-b.pieces;
    function keep(candidate) {
      if (frontier.some(p=>dominates(p,candidate) &&
          (p.score!==candidate.score || tieBreak(p,candidate)<=0)))return;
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
    // Empty destinations have a fixed cost for every occupied slot.
    const full=original.every((list,i)=>!list.length || list.length===caps[i]);
    const memo=tasks.map(()=>new Map());
    function visit(index,lower) {
      if(limited || shouldSkip(lower+minimum[index])) return;
      if(index===tasks.length) {
        const assignment=allocation?.plans.get(passiveIndices.map(i=>chosen[i].add).join(','));
        if(allocation && !assignment)return;
        let cardCount=0,ringCount=0,pieces=0,lostUsage=0;
        const result=parts.map((p,i)=>{
          const list=[];
          for(let j=0;j<tasks.length;j++) {
            const pair=chosen[j].put.find(([k])=>k===i);
            if(pair)list.push({skill:tasks[j].skill,level:pair[1]});
          }
          let left=5-growth[i];
          for(const slot of other[i]){
            if(list.length>=keepCaps[i])break;
            if(slot.level-1<=left){ list.push(slot); left-=slot.level-1; }
            else {list.push({skill:slot.skill,level:left+1});left=0;}
          }
          for(const slot of other[i]){
            if(!list.some(s=>s.skill===slot.skill && s.level===slot.level))lostUsage+=keepScore.get(slot.skill);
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
        const candidate={assignment,lostUsage,score,count,cardCount,ringCount,gearCount,pieces,result,chosen:chosen.slice()};
        if(!best || score<best.score)best=candidate;
        keep(candidate);
        return;
      }
      let room=0, hash=0, displaced=0, displacedRings=0;
      for(let i=0;i<parts.length;i++){
        const free=Math.min(caps[i]-used[i],availability[index][i]);
        room+=free+(i<6?Math.min(free*3,5-growth[i]):0);
        hash=hash*40+used[i]*6+growth[i];
        // Unselected slots already displaced cannot be restored by
        // assigning more skills. Count them separately from lost targets.
        let kept=0, points=5-growth[i];
        for(const slot of other[i]){
          if(kept+used[i]>=caps[i] || slot.level-1>points)break;
          kept++;
          points-=slot.level-1;
        }
        displaced+=other[i].length-kept;
        if(i>=6)displacedRings+=other[i].length-kept;
      }
      if(room<demand[index] || shouldSkip(lower+minimum[index]+cost(displaced,0,displacedRings)))return;
      if(full && exploring){
        // Prefixes with different ring or gear edits can lead to distinct routes.
        hash=hash*gearRadix*ringRadix+(lower%(gearRadix*ringRadix));
      }
      if(full){
        if(allocation)hash+=':'+passiveIndices.map(i=>i<index?chosen[i].add:'').join(',');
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
    // Seed with a proven feasible allocation before minimizing edits.
    if(witness){
      for(const [index,t] of tasks.entries()){
        let put=witness.get(t.skill)||[];
        if(interchangeable && !put.some(([k])=>k===6))put=put.map(([k,v])=>[k===7?6:k,v]);
        chosen[index]=t.options.find(o=>o.put.length===put.length &&
          o.put.every(([k,v])=>put.some(([i,n])=>k===i&&v===n)));
        if(!chosen[index])throw new Error('추천 조합 검증 실패 · '+t.skill);
        for(const [k,v] of put)growth[k]+=v-1;
      }
      visit(tasks.length,0);
      growth.fill(0);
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
    const changedGear=new Set();
    const labelGear=k=>['Necklace','Earring1','Earring2'].includes(k)?'accessories':'armor';
    const note=(part,from,to)=>{edits.push({part,from,to});advice.push(part+' · '+from+' → '+to);};
    const rows=tasks.map((t,j)=>{
      const opt=best.chosen[j];
      if(opt.add){
        const changes=best.assignment
          ? best.assignment.edits.filter(e=>e.skill===t.skill)
          : gearKeys.filter(k=>!t.wearing.includes(k)).slice(0,opt.add)
              .map(key=>({key,from:'교체 가능 옵션 확인'}));
        for(const {key,from} of changes){
          if(!changedGear.has(key))affected[labelGear(key)]++;
          changedGear.add(key);
          note(this.gearNames[key],from,t.skill+' +1');
        }
      }
      const equipment=t.passive?t.wearing.length+opt.add:opt.put.filter(([i])=>i>=6).length;
      const total=opt.put.reduce((n,[i,v])=>n+(i<6?v:0),0);
      const owned=baseline.slice(0,6).reduce((sum,map)=>sum+(map.get(t.skill)||0),0);
      const finalLevel=t.base+equipment+total;
      const goal=t.requested??t.goal;
      return {skill:t.skill,targetLevel:goal,current:t.learned,bonus:t.board,equipment:equipment+(t.fixed||0),owned:owned+(t.held||0),cardTotal:total+(t.held||0),recommended:total-owned,finalLevel,achieved:finalLevel>=goal,over:Math.max(0,finalLevel-goal),shortage:Math.max(0,goal-finalLevel)};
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
      : rows.every(r=>r.achieved)?'현재 옵션을 모두 유지해도 목표를 달성해요.':'현재 옵션 유지 · 아래 부족한 스킬을 확인해 주세요.');
    const caution=new Set();
    if(best.assignment?.edits.length){
      advice.push('아툴 PVE '+policy.n+'명 · '+ArcanaApp.pveSample.date+' 기준이에요. 핵심 옵션을 보호하고 기본 슬롯을 우선해요.');
      for(const x of best.assignment.edits)if(x.caution)caution.add(x.from.split(' +')[0]);
    }
    // Compare totals, so moving a skill to another card never triggers a warning.
    if(policy){
      for(const [skill,rate] of keepScore){
        if(rate<policy.high || names.has(skill))continue;
        const total=lists=>lists.reduce((n,list)=>n+(list.find(x=>x.skill===skill)?.level||0),0);
        if(total(best.result)<total(original))caution.add(skill);
      }
      if(caution.size)advice.unshift('주의 · '+[...caution].join(', ')+' 레벨이 내려가요. 장비 채용률 '+(policy.high*100)+'% 이상인 스킬이라 교체 전에 확인해 주세요.');
    }
    advice.push('장비 +1은 기존 옵션을 교체할 수 있다는 가정이며, 재설정 비용은 포함하지 않아요.');
    return {rings:best.result.slice(6),cards:Object.fromEntries(types.map((k,i)=>[k,best.result[i]])),meta:{rows,advice,ok:true,gearPlan:true,edits,label,affected,
      changes:{total:best.count,cards:best.cardCount,rings:best.ringCount,gear:best.gearCount}},limited:firstLimited||limited};
    };
    const routes=[];
    for(const candidate of frontier.sort((a,b)=>a.score-b.score)){
      if(candidate.count>best.count+allowance)continue;
      const route=describe(candidate);
      if(routes.some(r=>r.meta.label===route.meta.label))continue;
      if(witness || route.meta.rows.every(r=>r.achieved))routes.push(route);
      if(routes.length===3)break;
    }
    return {...routes[0],routes};
  }
};

Object.assign(ArcanaApp.gearPlan, {
  render() {
    const a=ArcanaApp, s=a.state, panel=document.getElementById('arcanaPassivePanel');
    if(!panel)return;
    const picked=s.passiveTargets || (s.passiveTargets=[]);
    const list=document.getElementById('arcanaPassives');
    const focus=list.contains(document.activeElement)?document.activeElement.dataset.skill:null;
    const top=list.dataset.job===s.currentClassKey?list.scrollTop:0;
    list.dataset.job=s.currentClassKey;
    const caption=s.importedCharacter?'현재':'기본';
    document.querySelectorAll('#arcanaSkillsPanel .rank-current').forEach(el=>{el.textContent=caption;});
    list.replaceChildren();

    const hint=document.getElementById('arcanaPassiveHint');
    hint.textContent='액티브 20레벨을 먼저 확보한 뒤 패시브 상한 계산 · 다시 누르면 해제';
    for(const {skill,rank} of a.skillSelector.displayRanked(s.passiveSkills || [],true)){
      const row=s.importedCharacter?.rows.find(r=>r.name===skill && r.category==='Passive');
      const index=picked.indexOf(skill);
      const button=document.createElement('button');
      button.type='button';
      button.className='arcana-choice plan-passive';
      button.setAttribute('aria-pressed',String(index>=0));
      button.disabled=Boolean(s.importedCharacter && !row?.valid);
      button.dataset.skill=skill;
      const goal=index<0?0:index===0?36:32;
      a.skillSelector.populate(button,skill,rank,s.importedCharacter?row?.official:14,goal);
      button.onclick=()=>{
        if(index>=0)picked.splice(index,1);
        else if(picked.length<2)picked.push(skill);
        else {hint.textContent='패시브 목표는 두 개까지 선택해요.';return;}
        this.render();
        a.app.resetRecommendation();
        a.app.updateRecommendationButtonState();
      };
      list.append(button);
      if(focus===skill)button.focus({preventScroll:true});
    }
    list.scrollTop=top;
  },

  // The worker fixes the selected goals first. Rank only the spare slots here,
  // where the web page and the Android client both have the class samples.
  completeCards(route, targets, held) {
    const a=ArcanaApp, s=a.state, key=s.currentClassKey, profile=s.importedCharacter;
    const selected=new Set(targets.map(t=>t.skill)), passive=new Set(s.passiveSkills);
    const active=a.activeAdoption?.[key], sample=a.pveSample?.[key];
    const normalize=name=>name.normalize('NFKC').replace(/\s/g,'');
    const levels=new Map(Object.entries(sample?.levels||{}).map(([k,v])=>[normalize(k),v]));
    const policy=this.pvePolicy();
    const rates=new Map(), measured=new Set(), evidence=new Map();
    const rows=new Map((profile?.rows||[]).map(r=>[normalize(r.name),r]));
    const sum=(lists,skill)=>Object.values(lists||{}).flat()
      .reduce((n,x)=>n+(x.skill===skill?x.level:0),0);
    const base=new Map();
    for(const skill of new Set(Object.values(s.skillsByArcana).flat())){
      if(selected.has(skill))continue;
      const name=normalize(skill), isPassive=passive.has(skill);
      const row=profile?.breakdown?.[skill]||rows.get(name);
      const rings=isPassive?0:sum(route.rings,skill);
      const fixed=Math.max(0,(row?.equipment||0)-(isPassive?0:sum(profile?.equipped?.rings,skill)));
      const basis=profile ? row?.basis??profile.levels?.[skill] : 14;
      if(Number.isFinite(basis) && row?.valid!==false)base.set(skill,basis+fixed+rings);
      const lv=levels.get(name), counts=active?.counts?.[name];
      const gear=policy?.keepScore(skill)||0;
      // 16+ includes 20+, and 32+ includes 36+. Missing data is not a zero vote.
      const usage=isPassive ? (lv && sample.n ? (lv.atLeast32+lv.atLeast36)/(2*sample.n) : null)
        : (counts && active.n ? (2*counts[0]+counts[1])/(2*active.n) : null);
      if(usage!=null || gear>0)measured.add(skill);
      if(usage!=null){
        const n=isPassive?sample.n:active.n;
        const count=isPassive?lv.atLeast32:counts[0]+counts[1];
        evidence.set(skill,(isPassive?'32':'16')+' 이상 '+Math.round(100*count/n)+'%');
      }else if(gear>0)evidence.set(skill,'장비 채용 '+Math.round(100*gear)+'%');
      rates.set(skill,usage==null ? gear : (3*usage+gear)/4);
    }

    const parts=s.arcanaTypes.filter(p=>!held.includes(p));
    const owned=s.ownedCards, cards=route.cards;
    for(const part of parts)cards[part]=cards[part].filter(x=>selected.has(x.skill));
    // Move only new active options off shared cards when they can replace
    // low-use rolls. Preserve the exact skill total and all reserved passives.
    const shared=['성배','천칭'];
    for(const part of ['양피지','나침반']){
      if(!parts.includes(part))continue;
      const pool=s.skillsByArcana[part], dest=cards[part];
      const low=(owned[part]||[]).filter(x=>measured.has(x.skill) && rates.get(x.skill)<0.10);
      const good=(owned[part]||[]).filter(x=>x.skill && !selected.has(x.skill) && !low.includes(x));
      let room=Math.min(low.length,4-dest.length-good.length);
      const candidates=shared.filter(k=>parts.includes(k)).flatMap(k=>cards[k]
        .filter(x=>pool.includes(x.skill) && !(owned[k]||[]).some(y=>y.skill===x.skill))
        .map(slot=>({k,slot}))).sort((x,y)=>y.slot.level-x.slot.level);
      for(const {k,slot} of candidates){
        if(room<=0)break;
        if(dest.some(x=>x.skill===slot.skill))continue;
        const available=6-[...dest,...good].reduce((n,x)=>n+x.level-1,0);
        if(available<1)continue;
        const level=Math.min(slot.level,available);
        const index=cards[k].indexOf(slot);
        if(level===slot.level)cards[k].splice(index,1);
        else cards[k][index]={...slot,level:slot.level-level};
        dest.push({...slot,level});
        room--;
      }
    }
    // Narrow pools first. Count levels already supplied by the other cards.
    parts.sort((x,y)=>s.skillsByArcana[x].length-s.skillsByArcana[y].length);
    for(const part of parts){
      const fixed=cards[part], free=4-fixed.length;
      if(!free)continue;
      const budget=5-fixed.reduce((n,x)=>n+x.level-1,0);
      const current=new Map((owned[part]||[]).map(x=>[x.skill,x.level]));
      // Bounded knapsack: each legal skill can appear at most once on this card.
      let states=new Map([[0,{score:0,used:0,slots:[]}]]);
      for(const skill of new Set(s.skillsByArcana[part])){
        if(selected.has(skill))continue;
        const old=current.get(skill)||0, rate=rates.get(skill)||0;
        const steps=passive.has(skill)?[32,36]:[16,20];
        const start=base.has(skill)?base.get(skill)+sum(cards,skill):null;
        const next=start==null?null:steps.find(n=>n>start);
        // Never invent an option with no meaningful adoption or no headroom.
        if(!old && (rate<0.10 || start!=null && !next))continue;
        const choices=new Set([1,old]);
        if(next && rate>=0.10)choices.add(next-start);
        const updated=new Map(states);
        for(const state of states.values()){
          if(state.slots.length>=free)continue;
          for(const level of choices){
            const used=state.used+level-1;
            if(level<1 || level>4 || used>budget)continue;
            const reaches=next && start+level>=next;
            const utility=start!=null && !next ? 0 : rate*(reaches?1.5:1);
            const retention=old===level?0.10:old?0.03:0;
            const downgrade=old>level && rate>=0.10 && start!=null && start+old<=steps[1];
            const score=state.score+utility+retention-(downgrade?0.25:0);
            const id=(state.slots.length+1)*6+used;
            if(score<=(updated.get(id)?.score??0))continue;
            updated.set(id,{score,used,slots:[...state.slots,{skill,level,extra:true}]});
          }
        }
        states=updated;
      }
      const best=[...states.values()].sort((x,y)=>y.score-x.score || x.used-y.used)[0];
      fixed.push(...best.slots);
    }
    const m=route.meta;
    m.cardRows=this.cardRows(s.arcanaTypes,owned,cards,held);
    for(const row of m.cardRows){
      if(row.extra && row.status==='변경')row.reason=evidence.get(row.skill);
    }
    const changes=m.cardRows.filter(r=>r.status==='변경'||(r.status==='자유 선택'&&r.from!=='—'));
    const other=m.edits.filter(e=>!s.arcanaTypes.includes(e.part));
    m.edits=[...other,...changes.map(({part,from,to})=>({part,from,to}))];
    m.changes.cards=changes.length;
    m.changes.total=m.edits.length;
    m.affected.cards=new Set(changes.map(r=>r.part)).size;
    const extras=changes.filter(r=>r.extra).length;
    const labels=m.label.split(/ · | \/ /).filter(x=>!/^아르카나 |^변경 없음$|^현재 세팅 유지$/.test(x));
    const requiredParts=new Set(changes.filter(r=>!r.extra).map(r=>r.part));
    if(requiredParts.size)labels.push('아르카나 '+requiredParts.size+'개');
    if(extras)labels.push('보완 '+extras+'칸');
    m.label=labels.join(' · ')||'현재 세팅 유지';
    // Recheck warnings against the final layout, including the restored locked rings.
    const warning='레벨이 내려가요. 장비 채용률';
    for(const text of m.advice.filter(x=>x.startsWith('주의 · ') && x.includes(warning))){
      const skills=text.slice('주의 · '.length,text.indexOf(' '+warning)).split(', ');
      const keep=skills.filter(skill=>m.edits.some(e=>!s.arcanaTypes.includes(e.part) &&
        !e.part.startsWith('반지 ') && e.from.startsWith(skill+' +')) ||
        sum(owned,skill)+sum(s.equipmentOptions,skill)>sum(cards,skill)+sum(route.rings,skill));
      m.advice.splice(m.advice.indexOf(text),1,...(keep.length?[text.replace(skills.join(', '),keep.join(', '))]:[]));
    }
    m.advice=m.advice.filter(text=>!s.arcanaTypes.some(p=>text.startsWith(p+' · ')&&text.includes(' → ')) &&
      !/^(변경 제안|탐색 한도 내 제안) · 옵션 |^현재 옵션/.test(text));
    m.advice.unshift('옵션 변경 '+m.changes.total+'곳 · 아르카나 '+changes.length+' · 반지 '+m.changes.rings+' · 기타 장비 '+m.changes.gear);
    if(extras)m.advice.push('보완 '+extras+'칸은 선택 사항이에요. 목표 배치 후 남은 칸에 클래스별 채택률과 다음 레벨 구간을 고려했어요.');
  },

  // Compare by skill, not by array order. Kept rows never count as edits.
  cardRows(types,owned,proposed,held=[]){
    return types.flatMap(part=>{
      const before=owned[part]||[];
      const after=(proposed[part]||[]).filter(x=>x.skill && !x.isFreeSlot);
      const slots=Array.from({length:4},(_,i)=>({part,old:before[i]?.skill?before[i]:null}));
      for(const row of slots){
        const i=after.findIndex(x=>x.skill===row.old?.skill);
        if(i>=0)row.next=after.splice(i,1)[0];
      }
      const format=x=>x?x.skill+' +'+x.level:'—';
      return slots.map(({old,next})=>{
        next ||= after.shift();
        const status=held.includes(part)?'확인 필요':!next?'자유 선택':
          old?.skill===next.skill && old.level===next.level?'유지':'변경';
        return {part,extra:!!next?.extra,from:format(old),to:format(next),status,skill:next?.skill,level:next?.level};
      });
    });
  },

  generate() {
    const a=ArcanaApp, s=a.state, profile=s.importedCharacter;
    const order=a.skillSelector?.ranked ? a.skillSelector.ranked(s.selectedTargetSkills).map(item=>item.skill) : s.selectedTargetSkills;
    const targets=order.map(skill=>({
      skill,goal:s.targetSkillLevels[skill],base:a.skillTargetRules.basis(skill),
      learned:profile?.breakdown[skill]?.learned??10,board:profile?.breakdown[skill]?.board??4
    }));
    for(const [index,skill] of (s.passiveTargets||[]).entries()){
      const row=profile?.rows.find(r=>r.category==='Passive'&&r.name===skill);
      if(profile && !row?.valid)throw new Error(skill+'의 기준 레벨을 확인해 주세요.');
      targets.push({skill,passive:true,goal:s.passiveGoals?.[skill]??(index===0?36:32),base:row?.basis??14,learned:row?.learned??10,board:row?.board??4});
    }
    const gear=profile?.equipped?.gear || Object.fromEntries(Object.keys(this.gearNames).map(k=>[k,[]]));
    // Imported basis excludes all equipment. Add fixed bonuses back once,
    // excluding the original rings and passive slots which we reallocate.
    for(const t of targets){
      const row=t.passive?profile?.rows.find(r=>r.name===t.skill):profile?.breakdown[t.skill];
      const movable=Object.values(t.passive?gear:profile?.equipped?.rings||{})
        .flat().filter(x=>x.skill===t.skill).reduce((n,x)=>n+x.level,0);
      t.fixed=profile?.equipped?Math.max(0,(row?.equipment||0)-movable):0;
      t.base+=t.fixed;
    }
    // Do not treat a rejected slot as free capacity or recommend rerolling its card.
    const cards={...s.ownedCards}, pools={...s.skillsByArcana};
    const held=profile?.equipped?.heldCards || [];
    for (const card of held) {
      for (const slot of cards[card] || []) {
        const t=targets.find(target=>target.skill===slot.skill);
        if (t) {
          t.base+=slot.level;
          t.held=(t.held||0)+slot.level;
        }
      }
      cards[card]=[];
      pools[card]=[];
    }
    const plan=this.recommend({cards,rings:s.equipmentOptions,ringItems:profile?.equipped?.ringItems,gear,stats:profile?.equipped?.stats,targets,pools,types:s.arcanaTypes,manual:!profile});

    for(const route of plan.routes){
      for (const card of held) route.cards[card]=s.ownedCards[card] || [];
      this.completeCards(route,targets,held);
      if(route.meta.cardRows.some(r=>r.status==='자유 선택'))
        route.meta.advice.push('자유 선택은 목표 외에 추천할 만한 후보가 부족한 칸이에요. 임의의 스킬을 넣지 않았어요.');
      if (held.length) route.meta.advice.unshift(held.join(', ')+' 변경 제외 · 확인된 옵션만 계산했어요.');
      if (profile?.equipped?.issues?.length) route.meta.advice.unshift(...profile.equipped.issues);
      if(s.passiveTargets?.length) {
        route.meta.advice.unshift(...route.meta.rows.filter(row => s.passiveTargets.includes(row.skill)).map(row =>
          row.skill+' · 기준 '+(row.current+row.bonus)+' + 장비 '+row.equipment+' + 카드 '+row.cardTotal+' = '+row.finalLevel));
      }
      if(!profile)route.meta.advice.push('직접 입력은 장비 10부위를 가정해요. 두 반지가 모두 비어 있을 때만 기본안에서 각 6칸을 가정해요.');
    }
    for(const {meta} of plan.routes)if(meta.expansion)meta.advice=[meta.expansion,...meta.advice.filter(x=>x!==meta.expansion)];
    return plan;
  }
});

// Search the cards and the physical skill slots together. Reuse the deployed
// stat protection rules, but make every replaceable passive a possible source.
ArcanaApp.jointFit=function(input,caps){
 const G=ArcanaApp.gearPlan,{targets,gear,types,pools,stats}=input
 const pass=targets.filter(t=>t.passive)
 const items=Object.entries(gear).filter(([key])=>G.gearNames[key]).map(([key,list])=>{
   const options=[]
   if(!stats)for(let i=0;i<pass.length;i++)options.push({from:'교체 가능 옵션 확인'})
   else G.gearAllocation({gear:{[key]:list},stats,gearMeta:input.gearMeta||stats.slotLayout,
     targets:[{skill:'__free',passive:true}],collect:options,policy:input.policy||G.pvePolicy()})
   for(const opt of options)opt.old=list.find(x=>opt.from.startsWith(x.skill+' +1'))?.skill
   const fixed=list.filter(x=>!options.some(o=>o.old===x.skill)).map(x=>x.skill)
   return {key,list,options,fixed}
 })
 const jobs=targets.map(t=>{
   const allowed=types.flatMap((k,i)=>pools[k]?.includes(t.skill)?[i]:[])
   if(!t.passive)for(let i=0;i<2;i++)if(caps[i])allowed.push(6+i)
   allowed.sort((a,b)=>Number([0,5].includes(a))-Number([0,5].includes(b))||b-a)
   const fixed=t.passive?items.filter(x=>x.fixed.includes(t.skill)).length:0
   const eligible=t.passive?items.filter(x=>x.options.length&&!x.fixed.includes(t.skill))
     .sort((a,b)=>Number(b.options.some(o=>o.old===t.skill))-Number(a.options.some(o=>o.old===t.skill))):[]
   const need=Math.max(0,t.goal-t.base-fixed)
   const min=Math.max(0,need-eligible.length)
   return {t,allowed,need,min,eligible}
 }).sort((a,b)=>Number(!!b.t.passive)-Number(!!a.t.passive)||b.min-a.min||b.need-a.need)
 const left=[4,4,4,4,4,4,...caps], growth=[5,5,5,5,5,5,0,0]
 const demand=[],witness=new Map(),dead=new Set()
 function assign(){
   // Bipartite matching with capacity per item, at most one copy per skill.
   const placed=new Map(items.map(x=>[x,new Set()]))
   function add(j,seen){
     for(const x of j.eligible){
       const set=placed.get(x)
       if(set.has(j)||seen.has(x))continue
       seen.add(x)
       if(set.size<x.options.length){set.add(j);return true}
       for(const other of [...set])if(add(other,seen)){set.delete(other);set.add(j);return true}
     }
     return false
   }
   for(let i=0;i<demand.length;i++)for(let n=0;n<demand[i];n++)if(!add(jobs[i],new Set()))return null
   return placed
 }
 const room=(k,n)=>Math.min(n,left[k])+Math.min(growth[k],3*Math.min(n,left[k]))
 const cuts=jobs.map((_,i)=>{
   const rest=jobs.slice(i)
   const masks=rest.map(j=>j.allowed.reduce((m,k)=>m|(1<<k),0))
   return [...new Set([...masks,255,63,45,57,15,39])].map(mask=>{
     const group=rest.filter((j,n)=>(masks[n]&mask)===masks[n])
     return {min:group.reduce((s,j)=>s+j.min,0),slots:left.map((_,k)=>group.filter(j=>j.allowed.includes(k)).length)}
   })
 })
 const gearSpace=items.reduce((n,x)=>n+x.options.length,0)
 function search(i){
   const rest=jobs.slice(i)
   const space=gearSpace-demand.reduce((s,n)=>s+n,0)
   const remaining=rest.reduce((s,j)=>s+j.need,0)
   if(remaining>space+left.reduce((s,n,k)=>s+room(k,n),0))return null
   const p=rest.filter(j=>j.t.passive)
   if(p.reduce((s,j)=>s+j.need,0)>space+left.reduce((s,n,k)=>s+room(k,p.filter(j=>j.allowed.includes(k)).length),0))return null
   if(i===jobs.length)return assign()
   for(const cut of cuts[i])if(cut.min>cut.slots.reduce((s,n,k)=>s+room(k,n),0))return null
   const code=left.map((v,k)=>6*v+growth[k])
   for(const [a,b] of [[0,5],[6,7]])if(code[a]>code[b])[code[a],code[b]]=[code[b],code[a]]
   const key=i+'|'+code+'|'+(jobs[i].t.passive?demand:'')
   if(dead.has(key))return null
   const j=jobs[i],put=[]
   const available=j.allowed.reduce((s,k)=>s+room(k,1),0)
   for(let total=j.min;total<=Math.min(j.need,available);total++){
     if(j.t.passive){demand.push(j.need-total);if(!assign()){demand.pop();continue}}
     function place(h,n){
       if(!n){witness.set(j.t.skill,put.slice());return search(i+1)}
       if(h===j.allowed.length)return null
       const k=j.allowed[h]
       const lower=Math.max(0,n-j.allowed.slice(h+1).reduce((s,l)=>s+room(l,1),0))
       for(let v=Math.min(n,room(k,1));v>=lower;v--){
         if(v){left[k]--;growth[k]-=v-1;put.push([k,v])}
         const result=place(h+1,n-v)
         if(result)return result
         if(v){left[k]++;growth[k]+=v-1;put.pop()}
       }
       return null
     }
     const found=place(0,total)
     if(found)return found
     if(j.t.passive)demand.pop()
   }
   dead.add(key)
   return null
 }
 const placed=search(0)
 if(!placed)return null
 const retained={...gear},edits=[]
 for(const [x,set] of placed){
   const wanted=[...set].map(j=>j.t.skill)
   const free=x.options.filter(o=>!wanted.includes(o.old))
   for(const skill of wanted.filter(s=>!x.list.some(y=>y.skill===s))){
     const opt=free.shift()
     if(opt.old)retained[x.key]=retained[x.key].filter(y=>y.skill!==opt.old)
     edits.push({key:x.key,skill,from:opt.from+(opt.added?' (추가 슬롯)':''),caution:opt.caution})
   }
 }
 // Extra unchanged copies may reduce the number of card points needed.
 for(const t of pass){
   const worn=items.filter(x=>retained[x.key].some(y=>y.skill===t.skill)).length
   let n=Math.max(0,t.goal-t.base-worn-edits.filter(e=>e.skill===t.skill).length)
   witness.set(t.skill,witness.get(t.skill).flatMap(([k,v])=>{const take=Math.min(n,v);n-=take;return take?[[k,take]]:[]}))
 }
 const skills=pass.map(t=>t.skill),expected=skills.map(s=>edits.filter(e=>e.skill===s).length).join(',')
 return {witness,gear:retained,allocation:{skills,plans:{get:key=>key===expected?{edits,cost:0}:undefined}}}
}
