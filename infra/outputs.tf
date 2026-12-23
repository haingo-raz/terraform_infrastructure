output "api_url" {
  description = "Base HTTPS URL of the status API. The dashboard calls <api_url>/api/status."
  value       = aws_apigatewayv2_api.status.api_endpoint
}

output "collector_function_name" {
  description = "Collector Lambda name, used to invoke it manually or from CI."
  value       = aws_lambda_function.collector.function_name
}

output "table_name" {
  description = "DynamoDB table name."
  value       = aws_dynamodb_table.status.name
}
