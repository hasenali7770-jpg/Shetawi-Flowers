import { createRootRoute, createRoute, createRouter, Outlet } from '@tanstack/react-router';
import { AppShell } from './components/AppShell';
import { useAuth } from './lib/auth';
import { Home } from './routes/Home';
import { SignIn } from './routes/SignIn';

function Index() {
  const { session } = useAuth();
  return session ? <Home session={session} /> : <SignIn />;
}

const root = createRootRoute({
  component: () => (
    <AppShell>
      <Outlet />
    </AppShell>
  ),
});
const index = createRoute({ getParentRoute: () => root, path: '/', component: Index });

export const router = createRouter({ routeTree: root.addChildren([index]) });

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
