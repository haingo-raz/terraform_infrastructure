output "site_url" {
  description = "Public HTTPS URL of the dashboard."
  value       = "https://${aws_cloudfront_distribution.site.domain_name}"
}

output "distribution_id" {
  description = "CloudFront distribution ID, used to invalidate the cache after a deploy."
  value       = aws_cloudfront_distribution.site.id
}

output "site_bucket_name" {
  description = "S3 bucket that holds the built site."
  value       = aws_s3_bucket.site.bucket
}

output "collector_function_name" {
  description = "Collector Lambda name, used to invoke it manually or from CI."
  value       = aws_lambda_function.collector.function_name
}

output "table_name" {
  description = "DynamoDB table name."
  value       = aws_dynamodb_table.status.name
}
