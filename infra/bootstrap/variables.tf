variable "aws_region" {
  description = "AWS region for the state bucket and CI roles."
  type        = string
  default     = "us-east-1"
}

variable "project_name" {
  description = "Name prefix for the bootstrap resources."
  type        = string
  default     = "ai-status-monitor"
}

variable "github_repository" {
  description = "GitHub repository allowed to assume the CI roles, as \"owner/name\"."
  type        = string
  # No default: set it in terraform.tfvars (git-ignored) or TF_VAR_github_repository.
}
