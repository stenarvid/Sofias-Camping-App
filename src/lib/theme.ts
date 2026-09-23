export type Season = 'winter' | 'spring' | 'summer' | 'autumn';

// Northern Hemisphere seasons, using the device's local calendar.
export function seasonForDate(date = new Date()): Season {
  const month = date.getMonth();
  if (month === 11 || month < 2) return 'winter';
  if (month < 5) return 'spring';
  if (month < 8) return 'summer';
  return 'autumn';
}

const shared = {
  warning: '#A76500', warningSoft: '#FFF0CF', danger: '#9B2C2C',
  success: '#2F6F4E', white: '#FFFFFF',
};

export const seasonalPalettes = {
  winter: {
    ...shared, bg: '#F5F8FB', card: '#FFFFFF', text: '#293B4C', muted: '#637584',
    border: '#DBE4EB', primary: '#496A85', primarySoft: '#E3EDF5',
    yellow: '#EDF3F8', yellowBorder: '#D4E1EC', yellowInk: '#4D6B82',
    sky: '#E4EEF7', sun: '#FFFFFF', peakBack: '#CFDCE8', peakMiddle: '#AFC4D7',
    peakFront: '#8EA9C0', ridgeBack: '#6E8BA4', ridgeFront: '#455F78', trees: '#344C63',
  },
  spring: {
    ...shared, bg: '#FFF3F7', card: '#FFFAFC', text: '#513344', muted: '#846575',
    border: '#F1D6E2', primary: '#A14E73', primarySoft: '#FBDCE9',
    yellow: '#FFE8F1', yellowBorder: '#F4CDDF', yellowInk: '#914765',
    sky: '#FCE4EF', sun: '#FFF8FC', peakBack: '#F3D2E2', peakMiddle: '#EBC0D5',
    peakFront: '#DDA8C3', ridgeBack: '#C989AB', ridgeFront: '#885774', trees: '#79506A',
  },
  summer: {
    ...shared, bg: '#F4F8F1', card: '#FCFEFA', text: '#293C2F', muted: '#647463',
    border: '#DAE5D5', primary: '#426D4D', primarySoft: '#E0ECD9',
    yellow: '#EBF1DD', yellowBorder: '#D3DFBB', yellowInk: '#596D39',
    sky: '#DFECDC', sun: '#FFF3CC', peakBack: '#AFC5A1', peakMiddle: '#8EA982',
    peakFront: '#76946D', ridgeBack: '#567853', ridgeFront: '#37583D', trees: '#294731',
  },
  autumn: {
    ...shared, bg: '#FCF6EF', card: '#FFFCF7', text: '#49372C', muted: '#7D6B5C',
    border: '#EADDCF', primary: '#95603C', primarySoft: '#F1E0CB',
    yellow: '#F7EACF', yellowBorder: '#E6D1AA', yellowInk: '#805C30',
    sky: '#F0DFC8', sun: '#FFF2D6', peakBack: '#D3B28F', peakMiddle: '#BF9873',
    peakFront: '#AD7F58', ridgeBack: '#916845', ridgeFront: '#674B36', trees: '#503C2D',
  },
};

export const themes = {
  ...seasonalPalettes,
  lavender: { ...seasonalPalettes.spring, bg: '#F7F4FC', card: '#FDFBFF', text: '#39304B', muted: '#766B88', border: '#E4DCEC', primary: '#765698', primarySoft: '#EADFF5', yellow: '#EEE7F8', yellowBorder: '#DBCCE9', yellowInk: '#6E528A', sky: '#E4D8F3', sun: '#FFF4E8', peakBack: '#C5AFDC', peakMiddle: '#AF91CB', peakFront: '#9577B3', ridgeBack: '#7B6397', ridgeFront: '#58456F', trees: '#46345B' },
  ocean: { ...seasonalPalettes.summer, bg: '#F0F8F8', card: '#FAFEFE', text: '#294347', muted: '#5B787D', border: '#D5E6E7', primary: '#34757E', primarySoft: '#D8EEEF', yellow: '#E5F2EF', yellowBorder: '#C6DFDC', yellowInk: '#3E7070', sky: '#D2ECEF', sun: '#FFF3CF', peakBack: '#ADD4D7', peakMiddle: '#88BABF', peakFront: '#6B9FA8', ridgeBack: '#53858F', ridgeFront: '#365F6C', trees: '#274C58' },
  sunset: { ...seasonalPalettes.autumn, bg: '#FFF5F0', card: '#FFFCFA', text: '#50362F', muted: '#886C63', border: '#EEDACF', primary: '#A45849', primarySoft: '#F6DFD5', yellow: '#FBE8D6', yellowBorder: '#EDCFB6', yellowInk: '#885A3C', sky: '#F6D2C2', sun: '#FFF0B8', peakBack: '#D9AA9C', peakMiddle: '#C88E85', peakFront: '#AD7276', ridgeBack: '#8B5D6B', ridgeFront: '#644557', trees: '#503747' },
};
export type ThemeId = keyof typeof themes;
export type Palette = typeof seasonalPalettes.spring;
export const themeNames: Record<ThemeId, string> = { winter: 'Snowfall', spring: 'Sakura Blossom', summer: 'Forest', autumn: 'Autumn', lavender: 'Lavender', ocean: 'Ocean', sunset: 'Sunset' };
export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(themes, value);
}

