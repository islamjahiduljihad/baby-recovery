import React, { useState } from 'react';
import {
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { useLang } from '../i18n/LanguageContext';
import { BackIcon, InfoIcon, MoonIcon, SunIcon } from './Icons';
import { InfoModal } from './InfoModal';

const APP_ICON = require('../assets/app_icon.png');

interface TopBarProps {
  title?: string;
  onBack?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ title, onBack }) => {
  const { theme, toggleTheme } = useTheme();
  const { lang, t, toggleLang } = useLang();
  const [infoOpen, setInfoOpen] = useState(false);

  const isHome = !onBack;

  return (
    <View style={styles.container}>
      <View style={styles.left}>
        {onBack ? (
          <Pressable
            onPress={onBack}
            style={({ pressed }) => [
              styles.backBtn,
              {
                backgroundColor: theme.colors.surfaceElevated,
                borderColor: theme.colors.border,
              },
              pressed && styles.pressed,
            ]}
          >
            <BackIcon size={20} color={theme.colors.text} />
          </Pressable>
        ) : (
          <View
            style={[
              styles.logoFrame,
              {
                borderColor: theme.colors.border,
                backgroundColor: theme.colors.surface,
              },
            ]}
          >
            <Image source={APP_ICON} style={styles.logoImg} />
          </View>
        )}

        <View style={styles.titleWrap}>
          <Text
            style={[styles.title, { color: theme.colors.text }]}
            numberOfLines={1}
          >
            {title ?? t('appName')}
          </Text>

          {isHome && (
            <View style={styles.statusRow}>
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: theme.colors.success },
                ]}
              />
              <Text
                style={[styles.statusText, { color: theme.colors.textMuted }]}
              >
                {lang === 'bn' ? '১০০% অফলাইন' : '100% OFFLINE'}
              </Text>
            </View>
          )}
        </View>
      </View>

      <View
        style={[
          styles.dock,
          {
            backgroundColor: theme.colors.surfaceElevated,
            borderColor: theme.colors.border,
          },
        ]}
      >
        <Pressable
          onPress={toggleLang}
          hitSlop={4}
          style={({ pressed }) => [
            styles.langSegment,
            { backgroundColor: theme.colors.primarySoft },
            pressed && styles.pressed,
          ]}
        >
          <Text style={[styles.langCode, { color: theme.colors.primary }]}>
            {lang === 'en' ? 'বাং' : 'EN'}
          </Text>
        </Pressable>

        <View
          style={[styles.divider, { backgroundColor: theme.colors.border }]}
        />

        <Pressable
          onPress={toggleTheme}
          hitSlop={4}
          style={({ pressed }) => [
            styles.dockIconBtn,
            pressed && styles.pressed,
          ]}
        >
          {theme.isDark ? (
            <SunIcon size={17} color={theme.colors.warning} />
          ) : (
            <MoonIcon size={17} color={theme.colors.textSecondary} />
          )}
        </Pressable>

        <View
          style={[styles.divider, { backgroundColor: theme.colors.border }]}
        />

        <Pressable
          onPress={() => setInfoOpen(true)}
          hitSlop={4}
          style={({ pressed }) => [
            styles.dockIconBtn,
            infoOpen && { backgroundColor: theme.colors.primarySoft },
            pressed && styles.pressed,
          ]}
        >
          <InfoIcon
            size={17}
            color={infoOpen ? theme.colors.primary : theme.colors.textSecondary}
          />
        </Pressable>
      </View>

      <InfoModal visible={infoOpen} onClose={() => setInfoOpen(false)} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 14,
    gap: 10,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 11,
  },
  logoFrame: {
    width: 40,
    height: 40,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    ...Platform.select({
      android: { elevation: 2 },
      default: {},
    }),
  },
  logoImg: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      android: { elevation: 1 },
      default: {},
    }),
  },
  titleWrap: {
    flex: 1,
    justifyContent: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 1,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 999,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  dock: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    paddingHorizontal: 5,
    borderRadius: 999,
    borderWidth: 1,
    gap: 3,
    ...Platform.select({
      android: { elevation: 2 },
      default: {},
    }),
  },
  langSegment: {
    height: 30,
    paddingHorizontal: 11,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langCode: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.2,
  },
  divider: {
    width: 1,
    height: 16,
    marginHorizontal: 1,
  },
  dockIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.72,
    transform: [{ scale: 0.93 }],
  },
});
