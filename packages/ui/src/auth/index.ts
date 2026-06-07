// FastShopping — shared auth experience (split-screen shell + components).
// Import the stylesheet once per app:  import '@fastshopping/ui/src/auth/auth.css';

export { AuthShell } from './AuthShell';
export { AuthCard } from './AuthCard';
export { BrandPanel, Spark } from './BrandPanel';
export type { BrandKpi, BrandMetric } from './BrandPanel';
export { AuthIcons } from './icons';
export type { AuthIconName } from './icons';
export { useTheme, themeInitScript, AUTH_THEME_KEY } from './useTheme';
export type { AuthTheme } from './useTheme';
export { useEntrance } from './useEntrance';
export { trackAuthEvent } from './analytics';
export type { AuthEvent } from './analytics';

// validation
export {
  EMAIL_RE, scorePassword, STRENGTH,
  loginSchema, registerSchema, forgotSchema, resetSchema,
} from './validation';
export type {
  StrengthLevel, LoginValues, RegisterValues, ForgotValues, ResetValues,
} from './validation';

// components
export { AuthField } from './components/AuthField';
export type { AuthFieldProps } from './components/AuthField';
export { PasswordField } from './components/PasswordField';
export { PasswordStrength } from './components/PasswordStrength';
export { SegToggle } from './components/SegToggle';
export type { AuthMode } from './components/SegToggle';
export { SocialButtons } from './components/SocialButtons';
export type { SocialProvider } from './components/SocialButtons';
export { ThemeToggle } from './components/ThemeToggle';
export { SubmitButton } from './components/SubmitButton';
export type { SubmitStatus } from './components/SubmitButton';
export { FormBanner } from './components/FormBanner';
export { CollapseField } from './components/CollapseField';
