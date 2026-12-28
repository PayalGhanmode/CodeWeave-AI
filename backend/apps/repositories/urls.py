from django.urls import include, path

from apps.repositories import views

detail = [
    path("", views.RepositoryDetailView.as_view(), name="repository-detail"),
    path("sync/", views.RepositorySyncView.as_view(), name="repository-sync"),
    path("index/", views.RepositoryIndexView.as_view(), name="repository-index"),
    path("search/", views.CodeSearchView.as_view(), name="repository-code-search"),
    path("branches/", views.BranchesView.as_view(), name="repository-branches"),
    path("commits/", views.CommitsView.as_view(), name="repository-commits"),
    path("pull-requests/", views.PullRequestsView.as_view(), name="repository-pull-requests"),
    path("files/", views.FilesView.as_view(), name="repository-files"),
    path("file/", views.FileView.as_view(), name="repository-file"),
]

urlpatterns = [
    path("", views.RepositoryListView.as_view(), name="repository-list"),
    path("search/", views.RepositorySearchView.as_view(), name="repository-search"),
    path("<uuid:repository_id>/", include(detail)),
]
