output "verification_role_arn" { value = aws_iam_role.verification.arn }
output "verification_environment" { value = local.verification_environment }
output "expected_oidc_subject" { value = local.oidc_subject }
output "application_state_key" { value = local.state_key }
output "state_bucket" { value = aws_s3_bucket.state.id }
output "expected_account_id" { value = var.account_id }
# These are desired configuration outputs, not proof of external verification.
