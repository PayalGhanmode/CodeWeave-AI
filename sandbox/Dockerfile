# Runs code written by agents. It holds no secrets and has no way out to the internet.
FROM python:3.12-slim
COPY --from=ghcr.io/astral-sh/uv:0.14.0 /uv /usr/local/bin/uv
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
COPY requirements.txt /tmp/requirements.txt
RUN uv pip install --system --no-cache --compile-bytecode -r /tmp/requirements.txt \
    && useradd --uid 10002 --no-create-home runner
COPY server.py /opt/server.py
USER runner
WORKDIR /work
CMD ["python", "-I", "/opt/server.py"]
