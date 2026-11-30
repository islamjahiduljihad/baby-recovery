/* eslint-disable react-native/no-inline-styles */
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAppAlert } from '../components/AlertProvider';
import { useTheme } from '../theme/ThemeContext';
import { useLang } from '../i18n/LanguageContext';
import { ScreenNavProps } from '../navigation/AppRouter';
import { HostSessionInfo, TransferProgressState } from '../types/backup';
import { BackupBridge } from '../native/BackupBridge';
import { formatBytes } from '../utils/formatters';
import { TopBar } from '../components/TopBar';
import { SuperCard } from '../components/SuperCard';
import { ProgressRing } from '../components/ProgressRing';
import { ShareIcon, WifiIcon, ZipIcon } from '../components/Icons';

type TabMode = 'send' | 'receive';

export const TransferScreen: React.FC<ScreenNavProps> = ({
  navigate,
  goHome,
  params,
}) => {
  const { theme } = useTheme();
  const { t, lang } = useLang();
  const { showAlert } = useAppAlert();

  const [tab, setTab] = useState<TabMode>('send');
  const [hosting, setHosting] = useState(false);
  const [hostInfo, setHostInfo] = useState<HostSessionInfo | null>(null);

  const [peerIp, setPeerIp] = useState('');
  const [peerPort, setPeerPort] = useState('');
  const [peerToken, setPeerToken] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [receivedPath, setReceivedPath] = useState<string | null>(null);

  const [progress, setProgress] = useState<TransferProgressState | null>(null);

  useEffect(() => {
    const unsub = BackupBridge.onTransferProgress(state => {
      setProgress(state);
    });
    return () => {
      unsub();
      BackupBridge.stopHosting();
    };
  }, []);

  useEffect(() => {
    if (params.initialTransferPath) {
      startHostForPath(params.initialTransferPath);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.initialTransferPath]);

  const startHostForPath = async (pathOrUri: string) => {
    setHosting(true);
    setProgress(null);
    try {
      const info = await BackupBridge.startHosting(pathOrUri);
      setHostInfo(info);
    } catch (e: any) {
      showAlert({
        tone: 'danger',
        title: lang === 'bn' ? 'হোস্ট করা যায়নি' : 'Hosting Failed',
        message:
          e?.message ?? 'Connect to Wi-Fi or enable Mobile Hotspot first.',
      });
    } finally {
      setHosting(false);
    }
  };

  const handlePickAndHost = async () => {
    try {
      const uri = await BackupBridge.pickBackupFile();
      await startHostForPath(uri);
    } catch {
      // cancelled
    }
  };

  const handleStopHosting = async () => {
    await BackupBridge.stopHosting();
    setHostInfo(null);
    setProgress(null);
  };

  const handleShareCode = async () => {
    if (!hostInfo) return;
    await Share.share({
      message: `BabyRecovery Wi-Fi Transfer\nIP: ${hostInfo.ip}\nPort: ${hostInfo.port}\nCode: ${hostInfo.token}`,
    });
  };

  const handleStartReceive = async () => {
    if (!peerIp.trim() || !peerPort.trim() || !peerToken.trim()) {
      showAlert({
        tone: 'warning',
        title: lang === 'bn' ? 'তথ্য পূরণ করুন' : 'Missing Details',
        message:
          lang === 'bn'
            ? 'অন্য ফোনে দেখানো IP, Port এবং ৬ অক্ষরের কোডটি লিখুন।'
            : 'Enter the IP, Port, and 6-character code shown on the sender phone.',
      });
      return;
    }

    setDownloading(true);
    setReceivedPath(null);
    setProgress(null);
    try {
      const payload = JSON.stringify({
        ip: peerIp.trim(),
        port: Number(peerPort.trim()),
        token: peerToken.trim().toUpperCase(),
        fileName: `WifiBackup_${Date.now()}.zip`,
      });
      const res = await BackupBridge.downloadFromPeer(payload);
      setReceivedPath(res.filePath);
    } catch (e: any) {
      showAlert({
        tone: 'danger',
        title: lang === 'bn' ? 'ট্রান্সফার ব্যর্থ' : 'Transfer Failed',
        message:
          e?.message ??
          'Make sure both phones are on the same Wi-Fi or Hotspot.',
      });
    } finally {
      setDownloading(false);
    }
  };

  const handleOpenReceivedInRestore = async () => {
    if (!receivedPath) return;
    try {
      const manifest = await BackupBridge.inspectBackup(receivedPath);
      navigate('Restore', { manifest });
    } catch {
      navigate('Restore');
    }
  };

  return (
    <View style={styles.root}>
      <TopBar title={t('transferTitle')} onBack={goHome} />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.segmentWrap,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          {(
            [
              { id: 'send', label: lang === 'bn' ? 'পাঠান (Send)' : 'Send' },
              {
                id: 'receive',
                label: lang === 'bn' ? 'গ্রহণ করুন (Receive)' : 'Receive',
              },
            ] as const
          ).map(item => {
            const active = tab === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => setTab(item.id)}
                style={[
                  styles.segmentBtn,
                  active && { backgroundColor: theme.colors.primary },
                ]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    { color: active ? '#FFFFFF' : theme.colors.textSecondary },
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {tab === 'send' ? (
          <>
            {!hostInfo ? (
              <SuperCard
                variant="elevated"
                onPress={handlePickAndHost}
                style={styles.centerCard}
              >
                <View
                  style={[
                    styles.bigIconWrap,
                    { backgroundColor: theme.colors.infoSoft },
                  ]}
                >
                  {hosting ? (
                    <ActivityIndicator color={theme.colors.info} />
                  ) : (
                    <ZipIcon size={28} color={theme.colors.info} />
                  )}
                </View>
                <Text style={[styles.cardTitle, { color: theme.colors.text }]}>
                  {lang === 'bn'
                    ? 'পাঠানোর জন্য ব্যাকআপ বেছে নিন'
                    : 'Pick Backup File to Send'}
                </Text>
                <Text
                  style={[styles.cardSub, { color: theme.colors.textMuted }]}
                >
                  {lang === 'bn'
                    ? 'দুটি ফোন একই Wi-Fi বা হটস্পটে যুক্ত রেখে যেকোনো .zip বা .brbak ফাইল সিলেক্ট করুন।'
                    : 'Keep both phones on the same Wi-Fi or Hotspot and pick any .zip or .brbak file.'}
                </Text>
              </SuperCard>
            ) : (
              <SuperCard variant="elevated" style={styles.hostCard}>
                <View style={styles.hostHeader}>
                  <View
                    style={[
                      styles.liveBadge,
                      { backgroundColor: theme.colors.successSoft },
                    ]}
                  >
                    <View
                      style={[
                        styles.liveDot,
                        { backgroundColor: theme.colors.success },
                      ]}
                    />
                    <Text
                      style={[styles.liveText, { color: theme.colors.success }]}
                    >
                      {lang === 'bn' ? 'সার্ভার চালু আছে' : 'Server Live'}
                    </Text>
                  </View>

                  <Pressable onPress={handleShareCode} style={styles.shareBtn}>
                    <ShareIcon size={16} color={theme.colors.primary} />
                    <Text
                      style={[
                        styles.shareText,
                        { color: theme.colors.primary },
                      ]}
                    >
                      {t('share')}
                    </Text>
                  </Pressable>
                </View>

                <Text
                  style={[styles.hostFileName, { color: theme.colors.text }]}
                  numberOfLines={1}
                >
                  {hostInfo.fileName}
                </Text>
                <Text
                  style={[
                    styles.hostFileSize,
                    styles.tabularNum,
                    { color: theme.colors.textMuted },
                  ]}
                >
                  {formatBytes(hostInfo.fileSize)}
                </Text>

                <View
                  style={[
                    styles.credBox,
                    {
                      backgroundColor: theme.colors.surfaceAlt,
                      borderColor: theme.colors.border,
                    },
                  ]}
                >
                  <View style={styles.credRow}>
                    <Text
                      style={[
                        styles.credLabel,
                        { color: theme.colors.textMuted },
                      ]}
                    >
                      IP Address
                    </Text>
                    <Text
                      selectable
                      style={[
                        styles.credVal,
                        styles.tabularNum,
                        { color: theme.colors.text },
                      ]}
                    >
                      {hostInfo.ip}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.divider,
                      { backgroundColor: theme.colors.border },
                    ]}
                  />

                  <View style={styles.credRow}>
                    <Text
                      style={[
                        styles.credLabel,
                        { color: theme.colors.textMuted },
                      ]}
                    >
                      Port
                    </Text>
                    <Text
                      selectable
                      style={[
                        styles.credVal,
                        styles.tabularNum,
                        { color: theme.colors.text },
                      ]}
                    >
                      {hostInfo.port}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.divider,
                      { backgroundColor: theme.colors.border },
                    ]}
                  />

                  <View style={styles.credRow}>
                    <Text
                      style={[
                        styles.credLabel,
                        { color: theme.colors.textMuted },
                      ]}
                    >
                      {lang === 'bn' ? 'সিকিউর কোড' : 'Pairing Code'}
                    </Text>
                    <Text
                      selectable
                      style={[styles.tokenVal, { color: theme.colors.primary }]}
                    >
                      {hostInfo.token}
                    </Text>
                  </View>
                </View>

                {progress && progress.role === 'send' && (
                  <View style={styles.liveProgressBox}>
                    <Text
                      style={[
                        styles.progressLabel,
                        styles.tabularNum,
                        { color: theme.colors.text },
                      ]}
                    >
                      {progress.done
                        ? t('completed')
                        : `${progress.percent}% • ${formatBytes(
                            progress.speedBytesPerSec,
                          )}/s`}
                    </Text>
                  </View>
                )}

                <Pressable
                  onPress={handleStopHosting}
                  style={[
                    styles.stopBtn,
                    { backgroundColor: theme.colors.dangerSoft },
                  ]}
                >
                  <Text
                    style={[styles.stopBtnText, { color: theme.colors.danger }]}
                  >
                    {lang === 'bn' ? 'হোস্টিং বন্ধ করুন' : 'Stop Hosting'}
                  </Text>
                </Pressable>
              </SuperCard>
            )}
          </>
        ) : (
          <SuperCard variant="elevated" style={styles.receiveCard}>
            <View style={styles.receiveHeader}>
              <View
                style={[
                  styles.smallIcon,
                  { backgroundColor: theme.colors.infoSoft },
                ]}
              >
                <WifiIcon size={20} color={theme.colors.info} />
              </View>
              <View style={styles.flexOne}>
                <Text style={[styles.cardTitle, { color: theme.colors.text }]}>
                  {lang === 'bn'
                    ? 'অন্য ফোন থেকে ব্যাকআপ নিন'
                    : 'Receive from Sender Phone'}
                </Text>
                <Text
                  style={[
                    styles.receiveHint,
                    { color: theme.colors.textMuted },
                  ]}
                >
                  {lang === 'bn'
                    ? 'পুরনো ফোনে দেখানো IP, Port ও ৬ অক্ষরের কোড বসান'
                    : 'Enter IP, Port & 6-char code from the sender phone'}
                </Text>
              </View>
            </View>

            <View style={styles.inputGroup}>
              <TextInput
                value={peerIp}
                onChangeText={setPeerIp}
                keyboardType="numeric"
                placeholder="IP Address (e.g. 192.168.43.1)"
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

              <View style={styles.inlineInputs}>
                <TextInput
                  value={peerPort}
                  onChangeText={setPeerPort}
                  keyboardType="number-pad"
                  placeholder="Port"
                  placeholderTextColor={theme.colors.textMuted}
                  style={[
                    styles.input,
                    styles.flexOne,
                    {
                      backgroundColor: theme.colors.surfaceAlt,
                      color: theme.colors.text,
                      borderColor: theme.colors.border,
                    },
                  ]}
                />

                <TextInput
                  value={peerToken}
                  onChangeText={setPeerToken}
                  autoCapitalize="characters"
                  maxLength={6}
                  placeholder={lang === 'bn' ? '৬ অক্ষরের কোড' : '6-Char Code'}
                  placeholderTextColor={theme.colors.textMuted}
                  style={[
                    styles.input,
                    styles.flexOne,
                    {
                      backgroundColor: theme.colors.surfaceAlt,
                      color: theme.colors.text,
                      borderColor: theme.colors.border,
                    },
                  ]}
                />
              </View>
            </View>

            {downloading && progress && (
              <View style={styles.ringCenter}>
                <ProgressRing
                  size={150}
                  strokeWidth={11}
                  percent={progress.percent}
                  subtitle={`${formatBytes(progress.speedBytesPerSec)}/s`}
                />
              </View>
            )}

            {receivedPath ? (
              <Pressable
                onPress={handleOpenReceivedInRestore}
                style={[
                  styles.primaryBtn,
                  { backgroundColor: theme.colors.success },
                ]}
              >
                <Text style={styles.primaryBtnText}>
                  {lang === 'bn'
                    ? '✅ ডাউনলোড সম্পন্ন — এখনই রিস্টোর করুন'
                    : '✅ Received — Restore Now'}
                </Text>
              </Pressable>
            ) : (
              <Pressable
                disabled={downloading}
                onPress={handleStartReceive}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  { backgroundColor: theme.colors.primary },
                  pressed && styles.pressed,
                ]}
              >
                {downloading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryBtnText}>
                    {lang === 'bn' ? 'কানেক্ট ও ডাউনলোড' : 'Connect & Download'}
                  </Text>
                )}
              </Pressable>
            )}
          </SuperCard>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: {
    paddingHorizontal: 18,
    paddingBottom: 32,
    gap: 16,
  },
  segmentWrap: {
    flexDirection: 'row',
    padding: 5,
    borderRadius: 20,
    borderWidth: 1,
    gap: 6,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 15,
    alignItems: 'center',
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '800',
  },
  centerCard: {
    alignItems: 'center',
    paddingVertical: 32,
    gap: 10,
  },
  bigIconWrap: {
    width: 62,
    height: 62,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  cardSub: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
    paddingHorizontal: 10,
  },
  hostCard: { gap: 12 },
  hostHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 999,
  },
  liveText: {
    fontSize: 11,
    fontWeight: '800',
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  shareText: {
    fontSize: 13,
    fontWeight: '800',
  },
  hostFileName: {
    fontSize: 15,
    fontWeight: '800',
  },
  hostFileSize: {
    fontSize: 12,
    marginTop: -6,
  },
  credBox: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 11,
  },
  credRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  credLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  credVal: {
    fontSize: 15,
    fontWeight: '800',
  },
  tokenVal: {
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: 3,
  },
  divider: { height: 1 },
  liveProgressBox: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  progressLabel: {
    fontSize: 14,
    fontWeight: '800',
  },
  stopBtn: {
    height: 46,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
  receiveCard: { gap: 16 },
  receiveHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  smallIcon: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  receiveHint: {
    fontSize: 12,
    marginTop: 2,
  },
  flexOne: { flex: 1 },
  inputGroup: { gap: 10 },
  inlineInputs: {
    flexDirection: 'row',
    gap: 10,
  },
  input: {
    height: 48,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 14,
    fontWeight: '600',
  },
  ringCenter: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  primaryBtn: {
    height: 52,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  tabularNum: {
    fontVariant: ['tabular-nums'],
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
});
