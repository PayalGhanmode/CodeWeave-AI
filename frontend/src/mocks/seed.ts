import { FAILED_RESULTS, SAMPLES, SHOP_FILES, type SampleKey } from '@/mocks/code-samples'
import { decide, newStages, start, step } from '@/mocks/simulator'
import type {
  AgentConfig,
  AppNotification,
  AvailableRepository,
  DailyUsage,
  LlmConfig,
  McpServer,
  PullRequest,
  Repository,
  Workflow,
} from '@/types/workspace'
import { STAGES } from '@/utils/stages'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

export interface WorkflowSpec {
  id: string
  title: string
  description: string
  repository: Pick<Repository, 'id' | 'name'>
  branch: string
  createdBy: string
  createdAt: number
  sample: SampleKey
  failingRounds?: number
}

export function buildWorkflow(spec: WorkflowSpec): Workflow {
  const { repository, sample, failingRounds = 0, ...rest } = spec
  const results = failingRounds >= 3 ? FAILED_RESULTS : SAMPLES[sample]
  const workflow: Workflow = {
    ...rest,
    repositoryId: repository.id,
    repositoryName: repository.name,
    finishedAt: null,
    status: 'running',
    round: 1,
    stages: newStages(),
    events: [],
    results: structuredClone(results),
    comments: [],
    decision: null,
    pullRequest: null,
    failingRounds,
  }
  return start(workflow, spec.createdAt)
}

/** Plays a new workflow until the condition holds, so sample history follows the real rules. */
function playUntil(spec: WorkflowSpec, isDone: (workflow: Workflow) => boolean) {
  let workflow = buildWorkflow(spec)
  let at = spec.createdAt
  while (!isDone(workflow) && workflow.status === 'running') {
    at += 2000
    workflow = step(workflow, 2000, at)
  }
  return { workflow, at }
}

function playToPullRequest(spec: WorkflowSpec, pullRequest: number) {
  const waiting = playUntil(spec, () => false)
  let at = waiting.at + 9 * MINUTE
  let workflow = decide(waiting.workflow, { type: 'approve', comment: '', at })
  while (workflow.status === 'running') {
    at += 2000
    workflow = step(workflow, 2000, at)
  }
  return { ...workflow, pullRequest }
}

function repositories(now: number): Repository[] {
  const make = (
    id: string,
    description: string,
    language: string,
    isPrivate: boolean,
    files: number,
    indexedAgo: number,
    health: Repository['health'],
  ): Repository => ({
    id,
    name: `acme/${id}`,
    description,
    language,
    isPrivate,
    defaultBranch: 'main',
    branches: [
      { name: 'main', updatedAt: now - indexedAgo },
      { name: 'develop', updatedAt: now - indexedAgo - 5 * HOUR },
    ],
    index: { status: 'indexed', progress: 1, files, commit: (files * 48271).toString(16).padStart(7, 'a').slice(0, 7), at: now - indexedAgo },
    health,
    allowsExternalModels: !isPrivate,
    files: SHOP_FILES,
  })
  return [
    make('shop-api', 'Orders, products and accounts for the online shop', 'Python', false, 248, 12 * MINUTE, { tests: 87, openFindings: 2, docs: 71 }),
    make('billing-service', 'Invoices and payment webhooks', 'Python', true, 164, 3 * HOUR, { tests: 92, openFindings: 0, docs: 84 }),
    make('notifications', 'Email and push delivery workers', 'Python', false, 73, 26 * HOUR, { tests: 64, openFindings: 1, docs: 40 }),
  ]
}

