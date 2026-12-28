/** Example code used by sample workflows and the repository file viewer. */
import type { FileChange, Finding, TestCase, WorkflowResults } from '@/types/workspace'

const AUTH_VIEWS_BEFORE = `from django.contrib.auth import authenticate, login
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.serializers import LoginSerializer


class LoginView(APIView):
    """Handle user login."""

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = authenticate(request, **serializer.validated_data)
        if user is None:
            return Response(status=status.HTTP_401_UNAUTHORIZED)
        login(request, user)
        return Response({"id": user.pk})
`

const AUTH_VIEWS_AFTER = `from django.contrib.auth import authenticate
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.serializers import LoginSerializer, RefreshSerializer
from accounts.tokens import issue_tokens, rotate_refresh_token


class LoginView(APIView):
    """Check credentials and return an access and refresh token."""

    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = authenticate(request, **serializer.validated_data)
        if user is None:
            return Response(status=status.HTTP_401_UNAUTHORIZED)
        return Response(issue_tokens(user))


class RefreshView(APIView):
    """Exchange a refresh token for a new pair. Each token works once."""

    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RefreshSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return Response(rotate_refresh_token(serializer.validated_data["refresh"]))
`

const TOKENS_AFTER = `from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from rest_framework_simplejwt.tokens import RefreshToken


def issue_tokens(user):
    refresh = RefreshToken.for_user(user)
    return {"access": str(refresh.access_token), "refresh": str(refresh)}


def rotate_refresh_token(raw_token):
    try:
        token = RefreshToken(raw_token)
        token.blacklist()
    except TokenError as exc:
        raise InvalidToken(str(exc)) from exc
    token.set_jti()
    token.set_exp()
    token.outstand()
    return {"access": str(token.access_token), "refresh": str(token)}
`

const AUTH_TESTS_AFTER = `import pytest

LOGIN = "/api/auth/login/"
REFRESH = "/api/auth/refresh/"


@pytest.fixture
def tokens(client, user):
    body = {"username": user.username, "password": "correct-horse"}
    return client.post(LOGIN, body).json()


def test_login_returns_token_pair(tokens):
    assert set(tokens) == {"access", "refresh"}


def test_refresh_token_works_only_once(client, tokens):
    body = {"refresh": tokens["refresh"]}
    assert client.post(REFRESH, body).status_code == 200
    assert client.post(REFRESH, body).status_code == 401


@pytest.mark.django_db
def test_invalid_refresh_token_is_rejected(client):
    assert client.post(REFRESH, {"refresh": "nope"}).status_code == 401
`

const ORDERS_BEFORE = `from rest_framework.generics import ListAPIView

from orders.models import Order
from orders.serializers import OrderSerializer


class OrderHistoryView(ListAPIView):
    serializer_class = OrderSerializer

    def get_queryset(self):
        return Order.objects.filter(customer=self.request.user)
`

const ORDERS_AFTER = `from rest_framework.generics import ListAPIView
from rest_framework.pagination import CursorPagination

from orders.models import Order
from orders.serializers import OrderSerializer


class OrderPagination(CursorPagination):
    page_size = 25
    ordering = ("-created_at", "id")


class OrderHistoryView(ListAPIView):
    """List the signed-in customer's orders, newest first."""

    serializer_class = OrderSerializer
    pagination_class = OrderPagination

    def get_queryset(self):
        return (
            Order.objects.filter(customer=self.request.user)
            .select_related("shipping_address")
            .prefetch_related("lines__product")
        )
`

const ORDERS_TESTS_AFTER = `import pytest

URL = "/api/orders/"


@pytest.mark.django_db
def test_history_is_paginated(customer_client, make_orders):
    make_orders(30)
    body = customer_client.get(URL).json()
    assert len(body["results"]) == 25
    assert body["next"]


@pytest.mark.django_db
def test_history_query_count_is_constant(
    customer_client, make_orders, django_assert_max_num_queries
):
    make_orders(25)
    with django_assert_max_num_queries(5):
        customer_client.get(URL)
`

const SEARCH_BEFORE = `from rest_framework.generics import ListAPIView

from products.models import Product
from products.serializers import ProductSerializer


class ProductListView(ListAPIView):
    serializer_class = ProductSerializer
    queryset = Product.objects.filter(is_active=True)
`

const SEARCH_AFTER = `from rest_framework.generics import ListAPIView

from products.models import Product
from products.serializers import ProductSerializer


class ProductListView(ListAPIView):
    serializer_class = ProductSerializer

    def get_queryset(self):
        products = Product.objects.filter(is_active=True)
        term = self.request.query_params.get("q", "").strip()
        if term:
            products = products.extra(where=[f"name ILIKE '%{term}%'"])
        return products
`

const passed = (file: string, ...names: string[]): TestCase[] =>
  names.map((name, index) => ({ name, file, status: 'passed', durationMs: 38 + ((name.length * 17 + index * 41) % 260) }))

