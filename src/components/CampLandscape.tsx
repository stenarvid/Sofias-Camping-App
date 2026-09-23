import { themes, type ThemeId, type Palette } from '@/src/lib/theme';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '@/src/components/ThemeProvider';

// A local illustration stays crisp and works without loading a remote photo.
export function CampLandscape({ themeId }: { themeId?: ThemeId } = {}) {
  const current = useTheme();
  const theme = themeId ?? current.theme;
  const colors = themes[theme];
  const styles = createStyles(colors);

  return <View pointerEvents="none" accessible={false} style={styles.sky}>
    <View style={[styles.sun, theme === 'sunset' && { top: 45, width: 90, height: 90, borderRadius: 45 }]}/>
    <View style={[styles.peak, { left: -65, bottom: 25, borderBottomColor: colors.peakBack }]}/>
    <View style={[styles.peak, { left: 65, bottom: 0, borderBottomColor: colors.peakMiddle }]}/>
    <View style={[styles.peak, { right: -100, bottom: -20, borderBottomColor: colors.peakFront }]}/>
    <View style={[styles.ridge, { left: -70, backgroundColor: colors.ridgeBack, transform: [{ rotate: '14deg' }] }]}/>
    <View style={[styles.ridge, { right: -80, bottom: -100, backgroundColor: colors.ridgeFront, transform: [{ rotate: '-14deg' }] }]}/>
    {(theme === 'summer' ? [0, 1, 2, 3, 4, 5, 6] : theme === 'ocean' ? [0, 2, 4] : [0, 1, 2, 3, 4]).map(index => <View key={index} style={{ position: 'absolute', right: index * 25 - 5, bottom: -3, alignItems: 'center', transform: [{ scale: 0.7 + index * 0.12 }] }}>
      <View style={[styles.treeTop, theme === 'winter' && { borderBottomColor: colors.white }, (theme === 'spring' || theme === 'autumn' || theme === 'lavender') && { width: 28, height: 28, borderLeftWidth: 0, borderRightWidth: 0, borderBottomWidth: 0, borderRadius: 14, backgroundColor: colors.peakFront }]}/><View style={[styles.treeTop, { marginTop: -19, borderLeftWidth: 18, borderRightWidth: 18, borderBottomWidth: 30 }]}/><View style={{ width: 4, height: 9, backgroundColor: colors.trees }}/>
    </View>)}
    {theme === 'ocean' ? <View style={{position:'absolute',left:0,bottom:0,width:'65%',height:22,backgroundColor:colors.peakBack,borderTopRightRadius:70}}/> : null}
    {theme === 'winter' ? Array.from({length:18},(_,i)=><View key={i} style={{position:'absolute',left:(i*47)%330,top:12+(i*31)%130,width:3,height:3,borderRadius:2,backgroundColor:colors.white}}/>) : null}
    {theme === 'spring' || theme === 'lavender' ? [0,1,2,3,4,5].map(i=><View key={i} style={{position:'absolute',left:24+i*24,bottom:5+(i%3)*7,width:5,height:5,borderRadius:3,backgroundColor:colors.sun}}/>) : null}
  </View>;
}

const createStyles = (colors: Palette) => StyleSheet.create({
  sky: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors.sky, overflow: 'hidden' },
  sun: { position: 'absolute', width: 65, height: 65, borderRadius: 40, right: 38, top: 20, backgroundColor: colors.sun },
  peak: { position: 'absolute', width: 0, height: 0, borderLeftWidth: 150, borderRightWidth: 150, borderBottomWidth: 180, borderLeftColor: 'transparent', borderRightColor: 'transparent' },
  ridge: { position: 'absolute', width: 380, height: 160, borderRadius: 100, bottom: -95 },
  treeTop: { width: 0, height: 0, borderLeftWidth: 13, borderRightWidth: 13, borderBottomWidth: 28, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: colors.trees },
});
