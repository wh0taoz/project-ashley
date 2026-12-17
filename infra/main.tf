resource "aws_s3_bucket" "snimci" {
  bucket_prefix = "ashley-snimci-"

  lifecycle {
    prevent_destroy = true
  }
}

resource "aws_s3_bucket" "kod" {
  bucket_prefix = "ashley-kod-"
  force_destroy = true
}

resource "aws_s3_bucket_public_access_block" "kod" {
  bucket                  = aws_s3_bucket.kod.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_public_access_block" "snimci" {
  bucket                  = aws_s3_bucket.snimci.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_server_side_encryption_configuration" "snimci" {
  bucket = aws_s3_bucket.snimci.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

data "aws_iam_policy_document" "samo_https" {
  statement {
    effect    = "Deny"
    actions   = ["s3:*"]
    resources = [aws_s3_bucket.snimci.arn, "${aws_s3_bucket.snimci.arn}/*"]

    principals {
      type        = "*"
      identifiers = ["*"]
    }

    condition {
      test     = "Bool"
      variable = "aws:SecureTransport"
      values   = ["false"]
    }
  }
}

resource "aws_s3_bucket_policy" "snimci" {
  bucket     = aws_s3_bucket.snimci.id
  policy     = data.aws_iam_policy_document.samo_https.json
  depends_on = [aws_s3_bucket_public_access_block.snimci]
}

data "aws_iam_policy_document" "server" {
  statement {
    actions   = ["s3:ListBucket"]
    resources = [aws_s3_bucket.snimci.arn]
  }

  statement {
    actions   = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"]
    resources = ["${aws_s3_bucket.snimci.arn}/*"]
  }
}

resource "aws_iam_policy" "server" {
  name   = "ashley-server"
  policy = data.aws_iam_policy_document.server.json
}
