data "archive_file" "collector" {
  type        = "zip"
  source_file = "${path.module}/../collector/dist/collector.cjs"
  output_path = "${path.module}/build/collector.zip"
}

data "archive_file" "api" {
  type        = "zip"
  source_file = "${path.module}/../collector/dist/api.cjs"
  output_path = "${path.module}/build/api.zip"
}

resource "aws_cloudwatch_log_group" "collector" {
  name              = "/aws/lambda/${local.collector_function_name}"
  retention_in_days = 14
}

resource "aws_cloudwatch_log_group" "api" {
  name              = "/aws/lambda/${local.api_function_name}"
  retention_in_days = 14
}

resource "aws_lambda_function" "collector" {
  function_name    = local.collector_function_name
  role             = aws_iam_role.collector.arn
  runtime          = "nodejs22.x"
  handler          = "collector.handler"
  filename         = data.archive_file.collector.output_path
  source_code_hash = data.archive_file.collector.output_base64sha256
  memory_size      = 256
  timeout          = 60

  environment {
    variables = {
      TABLE_NAME = aws_dynamodb_table.status.name
    }
  }

  depends_on = [aws_cloudwatch_log_group.collector]
}

resource "aws_lambda_function" "api" {
  function_name    = local.api_function_name
  role             = aws_iam_role.api.arn
  runtime          = "nodejs22.x"
  handler          = "api.handler"
  filename         = data.archive_file.api.output_path
  source_code_hash = data.archive_file.api.output_base64sha256
  memory_size      = 256
  timeout          = 10

  environment {
    variables = {
      TABLE_NAME = aws_dynamodb_table.status.name
    }
  }

  depends_on = [aws_cloudwatch_log_group.api]
}
