# Chatwoot Production Setup Guide

This guide covers setting up a self-hosted Chatwoot instance on Google Cloud Platform for use with Zorah CRM's multi-channel messaging feature.

## Overview

Chatwoot is the infrastructure that powers Zorah CRM's communication channels (WhatsApp, SMS, Facebook, Instagram, Telegram, Web Chat). Users never see Chatwoot - it runs invisibly behind the scenes.

### Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                                                                             │
│   External Services              Chatwoot Server              Zorah CRM     │
│   ┌──────────────┐              ┌──────────────┐           ┌────────────┐  │
│   │  WhatsApp    │──────────────│              │           │            │  │
│   │  (Twilio)    │              │   Platform   │◄──────────│  Backend   │  │
│   ├──────────────┤              │     API      │           │            │  │
│   │  Facebook    │──────────────│              │──────────►│  Webhooks  │  │
│   │  Messenger   │              │   Webhooks   │           │            │  │
│   ├──────────────┤              │              │           │            │  │
│   │  Instagram   │──────────────│   Database   │           │  Frontend  │  │
│   ├──────────────┤              │   (Postgres) │           │  (Settings │  │
│   │  Telegram    │──────────────│              │           │   → Integ) │  │
│   ├──────────────┤              │   Redis      │           │            │  │
│   │  SMS         │──────────────│              │           │            │  │
│   │  (Twilio)    │              │   Sidekiq    │           │            │  │
│   └──────────────┘              └──────────────┘           └────────────┘  │
│                                                                             │
│   Your VM: chat.yourdomain.com   Port 443 (HTTPS)                          │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### What Gets Created

| Resource | Purpose | Monthly Cost |
|----------|---------|--------------|
| Compute Engine VM (e2-medium) | Runs Chatwoot | ~$25-35 |
| Boot Disk (50GB SSD) | Storage | ~$5 |
| Static IP Address | Fixed IP for DNS | ~$3 |
| **Total** | | **~$35-45/month** |

---

## Prerequisites

Before starting, you need:

- [ ] Google Cloud account with billing enabled
- [ ] `gcloud` CLI installed and authenticated
- [ ] A domain name (e.g., `zorahcrm.com`)
- [ ] Access to your domain's DNS settings
- [ ] SendGrid, Mailgun, or other SMTP credentials (for email notifications)

---

## Step 1: Create the Compute Engine VM

### 1.1 Set your GCP project

```bash
gcloud config set project zorah-tww-platform
```

### 1.2 Create firewall rules (if not exist)

```bash
# Allow HTTP traffic
gcloud compute firewall-rules create allow-http \
  --allow tcp:80 \
  --target-tags http-server \
  --description "Allow HTTP traffic" \
  --direction INGRESS \
  2>/dev/null || echo "HTTP rule may already exist"

# Allow HTTPS traffic
gcloud compute firewall-rules create allow-https \
  --allow tcp:443 \
  --target-tags https-server \
  --description "Allow HTTPS traffic" \
  --direction INGRESS \
  2>/dev/null || echo "HTTPS rule may already exist"
```

### 1.3 Create the VM

```bash
gcloud compute instances create chatwoot-prod \
  --zone=europe-west1-b \
  --machine-type=e2-medium \
  --image-family=ubuntu-2204-lts \
  --image-project=ubuntu-os-cloud \
  --boot-disk-size=50GB \
  --boot-disk-type=pd-ssd \
  --tags=http-server,https-server \
  --metadata=startup-script='#!/bin/bash
    apt-get update
    apt-get install -y apt-transport-https ca-certificates curl software-properties-common
  '
```

### 1.4 Reserve a static IP

```bash
# Create static IP
gcloud compute addresses create chatwoot-ip \
  --region=europe-west1

# Get the IP address
gcloud compute addresses describe chatwoot-ip \
  --region=europe-west1 \
  --format="get(address)"

# Assign to VM
gcloud compute instances delete-access-config chatwoot-prod \
  --zone=europe-west1-b \
  --access-config-name="external-nat"

gcloud compute instances add-access-config chatwoot-prod \
  --zone=europe-west1-b \
  --address=$(gcloud compute addresses describe chatwoot-ip --region=europe-west1 --format="get(address)")
```

**Save this IP address** - you'll need it for DNS configuration.

