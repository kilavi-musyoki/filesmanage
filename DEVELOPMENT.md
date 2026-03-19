# Development Guide

This guide provides detailed information for developers working on the SFMS project.

## 🛠️ Development Setup

### Prerequisites
- Node.js 18+
- Docker & Docker Compose
- Git
- VS Code (recommended)

### Initial Setup

1. **Clone and Install**
```bash
git clone <repository-url>
cd filesmanage
npm install
cd server && npm install
cd ../client && npm install
```

2. **Environment Setup**
```bash
cp .env.example .env
# Edit .env with your local development settings
```

3. **Start Infrastructure**
```bash
docker-compose up -d
```

4. **Database Setup**
```bash
cd server
npx prisma generate
npx prisma migrate dev --name init
npm run db:seed
```

5. **Start Development Servers**
```bash
# Terminal 1
npm run dev:server

# Terminal 2
npm run dev:client
```

## 🏗️ Code Architecture

### Backend Structure

#### Configuration (`src/config/`)
- `database.ts` - Database connection
- `redis.ts` - Redis connection
- `s3.ts` - MinIO/S3 configuration
- `email.ts` - Email service configuration

#### Middleware (`src/middleware/`)
- `auth.ts` - JWT authentication
- `rateLimit.ts` - Rate limiting
- `upload.ts` - File upload handling
- `validation.ts` - Input validation
- `errorHandler.ts` - Error handling
- `logging.ts` - Request logging

#### Routes (`src/routes/`)
- `auth.ts` - Authentication endpoints
- `files.ts` - File management
- `folders.ts` - Folder operations
- `users.ts` - User management
- `admin.ts` - Admin operations

#### Services (`src/services/`)
- `authService.ts` - Authentication logic
- `fileService.ts` - File operations
- `emailService.ts` - Email sending
- `clamavService.ts` - Virus scanning

### Frontend Structure

#### API Layer (`src/api/`)
- `client.ts` - Axios configuration
- `auth.ts` - Authentication API calls
- `files.ts` - File API calls
- `folders.ts` - Folder API calls

#### Components (`src/components/`)
- `ui/` - Reusable UI components
- `forms/` - Form components
- `layout/` - Layout components

#### Pages (`src/pages/`)
- `Login.tsx` - Login page
- `Dashboard.tsx` - Main dashboard
- `Files.tsx` - File management
- `Folders.tsx` - Folder management
- `Profile.tsx` - User profile

## 🔧 Development Practices

### Code Style
- Use TypeScript strictly
- Follow ESLint configuration
- Use Prettier for formatting
- Write descriptive variable names
- Add JSDoc comments for complex functions

### Git Workflow
1. Create feature branch from `main`
2. Make atomic commits with clear messages
3. Test thoroughly before pushing
4. Create pull request for review

### Database Changes
1. Modify `schema.prisma`
2. Run `npx prisma migrate dev --name <description>`
3. Update TypeScript types if needed
4. Test migration on clean database

## 🧪 Testing

### Running Tests
```bash
# All tests
npm test

# Integration tests
npm run test:integration

# Watch mode
npm test -- --watch

# Coverage
npm test -- --coverage
```

### Writing Tests
- Unit tests for utility functions
- Integration tests for API endpoints
- Use Jest and Supertest for backend
- Use React Testing Library for frontend

### Test Structure
```
tests/
├── unit/
│   ├── utils/
│   └── services/
├── integration/
│   ├── auth.test.ts
│   ├── files.test.ts
│   └── folders.test.ts
└── fixtures/
    └── testData.ts
```

## 🐛 Debugging

### Backend Debugging
- Use VS Code debugger with launch configuration
- Add console.log with Pino logger
- Check Prisma query logs
- Monitor Redis operations

### Frontend Debugging
- Use React DevTools
- Check Network tab in browser dev tools
- Use React Query DevTools
- Console logging for state changes

### Common Issues

#### Database Connection
```bash
# Check MySQL container
docker-compose logs mysql

# Reset database
docker-compose down -v
docker-compose up -d mysql
```

