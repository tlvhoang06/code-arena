import { useEffect, useId, useRef, useState, type FormEvent, type RefObject } from 'react';
import { ArrowLeft, Info, Swords } from 'lucide-react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ApiClientError } from '@/core/api/httpClient';
import { DevRoleSwitcher, useAuth } from '@/core/auth';
import { cn } from '@/shared/lib/cn';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  MascotSlot,
  MorphSubmitButton,
  toast,
  type MorphSubmitState,
} from '@/shared/ui';
import {
  buildAuthContextMessage,
  extractRawRedirect,
  loginWithPassword,
  registerAccount,
  resolveSafeRedirect,
} from './authApi';
import { PasswordStrengthMeter, evaluatePasswordStrength } from './PasswordStrengthMeter';

function AnimatedEyeIcon({ visible }: { visible: boolean }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <g className="lid">
        <path d="M2 10s3-5.2 8-5.2S18 10 18 10s-3 5.2-8 5.2S2 10 2 10z" />
        <circle cx="10" cy="10" r="2.4" />
      </g>
      <g className="lash" aria-hidden={visible}>
        <path d="M3 10.4c2 2.4 4.4 3.4 7 3.4s5-1 7-3.4M6 13l-1 1.6M10 14v1.8M14 13l1 1.6" />
      </g>
    </svg>
  );
}

interface FloatingFieldProps {
  id: string;
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  inputRef?: RefObject<HTMLInputElement | null>;
  type?: 'text' | 'email' | 'password';
  autoComplete?: string;
  autoCorrect?: 'on' | 'off';
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  enterKeyHint?: 'enter' | 'done' | 'go' | 'next' | 'previous' | 'search' | 'send';
  spellCheck?: boolean;
  required?: boolean;
  hasError?: boolean;
  shakeKey?: number;
  disabled?: boolean;
  endAdornment?: React.ReactNode;
}

function FloatingField({
  id,
  name,
  label,
  value,
  onChange,
  inputRef,
  type = 'text',
  autoComplete,
  autoCorrect,
  autoCapitalize,
  enterKeyHint,
  spellCheck,
  required,
  hasError,
  shakeKey = 0,
  disabled,
  endAdornment,
}: FloatingFieldProps) {
  return (
    <div
      key={hasError ? `err-${shakeKey}` : 'normal'}
      className={cn(
        'u403-f',
        value.length > 0 && 'is-up',
        hasError && 'is-err is-shake'
      )}
    >
      <input
        ref={inputRef}
        id={id}
        name={name}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        autoCorrect={autoCorrect}
        autoCapitalize={autoCapitalize}
        enterKeyHint={enterKeyHint}
        spellCheck={spellCheck}
        required={required}
        disabled={disabled}
        aria-invalid={hasError ? 'true' : undefined}
        className={cn('u403-in', endAdornment && 'pr-12')}
      />
      <label htmlFor={id} className="u403-lbl">
        {label}
      </label>
      {endAdornment}
    </div>
  );
}

/**
 * Public login page wired to `POST /api/auth/login` with JWT persistence and Lucian #403/#438 interactions.
 */
