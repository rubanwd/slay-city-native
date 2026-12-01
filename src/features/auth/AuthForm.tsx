import { useMutation } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { StyleSheet, View, type TextInput } from "react-native";

import type { GameMessages } from "@slay/core";
import { signIn, signUp, type AuthResult, type SignupRole } from "@slay/data";
import { alpha, colors, radii, withAlpha } from "@slay/tokens";

import { SlayButton, SlayInput, SlayPressable, SlayText } from "~/components/ui";
import { getAuthRedirectUrl } from "~/lib/authRedirect";
import { supabase } from "~/lib/supabase";
import { useGameMessages } from "~/lib/locale";

import { AuthStatus, AuthTitle } from "./AuthScreen";
import { SocialSignIn } from "./SocialSignIn";
import { currentPasswordFieldProps, emailFieldProps, newPasswordFieldProps } from "./fieldProps";
import { TextLink } from "./TextLink";

/** Which of the two forms this is — the only thing that differs. */
export type AuthMode = "login" | "register";

export interface AuthFormProps {
  mode: AuthMode;
  /**
   * Called once a session exists. Where to go next is the route guard's
   * call (`next`, or the role's home), so routes normally leave this out.
   */
  onSignedIn?: () => void;
  /** Pre-filled status message, e.g. after a password reset. */
  initialMessage?: string;
  /** Pre-filled error, e.g. after an expired reset link. */
  initialError?: string;
}

/** Where each mode's "switch to the other form" link goes. */
const SWITCH_HREF = { login: "/auth/register", register: "/auth/login" } as const;

/** The words of each mode, in the reader's language. */
function copyFor(mode: AuthMode, t: GameMessages["auth"]) {
  return mode === "login"
    ? {
        title: t.titleLogIn,
        submit: t.logInCta,
        switchText: t.newHere,
        switchHref: SWITCH_HREF.login,
        switchCta: t.createAccount,
      }
    : {
        title: t.titleSignUp,
        submit: t.createAccountCta,
        switchText: t.haveAccount,
        switchHref: SWITCH_HREF.register,
        switchCta: t.logInLink,
      };
}

/**
 * Port of upstream's `src/features/auth/AuthForm.tsx` — the login and
 * register forms, one component, same copy. The checks and the Supabase calls
 * live in `@slay/data` (`signIn`, `signUp`); this only collects the fields.
 *
 * Under the submit button, `SocialSignIn` adds Google — and Sign in with Apple
 * on iOS (WP-2.5).
 */