function usage(now: number): DailyUsage[] {
  let state = 20_261
  const random = () => {
    state = (state * 48_271) % 2_147_483_647
    return state / 2_147_483_647
  }
  const today = new Date(now).setHours(12, 0, 0, 0)
  return Array.from({ length: 180 }, (_, index) => {
    const growth = 0.4 + (index / 180) * 0.6
    const isWeekend = [0, 6].includes(new Date(today - (179 - index) * DAY).getDay())
    const completed = Math.round((isWeekend ? 1 : 4) * growth * (0.5 + random()))
    const failed = random() < 0.2 ? 1 : 0
    const runs = completed + failed
    return {
      day: today - (179 - index) * DAY,
      completed,
      failed,
      inputTokens: Math.round(runs * (28_000 + random() * 9000)),
      outputTokens: Math.round(runs * (9000 + random() * 4000)),
      minutes: Math.round((14 - growth * 4 + random() * 3) * 10) / 10,
    }
  })
}

export interface SampleState {
  repositories: Repository[]
  available: AvailableRepository[]
  workflows: Workflow[]
  pullRequests: PullRequest[]
  usage: DailyUsage[]
  servers: McpServer[]
  agents: AgentConfig[]
  llm: LlmConfig
  notifications: AppNotification[]
}

export function createSeed(now: number): SampleState {
  const repos = repositories(now)
  const [shop, billing, notifications] = repos as [Repository, Repository, Repository]
  const isDevelopingAgain = (workflow: Workflow) =>
    workflow.round === 2 && workflow.stages.some(({ key, status, elapsedMs }) => key === 'development' && status === 'running' && elapsedMs > 40_000)

  const workflows = [
    playUntil(
      {
        id: 'wf-1048',
        title: 'Add JWT authentication',
        description: 'Add JWT authentication to the shop API with refresh token rotation, unit tests and updated API docs.',
        repository: shop,
        branch: 'main',
        createdBy: 'You',
        createdAt: now - 11 * MINUTE,
        sample: 'auth',
        failingRounds: 1,
      },
      isDevelopingAgain,
    ).workflow,
    playUntil(
      {
        id: 'wf-1047',
        title: 'Paginate order history',
        description: 'Order history is slow for customers with many orders. Add pagination and remove repeated queries.',
        repository: shop,
        branch: 'main',
        createdBy: 'You',
        createdAt: now - 32 * MINUTE,
        sample: 'orders',
      },
      () => false,
    ).workflow,
    playUntil(
      {
        id: 'wf-1046',
        title: 'Search products by name',
        description: 'Let visitors filter the product list with a search term.',
        repository: shop,
        branch: 'develop',
        createdBy: 'Grace Lee',
        createdAt: now - 2 * HOUR,
        sample: 'search',
      },
      () => false,
    ).workflow,
    playUntil(
      {
        id: 'wf-1045',
        title: 'Reduce queries on order history',
        description: 'The order history page runs one query per order. Keep it at 5 queries or fewer.',
        repository: shop,
        branch: 'main',
        createdBy: 'You',
        createdAt: now - 5 * HOUR,
        sample: 'orders',
        failingRounds: 3,
      },
      () => false,
    ).workflow,
    playToPullRequest(
      {
        id: 'wf-1044',
        title: 'Retry failed email deliveries',
        description: 'Retry temporary delivery errors with increasing delays.',
        repository: notifications,
        branch: 'main',
        createdBy: 'Grace Lee',
        createdAt: now - 26 * HOUR,
        sample: 'orders',
        failingRounds: 1,
      },
      142,
    ),
    playToPullRequest(
      {
        id: 'wf-1043',
        title: 'Require a token for profile updates',
        description: 'Profile updates should reject requests without a valid token.',
        repository: shop,
        branch: 'main',
        createdBy: 'You',
        createdAt: now - 3 * DAY,
        sample: 'auth',
      },
      141,
    ),
  ]

  const agent = (key: keyof typeof STAGES, required: boolean, maxSteps: number): AgentConfig => ({
    key,
    name: STAGES[key].agent,
    duty: STAGES[key].duty,
    enabled: true,
    required,
    model: 'default',
    maxSteps,
  })
  const server = (id: string, name: string, description: string, tools: [string, string, boolean?][]): McpServer => ({
    id,
    name,
    description,
    endpoint: `http://mcp-${id}:8080/mcp`,
    builtIn: true,
    enabled: true,
    tools: tools.map(([tool, text, needsApproval = false]) => ({ name: tool, description: text, needsApproval, enabled: true })),
  })

  return {
    repositories: repos,
    available: [
      { name: 'acme/admin-portal', description: 'Internal tools for the support team', language: 'TypeScript', isPrivate: true },
      { name: 'acme/inventory', description: 'Stock levels and suppliers', language: 'Python', isPrivate: false },
      { name: 'acme/docs-site', description: 'Public developer documentation', language: 'Markdown', isPrivate: false },
      { name: 'acme/reporting', description: 'Scheduled finance reports', language: 'Python', isPrivate: true },
    ],
    workflows,
    pullRequests: [
      { number: 142, title: 'Retry failed email deliveries', repositoryName: notifications.name, branch: 'codeweave/wf-1044', status: 'open', additions: 41, deletions: 2, createdAt: now - 25 * HOUR, workflowId: 'wf-1044' },
      { number: 141, title: 'Require a token for profile updates', repositoryName: shop.name, branch: 'codeweave/wf-1043', status: 'merged', additions: 71, deletions: 6, createdAt: now - 3 * DAY, workflowId: 'wf-1043' },
      { number: 138, title: 'Validate webhook signatures', repositoryName: billing.name, branch: 'codeweave/wf-1039', status: 'merged', additions: 96, deletions: 14, createdAt: now - 6 * DAY, workflowId: null },
      { number: 133, title: 'Cache product categories', repositoryName: shop.name, branch: 'codeweave/wf-1031', status: 'closed', additions: 33, deletions: 9, createdAt: now - 11 * DAY, workflowId: null },
    ],
    usage: usage(now),
    servers: [
      server('github', 'GitHub', 'Reads repositories and opens pull requests.', [
        ['read_file', 'Read one file at a commit'],
        ['list_branches', 'List branches'],
        ['create_branch', 'Create a branch', true],
        ['create_commit', 'Commit approved files', true],
        ['create_pull_request', 'Open a pull request', true],
      ]),
      server('filesystem', 'Filesystem', 'Works inside a disposable copy of the repository.', [
        ['read_file', 'Read a workspace file'],
        ['search_files', 'Search file contents'],
        ['generate_diff', 'Compare workspace and base'],
      ]),
      server('testing', 'Testing', 'Runs tests in an isolated container.', [
        ['run_pytest', 'Run pytest'],
        ['run_django_tests', 'Run Django tests'],
        ['get_coverage', 'Read the coverage report'],
      ]),
      server('quality', 'Code quality', 'Lints code and analyses dependencies.', [
        ['run_quality_checks', 'Run linters'],
        ['analyze_dependencies', 'List dependencies'],
      ]),
      server('security', 'Security', 'Scans code, secrets and dependencies.', [
        ['scan_code', 'Scan for unsafe code'],
        ['scan_secrets', 'Look for committed secrets'],
      ]),
    ],
    agents: [
      agent('requirements', true, 8),
      agent('repository', true, 15),
      agent('planning', true, 8),
      agent('development', true, 20),
      agent('testing', true, 15),
      agent('review', true, 12),
      agent('security', true, 12),
      agent('documentation', false, 8),
    ],
    llm: { primary: 'gemini-3.8-flash', fallback: 'gemini-3.5-flash-lite', embedding: 'gemini-embedding-001', tokenBudget: 500_000 },
    notifications: [
      { id: 'n3', title: 'Approval needed', text: 'Paginate order history is ready for your decision.', at: now - 22 * MINUTE, link: '/app/approvals/wf-1047', isRead: false },
      { id: 'n2', title: 'Critical security finding', text: 'Search products by name contains a SQL injection.', at: now - 110 * MINUTE, link: '/app/approvals/wf-1046', isRead: false },
      { id: 'n1', title: 'Workflow failed', text: 'Reduce queries on order history stopped after 3 rounds.', at: now - 4 * HOUR, link: '/app/workflows/wf-1045', isRead: true },
    ],
  }
}