---

## Step 2: Configure DNS

Add an A record in your domain's DNS settings:

| Type | Name | Value | TTL |
|------|------|-------|-----|
| A | chat | YOUR_STATIC_IP | 300 |

Example: If your domain is `zorahcrm.com` and IP is `35.123.45.67`:
- `chat.zorahcrm.com` → `35.123.45.67`

**Wait 5-10 minutes** for DNS propagation before proceeding.

Verify:
```bash
nslookup chat.yourdomain.com
# Should return your static IP
```

---

## Step 3: Install Docker on the VM

### 3.1 SSH into the VM

```bash
gcloud compute ssh chatwoot-prod --zone=europe-west1-b
```

### 3.2 Install Docker

```bash
# Update packages
sudo apt-get update
sudo apt-get upgrade -y

# Install Docker
curl -fsSL https://get.docker.com | sh

# Add your user to docker group
sudo usermod -aG docker $USER

# Apply group changes (or logout/login)
newgrp docker

# Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# Verify installation
docker --version
docker-compose --version
```

---

## Step 4: Install Chatwoot

### 4.1 Download and run Chatwoot installer

```bash
# Download installer
cd ~
wget https://get.chatwoot.app/linux/install.sh
chmod +x install.sh

# Run installer
sudo ./install.sh --install
```

The installer will prompt for:
- **Domain**: Enter your domain (e.g., `chat.zorahcrm.com`)
- **SSL**: Choose Let's Encrypt (free, automatic)
- **Email for SSL**: Your email for certificate notifications

### 4.2 Configure environment

Edit the Chatwoot environment file:

```bash
sudo nano /root/chatwoot/.env
```

Update these settings:

```bash
# ===========================================
# CORE SETTINGS
# ===========================================

# Your domain
FRONTEND_URL=https://chat.yourdomain.com

# Secret key (generate a new one!)
# Run: openssl rand -hex 64
SECRET_KEY_BASE=YOUR_GENERATED_SECRET_KEY

# ===========================================
# EMAIL SETTINGS (Required for notifications)
# ===========================================

# Using SendGrid (recommended)
SMTP_ADDRESS=smtp.sendgrid.net
SMTP_PORT=587
SMTP_AUTHENTICATION=plain
SMTP_ENABLE_STARTTLS_AUTO=true
SMTP_USERNAME=apikey
SMTP_PASSWORD=your-sendgrid-api-key
SMTP_DOMAIN=yourdomain.com
MAILER_SENDER_EMAIL=Chatwoot <chat@yourdomain.com>

# OR using Gmail (for testing only)
# SMTP_ADDRESS=smtp.gmail.com
# SMTP_PORT=587
# SMTP_USERNAME=your-email@gmail.com
# SMTP_PASSWORD=your-app-password

# ===========================================
# SECURITY SETTINGS
# ===========================================

# Force SSL
FORCE_SSL=true

# Disable public signups (users are created via Zorah CRM)
ENABLE_ACCOUNT_SIGNUP=false

# ===========================================
# STORAGE SETTINGS (for file attachments)
# ===========================================

# Option 1: Local storage (default, fine for starting)
ACTIVE_STORAGE_SERVICE=local

# Option 2: Google Cloud Storage (recommended for production)
# ACTIVE_STORAGE_SERVICE=google
# GCS_PROJECT=zorah-tww-platform
# GCS_BUCKET=chatwoot-attachments
# GOOGLE_APPLICATION_CREDENTIALS=/root/chatwoot/gcs-key.json

# ===========================================
# CHANNEL-SPECIFIC SETTINGS (Optional)
# ===========================================

# Facebook App (for FB Messenger & Instagram)
# FB_APP_ID=your-facebook-app-id
# FB_APP_SECRET=your-facebook-app-secret
# IG_VERIFY_TOKEN=your-instagram-verify-token

# ===========================================
# PERFORMANCE SETTINGS
# ===========================================

# Redis
REDIS_URL=redis://localhost:6379

# Postgres
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_DATABASE=chatwoot_production
POSTGRES_USERNAME=chatwoot
POSTGRES_PASSWORD=your-postgres-password
```

### 4.3 Restart Chatwoot

```bash
cd /root/chatwoot
sudo docker-compose down
sudo docker-compose up -d
```

