"""Apply the reviewed UI delta only to the exact Android 2.0.5 shell."""
import hashlib
import subprocess
from pathlib import Path

def native_rotation(doc):
    old = 'const show=phone&&innerWidth>innerHeight&&screen.width>=screen.height;'
    assert doc.count(old) == 1
    return doc.replace(old, 'const show=false;')

def apply(page, src):
    digest = hashlib.sha256(page.read_text().encode()).hexdigest()
    if digest != '805bff02dc6ce3b4bb8b5c9bb3f68aca74dd201de05712bb57d7e453596fa30f':
        raise ValueError('Unexpected WebView baseline: '+digest)
    page.write_bytes(page.read_text().encode())
    subprocess.run(['git','apply','--no-index','--unidiff-zero','--whitespace=nowarn',
                    '-p0',Path(__file__).resolve().with_name('layout.patch')],
                   cwd=page.parent,check=True)
    assert '소리와 진동' in page.read_text()
    for name in ['Main','AlarmPage']:
        path, = src.glob('smali*/info/kinojo/alert/'+name+'.smali')
        text = path.read_text()
        hook = '    invoke-static {p0}, Linfo/kinojo/alert/PlayUpdates;->orient(Landroid/app/Activity;)V'
        for call in ['{p0, p1}, Landroid/app/Activity;->onCreate(Landroid/os/Bundle;)V',
                     '{p0}, Landroid/app/Activity;->onResume()V']:
            line = 'invoke-super '+call
            if 'onCreate' in call: assert text.count(line)==1
            text = text.replace(line,line+'\n'+hook)
        assert ' onConfigurationChanged(' not in text
        path.write_text(text+'''
.method public onConfigurationChanged(Landroid/content/res/Configuration;)V
    .locals 0
    invoke-super {p0, p1}, Landroid/app/Activity;->onConfigurationChanged(Landroid/content/res/Configuration;)V
'''+hook+'''
    return-void
.end method
''')
