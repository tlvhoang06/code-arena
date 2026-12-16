import { ArrowLeft, LogIn, Swords, UserPlus } from 'lucide-react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { DevRoleSwitcher, useAuth } from '@/core/auth';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Input,
  Label,
  MascotSlot,
  toast,
} from '@/shared/ui';

function resolveSafeRedirect(rawRedirect: string | null): string {
  if (!rawRedirect || !rawRedirect.startsWith('/') || rawRedirect.startsWith('//')) {
    return '/';
  }
  return rawRedirect;
}

/**
 * Public login page shell ready for JWT authentication wiring in Task FE-02.
 */
export function LoginPage() {
  const { status } = useAuth();
  const [searchParams] = useSearchParams();
  const redirectTarget = resolveSafeRedirect(searchParams.get('redirect'));

  if (status === 'authenticated') {
    return <Navigate to={redirectTarget} replace />;
  }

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
                    <h1 className="text-4xl font-normal leading-[0.95] tracking-[-0.03em]">Đăng nhập CodeArena</h1>
                  </CardTitle>
                  <CardDescription>
                    Phụ trách: Nguyễn Ngọc Quang · Task FE-02 · docs/api-contract.md
                  </CardDescription>
                </div>
              </div>
              <MascotSlot mood="idle" size="sm" />
            </div>
          </CardHeader>

          <CardContent>
            <form
              className="flex flex-col gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                toast.info('Luồng đăng nhập JWT sẽ được hoàn thiện trong Task FE-02.');
              }}
            >
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="login-username">Tên đăng nhập</Label>
                <Input
                  id="login-username"
                  name="username"
                  placeholder="coder_handle"
                  autoComplete="username"
                  spellCheck={false}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="login-password">Mật khẩu</Label>
                <Input
                  id="login-password"
                  name="password"
                  type="password"
                  placeholder="••••••••"
                  autoComplete="current-password"
                />
              </div>

              <Button type="submit" variant="tactile" className="w-full">
                <LogIn aria-hidden="true" />
                Đăng nhập
              </Button>
            </form>
          </CardContent>

          <CardFooter className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
            <span>Chưa có tài khoản?</span>
            <Link to="/register" className="font-medium text-brand hover:underline">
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
 * Public registration page shell ready for JWT registration wiring in Task FE-02.
 */
export function RegisterPage() {
  const { status } = useAuth();

  if (status === 'authenticated') {
    return <Navigate to="/" replace />;
  }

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
                  <h1 className="text-4xl font-normal leading-[0.95] tracking-[-0.03em]">Đăng ký tài khoản</h1>
                </CardTitle>
                <CardDescription>
                  Phụ trách: Nguyễn Ngọc Quang · Task FE-02 · docs/api-contract.md
                </CardDescription>
              </div>
              <MascotSlot mood="celebrate" size="sm" />
            </div>
          </CardHeader>

          <CardContent>
            <form
              className="flex flex-col gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                toast.info('Luồng đăng ký tài khoản sẽ được hoàn thiện trong Task FE-02.');
              }}
            >
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="register-username">Tên đăng nhập</Label>
                <Input
                  id="register-username"
                  name="username"
                  placeholder="coder_handle"
                  autoComplete="username"
                  spellCheck={false}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="register-email">Email</Label>
                <Input
                  id="register-email"
                  name="email"
                  type="email"
                  placeholder="coder@example.com"
                  autoComplete="email"
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="register-display-name">Tên hiển thị</Label>
                <Input id="register-display-name" name="displayName" placeholder="Nguyen Van A" />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="register-password">Mật khẩu</Label>
                <Input
                  id="register-password"
                  name="password"
                  type="password"
                  placeholder="••••••••"
                  autoComplete="new-password"
                />
              </div>

              <Button type="submit" variant="tactile" className="w-full">
                <UserPlus aria-hidden="true" />
                Tạo tài khoản
              </Button>
            </form>
          </CardContent>

          <CardFooter className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
            <span>Đã có tài khoản?</span>
            <Link to="/login" className="font-medium text-brand hover:underline">
              Đăng nhập
            </Link>
          </CardFooter>
        </Card>
      </div>
    </main>
  );
}
