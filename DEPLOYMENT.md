# Deployment Guide

This guide covers deployment options for the Secure File Management System in various environments.

## 🚀 Deployment Options

### 1. Docker Compose (Recommended for Production)
### 2. Kubernetes (For large-scale deployments)
### 3. Cloud Services (AWS, Google Cloud, Azure)
### 4. Traditional VPS/Server

## 🐳 Docker Compose Production Deployment

### Prerequisites
- Docker 20.10+
- Docker Compose 2.0+
- 4GB+ RAM
- 50GB+ storage
- SSL certificate (recommended)

### Production Docker Compose Setup

Create `docker-compose.prod.yml`:

```yaml
version: "3.8"

services:
  # Application Services
  app:
    build:
      context: .
      dockerfile: Dockerfile
    container_name: sfms-app
    restart: unless-stopped
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - DATABASE_URL=${DATABASE_URL}
      - REDIS_URL=${REDIS_URL}
      - JWT_SECRET=${JWT_SECRET}
      - S3_ENDPOINT=${S3_ENDPOINT}
      - S3_ACCESS_KEY=${S3_ACCESS_KEY}
      - S3_SECRET_KEY=${S3_SECRET_KEY}
    depends_on:
      - mysql
      - redis
      - minio
    volumes:
      - ./uploads:/app/uploads
    networks:
      - sfms-network

  # Database
  mysql:
    image: mysql:8.0
    container_name: sfms-mysql
    restart: unless-stopped
    environment:
      MYSQL_ROOT_PASSWORD: ${MYSQL_ROOT_PASSWORD}
      MYSQL_DATABASE: ${MYSQL_DATABASE}
      MYSQL_USER: ${MYSQL_USER}
      MYSQL_PASSWORD: ${MYSQL_PASSWORD}
    volumes:
      - mysql_data:/var/lib/mysql
      - ./mysql/my.cnf:/etc/mysql/conf.d/my.cnf
    networks:
      - sfms-network
    # No ports exposed externally - use internal network

  # Redis
  redis:
    image: redis:7-alpine
    container_name: sfms-redis
    restart: unless-stopped
    command: redis-server --requirepass ${REDIS_PASSWORD}
    volumes:
      - redis_data:/data
      - ./redis/redis.conf:/usr/local/etc/redis/redis.conf
    networks:
      - sfms-network

  # MinIO for file storage
  minio:
    image: minio/minio:latest
    container_name: sfms-minio
    restart: unless-stopped
    command: server /data --console-address ":9001"
    environment:
      MINIO_ROOT_USER: ${MINIO_ROOT_USER}
      MINIO_ROOT_PASSWORD: ${MINIO_ROOT_PASSWORD}
    volumes:
      - minio_data:/data
    networks:
      - sfms-network

  # ClamAV for virus scanning
  clamav:
    image: clamav/clamav:latest
    container_name: sfms-clamav
    restart: unless-stopped
    volumes:
      - clamav_data:/var/lib/clamav
      - ./clamav/clamd.conf:/etc/clamav/clamd.conf
    networks:
      - sfms-network

  # Nginx reverse proxy
  nginx:
    image: nginx:alpine
    container_name: sfms-nginx
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf
      - ./nginx/ssl:/etc/nginx/ssl
    depends_on:
      - app
    networks:
      - sfms-network

volumes:
  mysql_data:
  redis_data:
  minio_data:
  clamav_data:

networks:
  sfms-network:
    driver: bridge
```

### Production Dockerfile

Create `Dockerfile`:

```dockerfile
# Multi-stage build
FROM node:18-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./
COPY server/package*.json ./server/
COPY client/package*.json ./client/

# Install dependencies
RUN npm ci --only=production && \
    cd server && npm ci --only=production && \
    cd ../client && npm ci --only=production

# Copy source code
COPY . .

# Build client
WORKDIR /app/client
RUN npm run build

# Build server
WORKDIR /app/server
RUN npm run build

# Production stage
FROM node:18-alpine AS production

# Install ClamAV
RUN apk add --no-cache clamav clamav-libunrar

WORKDIR /app

# Copy built application
COPY --from=builder /app/server/dist ./dist
COPY --from=builder /app/server/node_modules ./node_modules
COPY --from=builder /app/server/package.json ./package.json
COPY --from=builder /app/server/prisma ./prisma

# Copy client build
COPY --from=builder /app/client/dist ./public

# Create non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

USER nodejs

EXPOSE 3000

CMD ["node", "dist/app.js"]
```

