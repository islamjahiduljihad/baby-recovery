import {
  NativeEventEmitter,
  NativeModules,
  PermissionsAndroid,
  Platform,
} from 'react-native';
import {
  BackupCategoryKey,
  BackupManifest,
  BackupMode,
  HostSessionInfo,
  ProgressState,
  RestoredApkItem,
  StorageTarget,
  StorageVolume,
  TransferProgressState,
  VerifyResult,
} from '../types/backup';

const {
  StorageModule,
  BackupModule,
  RestoreModule,
  BackupManagerModule,
  WifiTransferModule,
} = NativeModules;

const progressEmitter = BackupModule
  ? new NativeEventEmitter(BackupModule)
  : null;

const transferEmitter = WifiTransferModule
  ? new NativeEventEmitter(WifiTransferModule)
  : null;

export interface StartBackupOptions {
  categories: BackupCategoryKey[];
  mode: BackupMode;
  target: StorageTarget;
  treeUri?: string;
  password?: string;
  incremental?: boolean;
  estimatedBytes?: number;
}

export interface StartRestoreOptions {
  filePath: string;
  categories: BackupCategoryKey[];
  password?: string;
}

export const BackupBridge = {
  async requestCorePermissions(): Promise<boolean> {
    if (Platform.OS !== 'android') return true;

    const perms: any[] = [
      PermissionsAndroid.PERMISSIONS.READ_CONTACTS,
      PermissionsAndroid.PERMISSIONS.WRITE_CONTACTS,
      PermissionsAndroid.PERMISSIONS.READ_SMS,
      PermissionsAndroid.PERMISSIONS.READ_CALL_LOG,
      PermissionsAndroid.PERMISSIONS.WRITE_CALL_LOG,
    ];

    if (Number(Platform.Version) >= 33) {
      perms.push(
        PermissionsAndroid.PERMISSIONS.READ_MEDIA_IMAGES,
        PermissionsAndroid.PERMISSIONS.READ_MEDIA_VIDEO,
        PermissionsAndroid.PERMISSIONS.READ_MEDIA_AUDIO,
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
      );
    } else {
      perms.push(PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE);
    }

    const results = await PermissionsAndroid.requestMultiple(perms);
    return Object.values(results).some(
      r => r === PermissionsAndroid.RESULTS.GRANTED,
    );
  },

  // --- Storage & Scan ---
  async hasAllFilesAccess(): Promise<boolean> {
    return StorageModule ? StorageModule.hasAllFilesAccess() : false;
  },

  async requestAllFilesAccess(): Promise<boolean> {
    return StorageModule ? StorageModule.requestAllFilesAccess() : false;
  },

  async getConnectedVolumes(): Promise<StorageVolume[]> {
    return StorageModule ? StorageModule.getConnectedVolumes() : [];
  },

  async checkFreeSpace(
    targetPath: string | null,
    requiredBytes: number,
  ): Promise<{
    availableBytes: number;
    requiredWithBuffer: number;
    hasEnough: boolean;
  }> {
    if (!StorageModule) {
      return { availableBytes: 0, requiredWithBuffer: 0, hasEnough: true };
    }
    return StorageModule.checkFreeSpace(targetPath, requiredBytes);
  },

  async scanCategoryCounts(): Promise<
    Partial<Record<BackupCategoryKey, { count: number; sizeBytes: number }>>
  > {
    return StorageModule ? StorageModule.scanCategoryCounts() : {};
  },

  async getDeltaIndexCount(): Promise<number> {
    return StorageModule ? StorageModule.getDeltaIndexCount() : 0;
  },

  async clearDeltaIndex(): Promise<boolean> {
    return StorageModule ? StorageModule.clearDeltaIndex() : false;
  },

  async pickDirectory(): Promise<string> {
    return StorageModule.pickDirectory();
  },

  async pickBackupFile(): Promise<string> {
    return StorageModule.pickBackupFile();
  },

  // --- Backup ---
  async startBackup(options: StartBackupOptions): Promise<BackupManifest> {
    const jsonStr: string = await BackupModule.startBackup(options);
    return JSON.parse(jsonStr);
  },

  cancelBackup(): void {
    BackupModule?.cancelBackup();
  },

  // --- Restore & SMS & Split APK ---
  async isDefaultSmsApp(): Promise<boolean> {
    return RestoreModule ? RestoreModule.isDefaultSmsApp() : false;
  },

  async requestDefaultSmsApp(): Promise<boolean> {
    return RestoreModule ? RestoreModule.requestDefaultSmsApp() : false;
  },

  async restorePreviousSmsApp(): Promise<boolean> {
    return RestoreModule ? RestoreModule.restorePreviousSmsApp() : false;
  },

  async inspectBackup(pathOrUri: string): Promise<BackupManifest> {
    const jsonStr: string = await RestoreModule.inspectBackup(pathOrUri);
    return JSON.parse(jsonStr);
  },

  async startRestore(options: StartRestoreOptions): Promise<boolean> {
    return RestoreModule.startRestore(options);
  },

  async canInstallPackages(): Promise<boolean> {
    return RestoreModule ? RestoreModule.canInstallPackages() : false;
  },

  async requestInstallPermission(): Promise<boolean> {
    return RestoreModule ? RestoreModule.requestInstallPermission() : false;
  },

  async listRestoredApks(): Promise<RestoredApkItem[]> {
    return RestoreModule ? RestoreModule.listRestoredApks() : [];
  },

  async installApk(apkPath: string): Promise<boolean> {
    return RestoreModule ? RestoreModule.installApk(apkPath) : false;
  },

  // --- Backup Manager (Delete / Share / Verify) ---
  async deleteBackup(pathOrUri: string): Promise<boolean> {
    return BackupManagerModule
      ? BackupManagerModule.deleteBackup(pathOrUri)
      : false;
  },

  async shareBackup(pathOrUri: string): Promise<boolean> {
    return BackupManagerModule
      ? BackupManagerModule.shareBackup(pathOrUri)
      : false;
  },

  async verifyBackup(
    pathOrUri: string,
    expectedSha256: string,
  ): Promise<VerifyResult> {
    return BackupManagerModule.verifyBackup(pathOrUri, expectedSha256);
  },

  // --- Wi-Fi Transfer ---
  async startHosting(pathOrUri: string): Promise<HostSessionInfo> {
    return WifiTransferModule.startHosting(pathOrUri);
  },

  async stopHosting(): Promise<boolean> {
    return WifiTransferModule ? WifiTransferModule.stopHosting() : true;
  },

  cancelDownload(): void {
    WifiTransferModule?.cancelDownload();
  },

  async downloadFromPeer(
    qrPayloadJson: string,
  ): Promise<{ filePath: string; fileName: string; fileSize: number }> {
    return WifiTransferModule.downloadFromPeer(qrPayloadJson);
  },

  // --- Live Event Listeners ---
  onProgress(callback: (state: ProgressState) => void): () => void {
    if (!progressEmitter) return () => {};
    const sub = progressEmitter.addListener('BabyRecoveryProgress', callback);
    return () => sub.remove();
  },

  onTransferProgress(
    callback: (state: TransferProgressState) => void,
  ): () => void {
    if (!transferEmitter) return () => {};
    const sub = transferEmitter.addListener(
      'BabyRecoveryTransferProgress',
      callback,
    );
    return () => sub.remove();
  },
};
