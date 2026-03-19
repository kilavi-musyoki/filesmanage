# Secure File Management System (SFMS)

A comprehensive, secure file management system with role-based access control, virus scanning, and modern web interface.

## 🚀 Features

### Core Functionality
- **File Upload/Download** with progress tracking
- **Folder Management** with hierarchical organization
- **Role-Based Access Control** (Super Admin, Admin, User)
- **File Permissions** with granular access control
- **Activity Logging** for audit trails
- **Password Reset** functionality
- **Session Management** with device tracking

### Security Features
- **JWT Authentication** with refresh tokens
- **Rate Limiting** to prevent abuse
- **ClamAV Integration** for virus scanning
- **Password Hashing** with bcrypt
- **CORS Protection** and security headers
- **File Size Limits** and batch upload controls

### Infrastructure
- **Docker Compose** setup with all services
- **MySQL** database with Prisma ORM
- **Redis** for session storage
- **MinIO** S3-compatible file storage
- **ClamAV** for virus scanning
- **TypeScript** throughout the stack

## 📋 Prerequisites

- Node.js 18+ 
- Docker & Docker Compose
- Git

## 🛠️ Installation & Setup

### 1. Clone the Repository
```bash
git clone <repository-url>
cd filesmanage
```

### 2. Environment Configuration
```bash
cp .env.example .env
```

Edit `.env` with your configuration:
- Update `JWT_SECRET` to a secure 256-bit key
- Set `SMTP_PASS` for email functionality
- Adjust other settings as needed

### 3. Start Infrastructure Services
```bash
docker-compose up -d
```

This starts:
- MySQL (port 3306)
- Redis (port 6379)
- MinIO (ports 9000, 9001)
- ClamAV (port 3310)

### 4. Install Dependencies
```bash
# Root dependencies
npm install

# Server dependencies
cd server
npm install

# Client dependencies
cd ../client
npm install
```

### 5. Database Setup
```bash
cd server
npx prisma generate
npx prisma migrate dev --name init
npm run db:seed
```

### 6. Start Development Servers
```bash
# In separate terminals
npm run dev:server  # Starts on port 3000
npm run dev:client  # Starts on port 5173
```

## 🏗️ Architecture

### Backend (Server)
- **Framework**: Express.js with TypeScript
- **Database**: MySQL with Prisma ORM
- **Authentication**: JWT with refresh tokens
- **File Storage**: MinIO (S3-compatible)
- **Security**: Helmet, CORS, rate limiting
- **Validation**: Zod schemas
- **Logging**: Pino with structured logs

### Frontend (Client)
- **Framework**: React 18 with TypeScript
- **Build Tool**: Vite
- **State Management**: React Query
- **Routing**: React Router DOM
- **UI Components**: Custom components with Lucide icons
- **File Upload**: react-dropzone
- **Notifications**: react-hot-toast

### Database Schema
- **Users**: Authentication, roles, permissions
- **Files**: Metadata, storage keys, permissions
- **Folders**: Hierarchical organization
- **File Permissions**: Granular access control
- **Activity Logs**: Comprehensive audit trail
- **Notifications**: User notifications
- **Role Recommendations**: Admin role management

## 📁 Project Structure

```
filesmanage/
├── client/                 # React frontend
│   ├── src/
│   │   ├── api/           # API client
│   │   ├── components/    # Reusable components
│   │   ├── contexts/      # React contexts
│   │   ├── pages/         # Page components
│   │   └── main.tsx       # App entry point
│   ├── package.json
│   └── vite.config.ts
├── server/                 # Node.js backend
│   ├── src/
│   │   ├── config/        # Configuration files
│   │   ├── middleware/    # Express middleware
│   │   ├── routes/        # API routes
│   │   ├── services/      # Business logic
│   │   ├── types/         # TypeScript types
│   │   ├── utils/         # Utility functions
│   │   ├── validators/    # Input validation
│   │   └── app.ts         # Express app
│   ├── prisma/
│   │   ├── schema.prisma  # Database schema
│   │   └── seed.ts        # Database seeding
│   └── package.json
├── docker-compose.yml      # Infrastructure services
├── .env.example           # Environment template
└── package.json           # Root scripts
```

## 🔐 Security Considerations

### Authentication & Authorization
- JWT tokens with configurable expiration
- Refresh token rotation
- Role-based access control
- Session limits per user
- Account lockout after failed attempts

### File Security
- Virus scanning with ClamAV
- File type validation
- Size limits and quotas
- Signed URLs for secure access
- Grace period for deleted files

### Network Security
- Rate limiting on all endpoints
- CORS configuration
- Security headers with Helmet
- IP-based logging

## 🧪 Testing

```bash
# Run all tests
npm test

# Run integration tests
npm run test:integration

# Run linting
npm run lint
```

## 📦 Production Deployment

### Environment Variables
Ensure all production environment variables are set:
- `NODE_ENV=production`
- Secure `JWT_SECRET`
- Production database URL
- SMTP credentials
- SSL certificates for MinIO

### Database
- Run migrations: `npx prisma migrate deploy`
- Consider database backups
- Monitor connection pools

### Monitoring
- Set up application monitoring
- Configure log aggregation
- Monitor disk usage for file storage
- Track performance metrics

## 🔧 Development Scripts

```bash
# Development
npm run dev:server      # Start backend in development
npm run dev:client      # Start frontend in development

# Building
npm run build:server    # Build backend for production
npm run build:client    # Build frontend for production

# Database
npm run db:migrate      # Run database migrations
npm run db:generate     # Generate Prisma client
npm run db:seed         # Seed database with initial data

# Quality
npm run lint           # Run ESLint on both projects
```

## 📚 API Documentation

### Authentication Endpoints
- `POST /api/auth/login` - User login
- `POST /api/auth/register` - User registration
- `POST /api/auth/refresh` - Refresh access token
- `POST /api/auth/logout` - User logout
- `POST /api/auth/forgot-password` - Request password reset
- `POST /api/auth/reset-password` - Reset password

### File Management Endpoints
- `GET /api/files` - List files with pagination
- `POST /api/files/upload` - Upload files
- `GET /api/files/:id/download` - Download file
- `DELETE /api/files/:id` - Delete file
- `PUT /api/files/:id` - Update file metadata
- `POST /api/files/:id/permissions` - Grant file permissions

### Folder Management Endpoints
- `GET /api/folders` - List folders
- `POST /api/folders` - Create folder
- `PUT /api/folders/:id` - Update folder
- `DELETE /api/folders/:id` - Delete folder

### User Management Endpoints
- `GET /api/users` - List users (admin only)
- `POST /api/users` - Create user (admin only)
- `PUT /api/users/:id` - Update user
- `DELETE /api/users/:id` - Delete user (admin only)

## 🐳 Docker Services

### MySQL
- Port: 3306
- Database: sfms
- User: sfms_user
- Password: sfms_pass

### Redis
- Port: 6379
- Used for: Session storage, caching

### MinIO
- API Port: 9000
- Console Port: 9001
- Access Key: minioadmin
- Secret Key: minioadmin
- Bucket: sfms-files

### ClamAV
- Port: 3310
- Used for: Virus scanning

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Ensure all tests pass
6. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For support and questions:
- Create an issue in the repository
- Check the documentation
- Review the API endpoints

## 🔄 Version History

- **v1.0.0** - Initial release with core file management features
