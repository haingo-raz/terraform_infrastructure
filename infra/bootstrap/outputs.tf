output "state_bucket_name" {
  description = "S3 bucket for the main stack's remote state. Put it in infra/backend.hcl."
  value       = aws_s3_bucket.state.bucket
}

output "oidc_provider_arn" {
  description = "ARN of the GitHub OIDC provider."
  value       = aws_iam_openid_connect_provider.github.arn
}

output "plan_role_arn" {
  description = "Role for pull-request plans. Store as the AWS_PLAN_ROLE_ARN secret."
  value       = aws_iam_role.plan.arn
}

output "apply_role_arn" {
  description = "Role for production applies. Store as the AWS_APPLY_ROLE_ARN secret."
  value       = aws_iam_role.apply.arn
}
