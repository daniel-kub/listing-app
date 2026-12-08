import {
  Button,
  Column,
  Text as ComposeText,
  Host,
  OutlinedTextField,
} from '@expo/ui/jetpack-compose';

import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';

import axios, { isAxiosError } from 'axios';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';

import {
  Controller,
  useForm,
  type SubmitHandler,
} from 'react-hook-form';

import {
  KeyboardAvoidingView,
  ScrollView,
  View
} from 'react-native';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import ReactNativeTurnstile, {
  resetTurnstile,
} from 'react-native-turnstile';

import {
  layout,
  spacing,
  typography,
  useAppTheme,
} from '../../theme';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

const SITE_KEY = '0x4AAAAAAGhj2KcTU7l3KMgD';

type RegisterValues = {
  login: string;
  password: string;
  confirmPassword: string;
};

export default function RegisterScreen() {
  const { scheme, colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  // Server
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  // Turnstile
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaLoaded, setCaptchaLoaded] = useState(false);
  const [captchaError, setCaptchaError] = useState<string | null>(null);

  const turnstileResetRef = useRef<() => void>(() => {});
  const [captchaStatus, setCaptchaStatus] = useState<string>('LOADING');

  // Form
  const hadFocus = useRef<Record<keyof RegisterValues, boolean>>({
    login: false,
    password: false,
    confirmPassword: false,
  });

  const {
    control,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    defaultValues: {
      login: '',
      password: '',
      confirmPassword: '',
    },
    mode: 'onTouched',
  });

  // Input focus
  const handleFocus =
    (name: keyof RegisterValues, onBlur: () => void) =>
    (focused: boolean) => {
      if (focused) {
        hadFocus.current[name] = true;
      } else if (hadFocus.current[name]) {
        onBlur();
      }
    };

  // Reset CAPTCHA
  const resetCaptcha = () => {
    setCaptchaToken(null);
    setCaptchaError(null);
    setCaptchaLoaded(false);

    resetTurnstile(turnstileResetRef);
  };

  // Register
  const onSubmit: SubmitHandler<RegisterValues> = async ({
    login,
    password,
  }) => {
    setServerError(null);

    if (!API_URL) {
      setServerError('Brak adresu API (EXPO_PUBLIC_API_URL).');
      return;
    }

    if (!captchaToken) {
      setServerError('Ukończ weryfikację CAPTCHA.');
      return;
    }

    try {
      await axios.post(
        `${API_URL.replace(/\/+$/, '')}/api/auth/register`,
        {
          login: login.trim(),
          password,
          captcha_token: captchaToken,
        }
      );

      setSubmitted(true);

      router.push({
        pathname: '/register/otp',
        params: {
          login: login.trim(),
        },
      });
    } catch (error) {
      if (isAxiosError<{ message?: string; detail?: string }>(error)) {
        if (!error.response) {
          setServerError(
            'Brak połączenia z serwerem. Spróbuj ponownie.'
          );

          resetCaptcha();
          return;
        }

        // HTTP 401 - obsługa ponownego OTP
        if (error.response.status === 401) {
          await axios
            .get(
              `${API_URL.replace(/\/+$/, '')}/api/auth/register/new-otp`,
              {
                params: {
                  email: login.trim(),
                },
              }
            )
            .catch(() => null);

          router.push({
            pathname: '/register/otp',
            params: {
              login: login.trim(),
            },
          });

          return;
        }

        const detail = error.response.data?.detail;

        setServerError(
          error.response.data?.message ??
            (typeof detail === 'string'
              ? detail
              : `Błąd rejestracji (HTTP ${error.response.status}).`)
        );

        resetCaptcha();
        return;
      }

      setServerError('Nieoczekiwany błąd. Spróbuj ponownie.');
      resetCaptcha();
    }
  };

  return (
    <View
      style={[
        layout.screen,
        {
          backgroundColor: colors.background,
          paddingBottom: insets.bottom,
        },
      ]}
    >
      <KeyboardAvoidingView style={layout.screen} behavior="height">
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            layout.screenContent,
            { paddingTop: spacing.large },
          ]}
        >
          {submitted ? (
            <Host
              colorScheme={scheme}
              matchContents={{ vertical: true }}
              style={layout.fullWidth}
            >
              <ComposeText
                color={colors.onBackground}
                style={typography.body}
              >
                Dane rejestracji zostały wysłane.
              </ComposeText>
            </Host>
          ) : (
            <>
              {/* FORMULARZ JETPACK COMPOSE */}
              <Host
                colorScheme={scheme}
                matchContents={{ vertical: true }}
                style={layout.fullWidth}
              >
                <Column
                  verticalArrangement={{
                    spacedBy: spacing.medium,
                  }}
                  modifiers={[fillMaxWidth()]}
                >
                  <ComposeText
                    color={colors.onSurfaceVariant}
                    style={typography.body}
                  >
                    Wpisz dane nowego konta.
                  </ComposeText>

                  {/* LOGIN */}
                  <Controller
                    control={control}
                    name="login"
                    rules={{
                      required: 'Podaj login',
                      validate: (value) =>
                        value.trim().length >= 3 || 'Minimum 3 znaki',
                    }}
                    render={({ field }) => (
                      <OutlinedTextField
                        singleLine
                        value={field.value as any}
                        isError={!!errors.login}
                        modifiers={[fillMaxWidth()]}
                        keyboardOptions={{
                          keyboardType: 'email',
                          capitalization: 'none',
                          autoCorrectEnabled: false,
                          imeAction: 'next',
                        }}
                        onValueChange={field.onChange}
                        onFocusChanged={handleFocus('login', field.onBlur)}
                      >
                        <OutlinedTextField.Label>
                          <ComposeText>Login</ComposeText>
                        </OutlinedTextField.Label>

                        {errors.login && (
                          <OutlinedTextField.SupportingText>
                            <ComposeText color={colors.error}>
                              {errors.login.message}
                            </ComposeText>
                          </OutlinedTextField.SupportingText>
                        )}
                      </OutlinedTextField>
                    )}
                  />

                  {/* PASSWORD */}
                  <Controller
                    control={control}
                    name="password"
                    rules={{
                      required: 'Podaj hasło',
                      minLength: {
                        value: 8,
                        message: 'Minimum 8 znaków',
                      },
                    }}
                    render={({ field }) => (
                      <OutlinedTextField
                        singleLine
                        value={field.value as any}
                        isError={!!errors.password}
                        modifiers={[fillMaxWidth()]}
                        visualTransformation="password"
                        keyboardOptions={{
                          keyboardType: 'password',
                          capitalization: 'none',
                          autoCorrectEnabled: false,
                          imeAction: 'next',
                        }}
                        onValueChange={field.onChange}
                        onFocusChanged={handleFocus(
                          'password',
                          field.onBlur
                        )}
                      >
                        <OutlinedTextField.Label>
                          <ComposeText>Hasło</ComposeText>
                        </OutlinedTextField.Label>

                        {errors.password && (
                          <OutlinedTextField.SupportingText>
                            <ComposeText color={colors.error}>
                              {errors.password.message}
                            </ComposeText>
                          </OutlinedTextField.SupportingText>
                        )}
                      </OutlinedTextField>
                    )}
                  />

                  {/* CONFIRM PASSWORD */}
                  <Controller
                    control={control}
                    name="confirmPassword"
                    rules={{
                      required: 'Potwierdź hasło',
                      validate: (value) =>
                        value === getValues('password') ||
                        'Hasła nie są takie same',
                    }}
                    render={({ field }) => (
                      <OutlinedTextField
                        singleLine
                        value={field.value as any}
                        isError={!!errors.confirmPassword}
                        modifiers={[fillMaxWidth()]}
                        visualTransformation="password"
                        keyboardOptions={{
                          keyboardType: 'password',
                          capitalization: 'none',
                          autoCorrectEnabled: false,
                          imeAction: 'done',
                        }}
                        keyboardActions={{
                          onDone: () => handleSubmit(onSubmit)(),
                        }}
                        onValueChange={field.onChange}
                        onFocusChanged={handleFocus(
                          'confirmPassword',
                          field.onBlur
                        )}
                      >
                        <OutlinedTextField.Label>
                          <ComposeText>Powtórz hasło</ComposeText>
                        </OutlinedTextField.Label>

                        {errors.confirmPassword && (
                          <OutlinedTextField.SupportingText>
                            <ComposeText color={colors.error}>
                              {errors.confirmPassword.message}
                            </ComposeText>
                          </OutlinedTextField.SupportingText>
                        )}
                      </OutlinedTextField>
                    )}
                  />

                  {/* SERVER ERROR */}
                  {serverError && (
                    <ComposeText color={colors.error}>
                      {serverError}
                    </ComposeText>
                  )}
                </Column>
              </Host>

              {/* CLOUDFLARE TURNSTILE - REACT NATIVE */}
              <View
                style={{
                  width: '100%',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginTop: spacing.medium,
                  marginBottom: spacing.medium,
                }}
              >
                <ReactNativeTurnstile
                  sitekey={SITE_KEY}
                  theme={scheme === 'dark' ? 'dark' : 'light'}
                  onLoad={(widgetId) => {
                    console.log('[CAPTCHA] Loaded:', widgetId);
                    setCaptchaLoaded(true);
                    setCaptchaStatus('LOADED');
                    setCaptchaError(null);
                  }}
                  onVerify={(token) => {
                    console.log('[CAPTCHA] Verified');
                    setCaptchaToken(token);
                    setCaptchaStatus('VERIFIED');
                    setCaptchaError(null);
                  }}
                  onError={(error) => {
                    console.error('[CAPTCHA] Error:', error);
                    setCaptchaToken(null);
                    setCaptchaStatus('ERROR');
                    setCaptchaError(
                      error?.message ?? 'Błąd CAPTCHA'
                    );
                  }}
                  onExpire={() => {
                    console.warn('[CAPTCHA] Expired');
                    setCaptchaToken(null);
                    setCaptchaStatus('EXPIRED');
                  }}
                  onTimeout={() => {
                    console.warn('[CAPTCHA] Timeout');
                    setCaptchaToken(null);
                    setCaptchaStatus('TIMEOUT');
                  }}
                  style={{
                    width: 300,
                    height: 100,
                  }}
                />
              </View>

              {/* REGISTER BUTTON - JETPACK COMPOSE */}
              <Host
                colorScheme={scheme}
                matchContents={{ vertical: true }}
                style={layout.fullWidth}
              >
                <Button
                  enabled={!isSubmitting && !!captchaToken}
                  modifiers={[fillMaxWidth()]}
                  onClick={() => handleSubmit(onSubmit)()}
                >
                  <ComposeText>
                    {isSubmitting ? 'Wysyłanie…' : 'Zarejestruj się'}
                  </ComposeText>
                </Button>
              </Host>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}