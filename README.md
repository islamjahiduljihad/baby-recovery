<div align="center">
  <img src="src/assets/app_icon.png" alt="BabyRecovery Logo" width="110" height="110" />

  <h1>BabyRecovery</h1>
  <p><strong>Ultra-Lightweight, 100% Offline Android Device Backup & Recovery Utility</strong></p>

  <p>
    <img src="https://img.shields.io/badge/Platform-Android%2010%2B-3DDC84?style=flat-square&logo=android&logoColor=white" alt="Android 10+" />
    <img src="https://img.shields.io/badge/React%20Native-CLI-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React Native CLI" />
    <img src="https://img.shields.io/badge/Native%20Engine-Kotlin-7F52FF?style=flat-square&logo=kotlin&logoColor=white" alt="Kotlin" />
    <img src="https://img.shields.io/badge/Encryption-AES--256--CTR%20%2B%20HMAC-C4002B?style=flat-square" alt="AES-256" />
    <img src="https://img.shields.io/badge/Language-English%20%7C%20বাংলা-111827?style=flat-square" alt="Bilingual" />
  </p>
</div>

---

## Overview

**BabyRecovery** is an offline-first Android backup and cross-device recovery tool built with **React Native CLI** and a **zero-dependency native Kotlin engine**. Designed to stay ultra-lightweight without bloated libraries, it lets you safely back up your device data to **Internal Storage**, **SD Cards**, or **multiple USB OTG drives**, verify archive integrity with **SHA-256**, protect backups with **AES-256 encryption**, and restore seamlessly onto any new Android device.

---

## Key Features

### Complete Backup Scope

- **Contacts & Call Logs:** Structured JSON export with duplicate-prevention during restore.
- **SMS Messages:** Full message backup and restore with temporary **Default SMS App** role handling.
- **Installed Apps (APK & Split APKs):** Extracts both single `.apk` and modern multi-split `.apks` bundles, restored via Android's native `PackageInstaller` Session API.
- **Media, Audio & Documents:** Photos, videos, music, call recordings, and PDF/Office documents with MediaStore gallery integration.

### Smart Packaging & Storage

- **3 Packaging Modes:**
  - **Raw Folder:** Direct uncompressed folder copy (supports Internal Storage & SAF external drives).
  - **Smart ZIP:** Compresses text/JSON (`DEFLATED`) while storing already-compressed media and APKs (`STORED`) for maximum speed.
  - **Max ZIP:** Full archive compression for minimal storage footprint.
- **Multi-Drive Detection:** Real-time detection of Internal Storage, microSD cards, and multiple connected USB OTG drives via Storage Access Framework (SAF).
- **FAT32 4GB Auto-Split:** Automatically splits archives exceeding 3.5 GB into `.part001`, `.part002` chunks and reassembles them transparently during restore.
- **Incremental (Delta) Backup:** Tracks unchanged media and documents across runs to save up to 80% time and space.
- **Pre-Flight Space Check:** Validates available target storage with a 15% safety buffer before starting.

### Security, Reliability & Transfer

- **AES-256-CTR + HMAC-SHA256 Encryption:** Streaming encryption (`PBKDF2WithHmacSHA256`, 100k iterations) producing `.brbak` archives with an unencrypted metadata header for instant preview before unlock.
- **Cross-Device Manifest & SHA-256 Verification:** Back up on one brand (e.g., Vivo) and restore on another (e.g., Oppo/Samsung) with built-in checksum verification.
- **Direct Wi-Fi P2P Transfer:** Built-in zero-dependency local HTTP server & client for cable-free, high-speed phone-to-phone backup transfers over Wi-Fi or Hotspot.
- **Background Foreground Service:** Runs large backups, restores, and transfers reliably with WakeLock and live notification progress bars.
- **Backup Manager:** Verify SHA-256 integrity, share archives, send via Wi-Fi, or delete backups (including split parts) directly from storage.

### Minimalist UI/UX

