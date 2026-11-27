export type ScreenName =
  | 'Home'
  | 'Backup'
  | 'Progress'
  | 'Restore'
  | 'Transfer';

export type BackupCategoryKey =
  | 'contacts'
  | 'sms'
  | 'calls'
  | 'apps'
  | 'media'
  | 'audio'
  | 'docs';

export type BackupMode = 'raw' | 'smart_zip' | 'max_zip';

export type StorageTarget = 'internal' | 'sdcard' | 'usb';

export interface StorageVolume {
  id: string;
  name: string;
  type: StorageTarget;
  path: string;
  freeBytes: number;
  totalBytes: number;
  fileSystem?: string;
  isRemovable: boolean;
}

export interface CategoryStat {
  key: BackupCategoryKey;
  count: number;
  sizeBytes: number;
  selected: boolean;
}

export interface BackupManifest {
  id: string;
  appVersion: string;
  deviceModel: string;
  androidVersion: string;
  createdAt: number;
  mode: BackupMode;
  target: StorageTarget;
  encrypted: boolean;
  incremental?: boolean;
  skippedFiles?: number;
  totalSizeBytes: number;
  categories: Partial<
    Record<BackupCategoryKey, { count: number; sizeBytes: number }>
  >;
  checksumSha256: string;
  filePath: string;
}

export interface ProgressState {
  operation: 'backup' | 'restore';
  percent: number;
  currentFile: string;
  speedBytesPerSec: number;
  etaSeconds: number;
  processedBytes: number;
  totalBytes: number;
  done: boolean;
  error?: string;
}

export interface RestoredApkItem {
  name: string;
  path: string;
  sizeBytes: number;
  isSplit: boolean;
}

export interface VerifyResult {
  exists: boolean;
  valid: boolean;
  computedSha256: string;
  fileSize: number;
}

export interface HostSessionInfo {
  ip: string;
  port: number;
  token: string;
  fileName: string;
  fileSize: number;
  qrPayload: string;
}

export interface TransferProgressState {
  role: 'send' | 'receive';
  percent: number;
  transferredBytes: number;
  totalBytes: number;
  speedBytesPerSec: number;
  fileName: string;
  done: boolean;
}
