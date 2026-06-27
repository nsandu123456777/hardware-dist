# Chatwoot Deployment on Google Cloud Run

## Overview

This document describes the Chatwoot deployment for Zorah CRM. Chatwoot is deployed as invisible infrastructure - tenants interact with multi-channel messaging through the Zorah CRM interface without needing Chatwoot accounts.

## Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                      Google Cloud Platform                               │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌─────────────────────┐       ┌─────────────────────┐                  │
│  │   Cloud Run         │       │   Cloud Run         │                  │
│  │   zorah-crm-api     │◀─────▶│   chatwoot          │                  │
│  │   (Zorah Backend)   │       │   (Messaging Hub)   │                  │
│  └─────────────────────┘       └─────────────────────┘                  │
│           │                            │                                 │
│           │                            │                                 │
│           ▼                            ▼                                 │
│  ┌─────────────────────┐       ┌─────────────────────┐                  │
│  │   Cloud SQL         │       │   Cloud SQL         │                  │
│  │   zorah-db          │       │   chatwoot-db       │                  │
│  │   (PostgreSQL)      │       │   (PostgreSQL)      │                  │
│  └─────────────────────┘       └─────────────────────┘                  │
│                                        │                                 │
│                                        ▼                                 │
│                                ┌─────────────────────┐                  │
│                                │   Memorystore       │                  │
│                                │   chatwoot-redis    │                  │
│                                └─────────────────────┘                  │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

## Deployment Details

### Service URL
- **Chatwoot**: `https://chatwoot-172002652372.europe-west1.run.app`
- **Region**: `europe-west1`
- **Project**: `zorah-tww-platform`

### Infrastructure Components

| Component | Type | Specification | Purpose |
|-----------|------|---------------|---------|
| Cloud SQL | PostgreSQL 14 | db-f1-micro, 10GB | Chatwoot database |
| Memorystore | Redis 6.x | 1GB | Caching, job queues |
| Cloud Run | Service | 2 vCPU, 2GB RAM | Chatwoot application |
| VPC Connector | Serverless | 10.8.0.0/28 | Private network access |
| Secret Manager | Secrets | 4 secrets | Credentials storage |

### Credentials

All credentials are stored in Secret Manager:

| Secret Name | Description |
|-------------|-------------|
| `chatwoot-secret-key` | Rails SECRET_KEY_BASE |
| `chatwoot-db-password` | PostgreSQL password |
| `chatwoot-platform-api-key` | Platform API key for Zorah |

### Super Admin Access

- **URL**: `https://chatwoot-172002652372.europe-west1.run.app/super_admin`
- **Email**: `admin@zorahcrm.com`
- **Password**: `Zorah@Admin2025!` (change in production!)

## Integration with Zorah CRM

### Environment Variables

Add to Zorah backend `.env`:

```bash
CHATWOOT_BASE_URL=https://chatwoot-172002652372.europe-west1.run.app
CHATWOOT_PLATFORM_API_KEY=bMXRdk17rSxCta6hKfa9ZSt6
```

### How It Works

1. **Tenant Onboarding**: When a tenant signs up, Zorah creates a Chatwoot account via Platform API
2. **Channel Setup**: Tenant connects channels (WhatsApp, SMS) through Zorah UI
3. **Message Routing**: Chatwoot receives external messages, webhooks to Zorah
4. **Reply Handling**: Tenant replies via Zorah, routed through Chatwoot to external channel

### Platform API Usage

```bash
# Create account for new tenant
curl -X POST "$CHATWOOT_BASE_URL/platform/api/v1/accounts" \
  -H "api_access_token: $CHATWOOT_PLATFORM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"name": "Tenant Name", "locale": "en"}'

# Response: {"id": 1, "name": "Tenant Name", ...}
```

## Maintenance

### Viewing Logs

```bash
# Chatwoot application logs
gcloud logging read "resource.type=cloud_run_revision AND resource.labels.service_name=chatwoot" \
  --limit=100 --project=zorah-tww-platform

# Job execution logs
gcloud logging read "resource.type=cloud_run_job" \
  --limit=50 --project=zorah-tww-platform
```

### Running Migrations

```bash
gcloud run jobs execute chatwoot-migrate --region=europe-west1 --wait --project=zorah-tww-platform
```

### Updating Chatwoot

```bash
# Pull latest image and redeploy
gcloud run services update chatwoot \
  --image=chatwoot/chatwoot:latest \
  --region=europe-west1 \
  --project=zorah-tww-platform

# Run migrations after update
gcloud run jobs execute chatwoot-migrate --region=europe-west1 --wait --project=zorah-tww-platform
```

### Scaling

```bash
# Adjust min/max instances
gcloud run services update chatwoot \
  --min-instances=0 \
  --max-instances=5 \
  --region=europe-west1 \
  --project=zorah-tww-platform
```

## Cost Optimization

### Current Configuration

| Service | Monthly Cost (Est.) |
|---------|---------------------|
| Cloud SQL (db-f1-micro) | ~$10 |
| Memorystore (1GB) | ~$35 |
| Cloud Run (min=1, max=3) | ~$50-80 |
| **Total** | **~$95-125** |

### Cost Reduction Options

1. **Cloud Run min-instances=0**: Reduces cost but adds cold start latency
2. **Self-managed Redis**: Run in Cloud Run (more work, less reliable)
3. **Smaller Redis instance**: 1GB is minimum for Memorystore

## Troubleshooting

### Service Not Responding

```bash
# Check service status
gcloud run services describe chatwoot --region=europe-west1 --project=zorah-tww-platform

# Check recent logs
gcloud logging read "resource.type=cloud_run_revision AND resource.labels.service_name=chatwoot AND severity>=ERROR" \
  --limit=20 --project=zorah-tww-platform
```

### Database Connection Issues

```bash
# Verify Cloud SQL is running
gcloud sql instances describe chatwoot-db --project=zorah-tww-platform

# Check connection name
gcloud sql instances describe chatwoot-db --format="value(connectionName)" --project=zorah-tww-platform
```

### Redis Connection Issues

```bash
# Verify Redis instance
gcloud redis instances describe chatwoot-redis --region=europe-west1 --project=zorah-tww-platform

# Get Redis IP
gcloud redis instances describe chatwoot-redis --region=europe-west1 --format="value(host)" --project=zorah-tww-platform
```

## Security

### Network Isolation

- Chatwoot runs in private VPC
- Cloud SQL and Redis not publicly accessible
- Only Cloud Run has network access via VPC connector

### Secrets Management

- All credentials in Secret Manager
- Cloud Run has minimal IAM permissions
- Platform API key rotatable without redeployment

### Recommended Security Improvements

1. Change super admin password
2. Enable Cloud Armor for DDoS protection
3. Set up Cloud Monitoring alerts
4. Enable VPC Service Controls

## Related Documentation

- [Chatwoot Integration Guide](./CHATWOOT_INTEGRATION.md) - API usage and webhook handling
- [Email Integration Guide](./EMAIL_INTEGRATION.md) - Email provider setup
- [Background Jobs Guide](./BACKGROUND_JOBS.md) - Cloud Tasks configuration
