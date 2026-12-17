resource "aws_vpc" "ashley" {
  cidr_block           = "10.77.0.0/16"
  enable_dns_hostnames = true
  tags                 = { Name = "ashley" }
}

resource "aws_internet_gateway" "ashley" {
  vpc_id = aws_vpc.ashley.id
  tags   = { Name = "ashley" }
}

resource "aws_subnet" "ashley" {
  vpc_id                  = aws_vpc.ashley.id
  cidr_block              = "10.77.1.0/24"
  availability_zone       = "eu-central-1a"
  map_public_ip_on_launch = true
  tags                    = { Name = "ashley" }
}

resource "aws_route_table" "ashley" {
  vpc_id = aws_vpc.ashley.id
  tags   = { Name = "ashley" }

  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.ashley.id
  }
}

resource "aws_route_table_association" "ashley" {
  subnet_id      = aws_subnet.ashley.id
  route_table_id = aws_route_table.ashley.id
}

data "aws_ec2_managed_prefix_list" "cloudfront" {
  name = "com.amazonaws.global.cloudfront.origin-facing"
}

resource "aws_security_group" "server" {
  name_prefix = "ashley-server-"
  description = "Samo CloudFront moze do servera"
  vpc_id      = aws_vpc.ashley.id

  ingress {
    from_port       = 8000
    to_port         = 8000
    protocol        = "tcp"
    prefix_list_ids = [data.aws_ec2_managed_prefix_list.cloudfront.id]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  lifecycle {
    create_before_destroy = true
  }
}

data "aws_caller_identity" "ja" {}

data "aws_iam_policy_document" "ec2" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["ec2.amazonaws.com"]
    }
  }
}

data "aws_iam_policy_document" "pokretanje" {
  statement {
    actions   = ["s3:ListBucket"]
    resources = [aws_s3_bucket.kod.arn]
  }

  statement {
    actions   = ["s3:GetObject"]
    resources = ["${aws_s3_bucket.kod.arn}/*"]
  }

  statement {
    actions   = ["ssm:GetParameter"]
    resources = ["arn:aws:ssm:eu-central-1:${data.aws_caller_identity.ja.account_id}:parameter/ashley/*"]
  }
}

resource "aws_iam_role" "server" {
  name               = "ashley-server"
  assume_role_policy = data.aws_iam_policy_document.ec2.json
}

resource "aws_iam_role_policy" "pokretanje" {
  name   = "pokretanje"
  role   = aws_iam_role.server.id
  policy = data.aws_iam_policy_document.pokretanje.json
}

resource "aws_iam_role_policy_attachment" "snimci" {
  role       = aws_iam_role.server.name
  policy_arn = aws_iam_policy.server.arn
}

resource "aws_iam_role_policy_attachment" "ssm" {
  role       = aws_iam_role.server.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore"
}

resource "aws_iam_instance_profile" "server" {
  name = "ashley-server"
  role = aws_iam_role.server.name
}

data "aws_ssm_parameter" "ami" {
  name = "/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64"
}

resource "aws_instance" "server" {
  ami                    = data.aws_ssm_parameter.ami.insecure_value
  instance_type          = var.velicina
  subnet_id              = aws_subnet.ashley.id
  vpc_security_group_ids = [aws_security_group.server.id]
  iam_instance_profile   = aws_iam_instance_profile.server.name
  tags                   = { Name = "ashley-server" }

  user_data = templatefile("${path.module}/server.sh", {
    kod    = aws_s3_bucket.kod.id
    snimci = aws_s3_bucket.snimci.id
  })

  metadata_options {
    http_tokens = "required"
  }

  root_block_device {
    volume_type = "gp3"
    volume_size = 30
    encrypted   = true
  }

  lifecycle {
    ignore_changes = [ami, user_data]
  }

  depends_on = [aws_route_table_association.ashley]
}

resource "aws_cloudfront_vpc_origin" "server" {
  vpc_origin_endpoint_config {
    name                   = "ashley-server"
    arn                    = aws_instance.server.arn
    http_port              = 8000
    https_port             = 443
    origin_protocol_policy = "http-only"

    origin_ssl_protocols {
      items    = ["TLSv1.2"]
      quantity = 1
    }
  }
}

data "aws_cloudfront_cache_policy" "bez" {
  name = "Managed-CachingDisabled"
}

data "aws_cloudfront_origin_request_policy" "sve" {
  name = "Managed-AllViewerExceptHostHeader"
}

data "aws_cloudfront_response_headers_policy" "zastita" {
  name = "Managed-SecurityHeadersPolicy"
}

resource "aws_cloudfront_distribution" "sajt" {
  enabled         = true
  is_ipv6_enabled = true
  comment         = "Ashley"
  price_class     = "PriceClass_100"
  http_version    = "http2and3"

  origin {
    origin_id   = "server"
    domain_name = aws_instance.server.private_dns

    vpc_origin_config {
      vpc_origin_id            = aws_cloudfront_vpc_origin.server.id
      origin_read_timeout      = 60
      origin_keepalive_timeout = 60
    }
  }

  default_cache_behavior {
    target_origin_id           = "server"
    viewer_protocol_policy     = "redirect-to-https"
    allowed_methods            = ["GET", "HEAD", "OPTIONS", "PUT", "POST", "PATCH", "DELETE"]
    cached_methods             = ["GET", "HEAD"]
    cache_policy_id            = data.aws_cloudfront_cache_policy.bez.id
    origin_request_policy_id   = data.aws_cloudfront_origin_request_policy.sve.id
    response_headers_policy_id = data.aws_cloudfront_response_headers_policy.zastita.id
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  viewer_certificate {
    cloudfront_default_certificate = true
  }
}