### Environment Configuration

Create `.env.production`:

```bash
# Database
DATABASE_URL=mysql://sfms_user:secure_password@mysql:3306/sfms
MYSQL_ROOT_PASSWORD=super_secure_root_password
MYSQL_DATABASE=sfms
MYSQL_USER=sfms_user
MYSQL_PASSWORD=secure_password

# Redis
REDIS_URL=redis://:redis_password@redis:6379
REDIS_PASSWORD=redis_secure_password

# JWT
JWT_SECRET=your_256_bit_random_secret_key_here
JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_EXPIRY_USER=8h
JWT_REFRESH_EXPIRY_ADMIN=4h

# S3/MinIO
S3_ENDPOINT=http://minio:9000
S3_BUCKET=sfms-files
S3_ACCESS_KEY=minioadmin
S3_SECRET_KEY=secure_minio_password
S3_REGION=us-east-1

# App Settings
PORT=3000
NODE_ENV=production
CORS_ORIGIN=https://your-domain.com
UPLOAD_MAX_FILE_SIZE=104857600
UPLOAD_MAX_BATCH_SIZE=524288000
UPLOAD_MAX_FILES=20

# Email
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASS=your_sendgrid_api_key
EMAIL_FROM=noreply@your-domain.com
FRONTEND_URL=https://your-domain.com
```

### Nginx Configuration

Create `nginx/nginx.conf`:

```nginx
events {
    worker_connections 1024;
}

http {
    upstream app {
        server app:3000;
    }

    # Rate limiting
    limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;
    limit_req_zone $binary_remote_addr zone=upload:10m rate=2r/s;

    server {
        listen 80;
        server_name your-domain.com;
        return 301 https://$server_name$request_uri;
    }

    server {
        listen 443 ssl http2;
        server_name your-domain.com;

        # SSL configuration
        ssl_certificate /etc/nginx/ssl/cert.pem;
        ssl_certificate_key /etc/nginx/ssl/key.pem;
        ssl_protocols TLSv1.2 TLSv1.3;
        ssl_ciphers HIGH:!aNULL:!MD5;

        # Security headers
        add_header X-Frame-Options DENY;
        add_header X-Content-Type-Options nosniff;
        add_header X-XSS-Protection "1; mode=block";
        add_header Strict-Transport-Security "max-age=31536000; includeSubDomains";

        # Client files
        location / {
            proxy_pass http://app;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }

        # API endpoints with rate limiting
        location /api/ {
            limit_req zone=api burst=20 nodelay;
            proxy_pass http://app;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }

        # File upload with stricter rate limiting
        location /api/files/upload {
            limit_req zone=upload burst=5 nodelay;
            client_max_body_size 500M;
            proxy_pass http://app;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }
    }
}
```

## 🔧 Deployment Steps

### 1. Prepare Server

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh

# Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# Create application directory
sudo mkdir -p /opt/sfms
sudo chown $USER:$USER /opt/sfms
cd /opt/sfms
```

### 2. Deploy Application

```bash
# Clone repository
git clone <repository-url> .

# Set up environment
cp .env.example .env.production
# Edit .env.production with your values

# Create necessary directories
mkdir -p nginx/ssl mysql clamav redis

# Add SSL certificates
# Copy your SSL certificates to nginx/ssl/

# Deploy
docker-compose -f docker-compose.prod.yml up -d
```

### 3. Database Setup

```bash
# Run migrations
docker-compose -f docker-compose.prod.yml exec app npx prisma migrate deploy

# Seed database (optional)
docker-compose -f docker-compose.prod.yml exec app npm run db:seed
```

### 4. Health Checks

```bash
# Check container status
docker-compose -f docker-compose.prod.yml ps

# Check logs
docker-compose -f docker-compose.prod.yml logs -f app

# Test application
curl -k https://your-domain.com/api/health
```

## ☸️ Kubernetes Deployment

### Kubernetes Manifests

Create `k8s/namespace.yaml`:

```yaml
apiVersion: v1
kind: Namespace
metadata:
  name: sfms
