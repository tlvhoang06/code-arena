import { useEffect, useId, useState, type FormEvent } from 'react';
import { ShieldAlert } from 'lucide-react';
import { ApiClientError, httpClient } from '@/core/api/httpClient';
import type { LoginRequest, LoginResponse } from '@/core/types/api';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
} from '@/shared/ui';
import { useAuth } from './AuthProvider';

export interface InPlaceReauthDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Modal re-authentication prompt triggered inside WorkspaceShell on 401 so unsaved code
 * and active workspace state stay mounted while restoring a fresh JWT token.
 */
export function InPlaceReauthDialog({ open, onOpenChange }: InPlaceReauthDialogProps) {
  const { user, login, logout } = useAuth();
  const usernameId = useId();
  const passwordId = useId();

  const [username, setUsername] = useState(user?.username ?? '');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setUsername((prev) => prev || user?.username || '');
      setErrorMessage(null);
    } else {
      setUsername(user?.username ?? '');
      setPassword('');
      setErrorMessage(null);
    }
  }, [open, user?.username]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedUsername = username.trim();
    if (!trimmedUsername || !password) {
      setErrorMessage('Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const payload: LoginRequest = {
        username: trimmedUsername,
        password,
      };
      const response = await httpClient.post<LoginResponse>('/auth/login', payload);
      login(response.data.accessToken, response.data.user);
      setPassword('');
      onOpenChange(false);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Đăng nhập thất bại. Vui lòng thử lại.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldAlert className="size-5 text-warning" aria-hidden="true" />
            Phiên đăng nhập đã hết hạn
          </DialogTitle>
          <DialogDescription>
            Đăng nhập lại ngay tại đây để tiếp tục phiên làm việc mà không mất mã nguồn đang soạn.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
          {errorMessage ? (
            <div
              role="alert"
              className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
            >
              {errorMessage}
            </div>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={usernameId}>Tên đăng nhập</Label>
            <Input
              id={usernameId}
              name="username"
              autoComplete="username"
              spellCheck={false}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={isSubmitting}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={passwordId}>Mật khẩu</Label>
            <Input
              id={passwordId}
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isSubmitting}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => void handleLogout()}
              disabled={isSubmitting}
            >
              Đăng xuất
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              Đăng nhập lại
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
