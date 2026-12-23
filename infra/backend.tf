# Backend settings are loaded from backend.hcl at init, keeping them out of version control.
terraform {
  backend "s3" {}
}