### 4.4 Verify it's running

```bash
# Check containers
docker ps

# Should show:
# - chatwoot_rails_1 (web server)
# - chatwoot_sidekiq_1 (background jobs)
# - chatwoot_postgres_1 (database)
# - chatwoot_redis_1 (cache)
```

Visit `https://chat.yourdomain.com` - you should see the Chatwoot login page.

---

## Step 5: Create Super Admin Account

### 5.1 Access Rails console

```bash
cd /root/chatwoot
docker-compose exec rails bundle exec rails c
```

### 5.2 Create super admin

```ruby
# In Rails console
SuperAdmin.create!(
  email: 'admin@yourdomain.com',
  password: 'YourSecurePassword123!'
)
```

Type `exit` to leave the console.

### 5.3 Log in to Super Admin panel

1. Go to `https://chat.yourdomain.com/super_admin`
2. Log in with the credentials you just created

---

## Step 6: Create Platform API Key

This is the key that Zorah CRM uses to communicate with Chatwoot.

### 6.1 In Chatwoot Super Admin panel:

1. Go to **Platform Apps** (left sidebar)
2. Click **New Platform App**
3. Enter:
   - **Name**: `Zorah CRM`
4. Click **Create**
5. **COPY THE API KEY** - you'll only see it once!

### 6.2 Save the API key securely

Store it in a password manager or secure notes. You'll add it to Zorah CRM's environment variables.

---

## Step 7: Configure Zorah CRM

### 7.1 Update environment variables

Add to your Zorah CRM backend `.env` file:

```bash
# Chatwoot Integration
CHATWOOT_BASE_URL=https://chat.yourdomain.com
CHATWOOT_PLATFORM_API_KEY=your-platform-api-key-from-step-6
```

### 7.2 For Cloud Run deployment

Update your Cloud Run service environment:

```bash
gcloud run services update zorah-crm-api \
  --region=europe-west1 \
  --update-env-vars="CHATWOOT_BASE_URL=https://chat.yourdomain.com,CHATWOOT_PLATFORM_API_KEY=your-api-key"
```

### 7.3 Verify configuration

Check the backend logs on startup. You should see:
```
Chatwoot platform service initialized
```

NOT:
```
Chatwoot platform credentials not configured
```

---

## Step 8: Provision Existing Tenants

If you have tenants created before Chatwoot was configured, they need to be provisioned.

### Option A: Via API (Recommended)

For each tenant, call:

```bash
curl -X POST https://your-zorah-api.com/tenants/provisioning/retry \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "X-Tenant-ID: TENANT_ID"
```

### Option B: Via Database Script

```typescript
// Run this script on your backend
import { prisma } from './config/index.js';
import { tenantProvisioningService } from './modules/tenants/tenant.provisioning.service.js';

async function provisionAllTenants() {
  const tenants = await prisma.tenant.findMany({
    include: {
      chatwootConnection: true,
    },
  });

  for (const tenant of tenants) {
    if (!tenant.chatwootConnection) {
      console.log(`Provisioning tenant: ${tenant.name}`);
      const result = await tenantProvisioningService.retryProvisioning(tenant.id);
      console.log(`Result:`, result);
    }
  }
}

provisionAllTenants();
```

---

## Step 9: Test the Integration

### 9.1 Test from Zorah CRM UI

1. Log into Zorah CRM
2. Go to **Settings** → **Integrations**
3. Find **Communication Channels** section
4. Click **Add Channel** → **Web Chat**
5. Enter a website URL and save
6. Should succeed and show the channel as "Active"

### 9.2 Test webhook connectivity

1. In Chatwoot admin, check **Settings** → **Webhooks**
2. Verify webhook URL points to: `https://your-zorah-api.com/webhooks/chatwoot/{account_id}`

### 9.3 Test message flow

1. Create a Web Chat channel in Zorah
2. Copy the widget script
3. Add to a test HTML page
4. Send a message via the widget
5. Check Zorah CRM **Inbox** - message should appear

---

## Maintenance

### View logs

```bash
cd /root/chatwoot
docker-compose logs -f rails
docker-compose logs -f sidekiq
```

### Restart services

```bash
cd /root/chatwoot
docker-compose restart
```

### Update Chatwoot

