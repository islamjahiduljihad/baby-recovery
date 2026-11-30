/* eslint-disable react-native/no-inline-styles */
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../theme/ThemeContext';
import { useLang } from '../i18n/LanguageContext';
import { useAppAlert } from '../components/AlertProvider';
import { StringKey } from '../i18n/strings';
import { ScreenNavProps } from '../navigation/AppRouter';
import { BackupCategoryKey, BackupManifest } from '../types/backup';
import { BackupBridge } from '../native/BackupBridge';
import { formatBytes } from '../utils/formatters';
import { TopBar } from '../components/TopBar';
import { SuperCard } from '../components/SuperCard';
import {
  AppsIcon,
  AudioIcon,
  CallIcon,
  CheckIcon,
  ChevronRightIcon,
  ContactsIcon,
  DocsIcon,
  FolderIcon,
  LockIcon,
  MediaIcon,
  PhoneIcon,
  ShieldIcon,
  SmsIcon,
  ZipIcon,
} from '../components/Icons';

const HISTORY_KEY = '@babyrecovery_history';

const CATEGORY_LABEL_KEY: Record<BackupCategoryKey, StringKey> = {
  contacts: 'catContacts',
  sms: 'catSms',
  calls: 'catCalls',
  apps: 'catApps',
  media: 'catMedia',
  audio: 'catAudio',
  docs: 'catDocs',
};

