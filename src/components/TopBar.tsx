import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { useLang } from '../i18n/LanguageContext';
import { BackIcon, MoonIcon, SunIcon } from './Icons';

const APP_ICON = require('../assets/app_icon.png');

interface TopBarProps {
  title?: string;
  onBack?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ title, onBack }) => {
  const { theme, toggleTheme } = useTheme();
  const { lang, t, toggleLang } = useLang();

  return (
    <View style={styles.container}>
      <View style={styles.left}>
        {onBack ? (
          <Pressable
            onPress={onBack}
            style={({ pressed }) => [
              styles.circleBtn,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              },
              pressed && styles.pressed,
            ]}
          >
            <BackIcon color={theme.colors.text} />
          </Pressable>
        ) : (
          <View
            style={[styles.logoFrame, { borderColor: theme.colors.border }]}
          >
            <Image source={APP_ICON} style={styles.logoImg} />
          </View>
        )}

        <Text
          style={[styles.title, { color: theme.colors.text }]}
          numberOfLines={1}
        >
          {title ?? t('appName')}
        </Text>
      </View>

      <View style={styles.actions}>
        <Pressable
          onPress={toggleLang}
          style={({ pressed }) => [
            styles.langPill,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.flag}>{lang === 'bn' ? '🇺🇸' : '🇧🇩'}</Text>
          <Text style={[styles.langCode, { color: theme.colors.text }]}>
            {lang === 'en' ? 'বাং' : 'EN'}
          </Text>
        </Pressable>

        <Pressable
          onPress={toggleTheme}
          style={({ pressed }) => [
            styles.circleBtn,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
            pressed && styles.pressed,
          ]}
        >
          {theme.isDark ? (
            <SunIcon size={18} color={theme.colors.text} />
          ) : (
            <MoonIcon size={18} color={theme.colors.text} />
          )}
        </Pressable>
      </View>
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
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 11,
  },
  logoFrame: {
    width: 38,
    height: 38,
    borderRadius: 13,
    overflow: 'hidden',
    borderWidth: 1,
  },
  logoImg: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  title: {
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  langPill: {
    height: 38,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  flag: {
    fontSize: 15,
  },
  langCode: {
    fontSize: 12,
    fontWeight: '800',
  },
  circleBtn: {
    width: 38,
    height: 38,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.75,
    transform: [{ scale: 0.94 }],
  },
});
