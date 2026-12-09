.PHONY: run setup build test lint lint-knip lint-eslint lint-tsc ensure-env validate-env

run: validate-env
	pnpm dev

setup: ensure-env
	pnpm install

build:
	pnpm build

test: ## Run unit tests
	@echo "🧪 Running tests..."
	@pnpm vitest run

lint: lint-knip lint-eslint lint-tsc ## Run all linting checks

lint-knip: ## Check for unused exports and files
	@echo "🔍 Checking for unused exports and files..."
	@npm run knip

lint-eslint: ## Run ESLint
	@echo "🔍 Running ESLint..."
	@pnpm lint

lint-tsc: ## Run TypeScript type checking
	@echo "🔍 Running TypeScript type check..."
	@npx tsc --noEmit

ensure-env:
	@if [ ! -f .env.local ]; then \
		echo "Creating .env.local from template..."; \
		cp .env.local.example .env.local; \
		echo "Generating AUTH_SECRET..."; \
		npx auth secret; \
		echo ""; \
		echo "⚠️  Please configure .env.local:"; \
		echo "   - JAS_SERVICE_API_KEY  (OIDC config is fetched from the JAS API with it)"; \
		echo ""; \
	fi

validate-env: ensure-env
	@missing=""; \
	if [ ! -f .env.local ]; then \
		echo "Error: .env.local file not found"; \
		exit 1; \
	fi; \
	. ./.env.local; \
	if [ -z "$$AUTH_SECRET" ]; then missing="$$missing AUTH_SECRET"; fi; \
	if [ -z "$$JAS_SERVICE_API_KEY" ]; then missing="$$missing JAS_SERVICE_API_KEY"; fi; \
	if [ -n "$$missing" ]; then \
		echo ""; \
		echo "Error: Missing required environment variables in .env.local:"; \
		for var in $$missing; do echo "  - $$var"; done; \
		echo ""; \
		echo "Please configure these values before running the application."; \
		echo ""; \
		exit 1; \
	fi