export function AuthForm({ mode, onSignedIn, initialMessage, initialError }: AuthFormProps) {
  const isRegister = mode === "register";
  const t = useGameMessages().auth;
  const copy = copyFor(mode, t);
  const roleOptions: { value: SignupRole; label: string }[] = [
    { value: "student", label: t.roleStudent },
    { value: "parent", label: t.roleParent },
  ];

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState<SignupRole>("student");
  const [studentEmail, setStudentEmail] = useState("");

  const passwordRef = useRef<TextInput>(null);
  const confirmRef = useRef<TextInput>(null);
  const studentEmailRef = useRef<TextInput>(null);

  const submit = useMutation({
    mutationFn: (): Promise<AuthResult> =>
      isRegister
        ? signUp(supabase, { email, password, confirmPassword, role, studentEmail }, getAuthRedirectUrl())
        : signIn(supabase, { email, password }),
    onSuccess: (result) => {
      if (result.status === "signed-in") onSignedIn?.();
    },
  });

  const result = submit.data;
  const error =
    result?.status === "error" ? result.error : (submit.error?.message ?? (submit.isIdle ? initialError : undefined));
  const message = result?.status === "message" ? result.message : submit.isIdle ? initialMessage : undefined;

  const onSubmit = () => {
    if (!submit.isPending) submit.mutate();
  };

  const lastField = isRegister ? (role === "parent" ? "studentEmail" : "confirm") : "password";

  return (
    <View style={styles.form}>
      <AuthTitle lead={copy.title.lead} accent={copy.title.accent} />

      <View style={styles.fields}>
        <SlayInput
          label={t.email}
          value={email}
          onChangeText={setEmail}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordRef.current?.focus()}
          {...emailFieldProps}
        />

        <View>
          {!isRegister ? (
            <View style={styles.passwordLink}>
              <TextLink href="/auth/forgot-password">{t.forgotPassword}</TextLink>
            </View>
          ) : null}
          <SlayInput
            ref={passwordRef}
            label={t.password}
            value={password}
            onChangeText={setPassword}
            returnKeyType={lastField === "password" ? "go" : "next"}
            submitBehavior={lastField === "password" ? "blurAndSubmit" : "submit"}
            onSubmitEditing={lastField === "password" ? onSubmit : () => confirmRef.current?.focus()}
            {...(isRegister ? newPasswordFieldProps : currentPasswordFieldProps)}
          />
        </View>

        {isRegister ? (
          <SlayInput
            ref={confirmRef}
            label={t.confirmPassword}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            returnKeyType={lastField === "confirm" ? "go" : "next"}
            submitBehavior={lastField === "confirm" ? "blurAndSubmit" : "submit"}
            onSubmitEditing={lastField === "confirm" ? onSubmit : () => studentEmailRef.current?.focus()}
            {...newPasswordFieldProps}
          />
        ) : null}

        {isRegister ? <RolePicker value={role} options={roleOptions} onChange={setRole} /> : null}

        {isRegister && role === "parent" ? (
          <SlayInput
            ref={studentEmailRef}
            label={t.studentEmail}
            value={studentEmail}
            onChangeText={setStudentEmail}
            hint={t.studentEmailHint}
            returnKeyType="go"
            submitBehavior="blurAndSubmit"
            onSubmitEditing={onSubmit}
            {...emailFieldProps}
            autoComplete="off"
            textContentType="none"
            placeholder={t.studentEmailPlaceholder}
          />
        ) : null}
      </View>

      <AuthStatus error={error} message={message} />

      <SlayButton variant="pink" size="lg" loading={submit.isPending} onPress={onSubmit}>
        {copy.submit}
      </SlayButton>

      <SocialSignIn mode={mode} />

      <View style={styles.switchRow}>
        <SlayText variant="small" color={alpha.white50}>
          {copy.switchText}
        </SlayText>
        <TextLink href={copy.switchHref}>{copy.switchCta}</TextLink>
      </View>
    </View>
  );
}

function RolePicker({
  value,
  options,
  onChange,
}: {
  value: SignupRole;
  options: { value: SignupRole; label: string }[];
  onChange: (role: SignupRole) => void;
}) {
  const t = useGameMessages().auth;
  return (
    <View>
      <SlayText variant="label" color={alpha.white50} style={styles.legend}>
        {t.iAm}
      </SlayText>
      <View accessibilityRole="radiogroup" style={styles.roleRow}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <SlayPressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => onChange(option.value)}
              style={[styles.roleOption, selected && styles.roleOptionSelected]}
            >
              <SlayText variant="small" weight="600" color={selected ? colors.white : alpha.white60} style={styles.roleLabel}>
                {option.label}
              </SlayText>
            </SlayPressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    width: "100%",
    gap: 20,
  },
  fields: {
    gap: 12,
  },
  passwordLink: {
    position: "absolute",
    top: 0,
    right: 0,
    zIndex: 1,
  },
  legend: {
    marginBottom: 6,
  },
  roleRow: {
    flexDirection: "row",
    gap: 8,
  },
  roleOption: {
    flex: 1,
    minHeight: 47,
    justifyContent: "center",
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: alpha.white20,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  roleOptionSelected: {
    borderColor: colors.neonPink,
    backgroundColor: withAlpha(colors.neonPink, 0.1),
  },
  roleLabel: {
    textAlign: "center",
  },
  switchRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignItems: "center",
    gap: 4,
  },
});
