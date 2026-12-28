from pathlib import Path
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
js=(HERE/'dialogs.js').read_text()
tag='/* shared app dialogs */'
note=" ['캐릭터 조회창','세 도구의 조회창을 통일하고 조회와 닫기 버튼을 누르기 쉽게 바꿨어요.'],\n"

def shell(s,pwa=False):
    if tag in s:
        start,_,end=s.split(tag)
        return start+tag+js+tag+end
    marker='const changes=ios?[\n' if pwa else " ]:[\n ['스킬 비교와 캐릭터 조회'"
    assert s.count(marker)==1 and s.count('installOrbit(window);')==1
    s=s.replace(marker,marker+note if pwa else " ]:[\n"+note+" ['스킬 비교와 캐릭터 조회'")
    arrow="I('down')+'</summary>"
    assert s.count(arrow)==1
    s=s.replace(arrow, """'<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 5l6 6 6-6M6 13l6 6 6-6"/></svg></summary>""")
    if pwa:
        assert s.count('const d=f.contentDocument;if(!d)return;')==1
        s=s.replace('const d=f.contentDocument;if(!d)return;', 'const d=f.contentDocument;if(!d)return;installAppDialogs(d);')
    return s.replace('installOrbit(window);',tag+js+tag+'\ninstallAppDialogs(document);\ninstallOrbit(window);')
