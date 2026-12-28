import { Pressable, StyleProp, StyleSheet, Text, ViewStyle } from 'react-native';
import { C } from '../theme';
import { Icon, IconName } from './Icon';

type Props = {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary';
  icon?: IconName;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ label, onPress, kind = 'primary', icon, disabled, style }: Props) {
  const color = kind === 'primary' ? C.white : C.blue;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.base,
        kind === 'primary' ? styles.primary : styles.secondary,
        pressed && (kind === 'primary' ? styles.primaryDown : styles.secondaryDown),
        disabled && { opacity: 0.5 },
        style,
      ]}
    >
      {icon && <Icon name={icon} size={19} color={color} />}
      <Text style={[styles.text, { color }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 50,
    borderRadius: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // A darker lower edge, which closes when you press it.
  primary: { backgroundColor: C.blue, borderBottomWidth: 3, borderBottomColor: C.blueDark },
  primaryDown: { backgroundColor: C.blueDark, borderBottomColor: C.blueDark },
  secondary: { backgroundColor: C.blueSoft },
  secondaryDown: { backgroundColor: '#D3E4F2' },
  text: { fontSize: 16, fontWeight: '600' },
});
