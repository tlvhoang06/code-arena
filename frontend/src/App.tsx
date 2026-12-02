import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from '@/core/auth';
import { AppRoutes } from '@/core/router/routes';
import { ThemeProvider } from '@/core/theme/ThemeProvider';
import { Toaster, TooltipProvider } from '@/shared/ui';

/**
 * Router-agnostic application composition exported for MemoryRouter-based tests.
 */
export function AppContent() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <TooltipProvider delayDuration={250}>
          <AppRoutes />
          <Toaster />
        </TooltipProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

/**
 * Production root component wrapping {@link AppContent} inside BrowserRouter.
 */
export default function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}
