Android 1.3.2 / 30
==================
The release job applies four binary deltas to the SHA-256 pinned Android 29 APK.
No account data, base APK, feed, or keystore is distributed here. The signing step
requires the pinned rebuilt digest, package ID and version on protected main.
Only the detachable public APK signing block leaves the job.

For source review use the 1.3.1 recovery source, decode release.apk with
apktool 2.11.1 to apk/, run patch30.py in that directory's parent and replace
src/Bundles.java with this version. Compile with ECJ 3.39 and D8 8.7.18 API 31
against android-35 using the supplied stubs (exclude Main, Portal, Ring from DEX).
Rebuild with apktool without smali_classes3. Compare classes.dex, assets/index.html
and AndroidManifest.xml against build.py output, and the D8 result against classes3.dex.
All other installed assets, including the baseline for the signed channel 29,
must remain byte-identical. The new app keeps the original channel and preferences.
