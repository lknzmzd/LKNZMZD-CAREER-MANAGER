FROM node:22-bookworm-slim AS ui
WORKDIR /build
COPY frontend/package.json frontend/package-lock.json frontend/tsconfig.json frontend/index.html ./
RUN npm ci --no-audit --no-fund
COPY frontend/src ./src
COPY frontend/public ./public
COPY frontend/notices.mjs ./
RUN npm run build:server

FROM python:3.12-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY backend/requirements.txt /tmp/requirements.txt
RUN pip install --no-cache-dir -r /tmp/requirements.txt && useradd --system --uid 10001 career
COPY backend ./backend
COPY --from=ui /build/dist-server ./frontend/dist-server
USER 10001
EXPOSE 8080
CMD ["sh", "-c", "python -m backend.migrate && exec python -m uvicorn backend.app:make_app --factory --host 0.0.0.0 --port 8080 --no-access-log"]
