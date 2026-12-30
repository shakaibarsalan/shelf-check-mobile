import { type Href, router } from "expo-router";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import type { ReactNode } from "react";
import {
  Pressable,
  type PressableProps,
  type StyleProp,
  StyleSheet,
  Text,
  type TextProps,
  type TextStyle,
  View,
  type ViewStyle,
} from "react-native";
import type { Status } from "../data/home";
import { color, font, look } from "./theme";

export function Title({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.title, style]}>{children}</Text>;
}

export function Body({ children, ...rest }: TextProps) {
  return (
    <Text {...rest} style={[styles.body, rest.style]}>
      {children}
    </Text>
  );
}

export function Small({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.small, style]}>{children}</Text>;
}

export type IconName = SymbolViewProps["name"];

export function Icon({ name, tint = color.ink, size = 20 }: { name: IconName; tint?: string; size?: number }) {
  return <SymbolView name={name} tintColor={tint} size={size} accessible={false} />;
}

interface ButtonProps extends Omit<PressableProps, "style" | "children"> {
  label: string;
  icon?: IconName;
  kind?: "main" | "quiet" | "danger";
  style?: StyleProp<ViewStyle>;
}

export function Button({ label, icon, kind = "main", style, disabled, ...rest }: ButtonProps) {
  const ink = kind === "main" ? "#fff" : kind === "danger" ? color.stop : color.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        kind === "main" ? styles.main : styles.quiet,
        pressed && styles.pressed,
        disabled && styles.off,
        style,
      ]}
      {...rest}
    >
      {icon && <Icon name={icon} tint={ink} size={19} />}
      <Text style={[styles.buttonText, { color: ink }]}>{label}</Text>
    </Pressable>
  );
}

interface GoProps {
  to: Href;
  /** What a screen reader reads, when the texts inside are not enough or too many. */
  says?: string;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

/** A row or a card that leads to another screen. */
export function Go({ to, says, style, children }: GoProps) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={says}
      onPress={() => router.push(to)}
      style={({ pressed }) => [style, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

/** The punched hole of a price tag. Its color and its sign say how the thing stands. */
export function Hole({ status, size = 34 }: { status: Status; size?: number }) {
  const { mark, glyph } = look[status];
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: mark,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text
        allowFontScaling={false}
        style={{ fontFamily: font.bold, fontSize: size * 0.56, color: status === "look" ? color.ink : "#fff" }}
      >
        {glyph}
      </Text>
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  title: { fontFamily: font.bold, fontSize: 22, lineHeight: 27, color: color.ink },
  body: { fontSize: 16, lineHeight: 23, color: color.ink },
  small: { fontSize: 14, lineHeight: 19, color: color.soft },
  button: {
    minHeight: 50,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  main: { backgroundColor: color.blue },
  quiet: { backgroundColor: color.card, borderWidth: 1, borderColor: color.line },
  pressed: { opacity: 0.7 },
  off: { opacity: 0.4 },
  buttonText: { fontFamily: font.semi, fontSize: 16 },
  card: { backgroundColor: color.card, borderRadius: 18, padding: 16 },
});
