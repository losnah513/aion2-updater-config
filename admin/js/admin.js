/* KINOJO Admin modular loader v2026090804 */
(function(){
  'use strict';
  const current=document.currentScript;
  const currentUrl=new URL(current?.src||location.href,location.href);
  const base=new URL('./',currentUrl);
  const CACHE=String(currentUrl.searchParams.get('cache')||'2026090804').trim()||'2026090804';
  const modulePromises=new Map();
  const loadedModules=new Set();
  const coreModules=[
    'admin-shared.js'
  ];
  const featureModules={
    alert:['admin-alert.js'],
    requests:['admin-members.js'],
    members:['admin-members.js','admin-member-image-download.js'],
    characters:['admin-characters.js'],
    sanctuary:['admin-sanctuary.js'],
    notices:['admin-bgm.js','admin-notices.js'],
    system:['admin-system.js'],
    logs:['admin-system.js'],
    images:[
      'admin-images.js',
      'admin-banner-delete.js',
      'admin-side-banners.js',
      'admin-banner-event-workflow.js',
      'admin-banner-events.js',
      'admin-banner-quality.js',
      'admin-banner-tabs.js',
      'admin-banner-library.js',
      'admin-banner-auto-pool.js'
    ]
  };
  function loadScript(name){
    if(modulePromises.has(name))return modulePromises.get(name);
    const promise=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      const characterRevision=['admin-characters.js','admin-bootstrap.js'].includes(name)?'&character=2026090802&automation=2026090801&completion=2026090801&family=2026090901&statusTabs=2026090903&activity=2026090901&exclusions=2026090901&inactive=2026090901&runtimeRetention=2026092401&schedule=2026090804&listCompletion=2026111501':'';
      const bannerRevision=(['admin-banner-tabs.js','admin-banner-library.js'].includes(name)?'&context=2026090901':'')+(name==='admin-banner-event-workflow.js'?'&delivery=2026090902':'');
      const permissionRevision=name==='admin-members.js'?'&permissions=2026090901':'';

      const bgmRevision=name==='admin-bgm.js'?'&lyricsStyle=2026120603':'';
      script.src=new URL(name+'?cache='+encodeURIComponent(CACHE)+'&retirement=2026100701&routines=2026100801&timetable=2026100801&reliability=2026103101&storageBudget=2026110601&homeBgm=2026112301&tracking=2026121601'+characterRevision+bannerRevision+permissionRevision+bgmRevision,base).href;
      script.async=false;
      script.onload=()=>{
        loadedModules.add(name);
        resolve(name);
      };
      script.onerror=()=>{
        modulePromises.delete(name);
        reject(new Error('관리자 모듈을 불러오지 못했습니다: '+name));
      };
      document.head.appendChild(script);
    });
    modulePromises.set(name,promise);
    return promise;
  }
  function ensureFeatureModules(tab){
    const names=featureModules[String(tab||'')]||[];
    if(names.every(name=>loadedModules.has(name)))return null;
    return (async()=>{for(const name of names)await loadScript(name)})();
  }
  function showLoadError(error){
    console.error('[KINOJO ADMIN]',error);
    const root=document.querySelector('.kinojo-admin-console')||document.body;
    const box=document.createElement('div');
    box.className='admin-access-block';
    box.innerHTML='<h1>관리자 화면을 불러오지 못했습니다</h1><p>'+String(error?.message||error)+'</p><button class="admin-btn primary" type="button">새로고침</button>';
    box.querySelector('button').addEventListener('click',()=>location.reload());
    root.replaceChildren(box);
  }
  (async()=>{
    try{
      for(const name of coreModules)await loadScript(name);
      window.KinojoAdmin.ensureFeatureModules=ensureFeatureModules;
      await loadScript('admin-bootstrap.js');
    }catch(error){
      showLoadError(error);
    }
  })();
})();
