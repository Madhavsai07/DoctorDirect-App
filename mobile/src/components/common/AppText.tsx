import React from 'react';
import {
  StyleProp,
  StyleSheet,
  Text as RNText,
  TextInput as RNTextInput,
  TextInputProps,
  TextProps,
  TextStyle,
} from 'react-native';

/**
 * Bundled Inter font families, keyed by font weight.
 *
 * Many Android phones let users pick a system-wide font theme (handwriting,
 * comic, etc.). Apps that rely on the system font inherit it, which breaks the
 * layout. Using a bundled font for every Text/TextInput keeps the UI consistent.
 */
export const fontFamilies = {
  '100': 'Inter_400Regular',
  '200': 'Inter_400Regular',
  '300': 'Inter_400Regular',
  '400': 'Inter_400Regular',
  '500': 'Inter_500Medium',
  '600': 'Inter_600SemiBold',
  '700': 'Inter_700Bold',
  '800': 'Inter_800ExtraBold',
  '900': 'Inter_800ExtraBold',
} as const;

function familyForWeight(weight: TextStyle['fontWeight']): string {
  if (weight === 'bold') return fontFamilies['700'];
  if (weight === undefined || weight === 'normal') return fontFamilies['400'];
  const key = String(weight) as keyof typeof fontFamilies;
  return fontFamilies[key] ?? fontFamilies['400'];
}

function withAppFont(style: StyleProp<TextStyle>): StyleProp<TextStyle> {
  const flat = StyleSheet.flatten(style) ?? {};
  // Respect explicit families such as 'monospace'.
  if (flat.fontFamily) return style;
  // Each Inter weight is a separate family; Android must not synthesize a weight on top of it.
  return [style, { fontFamily: familyForWeight(flat.fontWeight), fontWeight: 'normal' }];
}

export const Text = React.forwardRef<React.ComponentRef<typeof RNText>, TextProps>(
  function AppText({ style, ...props }, ref) {
    return <RNText ref={ref} {...props} style={withAppFont(style)} />;
  }
);

export const TextInput = React.forwardRef<React.ComponentRef<typeof RNTextInput>, TextInputProps>(
  function AppTextInput({ style, ...props }, ref) {
    return <RNTextInput ref={ref} {...props} style={withAppFont(style)} />;
  }
);
