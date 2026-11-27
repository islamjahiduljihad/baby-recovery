export interface AppTheme {
  isDark: boolean;
  colors: {
    bg: string;
    surface: string;
    surfaceElevated: string;
    surfaceAlt: string;
    primary: string;
    primaryDark: string;
    primarySoft: string;
    onPrimary: string;
    text: string;
    textSecondary: string;
    textMuted: string;
    border: string;
    borderSubtle: string;
    success: string;
    successSoft: string;
    info: string;
    infoSoft: string;
    warning: string;
    warningSoft: string;
    danger: string;
    dangerSoft: string;
    overlay: string;
  };
  radius: {
    card: number;
    inner: number;
    button: number;
    pill: number;
  };
}

const sharedRadius = {
  card: 26,
  inner: 18,
  button: 20,
  pill: 999,
};

export const lightTheme: AppTheme = {
  isDark: false,
  colors: {
    bg: '#F5F6F8',
    surface: '#FFFFFF',
    surfaceElevated: '#FFFFFF',
    surfaceAlt: '#ECEFF4',
    primary: '#C4002B',
    primaryDark: '#9A0022',
    primarySoft: '#FDECEF',
    onPrimary: '#FFFFFF',
    text: '#0F1419',
    textSecondary: '#374151',
    textMuted: '#6B7280',
    border: '#E5E7EB',
    borderSubtle: '#F0F2F5',
    success: '#15803D',
    successSoft: '#E6F7ED',
    info: '#2563EB',
    infoSoft: '#EBF2FF',
    warning: '#B45309',
    warningSoft: '#FEF3C7',
    danger: '#DC2626',
    dangerSoft: '#FEE2E2',
    overlay: 'rgba(15, 20, 25, 0.45)',
  },
  radius: sharedRadius,
};

export const darkTheme: AppTheme = {
  isDark: true,
  colors: {
    bg: '#0A0C10',
    surface: '#12151C',
    surfaceElevated: '#181C26',
    surfaceAlt: '#1E2330',
    primary: '#E11D48',
    primaryDark: '#BE123C',
    primarySoft: '#2E111B',
    onPrimary: '#FFFFFF',
    text: '#F3F6FA',
    textSecondary: '#CBD5E1',
    textMuted: '#8B94A7',
    border: '#232836',
    borderSubtle: '#1A1F2B',
    success: '#22C55E',
    successSoft: '#0F291A',
    info: '#60A5FA',
    infoSoft: '#13213D',
    warning: '#FBBF24',
    warningSoft: '#2D220B',
    danger: '#F87171',
    dangerSoft: '#311316',
    overlay: 'rgba(0, 0, 0, 0.72)',
  },
  radius: sharedRadius,
};
