output "ecr_repository_url" {
  value = aws_ecr_repository.app.repository_url
}
output "ecs_cluster_name" {
  value = aws_ecs_cluster.app.name
}
output "ecs_service_name" {
  value = try(aws_ecs_service.app[0].name, null)
}
output "candidate_http_endpoint" {
  description = "Unverified HTTP endpoint. Deployment success requires ECS and application health checks."
  value       = "http://${aws_lb.app.dns_name}"
}
output "task_execution_role_arn" {
  value = aws_iam_role.execution.arn
}
output "task_role_arn" {
  value = aws_iam_role.task.arn
}
output "task_definition_arn" {
  value = try(aws_ecs_task_definition.app[0].arn, null)
}