```

Create `k8s/configmap.yaml`:

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: sfms-config
  namespace: sfms
data:
  NODE_ENV: "production"
  REDIS_URL: "redis://redis-service:6379"
  S3_ENDPOINT: "http://minio-service:9000"
  S3_BUCKET: "sfms-files"
  S3_REGION: "us-east-1"
```

Create `k8s/secret.yaml`:

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: sfms-secrets
  namespace: sfms
type: Opaque
data:
  DATABASE_URL: <base64-encoded-database-url>
  JWT_SECRET: <base64-encoded-jwt-secret>
  S3_ACCESS_KEY: <base64-encoded-s3-access-key>
  S3_SECRET_KEY: <base64-encoded-s3-secret-key>
```

Create `k8s/deployment.yaml`:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: sfms-app
  namespace: sfms
spec:
  replicas: 3
  selector:
    matchLabels:
      app: sfms-app
  template:
    metadata:
      labels:
        app: sfms-app
    spec:
      containers:
      - name: sfms-app
        image: your-registry/sfms:latest
        ports:
        - containerPort: 3000
        envFrom:
        - configMapRef:
            name: sfms-config
        - secretRef:
            name: sfms-secrets
        resources:
          requests:
            memory: "512Mi"
            cpu: "250m"
          limits:
            memory: "1Gi"
            cpu: "500m"
        livenessProbe:
          httpGet:
            path: /api/health
            port: 3000
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /api/health
            port: 3000
          initialDelaySeconds: 5
          periodSeconds: 5
```

### Deploy to Kubernetes

```bash
# Apply all manifests
kubectl apply -f k8s/

# Check deployment
kubectl get pods -n sfms

# Check services
kubectl get services -n sfms

# Check logs
kubectl logs -f deployment/sfms-app -n sfms
```

## ☁️ Cloud Deployment

### AWS ECS Deployment

1. **Create ECR Repository**
```bash
aws ecr create-repository --repository-name sfms
```

2. **Build and Push Image**
```bash
# Build image
docker build -t sfms .

# Tag for ECR
docker tag sfms:latest <account-id>.dkr.ecr.<region>.amazonaws.com/sfms:latest

# Push to ECR
docker push <account-id>.dkr.ecr.<region>.amazonaws.com/sfms:latest
```

3. **Create ECS Task Definition**
```json
{
  "family": "sfms",
  "networkMode": "awsvpc",
  "requiresCompatibilities": ["FARGATE"],
  "cpu": "512",
  "memory": "1024",
  "executionRoleArn": "arn:aws:iam::<account-id>:role/ecsTaskExecutionRole",
  "containerDefinitions": [
    {
      "name": "sfms",
      "image": "<account-id>.dkr.ecr.<region>.amazonaws.com/sfms:latest",
      "portMappings": [
        {
          "containerPort": 3000,
          "protocol": "tcp"
        }
      ],
      "environment": [
        {
          "name": "NODE_ENV",
          "value": "production"
        }
      ],
      "secrets": [
        {
          "name": "DATABASE_URL",
          "valueFrom": "arn:aws:secretsmanager:<region>:<account-id>:secret:sfms/database-url"
        }
      ],
      "logConfiguration": {
        "logDriver": "awslogs",
        "options": {
          "awslogs-group": "/ecs/sfms",
          "awslogs-region": "<region>",
          "awslogs-stream-prefix": "ecs"
        }
      }
    }
  ]
}
```

### Google Cloud Run Deployment

```bash
# Build and push to Google Container Registry
gcloud builds submit --tag gcr.io/PROJECT-ID/sfms

# Deploy to Cloud Run
gcloud run deploy sfms \
  --image gcr.io/PROJECT-ID/sfms \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars NODE_ENV=production \
  --set-secrets DATABASE_URL=sfms-db-url:latest
```

## 🔍 Monitoring and Logging

### Application Monitoring

1. **Health Check Endpoint**
```typescript
// Add to app.ts
app.get('/api/health', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'healthy', timestamp: new Date().toISOString() });
  } catch (error) {
    res.status(503).json({ status: 'unhealthy', error: error.message });
  }
});
```

2. **Prometheus Metrics**
```typescript
import client from 'prom-client';

const httpRequestDuration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status']
});

// Middleware to record metrics
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = (Date.now() - start) / 1000;
    httpRequestDuration
      .labels(req.method, req.route?.path || req.path, res.statusCode.toString())
      .observe(duration);
  });
  next();
});
```

