# Android Media3 Integration Notes

These Kotlin source files implement native background audio playback for VYBORA using **Android Media3 / ExoPlayer (`MediaSessionService`)**:

- `VyboraPlaybackService.kt` — `MediaSessionService` with audio focus and becoming-noisy handling.
- `VyboraMediaPlugin.kt` — Capacitor plugin bridge (`VyboraMedia`) matching `src/native/mediaPlayerBridge.ts`.

## Required Gradle Configuration
Root `android/build.gradle`:
```gradle
classpath 'org.jetbrains.kotlin:kotlin-gradle-plugin:2.0.21'
```

App `android/app/build.gradle`:
```gradle
apply plugin: 'kotlin-android'

android {
    kotlinOptions {
        jvmTarget = '21'
    }
}

dependencies {
    implementation "androidx.media3:media3-exoplayer:1.5.1"
    implementation "androidx.media3:media3-session:1.5.1"
    implementation "androidx.media3:media3-common:1.5.1"
}
```

## Required Manifest Entries (`android/app/src/main/AndroidManifest.xml`)
```xml
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.WAKE_LOCK" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK" />
<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />

<service
    android:name=".VyboraPlaybackService"
    android:exported="true"
    android:foregroundServiceType="mediaPlayback">
    <intent-filter>
        <action android:name="androidx.media3.session.MediaSessionService" />
    </intent-filter>
</service>
```

## Verification Note
Background playback, notification controls, and lock-screen controls must be tested on a physical Android device after building the APK in Android Studio (Android SDK is required).
