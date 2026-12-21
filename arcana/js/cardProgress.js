window.ArcanaApp = window.ArcanaApp || {};

ArcanaApp.cardProgress = {
  messages: [
    '캐릭터 정보를 살펴볼게요.',
    '반지와 아르카나를 확인해요.',
    '장비 스킬을 확인해요.',
    '방어구 옵션을 살펴봐요.',
    '장신구를 확인해요.',
    '데바니온을 살펴봐요.',
    '스킬을 모두 반영했어요!'
  ],

  count(job) {
    const p = job.progress || {};
    const groups = ['weapon','armor','accessory','arcana','daevanion'].map(k=>p[k]).filter(Boolean);
    const sum = field => groups.reduce((n,g)=>n+(Number(g[field])||0),0);
    const total = Number(p.overall?.total) || sum('total') || 24;
    const failed = Number(p.overall?.failed) || sum('failed');
    const reported = Number(p.overall?.done ?? sum('done'));
    const done = Math.max(0,Math.min(total-failed,reported||0));
    const units = Math.floor(12*done/total);
    return {total,failed,done,units};
  },

  mount(importer,request,make) {
    const {dialog,list,status} = importer;
    const trim = list.querySelector('.picker-trim');
    const track = make('span','track');
    track.setAttribute('role','status');
    track.setAttribute('aria-atomic','true');
    const bar = make('span','bar');
    bar.setAttribute('role','progressbar');
    bar.setAttribute('aria-label','캐릭터 정보 확인');
    bar.setAttribute('aria-valuemin','0');
    const cells = Array.from({length:12},()=>make('span','cell'));
    bar.append(...cells);
    const info = make('span','info');
    info.append(track,bar);
    trim.querySelector('.picker-name').replaceWith(info);
    dialog.classList.add('is-reading');
    const anchor = document.createComment('status');
    status.before(anchor);
    list.append(status);
    const start = performance.now();
    let state;
    function say(text) {
      const old = track.lastElementChild;
      if (old?.textContent===text) return;
      const line = make('span','line',text);
      track.replaceChildren(line);
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      if (old) {
        old.setAttribute('aria-hidden','true');
        track.prepend(old);
        old.getAnimations().forEach(animation=>animation.cancel());
        old.animate([
          {opacity:1,transform:'translateX(0) scale(1)'},
          {opacity:0,transform:'translateX(-30px) scale(.96)'}
        ],{duration:185,easing:'cubic-bezier(.48,0,.9,.55)',fill:'forwards'}).onfinish=()=>old.remove();
      }
      // Quick arrival, a small overshoot and a softer settle. Only the text moves.
      line.animate([
        {offset:0,opacity:0,transform:'translateX(42px) scale(.94)',easing:'cubic-bezier(.16,.65,.31,1)'},
        {offset:.62,opacity:1,transform:'translateX(-3px) scale(1.012)',easing:'ease-in-out'},
        {offset:.84,opacity:1,transform:'translateX(.8px) scale(.998)',easing:'ease-out'},
        {offset:1,opacity:1,transform:'translateX(0) scale(1)'}
      ],{duration:445,delay:old?110:0,fill:'backwards'});
    }
    function paint(next) {
      state = next;
      const {done,total,units,failed} = next;
      bar.setAttribute('aria-valuemax',String(total));
      bar.setAttribute('aria-valuenow',String(done));
      bar.title = done+' / '+total+'개 확인'+(failed?' · 실패 '+failed+'개':'');
      cells.forEach((cell,i)=>cell.classList.toggle('filled',i<units));
    }
    const reset = ()=>{
      status.replaceChildren();
      dialog.classList.remove('has-picker-error');
      paint(this.count({}));
      say(this.messages[0]);
    };
    reset();
    document.getElementById('arcanaImportClose').focus({preventScroll:true});
    return {
      reset,
      update:(job,elapsed,idle)=>{
        const next = this.count(job);
        if (job.progress?.overall?.total || next.done || next.failed) paint(next);
        if (job.ahead) say('앞에 ' + job.ahead + '명 기다리고 있어요.');
        else if (job.status==='waiting') say('조회 순서를 기다려요.');
        else if (idle>=30) say('응답이 조금 늦어져요.');
        else say(this.messages[Math.min(5,Math.floor(state.units/2))]);
      },
      error:()=>{
        dialog.classList.add('has-picker-error');
        say('다시 확인이 필요해요.');
      },
      complete:(cached,close)=>{
        if (cached) {
          say('저장한 스킬을 불러왔어요!');
          bar.hidden = true;
        } else if (state.failed || request.partial) {
          say('확인된 스킬만 반영했어요.');
        } else {
          paint({...state,done:state.total,units:12});
          say(this.messages[6]);
        }
        setTimeout(()=>{
          if (importer.isCurrent(request)) close();
        },cached?600:request.partial?1500:Math.max(950-(performance.now()-start),800));
      },
      remove:()=>{
        anchor.replaceWith(status);
        status.replaceChildren();
        dialog.classList.remove('is-reading','has-picker-error');
      }
    };
  }
};
