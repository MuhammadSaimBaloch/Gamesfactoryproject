# Bootstrap is applied by an already-authorized account administrator, never by DevPilot.
# Keep its state separate from application state and preserve it during application teardown.
locals {
  name                     = "dp-${substr(sha256(var.project_id), 0, 20)}-${var.environment}"
  verification_environment = "${local.name}-verify"
  provider_arn             = "arn:aws:iam::${var.account_id}:oidc-provider/token.actions.githubusercontent.com"
  subject_repository       = var.github_ids == null ? var.repository : "${split("/", var.repository)[0]}@${var.github_ids.owner}/${split("/", var.repository)[1]}@${var.github_ids.repository}"
  oidc_subject             = "repo:${local.subject_repository}:environment:${local.verification_environment}"
  state_key                = "devpilot/${var.project_id}/${var.environment}/terraform.tfstate"
  bucket_arn               = "arn:aws:s3:::${var.state_bucket}"
  # No state-object access, cloud mutation, IAM modification or role chaining.
  verification_policy = {
    Version = "2012-10-17"
    Statement = [{
      Sid      = "InspectOnlyThisStateBucket"
      Effect   = "Allow"
      Action   = ["s3:GetBucketLocation", "s3:GetBucketVersioning", "s3:GetEncryptionConfiguration", "s3:GetBucketPublicAccessBlock", "s3:GetBucketPolicy", "s3:GetBucketPolicyStatus", "s3:GetBucketOwnershipControls"]
      Resource = local.bucket_arn
      }, {
      Sid      = "InspectOwnTrust"
      Effect   = "Allow"
      Action   = ["iam:GetRole", "iam:ListRolePolicies", "iam:ListAttachedRolePolicies", "iam:GetRolePolicy"]
      Resource = "arn:aws:iam::${var.account_id}:role/${local.verification_environment}"
      }, {
      Sid      = "InspectGitHubIssuer"
      Effect   = "Allow"
      Action   = ["iam:GetOpenIDConnectProvider"]
      Resource = local.provider_arn
    }]
  }
}
data "aws_iam_openid_connect_provider" "existing" {
  count = var.create_github_oidc_provider ? 0 : 1
  arn   = local.provider_arn
}
resource "aws_iam_openid_connect_provider" "github" {
  count          = var.create_github_oidc_provider ? 1 : 0
  url            = "https://token.actions.githubusercontent.com"
  client_id_list = ["sts.amazonaws.com"]
  lifecycle { prevent_destroy = true }
}
resource "aws_s3_bucket" "state" {
  bucket        = var.state_bucket
  force_destroy = false
  lifecycle { prevent_destroy = true }
}
resource "aws_s3_bucket_public_access_block" "state" {
  bucket                  = aws_s3_bucket.state.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}
resource "aws_s3_bucket_ownership_controls" "state" {
  bucket = aws_s3_bucket.state.id
  rule { object_ownership = "BucketOwnerEnforced" }
}
resource "aws_s3_bucket_versioning" "state" {
  bucket = aws_s3_bucket.state.id
  versioning_configuration { status = "Enabled" }
}
resource "aws_s3_bucket_server_side_encryption_configuration" "state" {
  bucket = aws_s3_bucket.state.id
  rule {
    apply_server_side_encryption_by_default { sse_algorithm = "AES256" }
  }
}
resource "aws_s3_bucket_policy" "state" {
  bucket = aws_s3_bucket.state.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Sid       = "DenyInsecureTransport"
      Effect    = "Deny"
      Principal = "*"
      Action    = "s3:*"
      Resource  = [local.bucket_arn, "${local.bucket_arn}/*"]
      Condition = { Bool = { "aws:SecureTransport" = "false" } }
    }]
  })
  depends_on = [aws_s3_bucket_public_access_block.state]
}
resource "aws_iam_role" "verification" {
  name                 = "${local.name}-verify"
  max_session_duration = 3600
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Action    = "sts:AssumeRoleWithWebIdentity"
      Principal = { Federated = local.provider_arn }
      Condition = { StringEquals = {
        "token.actions.githubusercontent.com:aud" = "sts.amazonaws.com"
        "token.actions.githubusercontent.com:ref" = "refs/heads/main"
        "token.actions.githubusercontent.com:sub" = local.oidc_subject
      } }
    }]
  })
  lifecycle {
    precondition {
      condition     = var.create_github_oidc_provider ? true : (trimprefix(data.aws_iam_openid_connect_provider.existing[0].url, "https://") == "token.actions.githubusercontent.com" && contains(data.aws_iam_openid_connect_provider.existing[0].client_id_list, "sts.amazonaws.com"))
      error_message = "The existing GitHub OIDC provider must have the expected issuer and STS audience."
    }
  }
  depends_on = [aws_iam_openid_connect_provider.github]
}
resource "aws_iam_role_policy" "verification" {
  name   = "inspect-state-bucket-settings"
  role   = aws_iam_role.verification.id
  policy = jsonencode(local.verification_policy)
}
