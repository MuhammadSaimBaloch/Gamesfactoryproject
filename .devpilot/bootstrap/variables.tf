variable "account_id" {
  type = string
  validation {
    condition     = can(regex("^[0-9]{12}$", var.account_id))
    error_message = "Use the expected 12-digit AWS account ID."
  }
}
variable "region" {
  type = string
  validation {
    condition     = contains(["us-east-1", "us-east-2", "us-west-2", "eu-west-1", "eu-central-1", "ap-south-1", "ap-southeast-1", "ap-southeast-2"], var.region)
    error_message = "Choose a supported commercial AWS region."
  }
}
variable "project_id" {
  type = string
  validation {
    condition     = can(regex("^[a-f0-9]{24}$", var.project_id))
    error_message = "Use the full DevPilot project ID."
  }
}
variable "environment" {
  type = string
  validation {
    condition     = contains(["dev", "staging", "prod"], var.environment)
    error_message = "Use dev, staging or prod."
  }
}
variable "repository" {
  type = string
  validation {
    condition     = can(regex("^[A-Za-z0-9-]+/[A-Za-z0-9_.-]+$", var.repository)) && length(var.repository) <= 140
    error_message = "Use an exact GitHub owner/repository without wildcards or subject delimiters."
  }
}
variable "github_ids" {
  type    = object({ owner = number, repository = number })
  default = null
  validation {
    condition     = var.github_ids == null ? true : alltrue([for id in values(var.github_ids) : id > 0 && id <= 9007199254740991 && id == floor(id)])
    error_message = "GitHub owner and repository must be positive integer IDs."
  }
}
variable "state_bucket" {
  type = string
  validation {
    condition     = can(regex("^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$", var.state_bucket)) && !startswith(var.state_bucket, "xn--") && !startswith(var.state_bucket, "sthree-") && !startswith(var.state_bucket, "amzn-s3-demo-") && !endswith(var.state_bucket, "--ol-s3") && !endswith(var.state_bucket, "--x-s3") && !endswith(var.state_bucket, "--table-s3") && !endswith(var.state_bucket, "-s3alias")
    error_message = "Use a valid new general-purpose S3 bucket name without reserved prefixes or suffixes."
  }
}
variable "create_github_oidc_provider" {
  type        = bool
  default     = false
  description = "Default reuses an existing account-wide GitHub provider. Set true only after an administrator confirms none exists."
}
