/* eslint-disable react-native/no-inline-styles */
import React, { useState } from 'react';
import {
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { useLang } from '../i18n/LanguageContext';
import {
  AppsIcon,
  BackupIcon,
  BoltIcon,
  CheckIcon,
  CloseIcon,
  LockIcon,
  RestoreIcon,
  ShieldIcon,
  SmsIcon,
  WifiIcon,
} from './Icons';

const APP_ICON = require('../assets/app_icon.png');

type InfoTab = 'guide' | 'privacy' | 'terms';

interface InfoModalProps {
  visible: boolean;
  onClose: () => void;
}

interface InfoItem {
  id: string;
  title: string;
  body: string;
  badge: string;
  tone: 'primary' | 'info' | 'success' | 'warning';
}

export const InfoModal: React.FC<InfoModalProps> = ({ visible, onClose }) => {
  const { theme } = useTheme();
  const { lang, t } = useLang();
  const [tab, setTab] = useState<InfoTab>('guide');
  const isBn = lang === 'bn';

  const tabs: Array<{ id: InfoTab; label: string }> = [
    { id: 'guide', label: isBn ? 'ইউজার গাইড' : 'Guide' },
    { id: 'privacy', label: isBn ? 'প্রাইভেসি' : 'Privacy' },
    { id: 'terms', label: isBn ? 'শর্তাবলি' : 'Terms' },
  ];

  const itemsByTab: Record<InfoTab, InfoItem[]> = {
    guide: isBn
      ? [
          {
            id: 'g1',
            badge: 'ধাপ ১',
            tone: 'primary',
            title: 'স্মার্ট ব্যাকআপ তৈরি করুন',
            body: 'হোম থেকে ফোন, SD কার্ড বা USB OTG বেছে নিয়ে "ব্যাকআপ নিন" ট্যাপ করুন। ডেটা ও মোড (RAW / Smart ZIP / Max ZIP) সিলেক্ট করে চাইলে AES-256 পাসওয়ার্ড লক দিন।',
          },
          {
            id: 'g2',
            badge: 'ধাপ ২',
            tone: 'info',
            title: 'যেকোনো Android ফোনে রিস্টোর',
            body: 'ব্যাকআপ ফাইলটি নতুন ফোনে কপি করুন বা Wi-Fi Transfer দিয়ে পাঠান। Restore স্ক্রিন থেকে .zip বা .brbak ফাইল সিলেক্ট করলেই Selective Restore করা যাবে।',
          },
          {
            id: 'g3',
            badge: 'ধাপ ৩',
            tone: 'success',
            title: 'SMS ও Split APK ইনস্টলার',
            body: 'SMS রিস্টোরের সময় সাময়িকভাবে BabyRecovery-কে Default SMS App সেট করতে হবে। কাজ শেষে প্রগ্রেস স্ক্রিন থেকেই আগের অ্যাপ ফিরিয়ে আনুন এবং ১ ট্যাপে APK ইনস্টল করুন।',
          },
        ]
      : [
          {
            id: 'g1',
            badge: 'STEP 1',
            tone: 'primary',
            title: 'Create Smart Backups',
            body: 'Pick Internal, SD Card, or USB OTG from Home and tap Create Backup. Select categories, packaging mode (RAW / Smart ZIP / Max ZIP), and optional AES-256 lock.',
          },
          {
            id: 'g2',
            badge: 'STEP 2',
            tone: 'info',
            title: 'Cross-Device Restore',
            body: 'Copy the archive to any Android phone or send via Wi-Fi Transfer. Open Restore, pick the .zip or .brbak file, and selectively restore what you need.',
          },
          {
            id: 'g3',
            badge: 'STEP 3',
            tone: 'success',
            title: 'SMS & Split APK Installer',
            body: 'Grant temporary Default SMS App access when restoring messages. Switch back in one tap once finished, and install backed-up APK/Split APK bundles directly.',
          },
        ],
    privacy: isBn
      ? [
          {
            id: 'p1',
            badge: 'অফলাইন',
            tone: 'success',
            title: '১০০% অফলাইন ও জিরো ট্র্যাকিং',
            body: 'আপনার কন্টাক্ট, SMS, কল লগ, ছবি, অডিও বা কোনো ফাইল কখনোই ইন্টারনেট বা কোনো থার্ড-পার্টি সার্ভারে পাঠানো হয় না। সব প্রসেসিং আপনার ফোনেই হয়।',
          },
          {
            id: 'p2',
            badge: 'সিকিউরিটি',
            tone: 'primary',
            title: 'AES-256-CTR + HMAC-SHA256',
            body: 'পাসওয়ার্ড লক চালু করলে প্রতিটি ফাইল PBKDF2 কী-ডেরিভেশন ও AES-256 দিয়ে লোকালি এনক্রিপ্ট হয়। আপনার পাসওয়ার্ড কোথাও সেভ থাকে না।',
          },
          {
            id: 'p3',
            badge: 'পারমিশন',
            tone: 'info',
            title: 'স্বচ্ছ পারমিশন ব্যবহার',
            body: 'Contacts, SMS, Call Logs, Media, All Files Access ও Install Packages অনুমতিগুলো শুধুমাত্র আপনার নির্দেশিত ব্যাকআপ ও রিস্টোরের জন্য ব্যবহৃত হয়।',
          },
        ]
      : [
          {
            id: 'p1',
            badge: 'OFFLINE',
            tone: 'success',
            title: '100% Offline & Zero Tracking',
            body: 'No contacts, messages, call logs, media, or analytics ever leave your device. Every backup, encryption, and restore operation runs strictly locally.',
          },
          {
            id: 'p2',
            badge: 'CRYPTO',
            tone: 'primary',
            title: 'AES-256-CTR + HMAC-SHA256',
            body: 'Password-locked archives use PBKDF2 key derivation and authenticated streaming encryption. Passwords are never stored or transmitted.',
          },
          {
            id: 'p3',
            badge: 'ACCESS',
            tone: 'info',
            title: 'Strict On-Device Permissions',
            body: 'Contacts, SMS, Call Logs, Media, All Files Access, and Install Packages are used exclusively for user-initiated local backup and recovery.',
          },
        ],
    terms: isBn
      ? [
          {
            id: 't1',
            badge: 'ভেরিফাই',
            tone: 'success',
            title: 'ফোন রিসেটের আগে SHA-256 যাচাই',
            body: 'BabyRecovery একটি ওপেন-সোর্স অফলাইন ইউটিলিটি। ফোন ফ্যাক্টরি রিসেট করার আগে হোম স্ক্রিনের Verify অপশন দিয়ে ব্যাকআপ ফাইলটি অক্ষত আছে কি না যাচাই করে নিন।',
          },
          {
            id: 't2',
            badge: 'সতর্কতা',
            tone: 'warning',
            title: 'পাসওয়ার্ড সংরক্ষণের দায়িত্ব',
            body: 'কোনো ক্লাউড সার্ভার বা ব্যাকডোর না থাকায় AES-256 পাসওয়ার্ড ভুলে গেলে তা রিকভার করা সম্ভব নয়। পাসওয়ার্ড নিরাপদ স্থানে লিখে রাখুন।',
          },
          {
            id: 't3',
            badge: 'কানেকশন',
            tone: 'info',
            title: 'লোকাল Wi-Fi ট্রান্সফার',
            body: 'Wi-Fi Transfer শুধুমাত্র একই লোকাল নেটওয়ার্ক বা হটস্পটে ৬ অক্ষরের টোকেন ভেরিফিকেশনের মাধ্যমে কাজ করে—এতে কোনো মোবাইল ডেটা খরচ হয় না।',
          },
        ]
      : [
          {
            id: 't1',
            badge: 'VERIFY',
            tone: 'success',
            title: 'Verify SHA-256 Before Reset',
            body: 'BabyRecovery is provided as-is as an open-source offline tool. Always verify your archive using the built-in SHA-256 checker before wiping a device.',
          },
          {
            id: 't2',
            badge: 'NOTICE',
            tone: 'warning',
            title: 'Password Responsibility',
            body: 'Because there are no cloud servers or recovery backdoors, forgotten AES-256 passwords cannot be recovered. Keep your passwords stored safely.',
          },
          {
            id: 't3',
            badge: 'LOCAL P2P',
            tone: 'info',
            title: 'Local Wi-Fi Transfer',
            body: 'Phone-to-phone transfer works strictly over local Wi-Fi or Hotspot using a 6-character pairing token without using internet data.',
          },
        ],
  };

  const getToneColors = (tone: InfoItem['tone']) => {
    switch (tone) {
      case 'success':
        return { bg: theme.colors.successSoft, fg: theme.colors.success };
      case 'info':
        return { bg: theme.colors.infoSoft, fg: theme.colors.info };
      case 'warning':
        return { bg: theme.colors.warningSoft, fg: theme.colors.warning };
      default:
        return { bg: theme.colors.primarySoft, fg: theme.colors.primary };
    }
  };

  const renderItemIcon = (id: string, color: string) => {
    switch (id) {
      case 'g1':
        return <BackupIcon size={18} color={color} />;
      case 'g2':
        return <RestoreIcon size={18} color={color} />;
      case 'g3':
        return <SmsIcon size={18} color={color} />;
      case 'p1':
        return <ShieldIcon size={18} color={color} />;
      case 'p2':
        return <LockIcon size={18} color={color} />;
      case 'p3':
        return <AppsIcon size={18} color={color} />;
      case 't1':
        return <CheckIcon size={18} color={color} />;
      case 't2':
        return <BoltIcon size={18} color={color} />;
      default:
        return <WifiIcon size={18} color={color} />;
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.modalRoot}>
        <Pressable
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: theme.colors.overlay },
          ]}
          onPress={onClose}
        />

        <View
          style={[
            styles.sheet,
            {
              backgroundColor: theme.colors.surfaceElevated,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <View
            style={[styles.handle, { backgroundColor: theme.colors.border }]}
          />

          <View
            style={[
              styles.heroBanner,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <View
              style={[
                styles.heroGlow,
                { backgroundColor: theme.colors.primarySoft },
              ]}
            />

            <View style={styles.heroLeft}>
              <View
                style={[
                  styles.heroLogoFrame,
                  { borderColor: theme.colors.border },
                ]}
              >
                <Image source={APP_ICON} style={styles.heroLogoImg} />
              </View>

              <View style={styles.flexOne}>
                <Text style={[styles.heroTitle, { color: theme.colors.text }]}>
                  {t('appName')}
                </Text>
                <View style={styles.heroBadges}>
                  <View
                    style={[
                      styles.versionPill,
                      { backgroundColor: theme.colors.primarySoft },
                    ]}
                  >
                    <Text
                      style={[
                        styles.versionText,
                        { color: theme.colors.primary },
                      ]}
                    >
                      v1.0.0
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.offlinePill,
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
                      style={[
                        styles.offlineText,
                        { color: theme.colors.success },
                      ]}
                    >
                      {isBn ? '১০০% অফলাইন' : '100% Offline'}
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            <Pressable
              onPress={onClose}
              hitSlop={8}
              style={({ pressed }) => [
                styles.closeBtn,
                {
                  backgroundColor: theme.colors.surfaceAlt,
                  borderColor: theme.colors.border,
                },
                pressed && styles.pressed,
              ]}
            >
              <CloseIcon size={16} color={theme.colors.text} />
            </Pressable>
          </View>

          <View
            style={[
              styles.tabTrack,
              {
                backgroundColor: theme.colors.surfaceAlt,
                borderColor: theme.colors.borderSubtle,
              },
            ]}
          >
            {tabs.map(item => {
              const active = tab === item.id;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => setTab(item.id)}
                  style={[
                    styles.tabBtn,
                    active && [
                      styles.tabBtnActive,
                      { backgroundColor: theme.colors.primary },
                    ],
                  ]}
                >
                  <Text
                    style={[
                      styles.tabText,
                      {
                        color: active ? '#FFFFFF' : theme.colors.textSecondary,
                      },
                    ]}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            nestedScrollEnabled
            showsVerticalScrollIndicator={false}
          >
            {itemsByTab[tab].map(item => {
              const tone = getToneColors(item.tone);
              return (
                <View
                  key={item.id}
                  style={[
                    styles.itemCard,
                    {
                      backgroundColor: theme.colors.surface,
                      borderColor: theme.colors.border,
                    },
                  ]}
                >
                  <View style={styles.itemHeader}>
                    <View
                      style={[styles.itemIconBox, { backgroundColor: tone.bg }]}
                    >
                      {renderItemIcon(item.id, tone.fg)}
                    </View>

                    <View style={styles.flexOne}>
                      <Text
                        style={[styles.itemTitle, { color: theme.colors.text }]}
                      >
                        {item.title}
                      </Text>
                    </View>

                    <View
                      style={[styles.itemBadge, { backgroundColor: tone.bg }]}
                    >
                      <Text style={[styles.itemBadgeText, { color: tone.fg }]}>
                        {item.badge}
                      </Text>
                    </View>
                  </View>

                  <Text
                    style={[
                      styles.itemBody,
                      { color: theme.colors.textSecondary },
                    ]}
                  >
                    {item.body}
                  </Text>
                </View>
              );
            })}

            <View
              style={[
                styles.creditBox,
                { backgroundColor: theme.colors.surfaceAlt },
              ]}
            >
              <Text
                style={[styles.creditText, { color: theme.colors.textMuted }]}
              >
                {isBn
                  ? 'ডেভেলপড বাই Jahidul Islam Jihad • ওপেন-সোর্স'
                  : 'Developed by Jahidul Islam Jihad • Open Source'}
              </Text>
            </View>
          </ScrollView>

          <View style={styles.footerWrap}>
            <Pressable
              onPress={onClose}
              style={({ pressed }) => [
                styles.doneBtn,
                { backgroundColor: theme.colors.primary },
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.doneBtnText}>
                {isBn ? 'বুঝেছি' : 'Got it'}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '85%',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 22,
    overflow: 'hidden',
  },
  handle: {
    width: 42,
    height: 4,
    borderRadius: 999,
    alignSelf: 'center',
    marginBottom: 12,
  },
  heroBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 22,
    borderWidth: 1,
    overflow: 'hidden',
    gap: 10,
    marginBottom: 12,
  },
  heroGlow: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 999,
    right: -35,
    top: -45,
    opacity: 0.65,
  },
  heroLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  heroLogoFrame: {
    width: 46,
    height: 46,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
  },
  heroLogoImg: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  heroTitle: {
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  heroBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
    flexWrap: 'wrap',
  },
  versionPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  versionText: {
    fontSize: 10,
    fontWeight: '900',
  },
  offlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 999,
  },
  offlineText: {
    fontSize: 10,
    fontWeight: '800',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabTrack: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 18,
    borderWidth: 1,
    gap: 4,
    marginBottom: 12,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 14,
    alignItems: 'center',
  },
  tabBtnActive: {
    ...Platform.select({
      android: { elevation: 2 },
      default: {},
    }),
  },
  tabText: {
    fontSize: 12,
    fontWeight: '800',
  },
  scroll: {
    flexShrink: 1,
  },
  scrollContent: {
    gap: 10,
    paddingBottom: 10,
  },
  itemCard: {
    padding: 14,
    borderRadius: 20,
    borderWidth: 1,
    gap: 10,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  itemIconBox: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  itemBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  itemBadgeText: {
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  itemBody: {
    fontSize: 12.5,
    lineHeight: 19,
  },
  creditBox: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 2,
  },
  creditText: {
    fontSize: 11,
    fontWeight: '700',
  },
  footerWrap: {
    paddingTop: 10,
  },
  doneBtn: {
    height: 48,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  flexOne: { flex: 1 },
  pressed: {
    opacity: 0.8,
    transform: [{ scale: 0.96 }],
  },
});
