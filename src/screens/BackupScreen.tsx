/* eslint-disable react-native/no-inline-styles */
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { useLang } from '../i18n/LanguageContext';
import { useAppAlert } from '../components/AlertProvider';
import { StringKey } from '../i18n/strings';
import { ScreenNavProps } from '../navigation/AppRouter';
import {
  BackupCategoryKey,
  BackupMode,
  CategoryStat,
  StorageVolume,
} from '../types/backup';
import { BackupBridge } from '../native/BackupBridge';
import { formatBytes } from '../utils/formatters';
import { TopBar } from '../components/TopBar';
import { SuperCard } from '../components/SuperCard';
import {
  AppsIcon,
  AudioIcon,
  BoltIcon,
  CallIcon,
  CheckIcon,
  ContactsIcon,
  DocsIcon,
  FolderIcon,
  LockIcon,
  MediaIcon,
  PhoneIcon,
  SdCardIcon,
  SmsIcon,
  UsbIcon,
  ZipIcon,
} from '../components/Icons';

const CATEGORY_LABEL_KEY: Record<BackupCategoryKey, StringKey> = {
  contacts: 'catContacts',
  sms: 'catSms',
  calls: 'catCalls',
  apps: 'catApps',
  media: 'catMedia',
  audio: 'catAudio',
  docs: 'catDocs',
};

const DEFAULT_CATS: CategoryStat[] = [
  { key: 'contacts', count: 0, sizeBytes: 0, selected: true },
  { key: 'sms', count: 0, sizeBytes: 0, selected: true },
  { key: 'calls', count: 0, sizeBytes: 0, selected: true },
  { key: 'apps', count: 0, sizeBytes: 0, selected: false },
  { key: 'media', count: 0, sizeBytes: 0, selected: true },
  { key: 'audio', count: 0, sizeBytes: 0, selected: false },
  { key: 'docs', count: 0, sizeBytes: 0, selected: true },
];

