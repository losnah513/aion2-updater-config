"""Merge the pinned Google Maven libraries into the non-Gradle Play flavor."""
import hashlib, os, shutil, subprocess, zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

PINS = {
    'play/app-update/2.1.0':'1565e9ef014f7cb7193f0462e4d817480aff4b333fc7f7e0052bb932cc28820d',
    'play/core-common/2.0.3':'4303255f152c59b954919bb471d14ee5fed2df783565dea8528b08083ba7342b',
    'gms/play-services-basement/18.1.0':'03ba15f386cf260bde72fc4010fb89a820c47d51ce63bc09297eabe6cce09bdd',
    'gms/play-services-tasks/18.0.2':'03465cf53680da23d3d4a3995c0329b7f73b211d38791ecb36e591febb896664',
}

def assemble(out, tools, root, src, probe=False):
    sdk = Path(os.environ.get('PLAY_SDK',out/'sdk'))
    sdk.mkdir(exist_ok=True)
    jars = []
    values = ET.Element('resources')
    for path,digest in PINS.items():
        _,name,version = path.split('/')
        aar = sdk/(name+'.aar')
        if not aar.exists():
            url = f'https://dl.google.com/dl/android/maven2/com/google/android/{path}/{name}-{version}.aar'
            subprocess.run(['curl','--retry','3','-fsSL',url,'-o',aar],check=True)
        if hashlib.sha256(aar.read_bytes()).hexdigest()!=digest:
            raise ValueError(name)
        with zipfile.ZipFile(aar) as z:
            jar = aar.with_suffix('.jar')
            jar.write_bytes(z.read('classes.jar'))
            jars.append(jar)
            root.find('application').extend(ET.fromstring(z.read('AndroidManifest.xml')).find('application'))
            if name in ('core-common','play-services-basement'):
                res = ET.fromstring(z.read('res/values/values.xml'))
                values.extend(n for n in res if n.get('name') in
                              ('Theme.PlayCore.Transparent','google_play_services_version'))
    assert len(values)==2
    ET.ElementTree(values).write(src/'res/values/play_core.xml')
    ET.SubElement(root.find('queries'),'package',{'{http://schemas.android.com/apk/res/android}name':'com.android.vending'})
    android = tools/'android-37.0/android.jar'
    dest = out/('probe' if probe else 'updates')
    shutil.rmtree(dest,ignore_errors=True)
    dest.mkdir()
    sources = [Path(__file__).with_name(name+'.java') for name in ('PlayUpdates','UpdateCard','Bulletins')]
    rules = """-dontobfuscate
-keep class info.kinojo.alert.Bulletins { *; }
-keep class info.kinojo.alert.PlayUpdates { *; }
-keep class com.google.android.play.core.common.PlayCoreDialogWrapperActivity { *; }
-dontwarn androidx.**
-dontwarn javax.annotation.**
-dontwarn com.google.errorprone.annotations.CanIgnoreReturnValue
-dontwarn org.checkerframework.checker.nullness.qual.EnsuresNonNull
"""
    if probe:
        sources.append(Path(__file__).with_name('PlayProbe.java'))
        rules += '-keep class info.kinojo.alert.PlayProbe { *; }\n'
    cfg = dest/'rules.pro'
    cfg.write_text(rules)
    subprocess.run(['javac','-encoding','UTF-8','-source','8','-target','8','-g:none',
                    '-cp',os.pathsep.join(map(str,[android,*jars])),'-d',dest,*sources],check=True)
    subprocess.run(['java','-cp',tools/'android-16/lib/d8.jar','com.android.tools.r8.R8',
                    '--release','--min-api','31','--lib',android,'--pg-conf',cfg,'--output',dest,
                    *jars,*sorted(dest.rglob('*.class'))],check=True)
    dex = (dest/'classes.dex').read_bytes()
    assert b'PlayUpdates;' in dex and b'AppUpdateService' in dex
    assert (b'PlayProbe;' in dex)==probe and (probe or b'FakeAppUpdateManager' not in dex)
    return dex
