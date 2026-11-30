/* eslint-disable react-native/no-inline-styles */
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAppAlert } from '../components/AlertProvider';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../theme/ThemeContext';
import { useLang } from '../i18n/LanguageContext';
import { ScreenNavProps } from '../navigation/AppRouter';
import {
  BackupManifest,
  ProgressState,
  RestoredApkItem,
} from '../types/backup';
import { BackupBridge } from '../native/BackupBridge';
import { formatBytes, formatEta } from '../utils/formatters';
import { TopBar } from '../components/TopBar';
import { SuperCard } from '../components/SuperCard';
import { ProgressRing } from '../components/ProgressRing';
import { AppsIcon, SmsIcon } from '../components/Icons';

const HISTORY_KEY = '@babyrecovery_history';

export const ProgressScreen: React.FC<ScreenNavProps> = ({
  goHome,
  params,
}) => {
  const { theme } = useTheme();
  const { t, lang } = useLang();
  const isBackup = params.operation !== 'restore';
  const { showAlert } = useAppAlert();

  const [state, setState] = useState<ProgressState>({
    operation: isBackup ? 'backup' : 'restore',
    percent: 0,
    currentFile: lang === 'bn' ? 'প্রস্তুত হচ্ছে...' : 'Initializing...',
    speedBytesPerSec: 0,
    etaSeconds: 0,
    processedBytes: 0,
    totalBytes: 0,
    done: false,
  });

  const [restoredApks, setRestoredApks] = useState<RestoredApkItem[]>([]);
  const [launchedPaths, setLaunchedPaths] = useState<string[]>([]);
  const [needsSmsReset, setNeedsSmsReset] = useState(false);

  useEffect(() => {
    const unsubscribe = BackupBridge.onProgress(next => {
      setState(prev => ({ ...prev, ...next }));
    });

    const run = async () => {
      try {
        if (isBackup && params.backupOptions) {
          const manifest = await BackupBridge.startBackup(params.backupOptions);
          const raw = await AsyncStorage.getItem(HISTORY_KEY);
          const list: BackupManifest[] = raw ? JSON.parse(raw) : [];
          await AsyncStorage.setItem(
            HISTORY_KEY,
            JSON.stringify([manifest, ...list].slice(0, 12)),
          );
          setState(prev => ({ ...prev, percent: 100, done: true }));
        } else if (!isBackup && params.restoreOptions) {
          await BackupBridge.startRestore(params.restoreOptions);
          const [apks, isDefaultSms] = await Promise.all([
            BackupBridge.listRestoredApks(),
            BackupBridge.isDefaultSmsApp(),
          ]);
          setRestoredApks(apks);
          setNeedsSmsReset(isDefaultSms);
          setState(prev => ({ ...prev, percent: 100, done: true }));
        }
      } catch (e: any) {
        const msg: string = e?.message ?? 'Operation failed';
        const friendly = msg.includes('WRONG_PASSWORD')
          ? lang === 'bn'
            ? 'পাসওয়ার্ড ভুল হয়েছে অথবা ফাইলটি করাপ্ট!'
            : 'Wrong password or corrupted encrypted file!'
          : msg;
        setState(prev => ({ ...prev, error: friendly }));
      }
    };

    run();
    return () => unsubscribe();
  }, [isBackup, params.backupOptions, params.restoreOptions, lang]);

  const handleInstallApk = async (apk: RestoredApkItem) => {
    try {
      const allowed = await BackupBridge.canInstallPackages();
      if (!allowed) {
        showAlert({
          tone: 'info',
          title:
            lang === 'bn'
              ? 'অ্যাপ ইনস্টল অনুমতি প্রয়োজন'
              : 'Install Permission Needed',
          message:
            lang === 'bn'
              ? 'ব্যাকআপ করা অ্যাপগুলো ইনস্টল করতে পরের স্ক্রিন থেকে BabyRecovery-র অনুমতি অন করে দিন।'
              : 'Allow BabyRecovery to install apps on the next screen.',
          buttons: [
            { text: t('cancel'), style: 'cancel' },
            {
              text: lang === 'bn' ? 'সেটিংস খুলুন' : 'Open Settings',
              onPress: () => BackupBridge.requestInstallPermission(),
            },
          ],
        });
        return;
      }

      await BackupBridge.installApk(apk.path);
      setLaunchedPaths(prev =>
        prev.includes(apk.path) ? prev : [...prev, apk.path],
      );
    } catch (e: any) {
      showAlert({
        tone: 'danger',
        title: lang === 'bn' ? 'ইনস্টল ব্যর্থ' : 'Install Error',
        message: e?.message ?? 'Failed to open installer',
      });
    }
  };

  const handleRestorePreviousSms = async () => {
    await BackupBridge.restorePreviousSmsApp();
    setNeedsSmsReset(false);
  };

  const handleAction = () => {
    if (!state.done && !state.error && isBackup) {
      BackupBridge.cancelBackup();
    }
    goHome();
  };

  return (
    <View style={styles.root}>
      <TopBar title={isBackup ? t('backupTitle') : t('restoreTitle')} />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.ringSection}>
          <ProgressRing
            percent={state.percent}
            subtitle={
              state.error
                ? 'Error'
                : state.done
                ? lang === 'bn'
                  ? 'সম্পন্ন'
                  : 'Done'
                : formatEta(state.etaSeconds)
            }
          />

          <Text
            style={[
              styles.statusTitle,
              { color: state.error ? theme.colors.danger : theme.colors.text },
            ]}
          >
            {state.error
              ? lang === 'bn'
                ? 'প্রক্রিয়াটি ব্যর্থ হয়েছে'
                : 'Operation Failed'
              : state.done
              ? t('completed')
              : isBackup
              ? t('inProgressBackup')
              : t('inProgressRestore')}
          </Text>

          <Text
            style={[styles.fileName, { color: theme.colors.textMuted }]}
            numberOfLines={2}
          >
            {state.error ?? state.currentFile}
          </Text>
        </View>

        <SuperCard variant="elevated" style={styles.statsCard}>
          <View style={styles.statRow}>
            <Text style={[styles.statLabel, { color: theme.colors.textMuted }]}>
              {lang === 'bn' ? 'প্রসেসড ডেটা' : 'Processed'}
            </Text>
            <Text
              style={[
                styles.statValue,
                styles.tabularNum,
                { color: theme.colors.text },
              ]}
            >
              {state.totalBytes > 100
                ? `${formatBytes(state.processedBytes)} / ${formatBytes(
                    state.totalBytes,
                  )}`
                : `${Math.round(state.percent)}%`}
            </Text>
          </View>

          <View
            style={[styles.divider, { backgroundColor: theme.colors.border }]}
          />

          <View style={styles.statRow}>
            <Text style={[styles.statLabel, { color: theme.colors.textMuted }]}>
              {lang === 'bn' ? 'গতি (Speed)' : 'Transfer Speed'}
            </Text>
            <Text
              style={[
                styles.statValue,
                styles.tabularNum,
                { color: theme.colors.text },
              ]}
            >
              {state.done || state.speedBytesPerSec <= 0
                ? '—'
                : `${formatBytes(state.speedBytesPerSec)}/s`}
            </Text>
          </View>

          <View
            style={[styles.divider, { backgroundColor: theme.colors.border }]}
          />

          <View style={styles.statRow}>
            <Text style={[styles.statLabel, { color: theme.colors.textMuted }]}>
              {lang === 'bn' ? 'বাকি সময় (ETA)' : 'Estimated Time'}
            </Text>
            <Text
              style={[
                styles.statValue,
                styles.tabularNum,
                { color: theme.colors.text },
              ]}
            >
              {state.done ? '0s' : formatEta(state.etaSeconds)}
            </Text>
          </View>
        </SuperCard>

        {!isBackup && state.done && needsSmsReset && (
          <SuperCard
            variant="soft"
            onPress={handleRestorePreviousSms}
            style={styles.smsResetCard}
          >
            <View style={styles.apkRow}>
              <SmsIcon size={20} color={theme.colors.primary} />
              <View style={styles.apkInfo}>
                <Text style={[styles.apkName, { color: theme.colors.text }]}>
                  {lang === 'bn'
                    ? 'আগের মেসেজ অ্যাপ ফিরিয়ে আনুন'
                    : 'Restore Default SMS App'}
                </Text>
                <Text
                  style={[styles.apkSize, { color: theme.colors.textMuted }]}
                >
                  {lang === 'bn'
                    ? 'SMS রিস্টোর শেষ — ট্যাপ করে আগের অ্যাপ সেট করুন'
                    : 'Tap to switch back to your original SMS app'}
                </Text>
              </View>
            </View>
          </SuperCard>
        )}

        {!isBackup && state.done && restoredApks.length > 0 && (
          <View style={styles.apkSection}>
            <Text style={[styles.apkHeading, { color: theme.colors.text }]}>
              {lang === 'bn'
                ? `ইনস্টলের জন্য প্রস্তুত অ্যাপস (${restoredApks.length})`
                : `Apps Ready to Install (${restoredApks.length})`}
            </Text>

            {restoredApks.map(apk => {
              const opened = launchedPaths.includes(apk.path);
              return (
                <SuperCard key={apk.path} style={styles.apkCard}>
                  <View style={styles.apkRow}>
                    <View
                      style={[
                        styles.apkIconBox,
                        { backgroundColor: theme.colors.primarySoft },
                      ]}
                    >
                      <AppsIcon size={20} color={theme.colors.primary} />
                    </View>

                    <View style={styles.apkInfo}>
                      <View style={styles.apkNameRow}>
                        <Text
                          style={[styles.apkName, { color: theme.colors.text }]}
                          numberOfLines={1}
                        >
                          {apk.name}
                        </Text>
                        {apk.isSplit && (
                          <View
                            style={[
                              styles.splitTag,
                              { backgroundColor: theme.colors.infoSoft },
                            ]}
                          >
                            <Text
                              style={[
                                styles.splitTagText,
                                { color: theme.colors.info },
                              ]}
                            >
                              SPLIT
                            </Text>
                          </View>
                        )}
                      </View>
                      <Text
                        style={[
                          styles.apkSize,
                          styles.tabularNum,
                          { color: theme.colors.textMuted },
                        ]}
                      >
                        {formatBytes(apk.sizeBytes)}
                      </Text>
                    </View>

                    <Pressable
                      onPress={() => handleInstallApk(apk)}
                      style={({ pressed }) => [
                        styles.installBtn,
                        {
                          backgroundColor: opened
                            ? theme.colors.successSoft
                            : theme.colors.primary,
                        },
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text
                        style={[
                          styles.installBtnText,
                          {
                            color: opened ? theme.colors.success : '#FFFFFF',
                          },
                        ]}
                      >
                        {opened
                          ? lang === 'bn'
                            ? 'আবার'
                            : 'Again'
                          : lang === 'bn'
                          ? 'ইনস্টল'
                          : 'Install'}
                      </Text>
                    </Pressable>
                  </View>
                </SuperCard>
              );
            })}
          </View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          onPress={handleAction}
          style={({ pressed }) => [
            styles.btn,
            {
              backgroundColor:
                state.done || state.error
                  ? theme.colors.primary
                  : theme.colors.surface,
              borderColor:
                state.done || state.error ? 'transparent' : theme.colors.border,
            },
            pressed && styles.pressed,
          ]}
        >
          <Text
            style={[
              styles.btnText,
              {
                color:
                  state.done || state.error ? '#FFFFFF' : theme.colors.danger,
              },
            ]}
          >
            {state.done || state.error ? t('backHome') : t('cancel')}
          </Text>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: {
    flexGrow: 1,
    paddingHorizontal: 18,
    paddingVertical: 16,
    justifyContent: 'center',
    gap: 20,
  },
  ringSection: {
    alignItems: 'center',
    gap: 10,
  },
  statusTitle: {
    fontSize: 21,
    fontWeight: '900',
    marginTop: 8,
  },
  fileName: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
    paddingHorizontal: 12,
  },
  statsCard: { gap: 13 },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  statValue: {
    fontSize: 14,
    fontWeight: '800',
  },
  tabularNum: {
    fontVariant: ['tabular-nums'],
  },
  divider: { height: 1 },
  smsResetCard: {
    paddingVertical: 14,
  },
  apkSection: {
    gap: 10,
    marginTop: 4,
  },
  apkHeading: {
    fontSize: 15,
    fontWeight: '800',
    marginLeft: 4,
  },
  apkCard: {
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  apkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  apkIconBox: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  apkInfo: { flex: 1 },
  apkNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  apkName: {
    fontSize: 14,
    fontWeight: '700',
    flexShrink: 1,
  },
  splitTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  splitTagText: {
    fontSize: 9,
    fontWeight: '900',
  },
  apkSize: {
    fontSize: 12,
    marginTop: 2,
  },
  installBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
  },
  installBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  footer: {
    paddingHorizontal: 18,
    paddingBottom: 20,
    paddingTop: 10,
  },
  btn: {
    height: 54,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    fontSize: 16,
    fontWeight: '800',
  },
  pressed: {
    transform: [{ scale: 0.98 }],
    opacity: 0.9,
  },
});