### Log Management

1. **Structured Logging with Pino**
```typescript
import pino from 'pino';

const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  transport: {
    target: 'pino-pretty',
    options: {
      colorize: false,
      translateTime: 'SYS:standard'
    }
  }
});
```

2. **Log Aggregation with ELK Stack**
```yaml
# docker-compose.logging.yml
version: '3.8'
services:
  elasticsearch:
    image: docker.elastic.co/elasticsearch/elasticsearch:8.5.0
    environment:
      - discovery.type=single-node
      - "ES_JAVA_OPTS=-Xms512m -Xmx512m"
    volumes:
      - elasticsearch_data:/usr/share/elasticsearch/data

  logstash:
    image: docker.elastic.co/logstash/logstash:8.5.0
    volumes:
      - ./logstash/pipeline:/usr/share/logstash/pipeline

  kibana:
    image: docker.elastic.co/kibana/kibana:8.5.0
    ports:
      - "5601:5601"
    environment:
      - ELASTICSEARCH_HOSTS=http://elasticsearch:9200

volumes:
  elasticsearch_data:
```

## 🔒 Security Considerations

### SSL/TLS Configuration
- Use Let's Encrypt for free SSL certificates
- Implement HSTS headers
- Use TLS 1.2+ only
- Regular certificate renewal

### Firewall Configuration
```bash
# UFW rules
sudo ufw allow 22/tcp    # SSH
sudo ufw allow 80/tcp    # HTTP
sudo ufw allow 443/tcp   # HTTPS
sudo ufw deny 3306/tcp   # MySQL (internal only)
sudo ufw deny 6379/tcp   # Redis (internal only)
sudo ufw enable
```

### Security Headers
```nginx
add_header X-Frame-Options DENY;
add_header X-Content-Type-Options nosniff;
add_header X-XSS-Protection "1; mode=block";
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains";
add_header Content-Security-Policy "default-src 'self'";
```

## 🔄 CI/CD Pipeline

### GitHub Actions Workflow

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy to Production

on:
  push:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
      - run: npm ci
      - run: npm run lint
      - run: npm test

  build:
    needs: test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - name: Build Docker image
        run: docker build -t sfms:${{ github.sha }} .
      - name: Push to registry
        run: |
          echo ${{ secrets.DOCKER_PASSWORD }} | docker login -u ${{ secrets.DOCKER_USERNAME }} --password-stdin
          docker tag sfms:${{ github.sha }} your-registry/sfms:latest
          docker push your-registry/sfms:latest

  deploy:
    needs: build
    runs-on: ubuntu-latest
    steps:
      - name: Deploy to production
        uses: appleboy/ssh-action@v0.1.5
        with:
          host: ${{ secrets.HOST }}
          username: ${{ secrets.USERNAME }}
          key: ${{ secrets.SSH_KEY }}
          script: |
            cd /opt/sfms
            docker-compose -f docker-compose.prod.yml pull
            docker-compose -f docker-compose.prod.yml up -d
```

## 📊 Backup and Recovery

### Database Backup

```bash
# Automated backup script
#!/bin/bash
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/backups/mysql"

# Create backup
docker-compose -f docker-compose.prod.yml exec mysql mysqldump \
  -u root -p$MYSQL_ROOT_PASSWORD sfms > $BACKUP_DIR/sfms_$DATE.sql

# Compress backup
gzip $BACKUP_DIR/sfms_$DATE.sql

# Remove old backups (keep 7 days)
find $BACKUP_DIR -name "*.sql.gz" -mtime +7 -delete
```

### File Storage Backup

```bash
# MinIO backup using mc
#!/bin/bash
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/backups/minio"

# Install MinIO client if not exists
if ! command -v mc &> /dev/null; then
  wget https://dl.min.io/client/mc/release/linux-amd64/mc
  chmod +x mc
  sudo mv mc /usr/local/bin/
fi

# Configure MinIO client
mc alias set minio http://localhost:9000 $MINIO_ROOT_USER $MINIO_ROOT_PASSWORD

# Sync backup
mc mirror minio/sfms-files $BACKUP_DIR/sfms-files_$DATE
```

This deployment guide provides comprehensive instructions for deploying SFMS in various environments with proper security, monitoring, and backup strategies.
