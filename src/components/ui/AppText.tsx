import { Text, type TextProps } from 'react-native';

import { typography, useColors, type Colors } from '@/theme';

import { useInk, type Ink } from './InkContext';

type Variant = keyof typeof typography;
/** 'ink' / 'inkMuted': renkli zeminin (kulüp kapağı gibi) kendi koyu yazı tonu; zemin yoksa normal yazı rengi */
type Tone = 'default' | 'muted' | 'subtle' | 'accent' | 'danger' | 'success' | 'ink' | 'inkMuted';

const toneColors = (colors: Colors, ink: Ink | null): Record<Tone, string> => ({
  default: colors.text,
  muted: colors.textMuted,
  subtle: colors.textSubtle,
  accent: colors.accentText,
  danger: colors.danger,
  success: colors.success,
  ink: ink?.ink ?? colors.text,
  inkMuted: ink?.inkMuted ?? colors.textMuted,
});

export type AppTextProps = TextProps & {
  variant?: Variant;
  tone?: Tone;
  align?: 'left' | 'center' | 'right';
};

export function AppText({ variant = 'body', tone = 'default', align, style, ...rest }: AppTextProps) {
  const toneColor = toneColors(useColors(), useInk());
  return (
    <Text
      style={[typography[variant], { color: toneColor[tone] }, align ? { textAlign: align } : null, style]}
      {...rest}
    />
  );
}