- Super-rounded Material 3 / Bento card interface built with pure `StyleSheet` and inline SVG icons (zero icon-font or CSS-framework overhead).
- Instant **Light & Dark** theme switching and **Bangla (বাংলা) / English** bilingual support.
- Custom rounded alert dialogs and bottom action sheets.

---

## Tech Stack

| Layer                  | Technology                                                                                                        |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------- |
| **UI & State**         | React Native CLI, TypeScript, Pure `StyleSheet`, `react-native-svg`, `AsyncStorage`                               |
| **Native Engine**      | Kotlin, Android SDK (`ContentResolver`, `MediaStore`, `StorageManager`, `SAF`, `PackageInstaller`, `RoleManager`) |
| **Security**           | `javax.crypto` (AES-256-CTR, HMAC-SHA256, PBKDF2), `java.security.MessageDigest` (SHA-256)                        |
| **Networking**         | `java.net.ServerSocket` & `HttpURLConnection` (Local LAN/Hotspot HTTP P2P)                                        |
| **Build Optimization** | Gradle R8 Code Shrinking, Resource Shrinking, `arm64-v8a` ABI Split                                               |

---

## Project Architecture

```text
BabyRecovery/
├── src/
│   ├── assets/                 # App icon assets
│   ├── components/             # SuperCard, TopBar, ProgressRing, AlertProvider, Inline SVG Icons
│   ├── i18n/                   # Zero-dependency Bangla & English localization
│   ├── native/                 # BackupBridge.ts (Type-safe bridge + event listeners)
│   ├── navigation/             # Lightweight custom state router
│   ├── screens/                # Home, Backup, Restore, Progress, Transfer screens
│   ├── theme/                  # Light & Dark design tokens
│   ├── types/                  # TypeScript interfaces for manifests, volumes & progress
│   └── utils/                  # Byte & ETA formatters
└── android/app/src/main/java/com/babyrecovery/engine/
    ├── StorageModule.kt            # Multi-drive detection, SAF pickers, category scanner & space check
    ├── BackupModule.kt             # Streaming backup pipeline (Contacts, SMS, Calls, APKS, Media, Audio, Docs)
    ├── RestoreModule.kt            # Selective restore, decryption & PackageInstaller bridge
    ├── BackupManagerModule.kt      # Delete (with split parts), Share & SHA-256 Verify
    ├── WifiTransferModule.kt       # Local HTTP server & peer downloader
    ├── CryptoEngine.kt             # Streaming AES-256-CTR + HMAC-SHA256 (.brbak)
    ├── SplitArchiveEngine.kt       # Byte-level ZIP progress, FAT32 3.5GB auto-split & SAF Raw copy
    ├── DeltaIndexEngine.kt         # Incremental backup fingerprint index
    ├── ApkInstallerEngine.kt       # Split APK (.apks) extractor & PackageInstaller session manager
    ├── SmsRestoreHelper.kt         # Default SMS App role handler & duplicate-safe SMS writer
    ├── BackupForegroundService.kt  # DataSync Foreground Service, WakeLock & progress notification
    └── BabyRecoveryPackage.kt      # Native module package registration
```

---

## Getting Started

### Prerequisites

- Node.js 18+
- JDK 17+
- Android SDK (API 34/35) & ADB

### Installation & Development Run

```bash
git clone [https://github.com/islamjahiduljihad/baby-recovery.git](https://github.com/islamjahiduljihad/baby-recovery.git)
cd baby-recovery
npm install
npx react-native run-android
```

### Build Optimized Release APK

```bash
cd android
./gradlew assembleRelease
```

The optimized `arm64-v8a` APK will be generated at:
`android/app/build/outputs/apk/release/app-arm64-v8a-release.apk`

---

## Privacy & Permissions

**BabyRecovery operates 100% offline.** No contacts, messages, media, or analytics are ever uploaded to external servers. All requested Android permissions (`Contacts`, `SMS`, `Call Logs`, `Media`, `All Files Access`, `Install Packages`) are used strictly on-device for user-initiated backup and restore operations.

---

## Author

**Jahidul Islam Jihad**  
GitHub: [@islamjahiduljihad](https://github.com/islamjahiduljihad)
