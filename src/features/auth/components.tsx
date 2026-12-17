import { Eye, EyeOff, type LucideIcon } from "lucide-react-native";
import { useState, type ReactNode, type Ref } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, TextInput, View, type TextInputInstance, type TextInputProps } from "react-native";
import { colors, Icon, Screen, Text } from "@/shared/ui";
import { strengthOf, type Level } from "./messages";

/** A screen of the sign-in stack: the large title on the canvas, an icon tile with a line of what this step does. */
export function AuthScreen({ title, subtitle, icon, children }: { title: string; subtitle?: ReactNode; icon: LucideIcon; children: ReactNode }) {
  return (
    <Screen largeTitle title={title} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      <View className="flex-row items-center gap-3">
        <View className="size-12 items-center justify-center rounded-xl bg-brand-subtle">
          <Icon icon={icon} size={24} color={colors.brand} />
        </View>
        {subtitle ? <Text className="flex-1 font-sans text-base text-fg-muted">{subtitle}</Text> : null}
      </View>
      {children}
    </Screen>
  );
}

type FieldProps = TextInputProps & { label: string; error?: string; ref?: Ref<TextInputInstance>; right?: ReactNode };

/** A labelled input, as the profile's TextField, with the return-key flow props passed through. */
export function AuthField({ label, error, right, ref, ...props }: FieldProps) {
  return (
    <View className="gap-1.5">
      <Text className="font-sans-semibold text-sm">{label}</Text>
      <View>
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          placeholderTextColor={colors.fgSubtle}
          className={`h-13 rounded-lg border bg-surface px-4 font-sans text-base text-fg ${right ? "pr-12" : ""}`}
          style={{ borderColor: error ? colors.bad : colors.lineStrong }}
          {...props}
        />
        {right ? <View className="absolute inset-y-0 right-1 justify-center">{right}</View> : null}
      </View>
      {error ? <Text accessibilityRole="alert" className="font-sans-semibold text-sm text-bad-strong">{error}</Text> : null}
    </View>
  );
}

export function EmailField({ label, ...props }: Omit<FieldProps, "label"> & { label?: string }) {
  const { t } = useTranslation("auth");
  return (
    <AuthField
      label={label ?? t("common.email")}
      placeholder={t("common.emailPlaceholder")}
      keyboardType="email-address"
      autoCapitalize="none"
      autoCorrect={false}
      autoComplete="email"
      textContentType="emailAddress"
      {...props}
    />
  );
}

/** A password input with a show/hide toggle. `fresh` marks a password being chosen, so password managers offer to save it. */
export function PasswordField({ fresh, label, ...props }: Omit<FieldProps, "label"> & { label?: string; fresh?: boolean }) {
  const { t } = useTranslation("auth");
  const [shown, setShown] = useState(false);
  return (
    <AuthField
      label={label ?? t("common.password")}
      secureTextEntry={!shown}
      autoCapitalize="none"
      autoCorrect={false}
      autoComplete={fresh ? "new-password" : "current-password"}
      textContentType={fresh ? "newPassword" : "password"}
      maxLength={128}
      right={
        <Pressable accessibilityRole="button" accessibilityLabel={shown ? t("common.hidePassword") : t("common.showPassword")} hitSlop={8} onPress={() => setShown((v) => !v)} className="size-10 items-center justify-center rounded-md active:bg-soft">
          <Icon icon={shown ? EyeOff : Eye} size={20} color={colors.fgMuted} />
        </Pressable>
      }
      {...props}
    />
  );
}

const BAR: Record<Level, string> = { 0: colors.line, 1: colors.bad, 2: colors.warn, 3: colors.ok, 4: colors.okStrong };
const WORD = ["", "weak", "fair", "good", "strong"] as const;

/** Four bars and a word while typing; the rule itself while the field is empty. */
export function PasswordStrength({ password }: { password: string }) {
  const { t } = useTranslation("auth");
  const level = strengthOf(password);
  if (!password) return <Text className="font-sans text-sm text-fg-muted">{t("strength.rule")}</Text>;
  return (
    <View accessibilityLabel={`${t("strength.label")}: ${t(`strength.${WORD[level]}`)}`} className="flex-row items-center gap-3">
      <View className="flex-1 flex-row gap-1">
        {[1, 2, 3, 4].map((n) => (
          <View key={n} className="h-1.5 flex-1 rounded-full" style={{ backgroundColor: n <= level ? BAR[level] : colors.line }} />
        ))}
      </View>
      <Text className="w-16 text-right font-sans-semibold text-xs text-fg-muted">{t(`strength.${WORD[level]}`)}</Text>
    </View>
  );
}

/** The six digits as one field, so iOS offers the code from Mail and Android from SMS or the clipboard. */
export function CodeField({ value, onChange, onComplete, error, disabled, label, autoFocus = true, ref }: { value: string; onChange: (value: string) => void; onComplete?: (value: string) => void; error?: boolean; disabled?: boolean; label: string; autoFocus?: boolean; ref?: Ref<TextInputInstance> }) {
  return (
    <TextInput
      ref={ref}
      accessibilityLabel={label}
      value={value}
      editable={!disabled}
      onChangeText={(text) => {
        const digits = text.replace(/\D/g, "").slice(0, 6);
        onChange(digits);
        if (digits.length === 6) onComplete?.(digits);
      }}
      keyboardType="number-pad"
      textContentType="oneTimeCode"
      autoComplete="one-time-code"
      maxLength={6}
      autoFocus={autoFocus}
      placeholder="······"
      placeholderTextColor={colors.lineStrong}
      className="h-16 rounded-lg border bg-surface text-center font-sans-extrabold text-3xl text-fg"
      style={{ borderColor: error ? colors.bad : colors.lineStrong, letterSpacing: 10 }}
    />
  );
}

/** A failure the field messages do not cover. */
export function FormError({ children }: { children: string }) {
  return (
    <View accessibilityRole="alert" className="rounded-lg bg-bad-subtle px-4 py-3">
      <Text className="font-sans-semibold text-sm text-bad-strong">{children}</Text>
    </View>
  );
}

/** The "or" rule between the form and the Google button. */
export function OrDivider() {
  const { t } = useTranslation("auth");
  return (
    <View className="flex-row items-center gap-3">
      <View className="h-px flex-1 bg-line" />
      <Text className="font-sans-semibold text-sm text-fg-subtle">{t("common.or")}</Text>
      <View className="h-px flex-1 bg-line" />
    </View>
  );
}
