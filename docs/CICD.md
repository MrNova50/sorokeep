# CI/CD Integration Guide

This guide shows how to run Sorokeep checks in common CI/CD providers. Each example is copy-pasteable — replace repository-specific settings and secrets as needed.

## GitHub Actions

Create a workflow file at `.github/workflows/sorokeep.yml` with the following content:

```yaml
name: Sorokeep checks

on: [push, pull_request]

jobs:
  sorokeep:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Setup Node
        uses: actions/setup-node@v4
        with:
          node-version: '20'
      - name: Install dependencies
        run: npm ci
      - name: Run Sorokeep checks
        run: npx sorokeep
```

Notes:
- Use `npx sorokeep` to invoke the repository-installed CLI. If you build a distribution, replace with your build step.
- The job will fail if `sorokeep` exits with a non-zero status, making it suitable for gating pull requests.

## GitLab CI

Add the following to `.gitlab-ci.yml`:

```yaml
stages:
  - test

sorokeep_checks:
  image: node:20
  stage: test
  script:
    - npm ci
    - npx sorokeep
  only:
    - branches
    - merge_requests
```

Notes:
- GitLab will mark the pipeline failed if `npx sorokeep` exits non-zero.

## Bitbucket Pipelines

Add the following to `bitbucket-pipelines.yml`:

```yaml
pipelines:
  default:
    - step:
        name: Sorokeep checks
        image: node:20
        script:
          - npm ci
          - npx sorokeep
```

Notes:
- Ensure your repository has `package.json` and dependencies installed in CI so the `sorokeep` binary is available via `npx`.

## Pre-Deploy TTL Extension (GitHub Actions)

Before deploying a mainnet release, extend your contract's TTLs to prevent archival during or after the deploy. Sorokeep's `guard` command supports a one-time extension mode using `--keypair-env`:

```bash
sorokeep guard <contract-id> --keypair-env STELLAR_SECRET_KEY --target-ttl 100000
```

This performs a single-shot `ExtendFootprintTTLOp` transaction — no daemon, no persistent policy.

See the complete example workflow at [`.github/workflows/examples/pre-deploy-ttl-extension.yml`](../.github/workflows/examples/pre-deploy-ttl-extension.yml) for a ready-to-use GitHub Actions configuration that:

- Installs and builds sorokeep from the repository
- Reads the contract ID from a secret or manual workflow input
- Extends all tracked entries to 100,000 ledgers before the deploy job runs

### Required Secrets

| Secret | Required | Description |
|--------|----------|-------------|
| `STELLAR_SECRET_KEY` | Yes | Stellar secret key (`S...`) used to sign the extension transaction. Use a dedicated deploy keypair, not a personal wallet key. |
| `SOROKEEP_CONTRACT_ID` | Yes | The contract ID to extend. Can be overridden by the `workflow_dispatch` input. |
| `STELLAR_RPC_URL` | No | Custom Stellar RPC endpoint. If omitted, sorokeep uses the network default. |

**Security scoping:**

- Create a GitHub Actions [environment](https://docs.github.com/en/actions/deployment/targeting-different-environments/using-environments-for-deployment) named `production` and restrict `STELLAR_SECRET_KEY` to that environment.
- Use environment protection rules (required reviewers, wait timers) so the secret is only available on intentional deploy triggers.
- Never log the secret key — sorokeep reads it from the environment variable name only and never persists it.

## Advanced

- If Sorokeep requires environment variables (API keys, network URLs), expose them via your provider's secrets or variables and reference them in the job.
- For faster runs, cache `node_modules` between runs using each provider's cache mechanism.

If you want examples for other CI providers, open an issue or PR and I'll add them.
