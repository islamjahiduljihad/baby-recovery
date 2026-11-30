/* eslint-disable react-native/no-inline-styles */
import React, { useCallback, useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../theme/ThemeContext';
import { useLang } from '../i18n/LanguageContext';
import { useAppAlert } from '../components/AlertProvider';
import { ScreenNavProps } from '../navigation/AppRouter';
import { BackupManifest, StorageVolume } from '../types/backup';
import { BackupBridge } from '../native/BackupBridge';
import { formatBytes } from '../utils/formatters';
import { TopBar } from '../components/TopBar';
import { SuperCard } from '../components/SuperCard';
import {
  BackupIcon,
  CheckIcon,
  ChevronRightIcon,
  FolderIcon,
  LockIcon,
  MoreIcon,
  PhoneIcon,
  RefreshIcon,
  RestoreIcon,
  SdCardIcon,
  ShareIcon,
  ShieldIcon,
  TrashIcon,
  UsbIcon,
  WifiIcon,
  ZipIcon,
} from '../components/Icons';

const HISTORY_KEY = '@babyrecovery_history';

export const HomeScreen: React.FC<ScreenNavProps> = ({ navigate }) => {
  const { theme } = useTheme();
  const { t, lang } = useLang();
  const { showAlert } = useAppAlert();

  const [volumes, setVolumes] = useState<StorageVolume[]>([]);
  const [selectedVolId, setSelectedVolId] = useState<string>('');
  const [scanning, setScanning] = useState(false);
  const [history, setHistory] = useState<BackupManifest[]>([]);
  const [activeItem, setActiveItem] = useState<BackupManifest | null>(null);

  const loadVolumes = useCallback(async () => {
    setScanning(true);
    try {
      const list = await BackupBridge.getConnectedVolumes();
      setVolumes(list);
      if (list.length > 0) {
        setSelectedVolId(prev =>
          list.some(v => v.id === prev) ? prev : list[0].id,
        );
      }
    } catch {
      setVolumes([]);
    } finally {
      setScanning(false);
    }
  }, []);

  const loadHistory = useCallback(async () => {
    const raw = await AsyncStorage.getItem(HISTORY_KEY);
    if (!raw) return;
    try {
      setHistory(JSON.parse(raw));
    } catch {
      setHistory([]);
    }
  }, []);

  useEffect(() => {
    loadVolumes();
    loadHistory();
  }, [loadVolumes, loadHistory]);

  const selectedVolume =
    volumes.find(v => v.id === selectedVolId) ?? volumes[0];

  const getVolumeTitle = (vol?: StorageVolume) => {
    if (!vol || vol.type === 'internal') {
      return lang === 'bn' ? 'ফোন স্টোরেজ' : 'Internal Storage';
    }
    return vol.name;
  };

  const getVolumeTag = (vol?: StorageVolume) => {
    if (!vol || vol.type === 'internal') return 'INTERNAL';
    return vol.type === 'usb' ? 'USB OTG' : 'SD CARD';
  };

  const getVolumeAccent = (type: StorageVolume['type']) => {
    if (type === 'usb') {
      return { bg: theme.colors.infoSoft, fg: theme.colors.info };
    }
    if (type === 'sdcard') {
      return { bg: theme.colors.warningSoft, fg: theme.colors.warning };
    }
    return { bg: theme.colors.primarySoft, fg: theme.colors.primary };
  };

  const renderVolIcon = (type: StorageVolume['type'], color: string) => {
    if (type === 'usb') return <UsbIcon size={20} color={color} />;
    if (type === 'sdcard') return <SdCardIcon size={20} color={color} />;
    return <PhoneIcon size={20} color={color} />;
  };

  // --- Backup Manager Actions ---
  const handleVerify = async (item: BackupManifest) => {
    setActiveItem(null);
    try {
      const res = await BackupBridge.verifyBackup(
        item.filePath,
        item.checksumSha256,
      );
      if (!res.exists) {
        showAlert({
          tone: 'warning',
          title: lang === 'bn' ? 'ফাইল পাওয়া যায়নি' : 'File Missing',
          message:
            lang === 'bn'
              ? 'এই ব্যাকআপ ফাইলটি স্টোরেজ থেকে সরানো বা মুছে ফেলা হয়েছে।'
              : 'This backup file was moved or deleted from storage.',
        });
      } else if (res.valid) {
        showAlert({
          tone: 'success',
          title:
            lang === 'bn'
              ? '১০০% অক্ষত (SHA-256 Verified)'
              : 'Integrity Verified',
          message: `SHA-256: ${res.computedSha256.slice(
            0,
            20,
          )}...\n${formatBytes(res.fileSize)}`,
        });
      } else {
        showAlert({
          tone: 'danger',
          title:
            lang === 'bn'
              ? 'সতর্কতা: ফাইল পরিবর্তিত বা করাপ্ট'
              : 'Checksum Mismatch',
          message:
            lang === 'bn'
              ? 'ফাইলটির SHA-256 মেলেনি। এটি অসম্পূর্ণ বা করাপ্ট হতে পারে।'
              : 'SHA-256 mismatch detected. The archive may be corrupted.',
        });
      }
    } catch (e: any) {
      showAlert({
        tone: 'danger',
        title: lang === 'bn' ? 'যাচাই ব্যর্থ' : 'Verify Error',
        message: e?.message ?? 'Could not verify file',
      });
    }
  };

  const handleShare = async (item: BackupManifest) => {
    setActiveItem(null);
    try {
      await BackupBridge.shareBackup(item.filePath);
    } catch (e: any) {
      showAlert({
        tone: 'warning',
        title: lang === 'bn' ? 'শেয়ার করা যায়নি' : 'Share Failed',
        message: e?.message ?? 'Unable to share this backup',
      });
    }
  };

  const handleDelete = (item: BackupManifest) => {
    setActiveItem(null);
    showAlert({
      tone: 'danger',
      title: lang === 'bn' ? 'ব্যাকআপ মুছে ফেলবেন?' : 'Delete Backup?',
      message:
        lang === 'bn'
          ? `${item.deviceModel}-এর ব্যাকআপ ফাইলটি স্টোরেজ থেকে স্থায়ীভাবে মুছে যাবে।`
          : `Permanently delete backup from ${item.deviceModel}?`,
      buttons: [
        { text: t('cancel'), style: 'cancel' },
        {
          text: lang === 'bn' ? 'মুছে ফেলুন' : 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await BackupBridge.deleteBackup(item.filePath);
            } catch {
              // ignore storage error
            }
            const next = history.filter(h => h.id !== item.id);
            setHistory(next);
            await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(next));
          },
        },
      ],
    });
  };

  return (
    <View style={styles.root}>
      <TopBar />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <SuperCard
          variant="primary"
          style={styles.heroCard}
          onPress={() => navigate('Backup', { selectedVolume })}
        >
          <View style={styles.heroGlowCircle} />

          <View style={styles.heroTop}>
            <View style={styles.heroIconWrap}>
              <BackupIcon size={24} color="#FFFFFF" />
            </View>

            <View style={styles.targetBadge}>
              <View style={styles.liveDot} />
              <Text style={styles.targetBadgeText}>
                {getVolumeTag(selectedVolume)}
              </Text>
            </View>
          </View>

          <View style={styles.heroContent}>
            <Text style={styles.heroTitle}>{t('backupTitle')}</Text>
            <Text style={styles.heroSub} numberOfLines={1}>
              {selectedVolume
                ? `${getVolumeTitle(selectedVolume)} • ${formatBytes(
                    selectedVolume.freeBytes,
                  )} ${t('freeSpace')}`
                : t('backupDesc')}
            </Text>
          </View>

          <View style={styles.heroFooter}>
            <View style={styles.heroCtaPill}>
              <Text
                style={[styles.heroCtaText, { color: theme.colors.primary }]}
              >
                {lang === 'bn' ? 'নতুন ব্যাকআপ শুরু করুন' : 'New Backup'}
              </Text>
              <ChevronRightIcon size={15} color={theme.colors.primary} />
            </View>

            <Text style={styles.heroMetaTag}>RAW • ZIP • AES-256</Text>
          </View>
        </SuperCard>

        <View style={styles.duoRow}>
          <SuperCard
            variant="elevated"
            style={styles.duoCard}
            onPress={() => navigate('Restore')}
          >
            <View
              style={[
                styles.duoGlow,
                { backgroundColor: theme.colors.primarySoft },
              ]}
            />
            <View style={styles.duoTop}>
              <View
                style={[
                  styles.duoIconSquircle,
                  { backgroundColor: theme.colors.primarySoft },
                ]}
              >
                <RestoreIcon size={25} color={theme.colors.primary} />
              </View>
              <View
                style={[
                  styles.duoArrowCircle,
                  { backgroundColor: theme.colors.surfaceAlt },
                ]}
              >
                <ChevronRightIcon
                  size={15}
                  color={theme.colors.textSecondary}
                />
              </View>
            </View>

            <View style={styles.duoBottom}>
              <Text
                style={[styles.duoTitle, { color: theme.colors.text }]}
                numberOfLines={1}
              >
                {t('restoreTitle')}
              </Text>
              <View
                style={[
                  styles.duoTagPill,
                  { backgroundColor: theme.colors.primarySoft },
                ]}
              >
                <Text
                  style={[styles.duoTagText, { color: theme.colors.primary }]}
                >
                  ZIP • RAW
                </Text>
              </View>
            </View>
          </SuperCard>

          <SuperCard
            variant="elevated"
            style={styles.duoCard}
            onPress={() => navigate('Transfer')}
          >
            <View
              style={[
                styles.duoGlow,
                { backgroundColor: theme.colors.infoSoft },
              ]}
            />
            <View style={styles.duoTop}>
              <View
                style={[
                  styles.duoIconSquircle,
                  { backgroundColor: theme.colors.infoSoft },
                ]}
              >
                <WifiIcon size={25} color={theme.colors.info} />
              </View>
              <View
                style={[
                  styles.duoArrowCircle,
                  { backgroundColor: theme.colors.surfaceAlt },
                ]}
              >
                <ChevronRightIcon
                  size={15}
                  color={theme.colors.textSecondary}
                />
              </View>
            </View>

            <View style={styles.duoBottom}>
              <Text
                style={[styles.duoTitle, { color: theme.colors.text }]}
                numberOfLines={1}
              >
                {t('transferTitle')}
              </Text>
              <View
                style={[
                  styles.duoTagPill,
                  { backgroundColor: theme.colors.infoSoft },
                ]}
              >
                <Text style={[styles.duoTagText, { color: theme.colors.info }]}>
                  P2P • LAN
                </Text>
              </View>
            </View>
          </SuperCard>
        </View>

        <View style={styles.sectionHeader}>
          <View style={styles.sectionLeft}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
              {t('storageTitle')}
            </Text>
            <View
              style={[
                styles.countChip,
                { backgroundColor: theme.colors.surfaceAlt },
              ]}
            >
              <Text
                style={[styles.countChipText, { color: theme.colors.text }]}
              >
                {volumes.length}
              </Text>
            </View>
          </View>

          <Pressable
            onPress={loadVolumes}
            style={({ pressed }) => [
              styles.scanBtn,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              },
              pressed && styles.pressed,
            ]}
          >
            <RefreshIcon size={13} color={theme.colors.text} />
            <Text style={[styles.scanText, { color: theme.colors.text }]}>
              {scanning
                ? lang === 'bn'
                  ? 'স্ক্যান...'
                  : 'Scan...'
                : lang === 'bn'
                ? 'রিফ্রেশ'
                : 'Scan'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.driveStack}>
          {volumes.map(vol => {
            const active = vol.id === selectedVolId;
            const accent = getVolumeAccent(vol.type);
            const usedBytes = Math.max(vol.totalBytes - vol.freeBytes, 0);
            const usedPct =
              vol.totalBytes > 0
                ? Math.min(Math.round((usedBytes / vol.totalBytes) * 100), 100)
                : 0;

            return (
              <SuperCard
                key={vol.id}
                variant="elevated"
                onPress={() => setSelectedVolId(vol.id)}
                style={[
                  styles.driveCard,
                  active && {
                    borderColor: theme.colors.primary,
                    borderWidth: 1.5,
                    backgroundColor: theme.isDark ? '#1B1318' : '#FFF9FA',
                  },
                ]}
              >
                <View style={styles.driveRow}>
                  <View
                    style={[
                      styles.driveIconSquircle,
                      { backgroundColor: accent.bg },
                    ]}
                  >
                    {renderVolIcon(vol.type, accent.fg)}
                  </View>

                  <View style={styles.driveBody}>
                    <View style={styles.driveHeaderRow}>
                      <Text
                        style={[styles.driveName, { color: theme.colors.text }]}
                        numberOfLines={1}
                      >
                        {getVolumeTitle(vol)}
                      </Text>

                      <View
                        style={[
                          styles.driveTypePill,
                          { backgroundColor: accent.bg },
                        ]}
                      >
                        <Text
                          style={[styles.driveTypeText, { color: accent.fg }]}
                        >
                          {getVolumeTag(vol)}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.driveBarWrap}>
                      <View
                        style={[
                          styles.driveTrack,
                          { backgroundColor: theme.colors.surfaceAlt },
                        ]}
                      >
                        <View
                          style={[
                            styles.driveFill,
                            {
                              width: `${usedPct}%`,
                              backgroundColor: active
                                ? theme.colors.primary
                                : accent.fg,
                            },
                          ]}
                        />
                      </View>
                      <Text
                        style={[
                          styles.drivePct,
                          styles.tabularNum,
                          { color: theme.colors.textMuted },
                        ]}
                      >
                        {usedPct}%
                      </Text>
                    </View>

                    <View style={styles.driveFootRow}>
                      <Text
                        style={[
                          styles.driveFreeBold,
                          styles.tabularNum,
                          { color: theme.colors.text },
                        ]}
                      >
                        {formatBytes(vol.freeBytes)}{' '}
                        <Text
                          style={{
                            color: theme.colors.textMuted,
                            fontWeight: '500',
                          }}
                        >
                          {t('freeSpace')}
                        </Text>
                      </Text>
                      <Text
                        style={[
                          styles.driveTotal,
                          styles.tabularNum,
                          { color: theme.colors.textMuted },
                        ]}
                      >
                        {formatBytes(vol.totalBytes)}
                      </Text>
                    </View>
                  </View>

                  <View
                    style={[
                      styles.radioCircle,
                      {
                        backgroundColor: active
                          ? theme.colors.primary
                          : 'transparent',
                        borderColor: active
                          ? theme.colors.primary
                          : theme.colors.border,
                      },
                    ]}
                  >
                    {active && <CheckIcon size={12} color="#FFFFFF" />}
                  </View>
                </View>
              </SuperCard>
            );
          })}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
            {t('recentBackups')}
          </Text>
        </View>

        {history.length === 0 ? (
          <SuperCard style={styles.emptyCard}>
            <View
              style={[
                styles.emptyIconBox,
                { backgroundColor: theme.colors.surfaceAlt },
              ]}
            >
              <FolderIcon size={20} color={theme.colors.textMuted} />
            </View>
            <Text style={[styles.emptyText, { color: theme.colors.textMuted }]}>
              {t('noBackupYet')}
            </Text>
          </SuperCard>
        ) : (
          <View style={styles.historyList}>
            {history.map(item => {
              const iconBg = item.encrypted
                ? theme.colors.primarySoft
                : item.mode === 'raw'
                ? theme.colors.warningSoft
                : theme.colors.infoSoft;
              const iconFg = item.encrypted
                ? theme.colors.primary
                : item.mode === 'raw'
                ? theme.colors.warning
                : theme.colors.info;

              return (
                <SuperCard
                  key={item.id}
                  variant="elevated"
                  style={styles.historyCard}
                  onPress={() => navigate('Restore', { manifest: item })}
                >
                  <View style={styles.rowCenter}>
                    <View
                      style={[
                        styles.historyIconBox,
                        { backgroundColor: iconBg },
                      ]}
                    >
                      {item.encrypted ? (
                        <LockIcon size={20} color={iconFg} />
                      ) : item.mode === 'raw' ? (
                        <FolderIcon size={20} color={iconFg} />
                      ) : (
                        <ZipIcon size={20} color={iconFg} />
                      )}
                    </View>

                    <View style={styles.flexOne}>
                      <Text
                        style={[
                          styles.historyName,
                          { color: theme.colors.text },
                        ]}
                        numberOfLines={1}
                      >
                        {item.deviceModel}
                      </Text>

                      <View style={styles.pillMetaRow}>
                        <View
                          style={[
                            styles.metaPill,
                            { backgroundColor: theme.colors.surfaceAlt },
                          ]}
                        >
                          <Text
                            style={[
                              styles.metaPillText,
                              styles.tabularNum,
                              { color: theme.colors.textSecondary },
                            ]}
                          >
                            {formatBytes(item.totalSizeBytes)}
                          </Text>
                        </View>

                        <View
                          style={[styles.metaPill, { backgroundColor: iconBg }]}
                        >
                          <Text
                            style={[styles.metaPillText, { color: iconFg }]}
                          >
                            {item.encrypted
                              ? 'AES-256'
                              : item.mode === 'raw'
                              ? 'RAW'
                              : 'ZIP'}
                          </Text>
                        </View>

                        <Text
                          style={[
                            styles.dateText,
                            styles.tabularNum,
                            { color: theme.colors.textMuted },
                          ]}
                        >
                          {new Date(item.createdAt).toLocaleDateString()}
                        </Text>
                      </View>
                    </View>

                    <Pressable
                      hitSlop={10}
                      onPress={() => setActiveItem(item)}
                      style={({ pressed }) => [
                        styles.moreBtn,
                        { backgroundColor: theme.colors.surfaceAlt },
                        pressed && styles.pressed,
                      ]}
                    >
                      <MoreIcon size={16} color={theme.colors.textSecondary} />
                    </Pressable>
                  </View>
                </SuperCard>
              );
            })}
          </View>
        )}
      </ScrollView>

      <Modal
        visible={!!activeItem}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setActiveItem(null)}
      >
        <Pressable
          style={[
            styles.modalBackdrop,
            { backgroundColor: theme.colors.overlay },
          ]}
          onPress={() => setActiveItem(null)}
        >
          <Pressable
            onPress={() => {}}
            style={[
              styles.sheet,
              {
                backgroundColor: theme.colors.surfaceElevated,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <View
              style={[
                styles.sheetHandle,
                { backgroundColor: theme.colors.border },
              ]}
            />

            {activeItem && (
              <>
                <Text
                  style={[styles.sheetTitle, { color: theme.colors.text }]}
                  numberOfLines={1}
                >
                  {activeItem.deviceModel}
                </Text>
                <Text
                  style={[styles.sheetSub, { color: theme.colors.textMuted }]}
                  numberOfLines={1}
                >
                  {formatBytes(activeItem.totalSizeBytes)} •{' '}
                  {activeItem.filePath}
                </Text>

                <View style={styles.sheetActions}>
                  <Pressable
                    onPress={() => handleVerify(activeItem)}
                    style={({ pressed }) => [
                      styles.sheetRow,
                      { backgroundColor: theme.colors.surfaceAlt },
                      pressed && styles.pressed,
                    ]}
                  >
                    <ShieldIcon size={19} color={theme.colors.success} />
                    <Text
                      style={[
                        styles.sheetRowText,
                        { color: theme.colors.text },
                      ]}
                    >
                      {t('verify')}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      const path = activeItem.filePath;
                      setActiveItem(null);
                      navigate('Transfer', { initialTransferPath: path });
                    }}
                    style={({ pressed }) => [
                      styles.sheetRow,
                      { backgroundColor: theme.colors.surfaceAlt },
                      pressed && styles.pressed,
                    ]}
                  >
                    <WifiIcon size={19} color={theme.colors.info} />
                    <Text
                      style={[
                        styles.sheetRowText,
                        { color: theme.colors.text },
                      ]}
                    >
                      {t('sendWifi')}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => handleShare(activeItem)}
                    style={({ pressed }) => [
                      styles.sheetRow,
                      { backgroundColor: theme.colors.surfaceAlt },
                      pressed && styles.pressed,
                    ]}
                  >
                    <ShareIcon size={18} color={theme.colors.text} />
                    <Text
                      style={[
                        styles.sheetRowText,
                        { color: theme.colors.text },
                      ]}
                    >
                      {t('share')}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => handleDelete(activeItem)}
                    style={({ pressed }) => [
                      styles.sheetRow,
                      { backgroundColor: theme.colors.dangerSoft },
                      pressed && styles.pressed,
                    ]}
                  >
                    <TrashIcon size={18} color={theme.colors.danger} />
                    <Text
                      style={[
                        styles.sheetRowText,
                        { color: theme.colors.danger },
                      ]}
                    >
                      {t('delete')}
                    </Text>
                  </Pressable>
                </View>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: {
    paddingHorizontal: 18,
    paddingBottom: 34,
    gap: 14,
  },
  heroCard: {
    padding: 20,
    overflow: 'hidden',
    gap: 18,
  },
  heroGlowCircle: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.09)',
    right: -45,
    top: -55,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  targetBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.22)',
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 999,
    backgroundColor: '#4ADE80',
  },
  targetBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  heroContent: { gap: 4 },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 23,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  heroSub: {
    color: 'rgba(255,255,255,0.86)',
    fontSize: 13,
    fontWeight: '500',
  },
  heroFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  heroCtaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  heroCtaText: {
    fontSize: 12,
    fontWeight: '800',
  },
  heroMetaTag: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  duoRow: {
    flexDirection: 'row',
    gap: 12,
  },
  duoCard: {
    flex: 1,
    padding: 16,
    minHeight: 134,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  duoGlow: {
    position: 'absolute',
    width: 96,
    height: 96,
    borderRadius: 999,
    right: -28,
    top: -28,
    opacity: 0.65,
  },
  duoTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  duoIconSquircle: {
    width: 50,
    height: 50,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  duoArrowCircle: {
    width: 30,
    height: 30,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  duoBottom: {
    gap: 6,
    marginTop: 14,
    alignItems: 'flex-start',
  },
  duoTitle: {
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  duoTagPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  duoTagText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  sectionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
    marginLeft: 2,
  },
  countChip: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  countChipText: {
    fontSize: 11,
    fontWeight: '800',
  },
  scanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  scanText: {
    fontSize: 12,
    fontWeight: '700',
  },
  driveStack: {
    gap: 10,
  },
  driveCard: {
    padding: 14,
  },
  driveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
  },
  driveIconSquircle: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  driveBody: {
    flex: 1,
    gap: 6,
  },
  driveHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  driveName: {
    fontSize: 14,
    fontWeight: '800',
    flexShrink: 1,
  },
  driveTypePill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 7,
  },
  driveTypeText: {
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  driveBarWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  driveTrack: {
    flex: 1,
    height: 6,
    borderRadius: 999,
    overflow: 'hidden',
  },
  driveFill: {
    height: '100%',
    borderRadius: 999,
  },
  drivePct: {
    fontSize: 11,
    fontWeight: '700',
    width: 32,
    textAlign: 'right',
  },
  driveFootRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  driveFreeBold: {
    fontSize: 12,
    fontWeight: '800',
  },
  driveTotal: {
    fontSize: 11,
    fontWeight: '600',
  },
  radioCircle: {
    width: 22,
    height: 22,
    borderRadius: 999,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 22,
  },
  emptyIconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 13,
    fontWeight: '600',
  },
  historyList: { gap: 10 },
  historyCard: {
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  historyIconBox: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyName: {
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 5,
  },
  pillMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  metaPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 7,
  },
  metaPillText: {
    fontSize: 10,
    fontWeight: '800',
  },
  dateText: {
    fontSize: 11,
    fontWeight: '600',
  },
  moreBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  flexOne: { flex: 1 },
  tabularNum: {
    fontVariant: ['tabular-nums'],
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
    gap: 6,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 999,
    alignSelf: 'center',
    marginBottom: 10,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '900',
  },
  sheetSub: {
    fontSize: 12,
    marginBottom: 12,
  },
  sheetActions: { gap: 10 },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 18,
  },
  sheetRowText: {
    fontSize: 14,
    fontWeight: '800',
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.97 }],
  },
});
