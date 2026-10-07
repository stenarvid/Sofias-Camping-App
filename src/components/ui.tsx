import { playFeedback } from "@/src/lib/feedback";
import type { Palette } from "@/src/lib/theme";
import { PropsWithChildren, type Ref } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTheme } from "@/src/components/ThemeProvider";

export function Screen({
  children,
  scroll = true,
  scrollRef,
}: PropsWithChildren<{ scroll?: boolean; scrollRef?: Ref<ScrollView> }>) {
  const { colors } = useTheme();
  const styles = getStyles(colors);

  if (!scroll) return <View style={styles.screen}>{children}</View>;
  return (
    <ScrollView
      ref={scrollRef}
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

export function Title({
  children,
  subtitle,
}: PropsWithChildren<{ subtitle?: string }>) {
  const { colors } = useTheme();
  const styles = getStyles(colors);

  return (
    <View style={{ marginBottom: 4 }}>
      <Text style={styles.title}>{children}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

export function Card({
  children,
  style,
}: PropsWithChildren<{ style?: ViewStyle | ViewStyle[] }>) {
  const { colors } = useTheme();
  const styles = getStyles(colors);

  return <View style={[styles.card, style]}>{children}</View>;
}

export function Field(props: TextInputProps & { label: string }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);

  const { label, multiline, ...rest } = props;
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        {...rest}
        multiline={multiline}
        placeholderTextColor={colors.muted}
        style={[
          styles.input,
          multiline && { minHeight: 88, textAlignVertical: "top" },
        ]}
      />
    </View>
  );
}

export function Button({
  title,
  onPress,
  icon,
  variant = "secondary",
  disabled = false,
}: {
  title: string;
  onPress: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
  variant?: "primary" | "secondary" | "danger";
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  const styles = getStyles(colors);

  const variantStyle =
    variant === "primary"
      ? styles.buttonPrimary
      : variant === "danger"
        ? styles.buttonDanger
        : styles.buttonSecondary;
  const textStyle =
    variant === "secondary"
      ? styles.buttonTextSecondary
      : styles.buttonTextPrimary;
  return (
    <Pressable
      disabled={disabled}
      onPress={() => {
        playFeedback();
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        variantStyle,
        (pressed || disabled) && { opacity: 0.65 },
      ]}
    >
      {icon ? (
        <Ionicons
          name={icon}
          size={19}
          color={variant === "secondary" ? colors.text : colors.white}
        />
      ) : null}
      <Text style={textStyle}>{title}</Text>
    </Pressable>
  );
}

export function IconBadge({
  icon,
  warning = false,
}: {
  icon: string;
  warning?: boolean;
}) {
  const { colors } = useTheme();
  const styles = getStyles(colors);

  return (
    <View
      style={[
        styles.iconBadge,
        warning && { backgroundColor: colors.warningSoft },
      ]}
    >
      <Ionicons
        name={icon as any}
        size={22}
        color={warning ? colors.warning : colors.muted}
      />
    </View>
  );
}

export function Empty({
  icon,
  title,
  body,
  action,
  onAction,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  action?: string;
  onAction?: () => void;
}) {
  const { colors } = useTheme();
  const styles = getStyles(colors);

  return (
    <Card style={{ alignItems: "center", paddingVertical: 30 }}>
      <Ionicons name={icon} size={42} color={colors.muted} />
      <Text style={[styles.cardTitle, { marginTop: 10 }]}>{title}</Text>
      <Text style={[styles.muted, { textAlign: "center", marginVertical: 8 }]}>
        {body}
      </Text>
      {action && onAction ? (
        <Button
          title={action}
          variant="secondary"
          onPress={onAction}
          icon="add"
        />
      ) : null}
    </Card>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    content: { padding: 18, paddingBottom: 32, gap: 12 },
    title: {
      color: colors.text,
      fontSize: 25,
      fontWeight: "700",
      letterSpacing: -0.6,
    },
    subtitle: {
      color: colors.muted,
      marginTop: 4,
      fontSize: 13,
      lineHeight: 19,
    },
    card: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      padding: 14,
    },
    cardTitle: { color: colors.text, fontSize: 15, fontWeight: "700" },
    muted: { color: colors.muted, fontSize: 13, lineHeight: 19 },
    label: { color: colors.text, fontSize: 13, fontWeight: "600" },
    input: {
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.white,
      borderRadius: 9,
      paddingHorizontal: 12,
      paddingVertical: 10,
      color: colors.text,
      fontSize: 14,
    },
    button: {
      minHeight: 46,
      paddingHorizontal: 16,
      borderRadius: 9,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    buttonPrimary: { backgroundColor: colors.primary },
    buttonSecondary: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
    },
    buttonDanger: { backgroundColor: colors.danger },
    buttonTextPrimary: { color: colors.white, fontWeight: "700" },
    buttonTextSecondary: { color: colors.text, fontWeight: "800" },
    iconBadge: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: colors.bg,
      alignItems: "center",
      justifyContent: "center",
    },
    row: { flexDirection: "row", alignItems: "center", gap: 12 },
    separator: { height: 1, backgroundColor: colors.border },
  });

export function useUI() {
  const { colors } = useTheme();
  return getStyles(colors);
}

// Palettes are stable objects; share one stylesheet per palette across all controls.
const styleCache = new WeakMap<Palette, ReturnType<typeof createStyles>>();
function getStyles(colors: Palette) {
  let styles = styleCache.get(colors);
  if (!styles) {
    styles = createStyles(colors);
    styleCache.set(colors, styles);
  }
  return styles;
}
