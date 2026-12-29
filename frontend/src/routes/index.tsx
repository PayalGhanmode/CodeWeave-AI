import { lazy, Suspense, type ComponentType } from 'react'
import { createBrowserRouter, Navigate, Outlet } from 'react-router'
import { RequireNoSession, RequireSession } from '@/routes/guards'
import { RouteError } from '@/routes/route-error'

/** Loads a screen's code only when it is first opened. */
function screen<K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) {
  const Screen: ComponentType = lazy<ComponentType>(async () => ({ default: (await load())[name] }))
  return <Screen />
}

const authLayout = screen(() => import('@/layouts/auth-layout'), 'AuthLayout')
const repositories = () => import('@/pages/repositories')
const approvals = () => import('@/pages/approvals')
const plans = () => import('@/pages/plans')
const results = () => import('@/pages/workflow/results')

export const routes = [
  {
    element: (
      <Suspense fallback={null}>
        <Outlet />
      </Suspense>
    ),
    errorElement: <RouteError />,
    children: [
      {
        element: screen(() => import('@/layouts/public-layout'), 'PublicLayout'),
        children: [
          { path: '/', element: screen(() => import('@/pages/landing'), 'LandingPage') },
          { path: '/features', element: screen(() => import('@/pages/features'), 'FeaturesPage') },
        ],
      },
      {
        element: <RequireNoSession />,
        children: [
          {
            element: authLayout,
            children: [
              { path: '/login', element: screen(() => import('@/pages/login'), 'LoginPage') },
              { path: '/register', element: screen(() => import('@/pages/register'), 'RegisterPage') },
              { path: '/forgot-password', element: screen(() => import('@/pages/forgot-password'), 'ForgotPasswordPage') },
            ],
          },
        ],
      },
      // Open to signed-in users too, since the link arrives by email.
      { element: authLayout, children: [{ path: '/reset-password', element: screen(() => import('@/pages/reset-password'), 'ResetPasswordPage') }] },
      {
        path: '/app',
        element: <RequireSession />,
        children: [
          {
            element: screen(() => import('@/layouts/app-layout'), 'AppLayout'),
            children: [
              { index: true, element: screen(() => import('@/pages/dashboard'), 'DashboardPage') },
              { path: 'repositories', element: screen(repositories, 'RepositoriesPage') },
              { path: 'repositories/connect', element: screen(repositories, 'ConnectRepositoryPage') },
              { path: 'repositories/:repositoryId', element: screen(repositories, 'RepositoryDetailPage') },
              { path: 'tasks/new', element: screen(() => import('@/pages/new-task'), 'NewTaskPage') },
              { path: 'plans', element: screen(plans, 'PlansPage') },
              { path: 'plans/new', element: screen(plans, 'NewPlanPage') },
              { path: 'plans/:planId', element: screen(plans, 'PlanPage') },
              { path: 'workflows', element: screen(() => import('@/pages/workflows'), 'WorkflowsPage') },
              {
                path: 'workflows/:workflowId',
                element: screen(() => import('@/pages/workflow/layout'), 'WorkflowLayout'),
                children: [
                  { index: true, element: screen(() => import('@/pages/workflow/live'), 'LiveWorkspacePage') },
                  { path: 'changes', element: screen(results, 'ChangesPage') },
                  { path: 'tests', element: screen(results, 'TestsPage') },
                  { path: 'review', element: screen(results, 'ReviewPage') },
                  { path: 'security', element: screen(results, 'SecurityPage') },
                ],
              },
              { path: 'approvals', element: screen(approvals, 'ApprovalsPage') },
              { path: 'approvals/:workflowId', element: screen(approvals, 'ApprovalDetailPage') },
              { path: 'pull-requests', element: screen(() => import('@/pages/pull-requests'), 'PullRequestsPage') },
              { path: 'guide', element: screen(() => import('@/pages/guide'), 'GuidePage') },
              { path: 'analytics', element: screen(() => import('@/pages/analytics'), 'AnalyticsPage') },
              {
                path: 'settings',
                element: screen(() => import('@/pages/settings/layout'), 'SettingsLayout'),
                children: [
                  { index: true, element: <Navigate to="/app/settings/profile" replace /> },
                  { path: 'profile', element: screen(() => import('@/pages/settings/profile'), 'ProfilePage') },
                  { path: 'members', element: screen(() => import('@/pages/settings/members'), 'MembersPage') },
                  { path: 'models', element: screen(() => import('@/pages/settings/models'), 'ModelsPage') },
                  { path: 'agents', element: screen(() => import('@/pages/settings/agents'), 'AgentsPage') },
                  { path: 'mcp', element: screen(() => import('@/pages/settings/mcp'), 'McpPage') },
                ],
              },
            ],
          },
        ],
      },
      { path: '*', element: screen(() => import('@/pages/not-found'), 'NotFoundPage') },
    ],
  },
]

export const createRouter = () => createBrowserRouter(routes)
