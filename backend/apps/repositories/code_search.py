"""Ranks the stored code with BM25, computed inside PostgreSQL."""

from django.db import connection

from ai_engine.rag.terms import query_terms
from apps.repositories.models import Repository, RepositoryChunk

MAX_RESULTS = 20

# The usual BM25 constants: k1 = 1.2 and b = 0.75.
_RANK = """
WITH totals AS (
    SELECT count(*)::float AS chunks, avg(cardinality(terms))::float AS average
    FROM repositories_repositorychunk WHERE repository_id = %(repository)s
), matches AS (
    SELECT chunk.id, cardinality(chunk.terms) AS size, found.term, count(*)::float AS uses
    FROM repositories_repositorychunk AS chunk
    CROSS JOIN LATERAL unnest(chunk.terms) AS found(term)
    WHERE chunk.repository_id = %(repository)s
      AND chunk.terms && %(terms)s::text[]
      AND found.term = ANY(%(terms)s::text[])
    GROUP BY chunk.id, found.term
), weights AS (
    SELECT term, ln(1 + (max(totals.chunks) - count(*) + 0.5) / (count(*) + 0.5)) AS weight
    FROM matches CROSS JOIN totals GROUP BY term
)
SELECT matches.id,
       sum(weight * uses * 2.2 / (uses + 1.2 * (0.25 + 0.75 * size / average))) AS score
FROM matches JOIN weights USING (term) CROSS JOIN totals
GROUP BY matches.id
ORDER BY score DESC, matches.id
LIMIT %(limit)s
"""


def search(repository: Repository, text: str) -> dict:
    terms = query_terms(text)
    ranked = []
    if terms:
        with connection.cursor() as cursor:
            cursor.execute(
                _RANK, {"repository": repository.pk, "terms": terms, "limit": MAX_RESULTS}
            )
            ranked = [pk for pk, _ in cursor.fetchall()]
    chunks = RepositoryChunk.objects.select_related("file").in_bulk(ranked)
    return {
        "terms": terms,
        "commit_sha": repository.indexed_sha,
        "results": [
            {
                "id": chunk.pk,
                "path": chunk.file.path,
                "language": chunk.file.language,
                "symbol": chunk.symbol,
                "start_line": chunk.start_line,
                "end_line": chunk.end_line,
                "content": chunk.content,
            }
            for chunk in (chunks[pk] for pk in ranked if pk in chunks)
        ],
    }
