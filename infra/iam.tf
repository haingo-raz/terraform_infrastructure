data "aws_iam_policy_document" "lambda_assume" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "collector" {
  name               = "${var.project_name}-collector-role"
  assume_role_policy = data.aws_iam_policy_document.lambda_assume.json
}

resource "aws_iam_role" "api" {
  name               = "${var.project_name}-api-role"
  assume_role_policy = data.aws_iam_policy_document.lambda_assume.json
}

# Managed policy that lets each function write to CloudWatch Logs.
resource "aws_iam_role_policy_attachment" "collector_logs" {
  role       = aws_iam_role.collector.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

resource "aws_iam_role_policy_attachment" "api_logs" {
  role       = aws_iam_role.api.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

# Collector writes and reads the one table.
data "aws_iam_policy_document" "collector_ddb" {
  statement {
    actions = [
      "dynamodb:PutItem",
      "dynamodb:UpdateItem",
      "dynamodb:GetItem",
      "dynamodb:Query",
    ]
    resources = [aws_dynamodb_table.status.arn]
  }
}

resource "aws_iam_role_policy" "collector_ddb" {
  name   = "dynamodb-write"
  role   = aws_iam_role.collector.id
  policy = data.aws_iam_policy_document.collector_ddb.json
}

# API only reads the one table.
data "aws_iam_policy_document" "api_ddb" {
  statement {
    actions   = ["dynamodb:GetItem", "dynamodb:Query"]
    resources = [aws_dynamodb_table.status.arn]
  }
}

resource "aws_iam_role_policy" "api_ddb" {
  name   = "dynamodb-read"
  role   = aws_iam_role.api.id
  policy = data.aws_iam_policy_document.api_ddb.json
}
