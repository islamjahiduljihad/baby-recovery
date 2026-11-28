import React from 'react';
import {
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { useTheme } from '../theme/ThemeContext';

interface SuperCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  variant?: 'default' | 'primary' | 'soft' | 'elevated';
  onPress?: () => void;
  disabled?: boolean;
}

export const SuperCard: React.FC<SuperCardProps> = ({
  children,
  style,
  variant = 'default',
  onPress,
  disabled = false,
}) => {
  const { theme } = useTheme();

  const backgroundColor =
    variant === 'primary'
      ? theme.colors.primary
      : variant === 'soft'
      ? theme.colors.primarySoft
      : variant === 'elevated'
      ? theme.colors.surfaceElevated
      : theme.colors.surface;

  const borderColor =
    variant === 'primary' ? 'transparent' : theme.colors.border;

  const shadowStyle: ViewStyle =
    !theme.isDark && (variant === 'default' || variant === 'elevated')
      ? Platform.select({
          android: { elevation: variant === 'elevated' ? 3 : 1 },
          default: {},
        }) || {}
      : {};

  const cardStyle: StyleProp<ViewStyle> = [
    styles.base,
    shadowStyle,
    {
      backgroundColor,
      borderColor,
      borderRadius: theme.radius.card,
    },
    style,
  ];

  if (onPress) {
    return (
      <Pressable
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          cardStyle,
          pressed && !disabled && styles.pressed,
          disabled && styles.disabled,
        ]}
      >
        {children}
      </Pressable>
    );
  }

  return <View style={cardStyle}>{children}</View>;
};

const styles = StyleSheet.create({
  base: {
    padding: 18,
    borderWidth: 1,
  },
  pressed: {
    transform: [{ scale: 0.985 }],
    opacity: 0.93,
  },
  disabled: {
    opacity: 0.5,
  },
});
