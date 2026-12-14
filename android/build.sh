#!/bin/sh
set -eu
cd /work/android
SDK=/opt/android-sdk
TOOLS="$SDK/build-tools/36.0.0"
PLATFORM="$SDK/platforms/android-36/android.jar"
mkdir -p build/classes build/dex assets/www res/drawable ../releases
cp -R ../frontend/dist/. assets/www/
cp ../frontend/public/icon-192.png res/drawable/icon.png
"$TOOLS/aapt2" compile --dir res -o build/resources.zip
"$TOOLS/aapt2" link -o build/base.apk -I "$PLATFORM" --manifest AndroidManifest.xml -A assets build/resources.zip
javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$PLATFORM:$TOOLS/core-lambda-stubs.jar" -d build/classes src/ru/kontur/mobile/MainActivity.java
find build/classes -name '*.class' > build/classes.list
"$TOOLS/d8" --lib "$PLATFORM" --min-api 26 --output build/dex @build/classes.list
cp build/base.apk build/unsigned.apk
(cd build/dex && zip -q ../unsigned.apk classes.dex)
"$TOOLS/zipalign" -f -p 4 build/unsigned.apk build/aligned.apk
if [ ! -f build/demo.keystore ]; then
  keytool -genkeypair -keystore build/demo.keystore -storepass android -keypass android -alias kontur-demo -keyalg RSA -keysize 2048 -validity 3650 -dname 'CN=KONTUR Diploma Demo,O=KONTUR,C=RU'
fi
"$TOOLS/apksigner" sign --ks build/demo.keystore --ks-key-alias kontur-demo --ks-pass pass:android --key-pass pass:android --out ../releases/KONTUR-1.0.0.apk build/aligned.apk
"$TOOLS/apksigner" verify --verbose ../releases/KONTUR-1.0.0.apk
"$TOOLS/aapt" dump badging ../releases/KONTUR-1.0.0.apk