export function LoginPage() {
  const { status, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const rawRedirect = extractRawRedirect(searchParams.get('redirect'), location.state);
  const redirectTarget = resolveSafeRedirect(rawRedirect);
  const contextMessage = buildAuthContextMessage('login', rawRedirect, location.state);
  const registerPath =
    redirectTarget !== '/' ? `/register?redirect=${encodeURIComponent(redirectTarget)}` : '/register';

  const usernameId = useId();
  const passwordId = useId();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [shakeCount, setShakeCount] = useState(0);
  const [submitState, setSubmitState] = useState<MorphSubmitState>('idle');
  const isSubmittingRef = useRef(false);
  const usernameRef = useRef<HTMLInputElement | null>(null);
  const passwordRef = useRef<HTMLInputElement | null>(null);
  const pendingFocusRef = useRef<RefObject<HTMLInputElement | null> | null>(null);

  useEffect(() => {
    if (shakeCount > 0 && pendingFocusRef.current?.current) {
      pendingFocusRef.current.current.focus();
      pendingFocusRef.current = null;
    }
  }, [shakeCount]);

  if (status === 'authenticated') {
    return <Navigate to={redirectTarget} replace />;
  }

  const isBusy = submitState === 'loading' || submitState === 'success';

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isBusy || isSubmittingRef.current) return;
    const trimmedUsername = username.trim();

    if (!trimmedUsername || !password) {
      setErrorMessage('Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.');
      pendingFocusRef.current = !trimmedUsername ? usernameRef : passwordRef;
      setShakeCount((c) => c + 1);
      setSubmitState('error');
      return;
    }

    isSubmittingRef.current = true;
    setSubmitState('loading');
    setErrorMessage(null);

    try {
      const response = await loginWithPassword({
        username: trimmedUsername,
        password,
      });
      setSubmitState('success');
      login(response.accessToken, response.user);
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      isSubmittingRef.current = false;
      setSubmitState('error');
      setShakeCount((c) => c + 1);
      if (err instanceof ApiClientError) {
        if (err.isNetworkError) {
          setErrorMessage('Không thể kết nối máy chủ Backend. Vui lòng kiểm tra kết nối.');
        } else {
          setErrorMessage(err.message);
        }
      } else {
        setErrorMessage('Đăng nhập thất bại. Vui lòng thử lại.');
      }
    }
  };

  return (
    <main className="min-h-dvh bg-app text-ink-primary flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-md flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-ink-secondary hover:text-ink-primary"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Về Arena
          </Link>
          <Badge tone="brand" mono>
            §3 Auth
          </Badge>
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex size-8 items-center justify-center rounded-md border border-brand/30 bg-brand-soft text-brand">
                  <Swords className="size-4" aria-hidden="true" />
                </span>
                <div>
                  <CardTitle>
                    <h1 className="text-xl font-bold tracking-tight">Đăng nhập CodeArena</h1>
                  </CardTitle>
                  <CardDescription>
                    Đăng nhập bằng tài khoản CodeArena để luyện tập và thi đấu
                  </CardDescription>
                </div>
              </div>
              <MascotSlot mood={errorMessage ? 'error' : 'idle'} size="sm" />
            </div>
          </CardHeader>

          <CardContent>
            {contextMessage ? (
              <div
                role="status"
                data-testid="auth-context-banner"
                className="mb-4 flex items-start gap-2 rounded-md border border-info/30 bg-info/10 px-3 py-2 text-xs text-ink-primary"
              >
                <Info className="mt-0.5 size-3.5 shrink-0 text-info" aria-hidden="true" />
                <span>{contextMessage}</span>
              </div>
            ) : null}

            <form
              noValidate
              className="flex flex-col gap-4"
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing && e.key === 'Enter') {
                  e.preventDefault();
                }
              }}
              onSubmit={(e) => void handleSubmit(e)}
            >
              {errorMessage ? (
                <div
                  role="alert"
                  className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
                >
                  {errorMessage}
                </div>
              ) : null}

              <FloatingField
                id={usernameId}
                name="username"
                label="Tên đăng nhập"
                inputRef={usernameRef}
                value={username}
                onChange={(val) => {
                  setUsername(val);
                  if (submitState === 'error') setSubmitState('idle');
                }}
                autoComplete="username"
                autoCorrect="off"
                autoCapitalize="none"
                enterKeyHint="next"
                spellCheck={false}
                required
                hasError={Boolean(errorMessage)}
                shakeKey={shakeCount}
                disabled={isBusy}
              />

              <FloatingField
                id={passwordId}
                name="password"
                label="Mật khẩu"
                inputRef={passwordRef}
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(val) => {
                  setPassword(val);
                  if (submitState === 'error') setSubmitState('idle');
                }}
                autoComplete="current-password"
                enterKeyHint="done"
                required
                hasError={Boolean(errorMessage)}
                shakeKey={shakeCount}
                disabled={isBusy}
                endAdornment={
                  <button
                    type="button"
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiển thị mật khẩu'}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="u403-eye absolute right-2 top-2 grid size-9 place-items-center rounded-lg text-ink-muted hover:bg-elevated hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  >
                    <AnimatedEyeIcon visible={showPassword} />
                  </button>
                }
              />

              <MorphSubmitButton
                state={submitState}
                idleLabel="Đăng nhập"
                loadingLabel="Đang xác thực JWT..."
                successLabel="Đăng nhập thành công"
                errorLabel="Thử đăng nhập lại"
                disabled={isBusy}
                className="w-full"
              />
            </form>
          </CardContent>

          <CardFooter className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
            <span>Chưa có tài khoản?</span>
            <Link to={registerPath} state={location.state} className="font-medium text-brand hover:underline">
              Đăng ký ngay
            </Link>
          </CardFooter>
        </Card>

        {import.meta.env.DEV ? <DevRoleSwitcher className="justify-center" /> : null}
      </div>
    </main>
  );
}

