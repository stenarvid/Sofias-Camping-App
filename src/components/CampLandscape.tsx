import type { Palette } from '@/src/lib/theme';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '@/src/components/ThemeProvider';

// A local illustration stays crisp and works without loading a remote photo.
export function CampLandscape() {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  return <View pointerEvents="none" accessible={false} style={styles.sky}>
    <View style={styles.sun}/>
    <View style={[styles.peak, { left: -65, bottom: 25, borderBottomColor: colors.peakBack }]}/>
    <View style={[styles.peak, { left: 65, bottom: 0, borderBottomColor: colors.peakMiddle }]}/>
    <View style={[styles.peak, { right: -100, bottom: -20, borderBottomColor: colors.peakFront }]}/>
    <View style={[styles.ridge, { left: -70, backgroundColor: colors.ridgeBack, transform: [{ rotate: '14deg' }] }]}/>
    <View style={[styles.ridge, { right: -80, bottom: -100, backgroundColor: colors.ridgeFront, transform: [{ rotate: '-14deg' }] }]}/>
    {[0, 1, 2, 3, 4].map(index => <View key={index} style={{ position: 'absolute', right: index * 25 - 5, bottom: -3, alignItems: 'center', transform: [{ scale: 0.7 + index * 0.12 }] }}>
      <View style={styles.treeTop}/><View style={[styles.treeTop, { marginTop: -19, borderLeftWidth: 18, borderRightWidth: 18, borderBottomWidth: 30 }]}/><View style={{ width: 4, height: 9, backgroundColor: colors.trees }}/>
    </View>)}
  </View>;
}

const createStyles = (colors: Palette) => StyleSheet.create({
  sky: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors.sky, overflow: 'hidden' },
  sun: { position: 'absolute', width: 65, height: 65, borderRadius: 40, right: 38, top: 20, backgroundColor: colors.sun },
  peak: { position: 'absolute', width: 0, height: 0, borderLeftWidth: 150, borderRightWidth: 150, borderBottomWidth: 180, borderLeftColor: 'transparent', borderRightColor: 'transparent' },
  ridge: { position: 'absolute', width: 380, height: 160, borderRadius: 100, bottom: -95 },
  treeTop: { width: 0, height: 0, borderLeftWidth: 13, borderRightWidth: 13, borderBottomWidth: 28, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: colors.trees },
});
