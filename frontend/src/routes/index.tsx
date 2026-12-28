import { lazy, Suspense, type ComponentType } from 'react'
import { createBrowserRouter, Outlet } from 'react-router'
import { RequireNoSession, RequireSession } from '@/routes/guards'
import { RouteError } from '@/routes/route-error'

/** Loads a screen's code only when it is first opened. */
function screen<K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) {
  const Screen: ComponentType = lazy<ComponentType>(async () => ({ default: (await load())[name] }))
  return <Screen />
}

export const routes = [
  {
    element: (
      <Suspense fallback={null}>
        <Outlet />
      </Suspense>
    ),
    errorElement: <RouteError />,
    children: [
      { path: '/', element: screen(() => import('@/pages/landing'), 'LandingPage') },
      {
        element: <RequireNoSession />,
        children: [
          {
            element: screen(() => import('@/layouts/auth-layout'), 'AuthLayout'),
            children: [
              { path: '/login', element: screen(() => import('@/pages/login'), 'LoginPage') },
              { path: '/register', element: screen(() => import('@/pages/register'), 'RegisterPage') },
              { path: '/forgot-password', element: screen(() => import('@/pages/forgot-password'), 'ForgotPasswordPage') },
            ],
          },
        ],
      },
      // Open to signed-in users too, since the link arrives by email.
      {
        element: screen(() => import('@/layouts/auth-layout'), 'AuthLayout'),
        children: [{ path: '/reset-password', element: screen(() => import('@/pages/reset-password'), 'ResetPasswordPage') }],
      },
      {
        path: '/app',
        element: <RequireSession />,
        children: [
          {
            element: screen(() => import('@/layouts/app-layout'), 'AppLayout'),
            children: [
              { index: true, element: screen(() => import('@/pages/overview'), 'OverviewPage') },
              { path: 'members', element: screen(() => import('@/pages/members'), 'MembersPage') },
              { path: 'profile', element: screen(() => import('@/pages/profile'), 'ProfilePage') },
            ],
          },
        ],
      },
      { path: '*', element: screen(() => import('@/pages/not-found'), 'NotFoundPage') },
    ],
  },
]

export const createRouter = () => createBrowserRouter(routes)