export const RestoreScreen: React.FC<ScreenNavProps> = ({
  navigate,
  goHome,
  params,
}) => {
  const { theme } = useTheme();
  const { t, lang } = useLang();
  const { showAlert } = useAppAlert();

  const [manifest, setManifest] = useState<BackupManifest | null>(
    params.manifest ?? null,
  );
  const [recentList, setRecentList] = useState<BackupManifest[]>([]);
  const [loading, setLoading] = useState(false);
  const [password, setPassword] = useState('');

  const availableCategories = useMemo(() => {
    if (!manifest?.categories) return [];
    return (Object.keys(manifest.categories) as BackupCategoryKey[]).filter(
      k => (manifest.categories[k]?.count ?? 0) > 0,
    );
  }, [manifest]);

  const [selectedKeys, setSelectedKeys] = useState<BackupCategoryKey[]>([]);

  useEffect(() => {
    setSelectedKeys(availableCategories);
  }, [availableCategories]);

  useEffect(() => {
    AsyncStorage.getItem(HISTORY_KEY).then(raw => {
      if (!raw) return;
      try {
        setRecentList(JSON.parse(raw));
      } catch {
        setRecentList([]);
      }
    });
  }, []);

  const toggleKey = (key: BackupCategoryKey) => {
    setSelectedKeys(prev =>
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key],
    );
  };

  const allSelected =
    availableCategories.length > 0 &&
    selectedKeys.length === availableCategories.length;

  const toggleAll = () => {
    setSelectedKeys(allSelected ? [] : [...availableCategories]);
  };

  const handleSelectRecent = async (item: BackupManifest) => {
    setLoading(true);
    setPassword('');
    try {
      const fresh = await BackupBridge.inspectBackup(item.filePath);
      setManifest(fresh);
    } catch {
      setManifest(item);
    } finally {
      setLoading(false);
    }
  };

  const handlePickBackup = async () => {
    setLoading(true);
    setPassword('');
    try {
      const uri = await BackupBridge.pickBackupFile();
      const parsed = await BackupBridge.inspectBackup(uri);
      setManifest(parsed);
    } catch (e: any) {
      if (e?.code !== 'CANCELLED') {
        showAlert({
          tone: 'danger',
          title: lang === 'bn' ? 'ব্যাকআপ ফাইল পাওয়া যায়নি' : 'Invalid Backup',
          message:
            lang === 'bn'
              ? 'সঠিক BabyRecovery .zip বা .brbak ফাইল সিলেক্ট করুন।'
              : 'Please select a valid BabyRecovery .zip or .brbak archive.',
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const selectedBytes = useMemo(() => {
    if (!manifest?.categories) return 0;
    return selectedKeys.reduce(
      (sum, k) => sum + (manifest.categories[k]?.sizeBytes ?? 0),
      0,
    );
  }, [manifest, selectedKeys]);

  const canRestore =
    !!manifest &&
    selectedKeys.length > 0 &&
    (!manifest.encrypted || password.trim().length >= 4);

  const proceedToRestore = () => {
    if (!manifest) return;
    navigate('Progress', {
      operation: 'restore',
      manifest,
      restoreOptions: {
        filePath: manifest.filePath,
        categories: selectedKeys,
        password: manifest.encrypted ? password.trim() : undefined,
      },
    });
  };

  const handleStartRestore = async () => {
    if (!canRestore || !manifest) return;
    await BackupBridge.requestCorePermissions();

    if (selectedKeys.includes('sms')) {
      const isDefault = await BackupBridge.isDefaultSmsApp();
      if (!isDefault) {
        showAlert({
          tone: 'info',
          title:
            lang === 'bn' ? 'SMS রিস্টোর অনুমতি' : 'Temporary Default SMS App',
          message:
            lang === 'bn'
              ? 'Android-এর নিয়ম অনুযায়ী SMS ফিরিয়ে আনতে BabyRecovery-কে সাময়িকভাবে Default SMS App সেট করতে হবে। কাজ শেষে আপনার আগের অ্যাপ ফিরিয়ে দেওয়া হবে।'
              : 'Android requires BabyRecovery to be set as the temporary Default SMS App to write messages. Your previous SMS app will be restored afterward.',
          buttons: [
            {
              text: lang === 'bn' ? 'SMS বাদে রিস্টোর' : 'Skip SMS',
              style: 'cancel',
              onPress: () => {
                const withoutSms = selectedKeys.filter(k => k !== 'sms');
                if (withoutSms.length === 0) return;
                navigate('Progress', {
                  operation: 'restore',
                  manifest,
                  restoreOptions: {
                    filePath: manifest.filePath,
                    categories: withoutSms,
                    password: manifest.encrypted ? password.trim() : undefined,
                  },
                });
              },
            },
            {
              text: lang === 'bn' ? 'সেট করুন' : 'Allow',
              onPress: async () => {
                try {
                  await BackupBridge.requestDefaultSmsApp();
                } catch {
                  // user may decline
                }
                proceedToRestore();
              },
            },
          ],
        });
        return;
      }
    }

    proceedToRestore();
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

  return (
    <View style={styles.root}>
      <TopBar title={t('restoreTitle')} onBack={goHome} />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {!manifest ? (
          <Pressable
            onPress={handlePickBackup}
            style={({ pressed }) => [
              styles.dropzone,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.primary,
                borderRadius: theme.radius.card,
              },
              pressed && styles.pressed,
            ]}
          >
            <View
              style={[
                styles.dropIconOuter,
                { backgroundColor: theme.colors.primarySoft },
              ]}
            >
              <View
                style={[
                  styles.dropIconInner,
                  { backgroundColor: theme.colors.primary },
                ]}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <ZipIcon size={24} color="#FFFFFF" />
                )}
              </View>
            </View>

            <Text style={[styles.dropTitle, { color: theme.colors.text }]}>
              {lang === 'bn'
                ? 'ব্যাকআপ ফাইল সিলেক্ট করুন'
                : 'Select Backup Archive'}
            </Text>

            <View style={styles.formatRow}>
              {['.ZIP', '.BRBAK', 'USB OTG', 'SD'].map(tag => (
                <View
                  key={tag}
                  style={[
                    styles.formatChip,
                    { backgroundColor: theme.colors.surfaceAlt },
                  ]}
                >
                  <Text
                    style={[
                      styles.formatChipText,
                      { color: theme.colors.textSecondary },
                    ]}
                  >
                    {tag}
                  </Text>
                </View>
              ))}
            </View>
          </Pressable>
        ) : (
          <SuperCard variant="elevated" style={styles.deviceHeroCard}>
            <View style={styles.deviceTopRow}>
              <View
                style={[
                  styles.verifiedBadge,
                  { backgroundColor: theme.colors.successSoft },
                ]}
              >
                <ShieldIcon size={14} color={theme.colors.success} />
                <Text
                  style={[styles.verifiedText, { color: theme.colors.success }]}
                >
                  {lang === 'bn' ? 'ক্রস-ডিভাইস ভেরিফাইড' : 'Verified'}
                </Text>
              </View>

              <Pressable
                onPress={handlePickBackup}
                style={({ pressed }) => [
                  styles.changePill,
                  { backgroundColor: theme.colors.surfaceAlt },
                  pressed && styles.pressed,
                ]}
              >
                {loading ? (
                  <ActivityIndicator
                    size="small"
                    color={theme.colors.primary}
                  />
                ) : (
                  <Text
                    style={[
                      styles.changePillText,
                      { color: theme.colors.text },
                    ]}
                  >
                    {lang === 'bn' ? 'পরিবর্তন' : 'Change'}
                  </Text>
                )}
              </Pressable>
            </View>

            <View style={styles.deviceMainRow}>
              <View
                style={[
                  styles.deviceIconBox,
                  { backgroundColor: theme.colors.primarySoft },
                ]}
              >
                {manifest.encrypted ? (
                  <LockIcon size={24} color={theme.colors.primary} />
                ) : (
                  <PhoneIcon size={24} color={theme.colors.primary} />
                )}
              </View>

              <View style={styles.flexOne}>
                <Text
                  style={[styles.deviceName, { color: theme.colors.text }]}
                  numberOfLines={1}
                >
                  {manifest.deviceModel}
                </Text>
                <Text
                  style={[styles.deviceMeta, { color: theme.colors.textMuted }]}
                >
                  {manifest.androidVersion} •{' '}
                  {new Date(manifest.createdAt).toLocaleDateString(
                    lang === 'bn' ? 'bn-BD' : 'en-US',
                  )}
                </Text>
              </View>
            </View>

            <View style={styles.statStrip}>
              <View
                style={[
                  styles.statBox,
                  { backgroundColor: theme.colors.surfaceAlt },
                ]}
              >
                <Text
                  style={[
                    styles.statVal,
                    styles.tabularNum,
                    { color: theme.colors.text },
                  ]}
                >
                  {formatBytes(manifest.totalSizeBytes)}
                </Text>
                <Text
                  style={[styles.statKey, { color: theme.colors.textMuted }]}
                >
                  {lang === 'bn' ? 'মোট সাইজ' : 'Size'}
                </Text>
              </View>

              <View
                style={[
                  styles.statBox,
                  { backgroundColor: theme.colors.surfaceAlt },
                ]}
              >
                <Text style={[styles.statVal, { color: theme.colors.primary }]}>
                  {manifest.encrypted
                    ? 'AES-256'
                    : manifest.mode === 'raw'
                    ? 'RAW'
                    : 'ZIP'}
                </Text>
                <Text
                  style={[styles.statKey, { color: theme.colors.textMuted }]}
                >
                  {lang === 'bn' ? 'ফরম্যাট' : 'Format'}
                </Text>
              </View>

              <View
                style={[
                  styles.statBox,
                  { backgroundColor: theme.colors.surfaceAlt },
                ]}
              >
                <Text
                  style={[
                    styles.statVal,
                    styles.tabularNum,
                    { color: theme.colors.text },
                  ]}
                >
                  {availableCategories.length}
                </Text>
                <Text
                  style={[styles.statKey, { color: theme.colors.textMuted }]}
                >
                  {lang === 'bn' ? 'ক্যাটাগরি' : 'Types'}
                </Text>
              </View>
            </View>
          </SuperCard>
        )}

        {manifest?.encrypted && (
          <SuperCard variant="elevated" style={styles.lockCard}>
            <View style={styles.lockHeader}>
              <View
                style={[
                  styles.smallIcon,
                  { backgroundColor: theme.colors.primarySoft },
                ]}
              >
                <LockIcon size={16} color={theme.colors.primary} />
              </View>
              <Text style={[styles.lockTitle, { color: theme.colors.text }]}>
                {lang === 'bn' ? 'AES-256 পাসওয়ার্ড' : 'AES-256 Password'}
              </Text>
            </View>

            <TextInput
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder={
                lang === 'bn'
                  ? 'আনলক করতে পাসওয়ার্ড লিখুন'
                  : 'Enter password to unlock'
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
          </SuperCard>
        )}

        {manifest && availableCategories.length > 0 && (
          <>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
                {lang === 'bn' ? 'রিস্টোর ডেটা' : 'Restore Items'}
              </Text>

              <Pressable
                onPress={toggleAll}
                style={({ pressed }) => [
                  styles.selectAllPill,
                  { backgroundColor: theme.colors.primarySoft },
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[
                    styles.selectAllText,
                    { color: theme.colors.primary },
                  ]}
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
              {availableCategories.map((key, idx) => {
                const stat = manifest.categories[key];
                if (!stat) return null;
                const checked = selectedKeys.includes(key);
                const isLast = idx === availableCategories.length - 1;

                return (
                  <Pressable
                    key={key}
                    onPress={() => toggleKey(key)}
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
                          backgroundColor: checked
                            ? theme.colors.primarySoft
                            : theme.colors.surfaceAlt,
                        },
                      ]}
                    >
                      {renderCategoryIcon(key, checked)}
                    </View>

                    <View style={styles.flexOne}>
                      <Text
                        style={[styles.rowTitle, { color: theme.colors.text }]}
                      >
                        {t(CATEGORY_LABEL_KEY[key])}
                      </Text>
                      <Text
                        style={[
                          styles.rowCount,
                          styles.tabularNum,
                          { color: theme.colors.textMuted },
                        ]}
                      >
                        {stat.count} {t('items')}
                      </Text>
                    </View>

                    <Text
                      style={[
                        styles.rowSize,
                        styles.tabularNum,
                        { color: theme.colors.textSecondary },
                      ]}
                    >
                      {formatBytes(stat.sizeBytes)}
                    </Text>

                    <View
                      style={[
                        styles.checkCircle,
                        {
                          backgroundColor: checked
                            ? theme.colors.primary
                            : 'transparent',
                          borderColor: checked
                            ? theme.colors.primary
                            : theme.colors.border,
                        },
                      ]}
                    >
                      {checked && <CheckIcon size={12} color="#FFFFFF" />}
                    </View>
                  </Pressable>
                );
              })}
            </SuperCard>
          </>
        )}

        {recentList.length > 0 && (
          <>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
              {t('recentBackups')}
            </Text>

            <View style={styles.recentList}>
              {recentList.map(item => {
                const isActive = manifest?.id === item.id;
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
                    onPress={() => handleSelectRecent(item)}
                    style={[
                      styles.recentCard,
                      isActive && {
                        borderColor: theme.colors.primary,
                        borderWidth: 1.5,
                        backgroundColor: theme.isDark ? '#1B1318' : '#FFF9FA',
                      },
                    ]}
                  >
                    <View style={styles.recentRow}>
                      <View
                        style={[
                          styles.recentIconBox,
                          { backgroundColor: iconBg },
                        ]}
                      >
                        {item.encrypted ? (
                          <LockIcon size={18} color={iconFg} />
                        ) : item.mode === 'raw' ? (
                          <FolderIcon size={18} color={iconFg} />
                        ) : (
                          <ZipIcon size={18} color={iconFg} />
                        )}
                      </View>

                      <View style={styles.flexOne}>
                        <Text
                          style={[
                            styles.rowTitle,
                            { color: theme.colors.text },
                          ]}
                          numberOfLines={1}
                        >
                          {item.deviceModel}
                        </Text>
                        <View style={styles.recentPillRow}>
                          <View
                            style={[
                              styles.miniPill,
                              { backgroundColor: theme.colors.surfaceAlt },
                            ]}
                          >
                            <Text
                              style={[
                                styles.miniPillText,
                                styles.tabularNum,
                                { color: theme.colors.textSecondary },
                              ]}
                            >
                              {formatBytes(item.totalSizeBytes)}
                            </Text>
                          </View>
                          <View
                            style={[
                              styles.miniPill,
                              { backgroundColor: iconBg },
                            ]}
                          >
                            <Text
                              style={[styles.miniPillText, { color: iconFg }]}
                            >
                              {item.encrypted
                                ? 'AES'
                                : item.mode === 'raw'
                                ? 'RAW'
                                : 'ZIP'}
                            </Text>
                          </View>
                          <Text
                            style={[
                              styles.dateText,
                              { color: theme.colors.textMuted },
                            ]}
                          >
                            {new Date(item.createdAt).toLocaleDateString()}
                          </Text>
                        </View>
                      </View>

                      <ChevronRightIcon
                        size={18}
                        color={
                          isActive
                            ? theme.colors.primary
                            : theme.colors.textMuted
                        }
                      />
                    </View>
                  </SuperCard>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>

      {manifest && (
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
            </Text>
            <Text
              style={[
                styles.footerSize,
                styles.tabularNum,
                { color: theme.colors.text },
              ]}
            >
              {formatBytes(selectedBytes)}
            </Text>
          </View>

          <Pressable
            disabled={!canRestore}
            onPress={handleStartRestore}
            style={({ pressed }) => [
              styles.ctaBtn,
              {
                backgroundColor: canRestore
                  ? theme.colors.primary
                  : theme.colors.surfaceAlt,
              },
              pressed && canRestore && styles.pressed,
            ]}
          >
            <Text
              style={[
                styles.ctaText,
                { color: canRestore ? '#FFFFFF' : theme.colors.textMuted },
              ]}
            >
              {t('startRestore')}
            </Text>
          </Pressable>
        </View>
      )}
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
  dropzone: {
    paddingVertical: 30,
    paddingHorizontal: 20,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    gap: 14,
  },
  dropIconOuter: {
    width: 72,
    height: 72,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropIconInner: {
    width: 50,
    height: 50,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropTitle: {
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  formatRow: {
    flexDirection: 'row',
    gap: 7,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  formatChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  formatChipText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  deviceHeroCard: { gap: 14 },
  deviceTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  verifiedText: {
    fontSize: 11,
    fontWeight: '800',
  },
  changePill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  changePillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  deviceMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
  },
  deviceIconBox: {
    width: 50,
    height: 50,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deviceName: {
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  deviceMeta: {
    fontSize: 12,
    marginTop: 2,
  },
  statStrip: {
    flexDirection: 'row',
    gap: 8,
  },
  statBox: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 15,
    alignItems: 'center',
    gap: 2,
  },
  statVal: {
    fontSize: 14,
    fontWeight: '900',
  },
  statKey: {
    fontSize: 10,
    fontWeight: '700',
  },
  lockCard: { gap: 11 },
  lockHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  smallIcon: {
    width: 32,
    height: 32,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  input: {
    height: 46,
    borderRadius: 15,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 14,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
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
    paddingVertical: 12,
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
  recentList: { gap: 10 },
  recentCard: {
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  recentIconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recentPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  miniPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 7,
  },
  miniPillText: {
    fontSize: 10,
    fontWeight: '800',
  },
  dateText: {
    fontSize: 11,
    fontWeight: '600',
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
