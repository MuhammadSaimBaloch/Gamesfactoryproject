# DevPilot configuration review

Source commit: d5f02485d781948d5ee112c027c344baf6742877

This PR proposes Docker, unprivileged CI, and Terraform configuration. It does not deploy infrastructure. Review all changed files and existing repository workflows before merging. Application CI requires pnpm test to succeed, builds the image, and checks HTTP /health on port 8080. Application CI has no AWS credentials or OIDC permission. A separate manual workflow verifies bootstrap with a read-only OIDC role after administrator setup.

## Before any future provisioning

Verify AWS account 391891726769 in region ap-southeast-2. Verify the encrypted, versioned S3 bucket devpilot-games-state-6b319152a80ff49ccbc3f888 and repository/environment-scoped GitHub OIDC roles with an authorized AWS administrator. For an existing deployment, retain its bootstrap state and backend key. Do not initialize a replacement bucket or migrate state as part of this review. Administrator-run bootstrap and its exact procedure are included in .devpilot/bootstrap/README.md. These files do not grant DevPilot permission to apply them. Protect deployment environments and restrict their branches. Never grant AdministratorAccess.

The Terraform configuration creates a dedicated VPC, two public subnets, an HTTP ALB, ECR, CloudWatch logs, ECS cluster and narrowly scoped runtime roles. Public task IPs avoid NAT-gateway cost; task ingress is limited to the ALB. It fixes task size at 0.25 vCPU / 512 MiB and desired count at one. An initial approved infrastructure apply without image_digest creates no ECS task/service; a separately approved update must supply an immutable sha256 digest already pushed to the generated ECR repository. No mutable tag or placeholder image is used.

ALB, public IPv4, Fargate, ECR, logs and data transfer can incur charges. Estimates are not guarantees. Configure AWS budget alerts; they are not hard spending caps. Every apply and destroy needs a reviewed plan and explicit approval. ECR force_delete is false: populated repositories must not be silently destroyed. Retain bootstrap/state history separately.

The candidate_http_endpoint output is HTTP and unverified; only actual ECS stability and health checks establish success. No certificate or HTTPS listener exists.

## Safe local checks

Run terraform -chdir=.devpilot/terraform init -backend=false -lockfile=readonly and terraform -chdir=.devpilot/terraform validate. Do not run apply until bootstrap, a real plan and cost approval are complete. Future authenticated initialization uses -backend-config=backend.hcl. Never commit state, plans, secrets or credentials.

## Operator-assisted first release

Use the DevPilot operator guide. After bootstrap, review a base plan including the image role and ALB costs. Protect the -image environment with an exact default branch policy before applying. Run DevPilot publish reviewed image manually using the reviewed commit and explicit storage approval. Compare its digest with the separate service plan before authorizing any ECS service. No cloud release follows from a PR or a verification report.