export const BackupScreen: React.FC<ScreenNavProps> = ({
  navigate,
  goHome,
  params,
}) => {
  const { theme } = useTheme();
  const { t, lang } = useLang();
  const { showAlert } = useAppAlert();

  const [categories, setCategories] = useState<CategoryStat[]>(DEFAULT_CATS);
  const [volumes, setVolumes] = useState<StorageVolume[]>(
    params.selectedVolume ? [params.selectedVolume] : [],
  );
  const [selectedVolId, setSelectedVolId] = useState<string>(
    params.selectedVolume?.id ?? '',
  );
  const [scanning, setScanning] = useState(true);
  const [checkingSpace, setCheckingSpace] = useState(false);

  const [mode, setMode] = useState<BackupMode>('smart_zip');
  const [treeUri, setTreeUri] = useState<string | undefined>(undefined);

  const [incremental, setIncremental] = useState(false);
  const [deltaCount, setDeltaCount] = useState(0);

  const [encrypted, setEncrypted] = useState(false);
  const [password, setPassword] = useState('');

  useEffect(() => {
    const initScan = async () => {
      setScanning(true);
      try {
        await BackupBridge.requestCorePermissions();

        const hasAllFiles = await BackupBridge.hasAllFilesAccess();
        if (!hasAllFiles) {
          showAlert({
            tone: 'info',
            title:
              lang === 'bn'
                ? 'অল ফাইলস অ্যাক্সেস প্রয়োজন'
                : 'All Files Access Needed',
            message:
              lang === 'bn'
                ? 'PDF, ডকুমেন্ট ও কল রেকর্ডিং ব্যাকআপ নিতে পরের স্ক্রিন থেকে BabyRecovery-র অনুমতি অন করে দিন।'
                : 'Allow All Files Access for BabyRecovery on the next screen to scan PDF, Docs & Recordings.',
            buttons: [
              { text: lang === 'bn' ? 'পরে' : 'Later', style: 'cancel' },
              {
                text: lang === 'bn' ? 'অনুমতি দিন' : 'Allow',
                onPress: () => BackupBridge.requestAllFilesAccess(),
              },
            ],
          });
        }

        const [stats, tracked, mountedVols] = await Promise.all([
          BackupBridge.scanCategoryCounts(),
          BackupBridge.getDeltaIndexCount(),
          BackupBridge.getConnectedVolumes(),
        ]);

        setDeltaCount(tracked);
        if (mountedVols.length > 0) {
          setVolumes(mountedVols);
          setSelectedVolId(prev =>
            mountedVols.some(v => v.id === prev) ? prev : mountedVols[0].id,
          );
        }

        setCategories(prev =>
          prev.map(item => ({
            ...item,
            count: stats[item.key]?.count ?? 0,
            sizeBytes: stats[item.key]?.sizeBytes ?? 0,
          })),
        );
      } catch {
        // permission denied or unavailable
      } finally {
        setScanning(false);
      }
    };
    initScan();
  }, [lang, showAlert]);

  const activeVolume = volumes.find(v => v.id === selectedVolId) ?? volumes[0];
  const target = activeVolume?.type ?? 'internal';

  const toggleCategory = (key: BackupCategoryKey) => {
    setCategories(prev =>
      prev.map(item =>
        item.key === key ? { ...item, selected: !item.selected } : item,
      ),
    );
  };

  const allSelected = categories.every(c => c.selected);
  const toggleAll = () => {
    setCategories(prev => prev.map(c => ({ ...c, selected: !allSelected })));
  };

  const { selectedKeys, totalBytes } = useMemo(() => {
    const keys: BackupCategoryKey[] = [];
    let bytes = 0;
    for (const item of categories) {
      if (item.selected) {
        keys.push(item.key);
        bytes += item.sizeBytes;
      }
    }
    return { selectedKeys: keys, totalBytes: bytes };
  }, [categories]);

  const handleToggleEncrypt = (val: boolean) => {
    setEncrypted(val);
    if (val && mode === 'raw') {
      setMode('smart_zip');
    }
  };

  const handleSelectVolume = async (vol: StorageVolume) => {
    setSelectedVolId(vol.id);
    if (vol.type === 'internal') {
      setTreeUri(undefined);
      return;
    }
    try {
      const uri = await BackupBridge.pickDirectory();
      setTreeUri(uri);
    } catch {
      // cancelled
    }
  };

  const handleResetDelta = () => {
    showAlert({
      tone: 'warning',
      title:
        lang === 'bn' ? 'ডেল্টা ইনডেক্স রিসেট করবেন?' : 'Reset Delta Index?',
      message:
        lang === 'bn'
          ? 'রিসেট করলে পরের ব্যাকআপে সব ফাইল আবার নতুন করে নেওয়া হবে।'
          : 'Resetting will include all files in your next incremental backup.',
      buttons: [
        { text: t('cancel'), style: 'cancel' },
        {
          text: lang === 'bn' ? 'রিসেট' : 'Reset',
          style: 'destructive',
          onPress: async () => {
            await BackupBridge.clearDeltaIndex();
            setDeltaCount(0);
          },
        },
      ],
    });
  };

  const canStart =
    selectedKeys.length > 0 && (!encrypted || password.trim().length >= 4);

  const handleStart = async () => {
    if (!canStart) return;

    if (target !== 'internal' && !treeUri) {
      showAlert({
        tone: 'warning',
        title:
          lang === 'bn' ? 'ফোল্ডার সিলেক্ট করুন' : 'Select Destination Folder',
        message:
          lang === 'bn'
            ? 'USB OTG বা SD কার্ডে সেভ করতে ড্রাইভটিতে ট্যাপ করে ফোল্ডার পারমিশন দিন।'
            : 'Tap the external drive above to grant destination folder access.',
      });
      return;
    }

    setCheckingSpace(true);
    try {
      const targetPath =
        target === 'internal' ? activeVolume?.path ?? null : null;
      const space = await BackupBridge.checkFreeSpace(targetPath, totalBytes);
      if (!space.hasEnough) {
        showAlert({
          tone: 'danger',
          title:
            lang === 'bn'
              ? 'পর্যাপ্ত খালি জায়গা নেই'
              : 'Insufficient Free Space',
          message:
            lang === 'bn'
              ? `এই ব্যাকআপের জন্য কমপক্ষে ${formatBytes(
                  space.requiredWithBuffer,
                )} খালি জায়গা প্রয়োজন, কিন্তু ফোনে আছে ${formatBytes(
                  space.availableBytes,
                )}।`
              : `Need at least ${formatBytes(
                  space.requiredWithBuffer,
                )} (including 15% buffer), but only ${formatBytes(
                  space.availableBytes,
                )} is available.`,
        });
        return;
      }
    } catch {
      // proceed
    } finally {
      setCheckingSpace(false);
    }

    navigate('Progress', {
      operation: 'backup',
      backupOptions: {
        categories: selectedKeys,
        mode,
        target,
        treeUri,
        password: encrypted ? password.trim() : undefined,
        incremental,
        estimatedBytes: totalBytes,
      },
    });
  };

  const renderCategoryIcon = (key: BackupCategoryKey, active: boolean) => {
    const color = active ? theme.colors.primary : theme.colors.textMuted;
    switch (key) {
      case 'contacts':
        return <ContactsIcon size={19} color={color} />;
      case 'sms':
        return <SmsIcon size={19} color={color} />;
      case 'calls':
        return <CallIcon size={19} color={color} />;
      case 'apps':
        return <AppsIcon size={19} color={color} />;
      case 'media':
        return <MediaIcon size={19} color={color} />;
      case 'audio':
        return <AudioIcon size={19} color={color} />;
      case 'docs':
        return <DocsIcon size={19} color={color} />;
    }
  };

  const renderDriveIcon = (type: StorageVolume['type'], color: string) => {
    if (type === 'usb') return <UsbIcon size={18} color={color} />;
    if (type === 'sdcard') return <SdCardIcon size={18} color={color} />;
    return <PhoneIcon size={18} color={color} />;
  };

  return (
    <View style={styles.root}>
      <TopBar title={t('backupTitle')} onBack={goHome} />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.sectionHeader}>
          <View style={styles.titleLeft}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
              {t('selectData')}
            </Text>
            {scanning && (
              <ActivityIndicator size="small" color={theme.colors.primary} />
            )}
          </View>

          <Pressable
            onPress={toggleAll}
            style={({ pressed }) => [
              styles.selectAllPill,
              { backgroundColor: theme.colors.primarySoft },
              pressed && styles.pressed,
            ]}
          >
            <Text
              style={[styles.selectAllText, { color: theme.colors.primary }]}
            >
              {allSelected
                ? lang === 'bn'
                  ? 'সব বাদ'
                  : 'Clear'
                : lang === 'bn'
                ? 'সব সিলেক্ট'
                : 'Select All'}
            </Text>
          </Pressable>
        </View>

        <SuperCard variant="elevated" style={styles.groupedCard}>
          {categories.map((cat, idx) => {
            const isLast = idx === categories.length - 1;
            return (
              <Pressable
                key={cat.key}
                onPress={() => toggleCategory(cat.key)}
                style={({ pressed }) => [
                  styles.listRow,
                  !isLast && {
                    borderBottomWidth: 1,
                    borderBottomColor: theme.colors.borderSubtle,
                  },
                  pressed && { opacity: 0.78 },
                ]}
              >
                <View
                  style={[
                    styles.rowIconBox,
                    {
                      backgroundColor: cat.selected
                        ? theme.colors.primarySoft
                        : theme.colors.surfaceAlt,
                    },
                  ]}
                >
                  {renderCategoryIcon(cat.key, cat.selected)}
                </View>

                <View style={styles.flexOne}>
                  <Text style={[styles.rowTitle, { color: theme.colors.text }]}>
                    {t(CATEGORY_LABEL_KEY[cat.key])}
                  </Text>
                  <Text
                    style={[
                      styles.rowCount,
                      styles.tabularNum,
                      { color: theme.colors.textMuted },
                    ]}
                  >
                    {cat.count} {t('items')}
                  </Text>
                </View>

                <Text
                  style={[
                    styles.rowSize,
                    styles.tabularNum,
                    {
                      color: cat.selected
                        ? theme.colors.text
                        : theme.colors.textMuted,
                    },
                  ]}
                >
                  {formatBytes(cat.sizeBytes)}
                </Text>

                <View
                  style={[
                    styles.checkCircle,
                    {
                      backgroundColor: cat.selected
                        ? theme.colors.primary
                        : 'transparent',
                      borderColor: cat.selected
                        ? theme.colors.primary
                        : theme.colors.border,
                    },
                  ]}
                >
                  {cat.selected && <CheckIcon size={12} color="#FFFFFF" />}
                </View>
              </Pressable>
            );
          })}
        </SuperCard>

        <SuperCard variant="elevated" style={styles.optionCard}>
          <Text style={[styles.optionLabel, { color: theme.colors.text }]}>
            {t('backupMode')}
          </Text>
          <View
            style={[
              styles.segmentTrack,
              { backgroundColor: theme.colors.surfaceAlt },
            ]}
          >
            {(
              [
                { id: 'raw', label: 'RAW', isZip: false },
                { id: 'smart_zip', label: 'Smart ZIP', isZip: true },
                { id: 'max_zip', label: 'Max ZIP', isZip: true },
              ] as const
            ).map(opt => {
              const active = mode === opt.id;
              const disabled = encrypted && opt.id === 'raw';
              return (
                <Pressable
                  key={opt.id}
                  disabled={disabled}
                  onPress={() => setMode(opt.id)}
                  style={[
                    styles.segmentPill,
                    active && { backgroundColor: theme.colors.primary },
                    disabled && { opacity: 0.35 },
                  ]}
                >
                  {opt.isZip ? (
                    <ZipIcon
                      size={14}
                      color={active ? '#FFFFFF' : theme.colors.textMuted}
                    />
                  ) : (
                    <FolderIcon
                      size={14}
                      color={active ? '#FFFFFF' : theme.colors.textMuted}
                    />
                  )}
                  <Text
                    style={[
                      styles.pillText,
                      { color: active ? '#FFFFFF' : theme.colors.text },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </SuperCard>

        <SuperCard variant="elevated" style={styles.optionCard}>
          <View style={styles.destHeaderRow}>
            <Text style={[styles.optionLabel, { color: theme.colors.text }]}>
              {t('destination')}
            </Text>
            <Text style={[styles.destCount, { color: theme.colors.textMuted }]}>
              {volumes.length} {lang === 'bn' ? 'টি ড্রাইভ যুক্ত' : 'connected'}
            </Text>
          </View>

          <View style={styles.destList}>
            {volumes.map(vol => {
              const active = vol.id === activeVolume?.id;
              const accentColor =
                vol.type === 'usb'
                  ? theme.colors.info
                  : vol.type === 'sdcard'
                  ? theme.colors.warning
                  : theme.colors.primary;
              const accentBg =
                vol.type === 'usb'
                  ? theme.colors.infoSoft
                  : vol.type === 'sdcard'
                  ? theme.colors.warningSoft
                  : theme.colors.primarySoft;

              return (
                <Pressable
                  key={vol.id}
                  onPress={() => handleSelectVolume(vol)}
                  style={({ pressed }) => [
                    styles.destRow,
                    {
                      backgroundColor: active
                        ? theme.isDark
                          ? '#1D1419'
                          : '#FFF8F9'
                        : theme.colors.surfaceAlt,
                      borderColor: active
                        ? theme.colors.primary
                        : 'transparent',
                    },
                    pressed && styles.pressed,
                  ]}
                >
                  <View
                    style={[styles.destIconBox, { backgroundColor: accentBg }]}
                  >
                    {renderDriveIcon(vol.type, accentColor)}
                  </View>

                  <View style={styles.flexOne}>
                    <Text
                      style={[styles.destTitle, { color: theme.colors.text }]}
                      numberOfLines={1}
                    >
                      {vol.type === 'internal'
                        ? lang === 'bn'
                          ? 'ফোন স্টোরেজ'
                          : 'Internal Storage'
                        : vol.name}
                    </Text>
                    <Text
                      style={[
                        styles.destSub,
                        styles.tabularNum,
                        { color: theme.colors.textMuted },
                      ]}
                    >
                      {formatBytes(vol.freeBytes)} {t('freeSpace')}
                      {vol.type !== 'internal' && active && treeUri
                        ? ' • ✅ Ready'
                        : ''}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.checkCircle,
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
                </Pressable>
              );
            })}
          </View>
        </SuperCard>

        <SuperCard variant="elevated" style={styles.groupedCard}>
          {/* Delta Backup */}
          <View
            style={[
              styles.switchBlock,
              {
                borderBottomWidth: 1,
                borderBottomColor: theme.colors.borderSubtle,
              },
            ]}
          >
            <View style={styles.switchRow}>
              <View style={styles.switchLeft}>
                <View
                  style={[
                    styles.rowIconBox,
                    { backgroundColor: theme.colors.warningSoft },
                  ]}
                >
                  <BoltIcon size={18} color={theme.colors.warning} />
                </View>
                <View style={styles.flexOne}>
                  <Text style={[styles.rowTitle, { color: theme.colors.text }]}>
                    {t('deltaToggle')}
                  </Text>
                  <Text
                    style={[styles.rowCount, { color: theme.colors.textMuted }]}
                  >
                    {deltaCount > 0
                      ? lang === 'bn'
                        ? `${deltaCount} টি ফাইল ইনডেক্স করা আছে`
                        : `${deltaCount} files indexed`
                      : t('deltaHint')}
                  </Text>
                </View>
              </View>

              <Switch
                value={incremental}
                onValueChange={setIncremental}
                trackColor={{
                  false: theme.colors.surfaceAlt,
                  true: theme.colors.warningSoft,
                }}
                thumbColor={
                  incremental ? theme.colors.warning : theme.colors.textMuted
                }
              />
            </View>

            {deltaCount > 0 && (
              <Pressable onPress={handleResetDelta} style={styles.resetInline}>
                <Text
                  style={[styles.resetText, { color: theme.colors.danger }]}
                >
                  {lang === 'bn' ? 'ইনডেক্স রিসেট করুন' : 'Reset Delta Index'}
                </Text>
              </Pressable>
            )}
          </View>

          {/* AES-256 Lock */}
          <View style={styles.switchBlock}>
            <View style={styles.switchRow}>
              <View style={styles.switchLeft}>
                <View
                  style={[
                    styles.rowIconBox,
                    { backgroundColor: theme.colors.primarySoft },
                  ]}
                >
                  <LockIcon size={18} color={theme.colors.primary} />
                </View>
                <View style={styles.flexOne}>
                  <Text style={[styles.rowTitle, { color: theme.colors.text }]}>
                    {t('encryptToggle')}
                  </Text>
                  <Text
                    style={[styles.rowCount, { color: theme.colors.textMuted }]}
                  >
                    {t('encryptHint')}
                  </Text>
                </View>
              </View>

              <Switch
                value={encrypted}
                onValueChange={handleToggleEncrypt}
                trackColor={{
                  false: theme.colors.surfaceAlt,
                  true: theme.colors.primarySoft,
                }}
                thumbColor={
                  encrypted ? theme.colors.primary : theme.colors.textMuted
                }
              />
            </View>

            {encrypted && (
              <TextInput
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                placeholder={
                  lang === 'bn'
                    ? 'কমপক্ষে ৪ অক্ষরের পাসওয়ার্ড দিন'
                    : 'Enter password (min 4 chars)'
                }
                placeholderTextColor={theme.colors.textMuted}
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.colors.surfaceAlt,
                    color: theme.colors.text,
                    borderColor: theme.colors.border,
                  },
                ]}
              />
            )}
          </View>
        </SuperCard>
      </ScrollView>

      <View
        style={[
          styles.footer,
          {
            backgroundColor: theme.colors.surface,
            borderTopColor: theme.colors.border,
          },
        ]}
      >
        <View>
          <Text style={[styles.footerSub, { color: theme.colors.textMuted }]}>
            {selectedKeys.length} {t('items')}
            {encrypted ? ' • AES-256' : ''}
          </Text>
          <Text
            style={[
              styles.footerSize,
              styles.tabularNum,
              { color: theme.colors.text },
            ]}
          >
            {formatBytes(totalBytes)}
          </Text>
        </View>

        <Pressable
          disabled={!canStart || checkingSpace}
          onPress={handleStart}
          style={({ pressed }) => [
            styles.ctaBtn,
            {
              backgroundColor: canStart
                ? theme.colors.primary
                : theme.colors.surfaceAlt,
            },
            pressed && canStart && styles.pressed,
          ]}
        >
          {checkingSpace ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text
              style={[
                styles.ctaText,
                { color: canStart ? '#FFFFFF' : theme.colors.textMuted },
              ]}
            >
              {t('startBackup')}
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: {
    paddingHorizontal: 18,
    paddingBottom: 28,
    gap: 14,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginLeft: 2,
  },
  selectAllPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  selectAllText: {
    fontSize: 11,
    fontWeight: '800',
  },
  groupedCard: {
    padding: 0,
    overflow: 'hidden',
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 14,
    gap: 12,
  },
  rowIconBox: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  rowCount: {
    fontSize: 11,
    marginTop: 1,
  },
  rowSize: {
    fontSize: 12,
    fontWeight: '700',
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 999,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionCard: { gap: 11 },
  optionLabel: {
    fontSize: 14,
    fontWeight: '800',
  },
  segmentTrack: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 16,
    gap: 4,
  },
  segmentPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    borderRadius: 12,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '800',
  },
  destHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  destCount: {
    fontSize: 11,
    fontWeight: '700',
  },
  destList: { gap: 8 },
  destRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    padding: 11,
    borderRadius: 17,
    borderWidth: 1.5,
  },
  destIconBox: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  destTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  destSub: {
    fontSize: 11,
    marginTop: 1,
  },
  switchBlock: {
    padding: 14,
    gap: 10,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  switchLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    flex: 1,
  },
  resetInline: {
    alignSelf: 'flex-start',
    marginLeft: 49,
  },
  resetText: {
    fontSize: 11,
    fontWeight: '800',
  },
  input: {
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 14,
  },
  flexOne: { flex: 1 },
  tabularNum: { fontVariant: ['tabular-nums'] },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1,
  },
  footerSub: {
    fontSize: 11,
    fontWeight: '700',
  },
  footerSize: {
    fontSize: 19,
    fontWeight: '900',
  },
  ctaBtn: {
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 20,
    minWidth: 150,
    alignItems: 'center',
  },
  ctaText: {
    fontSize: 15,
    fontWeight: '800',
  },
  pressed: {
    transform: [{ scale: 0.97 }],
    opacity: 0.9,
  },
});