#### File Upload Issues
- Check MinIO container status
- Verify S3 credentials
- Check file size limits
- Review ClamAV scanning logs

#### Authentication Problems
- Verify JWT secret configuration
- Check Redis for session storage
- Review token expiration settings

## 📝 API Development

### Adding New Endpoints

1. **Define Route** (`src/routes/`)
```typescript
import { Router } from 'express';
import { validateRequest } from '../middleware/validation';
import { someSchema } from '../validators';

const router = Router();

router.post('/endpoint', 
  validateRequest(someSchema),
  async (req, res) => {
    // Implementation
  }
);

export default router;
```

2. **Add Validation Schema** (`src/validators/`)
```typescript
import { z } from 'zod';

export const someSchema = z.object({
  name: z.string().min(1).max(255),
  email: z.string().email(),
});
```

3. **Implement Service Logic** (`src/services/`)
```typescript
export async function createSomething(data: CreateSomethingDto) {
  // Business logic here
  return result;
}
```

4. **Update API Client** (`client/src/api/`)
```typescript
export const createSomething = async (data: CreateSomethingDto) => {
  const response = await apiClient.post('/endpoint', data);
  return response.data;
};
```

### Error Handling

Use consistent error responses:
```typescript
return res.status(400).json({
  error: 'Validation failed',
  details: error.errors
});
```

## 🎨 Frontend Development

### Component Structure
```typescript
interface ComponentProps {
  // Define props here
}

const Component: React.FC<ComponentProps> = ({ prop1, prop2 }) => {
  // Component logic
  
  return (
    <div>
      {/* JSX content */}
    </div>
  );
};

export default Component;
```

### State Management
- Use React Query for server state
- Use React Context for global state
- Keep local state in components

### Styling
- Use Tailwind CSS classes
- Create reusable utility classes
- Follow consistent design patterns

## 🔄 Database Operations

### Common Prisma Operations

#### Creating Records
```typescript
const user = await prisma.user.create({
  data: {
    name: 'John Doe',
    email: 'john@example.com',
    passwordHash: hashedPassword,
  },
});
```

#### Querying with Relations
```typescript
const files = await prisma.file.findMany({
  include: {
    uploader: {
      select: {
        name: true,
        email: true,
      },
    },
    folder: true,
    permissions: true,
  },
});
```

#### Transactions
```typescript
await prisma.$transaction(async (tx) => {
  await tx.file.create({
    data: fileData,
  });
  
  await tx.filePermission.create({
    data: permissionData,
  });
});
```

## 📊 Performance Optimization

### Backend
- Use database indexes effectively
- Implement pagination for large datasets
- Cache frequently accessed data in Redis
- Optimize file upload with streaming

### Frontend
- Use React.memo for expensive components
- Implement virtual scrolling for large lists
- Lazy load components and routes
- Optimize bundle size with code splitting

## 🔒 Security Best Practices

### Input Validation
- Always validate user input
- Use Zod schemas for validation
- Sanitize file uploads
- Implement rate limiting

### Authentication
- Use secure JWT secrets
- Implement token rotation
- Set appropriate cookie flags
- Monitor for suspicious activity

### Data Protection
- Hash passwords with bcrypt
- Encrypt sensitive data
- Use HTTPS in production
- Implement proper CORS policies

## 📦 Deployment

### Environment Setup
1. Set production environment variables
2. Build applications: `npm run build`
3. Run database migrations
4. Start services with process manager

### Docker Production
```bash
# Build production images
docker-compose -f docker-compose.prod.yml build

# Deploy
docker-compose -f docker-compose.prod.yml up -d
```

### Monitoring
- Set up application monitoring
- Configure log aggregation
- Monitor database performance
- Track error rates

## 🤝 Contributing Guidelines

### Before Contributing
1. Read this development guide
2. Set up local development environment
3. Review existing code patterns
4. Create issue for major changes

### Submitting Changes
1. Fork the repository
2. Create feature branch
3. Write tests for new code
4. Ensure all tests pass
5. Submit pull request with description

### Code Review Process
- Automated tests must pass
- Code must follow style guidelines
- Documentation should be updated
- Security implications considered
