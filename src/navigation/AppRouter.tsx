import React, { useEffect, useState } from 'react';
import { BackHandler, StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { BackupManifest, ScreenName, StorageVolume } from '../types/backup';
import {
  StartBackupOptions,
  StartRestoreOptions,
} from '../native/BackupBridge';
import { HomeScreen } from '../screens/HomeScreen';
import { BackupScreen } from '../screens/BackupScreen';
import { RestoreScreen } from '../screens/RestoreScreen';
import { ProgressScreen } from '../screens/ProgressScreen';
import { TransferScreen } from '../screens/TransferScreen';

export interface RouteParams {
  operation?: 'backup' | 'restore';
  manifest?: BackupManifest;
  selectedVolume?: StorageVolume;
  backupOptions?: StartBackupOptions;
  restoreOptions?: StartRestoreOptions;
  initialTransferPath?: string;
}

export interface ScreenNavProps {
  navigate: (screen: ScreenName, params?: RouteParams) => void;
  goHome: () => void;
  params: RouteParams;
}

export const AppRouter: React.FC = () => {
  const { theme } = useTheme();
  const [screen, setScreen] = useState<ScreenName>('Home');
  const [params, setParams] = useState<RouteParams>({});

  const navigate = (next: ScreenName, nextParams: RouteParams = {}) => {
    setParams(nextParams);
    setScreen(next);
  };

  const goHome = () => {
    setParams({});
    setScreen('Home');
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (screen !== 'Home' && screen !== 'Progress') {
        goHome();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [screen]);

  const navProps: ScreenNavProps = { navigate, goHome, params };

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: theme.colors.bg }]}
      edges={['top', 'bottom']}
    >
      <StatusBar
        barStyle={theme.isDark ? 'light-content' : 'dark-content'}
        backgroundColor={theme.colors.bg}
      />
      <View style={styles.body}>
        {screen === 'Home' && <HomeScreen {...navProps} />}
        {screen === 'Backup' && <BackupScreen {...navProps} />}
        {screen === 'Restore' && <RestoreScreen {...navProps} />}
        {screen === 'Progress' && <ProgressScreen {...navProps} />}
        {screen === 'Transfer' && <TransferScreen {...navProps} />}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  body: { flex: 1 },
});