/**
 * Public registration page wired to `POST /api/auth/register` + auto-login and Lucian #404 strength bar.
 */
export function RegisterPage() {
  const { status, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const rawRedirect = extractRawRedirect(searchParams.get('redirect'), location.state);
  const safeRedirect = resolveSafeRedirect(rawRedirect);
  const postRegisterTarget = safeRedirect !== '/' ? safeRedirect : '/practice';
  const contextMessage = buildAuthContextMessage('register', rawRedirect, location.state);
  const loginPath =
    safeRedirect !== '/' ? `/login?redirect=${encodeURIComponent(safeRedirect)}` : '/login';

  const usernameId = useId();
  const emailId = useId();
  const displayNameId = useId();
  const passwordId = useId();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [shakeCount, setShakeCount] = useState(0);
  const [submitState, setSubmitState] = useState<MorphSubmitState>('idle');
  const didRegisterRef = useRef(false);
  const isSubmittingRef = useRef(false);
  const usernameRef = useRef<HTMLInputElement | null>(null);
  const emailRef = useRef<HTMLInputElement | null>(null);
  const displayNameRef = useRef<HTMLInputElement | null>(null);
  const passwordRef = useRef<HTMLInputElement | null>(null);
  const pendingFocusRef = useRef<RefObject<HTMLInputElement | null> | null>(null);

  useEffect(() => {
    if (shakeCount > 0 && pendingFocusRef.current?.current) {
      pendingFocusRef.current.current.focus();
      pendingFocusRef.current = null;
    }
  }, [shakeCount]);

  if (status === 'authenticated') {
    return <Navigate to={didRegisterRef.current ? postRegisterTarget : safeRedirect} replace />;
  }

  const isBusy = submitState === 'loading' || submitState === 'success';

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isBusy || isSubmittingRef.current) return;
    const trimmedUsername = username.trim();
    const trimmedEmail = email.trim();
    const trimmedDisplay = displayName.trim();
    const pwEval = evaluatePasswordStrength(password);

    if (trimmedUsername.length < 3 || trimmedUsername.length > 50) {
      setErrorMessage('Tên đăng nhập phải từ 3 đến 50 ký tự.');
      pendingFocusRef.current = usernameRef;
      setShakeCount((c) => c + 1);
      setSubmitState('error');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail) || trimmedEmail.length > 255) {
      setErrorMessage('Email không hợp lệ hoặc vượt quá 255 ký tự.');
      pendingFocusRef.current = emailRef;
      setShakeCount((c) => c + 1);
      setSubmitState('error');
      return;
    }

    if (trimmedDisplay.length < 1 || trimmedDisplay.length > 100) {
      setErrorMessage('Tên hiển thị bắt buộc và tối đa 100 ký tự.');
      pendingFocusRef.current = displayNameRef;
      setShakeCount((c) => c + 1);
      setSubmitState('error');
      return;
    }

    if (!pwEval.isValidForContract) {
      setErrorMessage('Mật khẩu phải có ít nhất 8 ký tự và chứa ít nhất 1 chữ số.');
      pendingFocusRef.current = passwordRef;
      setShakeCount((c) => c + 1);
      setSubmitState('error');
      return;
    }

    isSubmittingRef.current = true;
    setSubmitState('loading');
    setErrorMessage(null);

    try {
      await registerAccount({
        username: trimmedUsername,
        email: trimmedEmail,
        displayName: trimmedDisplay,
        password,
      });
    } catch (err) {
      isSubmittingRef.current = false;
      setSubmitState('error');
      setShakeCount((c) => c + 1);
      if (err instanceof ApiClientError) {
        if (err.isNetworkError) {
          setErrorMessage('Không thể kết nối máy chủ Backend. Vui lòng thử lại.');
        } else {
          setErrorMessage(err.message);
        }
      } else {
        setErrorMessage('Đăng ký thất bại. Vui lòng kiểm tra lại thông tin.');
      }
      return;
    }

    try {
      const loginResponse = await loginWithPassword({
        username: trimmedUsername,
        password,
      });
      setSubmitState('success');
      didRegisterRef.current = true;
      login(loginResponse.accessToken, loginResponse.user);
      toast.success('Đăng ký thành công! Chào mừng đến với CodeArena.');
      navigate(postRegisterTarget, { replace: true });
    } catch {
      setSubmitState('success');
      toast.info('Đăng ký thành công! Vui lòng đăng nhập bằng tài khoản vừa tạo.');
      navigate(loginPath, { replace: true });
    }
  };

  return (
    <main className="min-h-dvh bg-app text-ink-primary flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-md flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-ink-secondary hover:text-ink-primary"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Về Arena
          </Link>
          <Badge tone="brand" mono>
            §3 Auth
          </Badge>
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <div>
                <CardTitle>
                  <h1 className="text-xl font-bold tracking-tight">Đăng ký tài khoản</h1>
                </CardTitle>
                <CardDescription>
                  Tạo tài khoản CODER (khởi điểm 1200 ELO · Newbie)
                </CardDescription>
              </div>
              <MascotSlot mood={errorMessage ? 'error' : 'celebrate'} size="sm" />
            </div>
          </CardHeader>

          <CardContent>
            {contextMessage ? (
              <div
                role="status"
                data-testid="auth-context-banner"
                className="mb-4 flex items-start gap-2 rounded-md border border-info/30 bg-info/10 px-3 py-2 text-xs text-ink-primary"
              >
                <Info className="mt-0.5 size-3.5 shrink-0 text-info" aria-hidden="true" />
                <span>{contextMessage}</span>
              </div>
            ) : null}

            <form
              noValidate
              className="flex flex-col gap-4"
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing && e.key === 'Enter') {
                  e.preventDefault();
                }
              }}
              onSubmit={(e) => void handleSubmit(e)}
            >
              {errorMessage ? (
                <div
                  role="alert"
                  className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
                >
                  {errorMessage}
                </div>
              ) : null}

              <FloatingField
                id={usernameId}
                name="username"
                label="Tên đăng nhập"
                inputRef={usernameRef}
                value={username}
                onChange={(val) => {
                  setUsername(val);
                  if (submitState === 'error') setSubmitState('idle');
                }}
                autoComplete="username"
                autoCorrect="off"
                autoCapitalize="none"
                enterKeyHint="next"
                spellCheck={false}
                required
                hasError={Boolean(errorMessage)}
                shakeKey={shakeCount}
                disabled={isBusy}
              />

              <FloatingField
                id={emailId}
                name="email"
                label="Email"
                inputRef={emailRef}
                type="email"
                value={email}
                onChange={(val) => {
                  setEmail(val);
                  if (submitState === 'error') setSubmitState('idle');
                }}
                autoComplete="email"
                autoCorrect="off"
                autoCapitalize="none"
                enterKeyHint="next"
                required
                hasError={Boolean(errorMessage)}
                shakeKey={shakeCount}
                disabled={isBusy}
              />

              <FloatingField
                id={displayNameId}
                name="displayName"
                label="Tên hiển thị"
                inputRef={displayNameRef}
                value={displayName}
                onChange={(val) => {
                  setDisplayName(val);
                  if (submitState === 'error') setSubmitState('idle');
                }}
                enterKeyHint="next"
                required
                hasError={Boolean(errorMessage)}
                shakeKey={shakeCount}
                disabled={isBusy}
              />

              <div className="flex flex-col gap-3">
                <FloatingField
                  id={passwordId}
                  name="password"
                  label="Mật khẩu"
                  inputRef={passwordRef}
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(val) => {
                    setPassword(val);
                    if (submitState === 'error') setSubmitState('idle');
                  }}
                  autoComplete="new-password"
                  enterKeyHint="done"
                  required
                  hasError={Boolean(errorMessage)}
                  shakeKey={shakeCount}
                  disabled={isBusy}
                  endAdornment={
                    <button
                      type="button"
                      aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiển thị mật khẩu'}
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="u403-eye absolute right-2 top-2 grid size-9 place-items-center rounded-lg text-ink-muted hover:bg-elevated hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                    >
                      <AnimatedEyeIcon visible={showPassword} />
                    </button>
                  }
                />
                <PasswordStrengthMeter password={password} />
              </div>

              <MorphSubmitButton
                state={submitState}
                idleLabel="Tạo tài khoản"
                loadingLabel="Đang tạo tài khoản..."
                successLabel="Đăng ký thành công"
                errorLabel="Thử đăng ký lại"
                disabled={isBusy}
                className="w-full"
              />
            </form>
          </CardContent>

          <CardFooter className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
            <span>Đã có tài khoản?</span>
            <Link to={loginPath} state={location.state} className="font-medium text-brand hover:underline">
              Đăng nhập
            </Link>
          </CardFooter>
        </Card>
      </div>
    </main>
  );
}
