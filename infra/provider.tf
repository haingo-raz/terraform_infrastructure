provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project   = "ai-status-monitor"
      ManagedBy = "terraform"
    }
  }
}