```bash
cd /root/chatwoot
docker-compose pull
docker-compose up -d
docker-compose exec rails bundle exec rails db:migrate
```

### Backup database

```bash
# Create backup
docker-compose exec postgres pg_dump -U chatwoot chatwoot_production > backup_$(date +%Y%m%d).sql

# Restore backup
cat backup_20260110.sql | docker-compose exec -T postgres psql -U chatwoot chatwoot_production
```

### SSL certificate renewal

Let's Encrypt certificates auto-renew. To manually renew:

```bash
sudo certbot renew
```

---

## Troubleshooting

### "Multi-channel messaging is not configured"

**Cause**: Zorah CRM can't connect to Chatwoot.

**Fix**:
1. Check `CHATWOOT_BASE_URL` and `CHATWOOT_PLATFORM_API_KEY` are set
2. Verify Chatwoot is running: `curl https://chat.yourdomain.com/api`
3. Check network connectivity between Zorah and Chatwoot

### "Chatwoot API error: 401"

**Cause**: Invalid Platform API key.

**Fix**:
1. Create a new Platform App in Chatwoot Super Admin
2. Update `CHATWOOT_PLATFORM_API_KEY` in Zorah

### "Tenant provisioning failed"

**Cause**: Chatwoot API error during account creation.

**Fix**:
1. Check Chatwoot logs: `docker-compose logs rails`
2. Verify Chatwoot database is healthy
3. Retry provisioning via API

### Webhooks not arriving

**Cause**: Firewall or network issue.

**Fix**:
1. Verify Zorah API is publicly accessible
2. Check Chatwoot webhook configuration
3. Check Zorah API logs for incoming requests

### Channel connection fails

**Cause**: Invalid credentials or API issues.

**Fix**:
1. Verify Twilio/Facebook/etc. credentials are correct
2. Check Chatwoot logs for specific error
3. Ensure the channel type is supported

---

## Security Checklist

- [ ] Strong passwords for PostgreSQL, Redis, Super Admin
- [ ] `ENABLE_ACCOUNT_SIGNUP=false` to prevent public signups
- [ ] `FORCE_SSL=true` enabled
- [ ] Firewall only allows ports 80, 443, 22
- [ ] Regular backups configured
- [ ] Monitoring/alerting set up
- [ ] SSL certificate auto-renewal working

---

## Cost Optimization

### If you need to reduce costs:

1. **Use e2-small** instead of e2-medium (~$15/month savings)
   - May be slower under load
   - Fine for low-volume usage

2. **Use standard disk** instead of SSD (~$3/month savings)
   - Slower disk I/O
   - Acceptable for most cases

3. **Use preemptible VM** (~70% savings)
   - VM can be stopped anytime
   - NOT recommended for production

### If you need more performance:

1. **Upgrade to e2-standard-2** (4 vCPU, 8GB RAM)
2. **Use external Cloud SQL** for PostgreSQL
3. **Use Memorystore** for Redis
4. **Add Cloud CDN** for static assets

---

## Quick Reference

| What | Where |
|------|-------|
| Chatwoot URL | `https://chat.yourdomain.com` |
| Super Admin | `https://chat.yourdomain.com/super_admin` |
| SSH to VM | `gcloud compute ssh chatwoot-prod --zone=europe-west1-b` |
| Chatwoot directory | `/root/chatwoot` |
| Logs | `docker-compose logs -f` |
| Restart | `docker-compose restart` |
| Zorah webhook URL | `https://your-api.com/webhooks/chatwoot/{account_id}` |

---

## Next Steps After Setup

1. **Connect your first channel** (Web Chat is easiest to test)
2. **Configure SMTP** so Chatwoot can send email notifications
3. **Set up monitoring** via GCP Cloud Monitoring
4. **Configure backups** (automated daily recommended)
5. **Test with real Twilio/Facebook credentials** before launch

---

## Support Resources

- [Chatwoot Documentation](https://www.chatwoot.com/docs)
- [Chatwoot GitHub](https://github.com/chatwoot/chatwoot)
- [Chatwoot Discord](https://discord.gg/cJXdrwS)
- [Twilio WhatsApp Setup](https://www.twilio.com/docs/whatsapp)
- [Facebook Messenger Setup](https://developers.facebook.com/docs/messenger-platform)
