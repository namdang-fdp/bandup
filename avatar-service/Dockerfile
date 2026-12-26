# Ubuntu, because Blender needs the X libraries of a system even without a screen.
FROM ubuntu:24.04@sha256:541f4bc68ba6724c7bbf055e3f8e9fd1be134f690a5521a22e7904249ed82f09 AS build
COPY --from=ghcr.io/astral-sh/uv:0.14.0@sha256:63f073253f2826c7776cfd6072c08003422c4ada0ed87c7edc734ad2358f2c7f /uv /bin/uv
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_PREFERENCE=only-managed UV_PYTHON_INSTALL_DIR=/opt/python
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates
WORKDIR /app
RUN uv python install 3.13.18
COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev --no-install-project
COPY addon.py ./
RUN BLENDER_USER_EXTENSIONS=/app/extensions /app/.venv/bin/python addon.py
COPY src ./src
RUN uv sync --locked --no-dev --no-editable
FROM ubuntu:24.04@sha256:541f4bc68ba6724c7bbf055e3f8e9fd1be134f690a5521a22e7904249ed82f09 AS runtime
RUN apt-get update \
    && apt-get install -y --no-install-recommends libgl1 libsm6 libx11-6 libxext6 libxfixes3 libxi6 libxkbcommon0 libxrender1 \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=build /opt/python /opt/python
COPY --from=build /app/.venv ./.venv
COPY --from=build /app/extensions ./extensions
# Blender writes its settings to the home directory, which is empty after every start.
ENV PATH=/app/.venv/bin:$PATH PYTHONUNBUFFERED=1 HOME=/tmp BLENDER_USER_EXTENSIONS=/app/extensions
USER 10001
EXPOSE 8000
HEALTHCHECK --interval=5s --timeout=4s --retries=10 CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://localhost:8000/readyz', timeout=3)"]
CMD ["uvicorn", "bandup_avatar.main:create_app", "--factory", "--host", "0.0.0.0", "--port", "8000", "--timeout-graceful-shutdown", "25"]
