locals {
  oidc_host  = "token.actions.githubusercontent.com"
  repo_owner = split("/", var.github_repository)[0]
  repo_name  = split("/", var.github_repository)[1]

  # GitHub may send the OIDC subject with or without immutable owner/repo IDs
  # (repo:OWNER@<id>/REPO@<id>:...), so match both forms with StringLike.
  sub_pull_request = [
    "repo:${local.repo_owner}/${local.repo_name}:pull_request",
    "repo:${local.repo_owner}@*/${local.repo_name}@*:pull_request",
  ]
  sub_production = [
    "repo:${local.repo_owner}/${local.repo_name}:environment:production",
    "repo:${local.repo_owner}@*/${local.repo_name}@*:environment:production",
  ]
}

# --- Shared state access: both roles read and write the Terraform state. ---
data "aws_iam_policy_document" "state_access" {
  statement {
    actions   = ["s3:ListBucket"]
    resources = [aws_s3_bucket.state.arn]
  }
  statement {
    actions   = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"]
    resources = ["${aws_s3_bucket.state.arn}/*"]
  }
}

# --- Plan role: assumed by pull-request runs, read-only plus state access. ---
data "aws_iam_policy_document" "plan_trust" {
  statement {
    actions = ["sts:AssumeRoleWithWebIdentity"]
    principals {
      type        = "Federated"
      identifiers = [aws_iam_openid_connect_provider.github.arn]
    }
    condition {
      test     = "StringEquals"
      variable = "${local.oidc_host}:aud"
      values   = ["sts.amazonaws.com"]
    }
    condition {
      test     = "StringLike"
      variable = "${local.oidc_host}:sub"
      values   = local.sub_pull_request
    }
  }
}

resource "aws_iam_role" "plan" {
  name               = "${var.project_name}-gha-plan"
  assume_role_policy = data.aws_iam_policy_document.plan_trust.json
}

resource "aws_iam_role_policy_attachment" "plan_readonly" {
  role       = aws_iam_role.plan.name
  policy_arn = "arn:aws:iam::aws:policy/ReadOnlyAccess"
}

resource "aws_iam_role_policy" "plan_state" {
  name   = "terraform-state"
  role   = aws_iam_role.plan.id
  policy = data.aws_iam_policy_document.state_access.json
}

# --- Apply role: assumed by the production environment, can change infra. ---
data "aws_iam_policy_document" "apply_trust" {
  statement {
    actions = ["sts:AssumeRoleWithWebIdentity"]
    principals {
      type        = "Federated"
      identifiers = [aws_iam_openid_connect_provider.github.arn]
    }
    condition {
      test     = "StringEquals"
      variable = "${local.oidc_host}:aud"
      values   = ["sts.amazonaws.com"]
    }
    condition {
      test     = "StringLike"
      variable = "${local.oidc_host}:sub"
      values   = local.sub_production
    }
  }
}

resource "aws_iam_role" "apply" {
  name               = "${var.project_name}-gha-apply"
  assume_role_policy = data.aws_iam_policy_document.apply_trust.json
}

resource "aws_iam_role_policy" "apply_state" {
  name   = "terraform-state"
  role   = aws_iam_role.apply.id
  policy = data.aws_iam_policy_document.state_access.json
}

# Scoped to the service namespaces this project manages; tighten once stable.
data "aws_iam_policy_document" "apply_resources" {
  statement {
    sid = "ServiceManagement"
    actions = [
      "s3:*",
      "dynamodb:*",
      "lambda:*",
      "logs:*",
      "events:*",
      "apigateway:*",
      "cloudfront:*",
    ]
    resources = ["*"]
  }

  statement {
    sid = "IamForLambdaRoles"
    actions = [
      "iam:CreateRole",
      "iam:DeleteRole",
      "iam:GetRole",
      "iam:PassRole",
      "iam:TagRole",
      "iam:UntagRole",
      "iam:ListRolePolicies",
      "iam:ListAttachedRolePolicies",
      "iam:AttachRolePolicy",
      "iam:DetachRolePolicy",
      "iam:PutRolePolicy",
      "iam:DeleteRolePolicy",
      "iam:GetRolePolicy",
    ]
    resources = ["*"]
  }
}

resource "aws_iam_role_policy" "apply_resources" {
  name   = "service-management"
  role   = aws_iam_role.apply.id
  policy = data.aws_iam_policy_document.apply_resources.json
}
