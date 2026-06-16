provider "google" {
  project = var.project_id
  region  = var.region
}

variable "project_id" {
  type        = string
  description = "The GCP Project ID"
  default     = "carbon-footprint-platform"
}

variable "region" {
  type    = string
  default = "us-central1"
}

# 1. BigQuery Dataset & Table for emissions analytics
resource "google_bigquery_dataset" "sustainability" {
  dataset_id                  = "sustainability"
  friendly_name               = "Sustainability Analytics"
  description                 = "Aggregated emissions dataset for Looker Studio dashboards"
  location                    = var.region
  default_table_expiration_ms = 31536000000 # 1 year retention
}

resource "google_bigquery_table" "emissions" {
  dataset_id = google_bigquery_dataset.sustainability.dataset_id
  table_id   = "emissions"
  deletion_protection = false

  schema = <<EOF
[
  {
    "name": "hashedUserId",
    "type": "STRING",
    "mode": "REQUIRED",
    "description": "Anonymized SHA-256 hash of user ID"
  },
  {
    "name": "date",
    "type": "STRING",
    "mode": "REQUIRED",
    "description": "ISO date of emissions recording"
  },
  {
    "name": "totalCO2e",
    "type": "FLOAT",
    "mode": "REQUIRED",
    "description": "Total CO2e emissions in kg"
  },
  {
    "name": "transportCO2e",
    "type": "FLOAT",
    "mode": "NULLABLE"
  },
  {
    "name": "energyCO2e",
    "type": "FLOAT",
    "mode": "NULLABLE"
  },
  {
    "name": "dietCO2e",
    "type": "FLOAT",
    "mode": "NULLABLE"
  },
  {
    "name": "shoppingCO2e",
    "type": "FLOAT",
    "mode": "NULLABLE"
  },
  {
    "name": "travelCO2e",
    "type": "FLOAT",
    "mode": "NULLABLE"
  },
  {
    "name": "region",
    "type": "STRING",
    "mode": "NULLABLE"
  },
  {
    "name": "calculatedAt",
    "type": "TIMESTAMP",
    "mode": "REQUIRED"
  }
]
EOF
}

# 2. Secret Manager for API credentials
resource "google_secret_manager_secret" "api_secrets" {
  secret_id = "gemini-api-key"
  replication {
    auto {}
  }
}

# 3. Cloud Armor WAF Policy for security
resource "google_compute_security_policy" "waf_policy" {
  name        = "carbon-waf-policy"
  description = "WAF policy protecting API endpoints and static contents"

  # Default rule: Allow all
  rule {
    action   = "allow"
    priority = "2147483647"
    match {
      versioned_expr = "SRC_IPS_V1"
      config {
        src_ip_ranges = ["*"]
      }
    }
    description = "default rule"
  }

  # Rate limit requests to limit DDoS/Bot abuse
  rule {
    action   = "throttle"
    priority = "1000"
    match {
      versioned_expr = "SRC_IPS_V1"
      config {
        src_ip_ranges = ["*"]
      }
    }
    rate_limit_options {
      conform_action = "allow"
      exceed_action  = "deny(429)"
      rate_limit_threshold {
        count        = 100
        interval_sec = 60
      }
    }
    description = "Rate limiting for DDoS/abuse protection"
  }
}
