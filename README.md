# AI Service Status Monitor

A serverless application that collects the public status of AI and developer-tool
providers once a day, stores daily snapshots, and serves them on a static
dashboard. All infrastructure is defined in Terraform and deployed by GitHub
Actions using short-lived OIDC credentials.

## Overview

- A scheduled job fetches each provider's public status feed, validates it,
  computes recent availability, and writes a dated snapshot to DynamoDB.
- A read API returns the latest snapshots as JSON.
- A static Next.js dashboard renders the current status and recent incidents,
  hosted on Vercel and reading the API over HTTPS.

## Architecture

```mermaid
flowchart LR
  EB[EventBridge schedule] --> COL[Collector Lambda]
  COL --> DDB[(DynamoDB)]
  USER[Browser] --> VERCEL[Vercel static site]
  USER -->|/api/status| APIGW[API Gateway HTTP API] --> API[API Lambda] --> DDB
```

| Layer | Service |
| --- | --- |
| Schedule | Amazon EventBridge (daily cron) |
| Compute | AWS Lambda (`nodejs22.x`) — a collector and a read API |
| Storage | Amazon DynamoDB (single table, on-demand, TTL) |
| API | Amazon API Gateway (HTTP API, CORS-enabled) |
| Hosting | Vercel (static site, HTTPS/CDN) |
| State & CI identity | S3 (Terraform state) + IAM OpenID Connect provider |

## Tech stack

- [Terraform](https://developer.hashicorp.com/terraform) with the
  [AWS provider](https://registry.terraform.io/providers/hashicorp/aws/latest/docs)
- [TypeScript](https://www.typescriptlang.org/) on
  [AWS Lambda](https://docs.aws.amazon.com/lambda/), bundled with
  [esbuild](https://esbuild.github.io/)
- [AWS SDK for JavaScript v3](https://docs.aws.amazon.com/sdk-for-javascript/v3/developer-guide/welcome.html)
  (DynamoDB) and [Zod](https://zod.dev/) for feed validation
- [Next.js](https://nextjs.org/) (App Router, static export) with
  [React](https://react.dev/), hosted on [Vercel](https://vercel.com/)
- [Vitest](https://vitest.dev/) for unit tests
- [GitHub Actions](https://docs.github.com/actions) for CI/CD

## Repository layout

```
.
├── collector/        # TypeScript Lambda handlers: collector + read API
├── dashboard/        # Next.js static-export dashboard
├── infra/            # Terraform: application stack
│   └── bootstrap/    # Terraform: state backend + GitHub OIDC roles (run once)
└── .github/workflows # CI, plan-on-PR, deploy, teardown
```

## Prerequisites

Install these and make sure each is on your `PATH`:

- [Git](https://git-scm.com/downloads)
- [Node.js](https://nodejs.org/) 22 or newer (matches the Lambda runtime)
- [Terraform](https://developer.hashicorp.com/terraform/install) 1.10 or newer
- [AWS CLI v2](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html)
- An [AWS account](https://aws.amazon.com/) with credentials configured
  (`aws configure`) for the backend
- A [Vercel account](https://vercel.com/) for hosting the dashboard

## Local development

Clone the repository:

```bash
git clone <repository-url>
cd terraform_infrastructure
```

### Collector (TypeScript / Lambda)

```bash
cd collector
npm ci
npm run typecheck
npm test
npm run build      # bundles the Lambda artifacts into collector/build
```

### Dashboard (Next.js)

```bash
cd dashboard
npm ci
npm run dev        # http://localhost:3000 (uses sample data when no API is set)
npm run lint
npm run build      # static export to dashboard/out
```

### Terraform

Validate without touching any cloud state:

```bash
terraform -chdir=infra fmt -check -recursive
terraform -chdir=infra init -backend=false
terraform -chdir=infra validate
```

## Configuration

Secrets and account-specific values are kept out of version control. Each
component ships an `*.example` file showing the expected shape; copy it and fill
in your own values.

| Copy | To | Purpose |
| --- | --- | --- |
| `dashboard/.env.local.example` | `dashboard/.env.local` | API base URL for local dev |
| `infra/backend.hcl.example` | `infra/backend.hcl` | Terraform S3 state backend settings |
| `infra/bootstrap/terraform.tfvars.example` | `infra/bootstrap/terraform.tfvars` | Bootstrap inputs (region, repository) |

## Deployment

### 1. Bootstrap (once per account)

The bootstrap stack creates the Terraform state bucket, the GitHub OIDC
provider, and two least-privilege CI roles (plan and apply). It uses local
state and is applied manually:

```bash
cd infra/bootstrap
cp terraform.tfvars.example terraform.tfvars   # set region + repository
terraform init
terraform apply
```

### 2. GitHub configuration

In the repository settings, add:

- **Secrets:** `AWS_PLAN_ROLE_ARN`, `AWS_APPLY_ROLE_ARN`, `TF_STATE_BUCKET`
  (values are output by the bootstrap stack)
- **Variable:** `AWS_REGION`
- **Environment:** `production` (used by the apply and deploy jobs)

### 3. Continuous delivery (backend)

- **Pull request** → `terraform plan` runs with the read-only plan role and
  posts a summary.
- **Merge to `main`** → the deploy workflow assumes the apply role, applies the
  stack, and seeds the first data snapshot.
- **Teardown** is a manual workflow that destroys the application stack.

Authentication uses GitHub's OIDC token exchanged for a short-lived AWS role
session via `sts:AssumeRoleWithWebIdentity`.

### 4. Dashboard (Vercel)

Import the repository into Vercel with the project root set to `dashboard/`,
and add an environment variable `NEXT_PUBLIC_API_BASE` with the API base URL
(the `api_url` Terraform output). Vercel builds the static export and serves it
over HTTPS; the CORS-enabled API accepts the browser's cross-origin requests.

## Data sources

Status is read from each provider's public Statuspage v2 feeds
(`/api/v2/summary.json` and `/api/v2/incidents.json`):

- [OpenAI](https://status.openai.com)
- [Claude (Anthropic)](https://status.claude.com)
- [GitHub](https://www.githubstatus.com)
- [Vercel](https://www.vercel-status.com)
