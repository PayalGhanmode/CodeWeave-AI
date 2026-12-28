from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.generics import ListAPIView
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.organizations.models import Role
from apps.organizations.services import get_membership, require_role
from apps.repositories import code_search, github, serializers, services
from apps.repositories.models import Repository


class RepositoryListView(ListAPIView):
    serializer_class = serializers.RepositorySerializer
    queryset = Repository.objects.none()

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return self.queryset
        membership = get_membership(self.request.user, self.kwargs["organization_id"])
        return membership.organization.repositories.all()

    @extend_schema(
        request=serializers.ConnectSerializer, responses={201: serializers.RepositorySerializer}
    )
    def post(self, request, organization_id):
        data = serializers.ConnectSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        repository = services.connect(
            user=request.user, organization_id=organization_id, **data.validated_data
        )
        return Response(self.get_serializer(repository).data, status=status.HTTP_201_CREATED)


class RepositorySearchView(APIView):
    throttle_scope = "github_search"

    @extend_schema(parameters=[serializers.SearchSerializer], responses=OpenApiTypes.OBJECT)
    def get(self, request, organization_id):
        require_role(request.user, organization_id, Role.ADMIN)
        query = serializers.SearchSerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        return Response({"results": services.search(query.validated_data["q"])})


class RepositoryDetailView(APIView):
    @extend_schema(responses=serializers.RepositorySerializer)
    def get(self, request, organization_id, repository_id):
        repository = services.get_repository(request.user, organization_id, repository_id)
        return Response(serializers.RepositorySerializer(repository).data)

    @extend_schema(
        request=serializers.ModelAccessSerializer, responses=serializers.RepositorySerializer
    )
    def patch(self, request, organization_id, repository_id):
        data = serializers.ModelAccessSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        repository = services.set_model_access(
            user=request.user,
            organization_id=organization_id,
            repository_id=repository_id,
            **data.validated_data,
        )
        return Response(serializers.RepositorySerializer(repository).data)

    @extend_schema(responses={204: None})
    def delete(self, request, organization_id, repository_id):
        services.disconnect(
            user=request.user, organization_id=organization_id, repository_id=repository_id
        )
        return Response(status=status.HTTP_204_NO_CONTENT)


class RepositorySyncView(APIView):
    throttle_scope = "github_search"

    @extend_schema(request=None, responses=serializers.RepositorySerializer)
    def post(self, request, organization_id, repository_id):
        repository = services.sync(
            user=request.user, organization_id=organization_id, repository_id=repository_id
        )
        return Response(serializers.RepositorySerializer(repository).data)


class RepositoryIndexView(APIView):
    """Starts reading the code in the background."""

    throttle_scope = "index_repository"

    @extend_schema(request=None, responses={202: serializers.RepositorySerializer})
    def post(self, request, organization_id, repository_id):
        repository = services.request_index(
            user=request.user, organization_id=organization_id, repository_id=repository_id
        )
        data = serializers.RepositorySerializer(repository).data
        return Response(data, status=status.HTTP_202_ACCEPTED)


class CodeSearchView(APIView):
    """Searches the stored code. Nothing leaves the server."""

    throttle_scope = "code_search"

    @extend_schema(request=serializers.CodeSearchSerializer, responses=OpenApiTypes.OBJECT)
    def post(self, request, organization_id, repository_id):
        repository = services.get_repository(request.user, organization_id, repository_id)
        data = serializers.CodeSearchSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        return Response(code_search.search(repository, data.validated_data["query"]))


class GitHubDataView(APIView):
    """Live data about one connected repository, read from GitHub."""

    throttle_scope = "github"

    @extend_schema(responses=OpenApiTypes.OBJECT)
    def get(self, request, organization_id, repository_id):
        repository = services.get_repository(request.user, organization_id, repository_id)
        return Response(self.read(repository))

    def read(self, repository: Repository) -> dict:
        raise NotImplementedError


class BranchesView(GitHubDataView):
    def read(self, repository):
        return {"results": github.list_branches(repository.full_name)}


class CommitsView(GitHubDataView):
    def read(self, repository):
        return {"results": github.list_commits(repository.full_name)}


class PullRequestsView(GitHubDataView):
    def read(self, repository):
        return {"results": github.list_pull_requests(repository.full_name)}


class FilesView(GitHubDataView):
    def read(self, repository):
        query = serializers.TreeQuerySerializer(data=self.request.query_params)
        query.is_valid(raise_exception=True)
        ref = query.validated_data.get("ref", repository.default_branch)
        return github.list_files(repository.full_name, ref)


class FileView(GitHubDataView):
    def read(self, repository):
        query = serializers.FileQuerySerializer(data=self.request.query_params)
        query.is_valid(raise_exception=True)
        ref = query.validated_data.get("ref", repository.default_branch)
        return github.get_file(repository.full_name, query.validated_data["path"], ref)
