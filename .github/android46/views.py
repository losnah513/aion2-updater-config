"""Apply the shared views while retaining the packaged server chooser and touch handlers."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

def source(name):
    return (ROOT/name).read_text('utf8')

def section(text, begin, end):
    i = text.index(begin)
    return text[i:text.index(end, i)]

def replace(text, before, after):
    if text.count(before) != 1:
        raise ValueError('Expected one match for ' + before[:64])
    return text.replace(before, after)

def update(name, data, base):
    if name not in ('assets/index.html','assets/feature.js','assets/site/arcana/index.html',
                    'assets/site/arcana/board/index.html','assets/site/core/kinojo-auth-ui.js',
                    'assets/site/arcana/js/skillSelector.js','assets/site/app.css'):
        return data
    text=data.decode('utf8').replace('\r\n','\n')
    if name in ('assets/index.html','assets/feature.js'):
        start=text.index('// KINOJO Orbit. Presentation only.')
        end=text.index('installOrbit(window);',start)+len('installOrbit(window);')
        text=text[:start]+source('ui/kinojo-orbit.js')+text[end:]
        if name=='assets/index.html':
            text=replace(text.replace('1.5.3','1.5.4')," ['보드와 효과 보기',",
                         " ['스킬 비교와 캐릭터 조회','분석한 스킬을 먼저 보여 주고 현재와 예상 레벨을 비교해요. 로그인과 보드의 조회 화면을 정리했어요.'],\n ['보드와 효과 보기',")
    elif name.endswith('skillSelector.js'):
        shared=source('arcana/js/skillSelector.js')
        for a,b in [(' function skillView(){',' function option(str,ring){'),
                    (' function option(str,ring){',' const fmt=x=>'),
                    ('   if(m&&model!==m){','   model=m;')]:
            text=replace(text,section(text,a,b),section(shared,a,b))
    elif name.endswith('kinojo-auth-ui.js'):
        text=source('app/board/auth-ui.js')
    elif name.endswith('app.css'):
        text='\n'.join(line for line in text.splitlines() if ':has(#kKeyForm' not in line and not ('#kKeyHelp' in line and 'order: 2;' in line))
    else:
        ready=section(source('daevanion/index.html'),'<style>','</style>')+'</style>'
        panel='<style>'+source('ui/kinojo-login-panel.css')+'</style>'
        if name.endswith('board/index.html'):
            old=base.read('assets/site/core/kinojo-auth-ui.js').decode().strip()
            text=replace(text,old,source('app/board/auth-ui.js'))
            text=replace(text,section(text,'#kinojoLoginModal:not(.open){display:none!important}', '#kinojoLoginModal #kinojoCodeRequestPanel{border:0!important;padding:0!important}\n}')+'#kinojoLoginModal #kinojoCodeRequestPanel{border:0!important;padding:0!important}\n}',source('app/board/login.css'))
            web=source('daevanion/app.js')
            for a,b in [('  function stage(text,pct){',"  $('search').onsubmit"),('    refresh.disabled=true\n    refresh.hidden=',"  document.addEventListener('visibilitychange',age)")]:
                text=replace(text,section(text,a,b),section(web,a,b))
            text=text.replace('<style>',ready+panel+'<style>',1)
        else:
            text=replace(text,'<head>','<head>'+ready+panel)
    return text.encode()
