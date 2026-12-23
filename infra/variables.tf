variable "aws_region" {
  type        = string
  description = "AWS region for all resources."
  default     = "us-east-1"
}

variable "project_name" {
  type        = string
  description = "Name prefix for resources in this project."
  default     = "ai-status-monitor"
}

variable "allowed_origins" {
  type        = list(string)
  description = "Origins allowed to call the API via CORS. Defaults to any origin for the public read-only endpoint."
  default     = ["*"]
}
