terraform {
  required_version = ">= 1.17.2, < 2.0.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "6.73.0"
    }
  }
}

provider "aws" {
  region              = var.region
  allowed_account_ids = [var.account_id]
  default_tags {
    tags = {
      ManagedBy   = "DevPilot"
      Project     = var.project_id
      Environment = var.environment
    }
  }
}

terraform {
  backend "s3" {}
}