const authChanges: FileChange[] = [
  {
    path: 'accounts/views.py',
    language: 'python',
    summary: 'Login returns tokens instead of starting a session. Adds a refresh endpoint.',
    before: AUTH_VIEWS_BEFORE,
    after: AUTH_VIEWS_AFTER,
  },
  {
    path: 'accounts/tokens.py',
    language: 'python',
    summary: 'New module that issues tokens and rotates refresh tokens.',
    before: '',
    after: TOKENS_AFTER,
  },
  {
    path: 'accounts/tests/test_tokens.py',
    language: 'python',
    summary: 'Covers sign-in, rotation, reuse and invalid tokens.',
    before: '',
    after: AUTH_TESTS_AFTER,
  },
]

const authFindings: Finding[] = [
  {
    id: 'a1',
    source: 'security',
    severity: 'minor',
    title: 'Login has no rate limit',
    detail: 'The endpoint accepts unlimited attempts, which makes password guessing easier.',
    suggestion: 'Add a throttle scope to LoginView, for example 10 attempts a minute.',
    path: 'accounts/views.py',
    line: 11,
  },
  {
    id: 'a2',
    source: 'review',
    severity: 'minor',
    title: 'Token functions have no type hints',
    detail: 'The rest of the accounts package is typed.',
    suggestion: 'Annotate the user argument and the returned dictionary.',
    path: 'accounts/tokens.py',
    line: 5,
  },
]

export const SAMPLES = {
  auth: {
    score: 92,
    coverage: 94,
    changes: authChanges,
    findings: authFindings,
    tests: [
      ...passed('accounts/tests/test_tokens.py', 'test_login_returns_token_pair', 'test_refresh_token_works_only_once', 'test_invalid_refresh_token_is_rejected'),
      ...passed('accounts/tests/test_accounts.py', 'test_wrong_password_is_rejected', 'test_inactive_user_cannot_sign_in', 'test_profile_requires_token'),
    ],
  },
  orders: {
    score: 95,
    coverage: 91,
    changes: [
      {
        path: 'orders/views.py',
        language: 'python',
        summary: 'Adds cursor pagination and removes one query per order.',
        before: ORDERS_BEFORE,
        after: ORDERS_AFTER,
      },
      {
        path: 'orders/tests/test_history.py',
        language: 'python',
        summary: 'Checks page size and keeps the number of queries constant.',
        before: '',
        after: ORDERS_TESTS_AFTER,
      },
    ],
    findings: [
      {
        id: 'o1',
        source: 'review',
        severity: 'minor',
        title: 'Page size is fixed',
        detail: 'Clients cannot ask for a smaller page on slow connections.',
        suggestion: 'Set page_size_query_param with a maximum of 100.',
        path: 'orders/views.py',
        line: 9,
      },
    ],
    tests: passed('orders/tests/test_history.py', 'test_history_is_paginated', 'test_history_query_count_is_constant', 'test_history_hides_other_customers', 'test_history_requires_sign_in'),
  },
  search: {
    score: 61,
    coverage: 78,
    changes: [
      {
        path: 'products/views.py',
        language: 'python',
        summary: 'Adds a search parameter to the product list.',
        before: SEARCH_BEFORE,
        after: SEARCH_AFTER,
      },
    ],
    findings: [
      {
        id: 's1',
        source: 'security',
        severity: 'critical',
        title: 'SQL injection in product search',
        detail: 'The search term is placed directly into a SQL condition, so a visitor can run their own SQL.',
        suggestion: 'Replace extra() with products.filter(name__icontains=term).',
        path: 'products/views.py',
        line: 14,
      },
      {
        id: 's2',
        source: 'review',
        severity: 'major',
        title: 'Search has no tests',
        detail: 'None of the acceptance criteria for search are covered.',
        suggestion: 'Test a match, no match, and a term containing a quote.',
        path: 'products/views.py',
        line: 10,
      },
    ],
    tests: passed('products/tests/test_list.py', 'test_list_hides_inactive_products', 'test_list_is_public'),
  },
} satisfies Record<string, WorkflowResults>

export type SampleKey = keyof typeof SAMPLES

/** Results for a run whose tests never passed. */
export const FAILED_RESULTS: WorkflowResults = {
  ...SAMPLES.orders,
  score: 48,
  coverage: 72,
  findings: [],
  tests: SAMPLES.orders.tests.map((test, index) =>
    index === 1
      ? { ...test, status: 'failed' as const, message: 'AssertionError: Expected 5 queries or fewer, but 27 were executed' }
      : test,
  ),
}

export const SHOP_FILES = [
  { path: 'README.md', language: 'markdown', content: '# Shop API\n\nOrders, products and accounts for the online shop.\n\n## Run the tests\n\n    pytest\n' },
  { path: 'accounts/views.py', language: 'python', content: AUTH_VIEWS_BEFORE },
  { path: 'orders/views.py', language: 'python', content: ORDERS_BEFORE },
  { path: 'products/views.py', language: 'python', content: SEARCH_BEFORE },
  { path: 'requirements.txt', language: 'plaintext', content: 'django==5.2\ndjangorestframework\npytest-django\n' },
]
