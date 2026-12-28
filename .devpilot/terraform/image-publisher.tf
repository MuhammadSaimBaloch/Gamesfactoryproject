# Optional dev-only publisher. No state, IAM, ECS or application runtime access.
resource "aws_iam_role" "image" {
  name                 = "${local.name}-image"
  max_session_duration = 3600
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Action    = "sts:AssumeRoleWithWebIdentity"
      Principal = { Federated = "arn:aws:iam::${var.account_id}:oidc-provider/token.actions.githubusercontent.com" }
      Condition = { StringEquals = {
        "token.actions.githubusercontent.com:aud" = "sts.amazonaws.com"
        "token.actions.githubusercontent.com:ref" = "refs/heads/main"
        "token.actions.githubusercontent.com:sub" = "repo:MuhammadSaimBaloch@183275320/Gamesfactoryproject@1424647000:environment:${local.name}-image"
      } }
    }]
  })
  lifecycle {
    precondition {
      condition     = var.environment == "dev" && local.name == "dp-982da5d2f699901939bc-dev" && var.account_id == "391891726769" && var.region == "ap-southeast-2"
      error_message = "Image publication is limited to the approved development target."
    }
  }
}
resource "aws_iam_role_policy" "image" {
  name = "publish-project-image"
  role = aws_iam_role.image.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Action    = ["ecr:GetAuthorizationToken"]
      Resource  = "*"
      Condition = { StringEquals = { "aws:RequestedRegion" = var.region } }
      }, {
      Effect   = "Allow"
      Action   = ["ecr:BatchCheckLayerAvailability", "ecr:BatchGetImage", "ecr:CompleteLayerUpload", "ecr:DescribeImages", "ecr:InitiateLayerUpload", "ecr:PutImage", "ecr:UploadLayerPart"]
      Resource = aws_ecr_repository.app.arn
    }]
  })
}
output "image_environment" { value = aws_iam_role.image.name }
