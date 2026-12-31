"""Create a second, emulator-only module without touching the release bundle."""
import os, zipfile
from pathlib import Path
import xml.etree.ElementTree as ET
import updates

out = Path(os.environ['PLAY_OUT'])
src = out/'decoded'
root = ET.parse(src/'AndroidManifest.xml').getroot()
dex = updates.assemble(out,Path(os.environ['PLAY_TOOLS']),root,src,probe=True)
with zipfile.ZipFile(out/'base.zip') as base, zipfile.ZipFile(out/'probe.zip','w') as test:
    for name in base.namelist():
        test.writestr(name, dex if name=='dex/classes7.dex' else base.read(name))
