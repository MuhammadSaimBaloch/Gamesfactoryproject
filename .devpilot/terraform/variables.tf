variable "account_id" {
  type        = string
  description = "Explicit destination AWS account; never inferred from platform credentials."
  validation {
    condition     = can(regex("^[0-9]{12}$", var.account_id))
    error_message = "A 12-digit AWS account ID is required."
  }
}
variable "region" {
  type = string
  validation {
    condition     = contains(["us-east-1", "us-east-2", "us-west-2", "eu-west-1", "eu-central-1", "ap-south-1", "ap-southeast-1", "ap-southeast-2"], var.region)
    error_message = "Choose an approved commercial AWS region."
  }
}
variable "project_id" {
  type = string
  validation {
    condition     = can(regex("^[a-f0-9]{24}$", var.project_id))
    error_message = "Use the DevPilot project ID."
  }
}
variable "environment" {
  type = string
  validation {
    condition     = contains(["dev", "staging", "prod"], var.environment)
    error_message = "Environment must be dev, staging or prod."
  }
}
variable "container_port" {
  type = number
  validation {
    condition     = var.container_port >= 1024 && var.container_port <= 65535 && floor(var.container_port) == var.container_port
    error_message = "Container port must be an integer from 1024 to 65535."
  }
}
variable "health_path" {
  type = string
  validation {
    condition     = can(regex("^/[A-Za-z0-9/_-]*$", var.health_path)) && length(var.health_path) <= 128
    error_message = "Use an absolute HTTP health path without a query or secret."
  }
}
variable "image_digest" {
  type        = string
  default     = null
  nullable    = true
  description = "Approved sha256 digest in this project's ECR repository. Null creates no task/service."
  validation {
    condition     = var.image_digest == null ? true : can(regex("^sha256:[a-f0-9]{64}$", var.image_digest))
    error_message = "An immutable sha256 image digest is required; mutable tags are rejected."
  }
}
