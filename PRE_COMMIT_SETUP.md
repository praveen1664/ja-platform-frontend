# Pre-Commit Hook Setup

This project uses:
- **Makefile** - Defines all linting commands
- **pre-commit** - Runs `make lint` before each commit

## Installation

### 1. Install pre-commit

**macOS:**
```bash
brew install pre-commit
```

**Or using pip:**
```bash
pip install pre-commit
```

### 2. Install the git hooks

```bash
pre-commit install
```

This will install the hooks defined in `.pre-commit-config.yaml`.

## What Gets Checked

When you commit, `make lint` runs:

1. **knip** - Check for unused exports and files
2. **ESLint** - Code quality checks
3. **TypeScript** - Type checking with `tsc --noEmit`

## Running Manually

```bash
# Run all linting checks via Makefile
make lint

# Run individual checks
make lint-knip      # Check for unused code
make lint-eslint    # Run ESLint
make lint-tsc       # TypeScript type check

# Or via pre-commit
pre-commit run --all-files
```

## Configuration

**Makefile** - Edit linting commands:
```makefile
lint: lint-knip lint-eslint lint-tsc

lint-knip:
	npm run knip

lint-eslint:
	pnpm lint

lint-tsc:
	npx tsc --noEmit
```

**knip.json** - Configure unused code detection:
```json
{
  "exclude": ["types", "nsTypes", "duplicates"]
}
```

**.pre-commit-config.yaml** - Just calls `make lint`:
```yaml
- id: lint
  entry: make lint
```

## Skipping Hooks (Emergency Only)

```bash
# Skip all pre-commit hooks
git commit --no-verify -m "message"

# Skip specific hook
SKIP=lint git commit -m "message"
```

## CI/CD Integration

```yaml
# GitHub Actions
- name: Run linting checks
  run: make lint
```

Or with pre-commit:
```yaml
- name: Install pre-commit
  run: pip install pre-commit

- name: Run pre-commit
  run: pre-commit run --all-files
```

## Troubleshooting

**Hooks not running:**
```bash
pre-commit uninstall
pre-commit install
```

**Test manually:**
```bash
make lint
```

**Verbose output:**
```bash
pre-commit run --all-files --verbose
```
