output "bucket" {
  value = aws_s3_bucket.snimci.id
}

output "dozvola_servera" {
  value = aws_iam_policy.server.arn
}

output "kod" {
  value = aws_s3_bucket.kod.id
}

output "server" {
  value = aws_instance.server.id
}

output "adresa" {
  value = "https://${aws_cloudfront_distribution.sajt.domain_name}"
}
