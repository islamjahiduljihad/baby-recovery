import React, { createContext, useCallback, useContext, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { useLang } from '../i18n/LanguageContext';
import { BoltIcon, ShieldIcon, TrashIcon } from './Icons';

export type AlertTone = 'default' | 'success' | 'warning' | 'danger' | 'info';

export interface AlertButton {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
}

export interface AlertOptions {
  title: string;
  message?: string;
  tone?: AlertTone;
  buttons?: AlertButton[];
}

interface AlertContextValue {
  showAlert: (options: AlertOptions) => void;
}

const AlertContext = createContext<AlertContextValue>({
  showAlert: () => {},
});

export const AlertProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { theme } = useTheme();
  const { lang } = useLang();
  const [alert, setAlert] = useState<AlertOptions | null>(null);

  const showAlert = useCallback((options: AlertOptions) => {
    setAlert(options);
  }, []);

  const dismiss = useCallback(() => {
    setAlert(null);
  }, []);

  const handlePress = (btn: AlertButton) => {
    setAlert(null);
    if (btn.onPress) {
      setTimeout(() => btn.onPress?.(), 60);
    }
  };

  const tone = alert?.tone ?? 'default';

  const toneBg =
    tone === 'success'
      ? theme.colors.successSoft
      : tone === 'danger'
      ? theme.colors.dangerSoft
      : tone === 'warning'
      ? theme.colors.warningSoft
      : tone === 'info'
      ? theme.colors.infoSoft
      : theme.colors.primarySoft;

  const toneColor =
    tone === 'success'
      ? theme.colors.success
      : tone === 'danger'
      ? theme.colors.danger
      : tone === 'warning'
      ? theme.colors.warning
      : tone === 'info'
      ? theme.colors.info
      : theme.colors.primary;

  const buttons: AlertButton[] =
    alert?.buttons && alert.buttons.length > 0
      ? alert.buttons
      : [{ text: lang === 'bn' ? 'ঠিক আছে' : 'OK', style: 'default' }];

  const renderToneIcon = () => {
    if (tone === 'danger') return <TrashIcon size={22} color={toneColor} />;
    if (tone === 'warning') return <BoltIcon size={22} color={toneColor} />;
    return <ShieldIcon size={22} color={toneColor} />;
  };

  return (
    <AlertContext.Provider value={{ showAlert }}>
      {children}

      <Modal
        visible={!!alert}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={dismiss}
      >
        <Pressable
          style={[styles.backdrop, { backgroundColor: theme.colors.overlay }]}
          onPress={dismiss}
        >
          <Pressable
            onPress={() => {}}
            style={[
              styles.dialog,
              {
                backgroundColor: theme.colors.surfaceElevated,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <View style={[styles.iconWrap, { backgroundColor: toneBg }]}>
              {renderToneIcon()}
            </View>

            <Text style={[styles.title, { color: theme.colors.text }]}>
              {alert?.title}
            </Text>

            {alert?.message ? (
              <Text
                style={[styles.message, { color: theme.colors.textSecondary }]}
              >
                {alert.message}
              </Text>
            ) : null}

            <View
              style={[styles.btnRow, buttons.length > 2 && styles.btnColumn]}
            >
              {buttons.map((btn, idx) => {
                const isCancel = btn.style === 'cancel';
                const isDestructive = btn.style === 'destructive';
                const bgColor = isDestructive
                  ? theme.colors.danger
                  : isCancel
                  ? theme.colors.surfaceAlt
                  : theme.colors.primary;
                const textColor = isCancel ? theme.colors.text : '#FFFFFF';

                return (
                  <Pressable
                    key={`${btn.text}-${idx}`}
                    onPress={() => handlePress(btn)}
                    style={({ pressed }) => [
                      styles.btn,
                      buttons.length <= 2 && styles.btnFlex,
                      { backgroundColor: bgColor },
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text
                      style={[styles.btnText, { color: textColor }]}
                      numberOfLines={1}
                    >
                      {btn.text}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </AlertContext.Provider>
  );
};

export const useAppAlert = () => useContext(AlertContext);

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  dialog: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 28,
    borderWidth: 1,
    padding: 22,
    alignItems: 'center',
    gap: 10,
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: {
    fontSize: 18,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  message: {
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 6,
  },
  btnRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 10,
    marginTop: 6,
  },
  btnColumn: {
    flexDirection: 'column',
  },
  btn: {
    height: 46,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  btnFlex: {
    flex: 1,
  },
  btnText: {
    fontSize: 14,
    fontWeight: '800',
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.97 }],
  },
});
