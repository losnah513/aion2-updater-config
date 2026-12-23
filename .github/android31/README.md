Android 1.3.3, build 31

Rebuild the four updated package entries and phone stylesheet against the verified 1.3.2 APK using build.py. The workflow pins both hashes and the certificate. Do not publish the APK inputs in Git.

Use the build 30 recovery sources. Update apktool.yml, UpdateJob and Main$Bridge build constants to 31, Counts and the alert webview labels to 1.3.3. Include the phone CSS from sanctuary/css/public.css after the KJ_PHONE_V1 marker as style#phoneTheme. Compile Bundles.java as in android30. Feed and alert permissions are unchanged.

For later visual changes retain the marker and ship a complete CSS suffix through signed content channel 29. The main WebView applies only textContent to style#phoneTheme on packReady. The installed style remains available offline.
