# DHI base image path. Defaults to pulling Docker Hardened Images directly from
# dhi.io; CI or mirror setups override via --build-arg DHI_NODE=<registry>/<ns>/node
# (e.g. an org Docker Hub or JFrog mirror of DHI) so the base is sourced from wherever
# the org's Docker auth is wired, without editing this file. The :24-alpine-dev and
# :24-alpine tags are preserved across mirrors. (matches the DHI_PYTHON pattern in
# justadvancetechnology/citizen-automations.)
ARG DHI_NODE=dhi.io/node

# Build stage — DHI -dev variant ships node, npm, corepack, git and a shell
FROM ${DHI_NODE}:24-alpine-dev AS base

# Install dependencies
FROM base AS deps

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# corepack reads the pinned version from package.json's "packageManager" field,
# so a pnpm bump only ever needs a package.json edit, never a Dockerfile edit.
# `npm install -g pnpm` (the previous approach) always installs npm's current
# "latest" tag, which drifts out from under the lockfile over time.
RUN corepack enable && corepack install

RUN pnpm install --frozen-lockfile

# Build the application
FROM base AS builder

WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN corepack enable && corepack install

RUN mkdir -p public && pnpm build

# The standalone server writes its ISR/fetch cache to .next/cache at runtime.
# The DHI runtime stage has no shell, so the dir is created here in the -dev
# stage and copied in with nonroot ownership rather than via a RUN in the runner.
RUN mkdir -p .next/cache

# Production stage — DHI runtime variant is already nonroot (uid 1000 "node")
# and ships no npm, shell, or apk. The manual nonroot user, npm removal, and the
# apk upgrade + SECURITY_REFRESH cache-bust (JA-2718) are all gone: DHI patches
# the OS by construction, which removes that whole class of base-image findings.
FROM ${DHI_NODE}:24-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production

COPY --from=builder /app/public ./public
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/.next/cache ./.next/cache

EXPOSE 3000

ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
# Auth.js JWT session cookie (OIDC tokens + groups) can exceed Node's default
# 16 KB request-header limit and 431 users out, so raise it. See JA-2718.
ENV NODE_OPTIONS="--max-http-header-size=65536"

# DHI runtime images set "node" as their default command; clear it so the CMD
# below runs exactly "node server.js" regardless of the base default. The base
# already runs as the nonroot "node" user, so no USER switch is needed.
ENTRYPOINT []
CMD ["node", "server.js"]
