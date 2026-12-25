# Android 1.4.1 (39)

Use JDK 17, Python 3.12, the signed 1.4.0 APK and Apktool 2.11.1. The builder checks both input hashes. Run from the repository root using an LF checkout.

    node scripts/alert-board.cjs
    node tests/alert-assets.cjs
    node tests/alert-header.cjs
    python .github/android39/build.py base.apk apktool_2.11.1.jar unsigned.apk
    java -jar apktool_2.11.1.jar d -r -o verify39 unsigned.apk
    node tests/alert-board.cjs verify39/assets/index.html

The browser harness simulates the Android bridge. Before release, verify the existing package and signing certificate per AGENTS.md. Test a device upgrade with content revision 42, saved preferences, alarm delivery, Arcana, board, login and back navigation.

Keep the signed 1.4.0 APK available as the channel 29 packaging baseline for older installs. The 1.4.1 package omits their website resources and cannot replace that baseline. The client validates signed manifests and filters overrides before reading or downloading objects. Only signed manifests with threeTabBoard set may replace the packaged board. App-specific shared modules are bundled with the APK.
