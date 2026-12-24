"""Rebuild native mappings from an apktool 2.11.1 -r decode of 1.3.6."""
from pathlib import Path
def change(d,cls,old,new,n=1):
 p=Path('apk/smali'+d+'/info/kinojo/alert/'+cls+'.smali')
 s=p.read_text()
 assert s.count(old)==n
 p.write_text(s.replace(old,new))
for cls,n in [('Main$Bridge',2),('UpdateJob',3)]:
 change('',cls,', 0x22\n',', 0x23\n',n)
change('_classes3','Counts','"1.3.6"','"1.3.7"')
for dex,cls,event,tmp,end in [('2','Cards','v1','v6','goto_1'),('3','Banner','v6','v15','goto_3')]:
 old=f'    const-string {tmp}, "abyss"'
 change('_classes'+dex,cls,old,f'''    const/4 {tmp}, 0x6
    if-ne {event}, {tmp}, :try_kaira
    const-string {tmp}, "agro"
    goto :{end}
    :try_kaira
    const/4 {tmp}, 0x7
    if-ne {event}, {tmp}, :other_abyss
    const-string {tmp}, "kaira"
    goto :{end}
    :other_abyss
'''+old)
