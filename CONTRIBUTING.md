# Contributing to SFMS

Thank you for your interest in contributing to the Secure File Management System (SFMS)! This guide will help you get started with contributing to the project.

## 🚀 Getting Started

### Prerequisites
- Node.js 18+
- Docker & Docker Compose
- Git
- Basic knowledge of TypeScript, React, and Node.js

### Development Setup

1. **Fork the Repository**
   ```bash
   # Fork the repository on GitHub
   git clone https://github.com/your-username/filesmanage.git
   cd filesmanage
   ```

2. **Set Up Development Environment**
   ```bash
   # Install dependencies
   npm install
   cd server && npm install
   cd ../client && npm install
   
   # Set up environment
   cp .env.example .env
   # Edit .env with your development settings
   
   # Start infrastructure
   docker-compose up -d
   
   # Set up database
   cd server
   npx prisma generate
   npx prisma migrate dev --name init
   npm run db:seed
   
   # Start development servers
   npm run dev:server  # In terminal 1
   npm run dev:client  # In terminal 2
   ```

3. **Verify Setup**
   - Backend: http://localhost:3000
   - Frontend: http://localhost:5173
   - MinIO Console: http://localhost:9001

## 📋 How to Contribute

### Types of Contributions

1. **Bug Reports** - Found a bug? Report it!
2. **Feature Requests** - Have an idea? Suggest it!
3. **Code Contributions** - Fix bugs or implement features
4. **Documentation** - Improve docs and README
5. **Testing** - Write tests and improve coverage

### Reporting Bugs

Before creating a bug report:

1. **Search existing issues** to avoid duplicates
2. **Check if it's a known limitation**
3. **Try to reproduce** the issue in a fresh environment

When creating a bug report:

- Use a descriptive title
- Provide steps to reproduce
- Include environment details
- Add screenshots if applicable
- Include relevant logs

**Bug Report Template:**
```markdown
## Bug Description
A clear description of what the bug is.

## Steps to Reproduce
1. Go to '...'
2. Click on '....'
3. Scroll down to '....'
4. See error

## Expected Behavior
What you expected to happen.

## Actual Behavior
What actually happened.

## Environment
- OS: [e.g. Windows 10, macOS 12.0]
- Browser: [e.g. Chrome, Firefox]
- Node.js version: [e.g. 18.17.0]
- SFMS version: [e.g. 1.0.0]

## Additional Context
Add any other context about the problem here.
```

### Suggesting Features

When suggesting a feature:

1. **Check if it's already been suggested**
2. **Consider if it fits the project's goals**
3. **Think about implementation complexity**

**Feature Request Template:**
```markdown
## Feature Description
A clear description of the feature you'd like to add.

## Problem Statement
What problem does this feature solve?

## Proposed Solution
How you envision this feature working.

## Alternatives Considered
Other approaches you've thought about.

## Additional Context
Any other relevant information.
```

## 💻 Code Contributions

### Development Workflow

1. **Create a Feature Branch**
   ```bash
   git checkout -b feature/your-feature-name
   # or
   git checkout -b fix/your-bug-fix
   ```

2. **Make Your Changes**
   - Follow the existing code style
   - Write clean, readable code
   - Add comments for complex logic
   - Update tests if needed

3. **Test Your Changes**
   ```bash
   # Run tests
   npm test
   
   # Run linting
   npm run lint
   
   # Test manually in browser
   ```

4. **Commit Your Changes**
   ```bash
   git add .
   git commit -m "feat: add new file upload feature"
   ```

5. **Push and Create Pull Request**
   ```bash
   git push origin feature/your-feature-name
   # Create PR on GitHub
   ```

### Commit Message Convention

We follow [Conventional Commits](https://www.conventionalcommits.org/) specification:

```
<type>[optional scope]: <description>

[optional body]

[optional footer(s)]
```

**Types:**
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `style`: Code style changes (formatting, etc.)
- `refactor`: Code refactoring
- `test`: Adding or updating tests
- `chore`: Maintenance tasks

**Examples:**
```bash
feat(auth): add two-factor authentication
fix(upload): resolve file size validation issue
docs(api): update authentication endpoints documentation
test(files): add unit tests for file service
```

### Code Style Guidelines

#### TypeScript/JavaScript
- Use TypeScript for all new code
- Prefer `const` over `let` when possible
- Use arrow functions for callbacks
- Avoid `any` type - use proper typing
- Use interfaces for object shapes

```typescript
// Good
interface User {
  id: string;
  name: string;
  email: string;
}

const createUser = async (userData: CreateUserDto): Promise<User> => {
  // Implementation
};

// Bad
const createUser = async (userData: any) => {
  // Implementation
};
```

#### React Components
- Use functional components with hooks
- Define props interfaces
- Use TypeScript for props
- Keep components focused and small

```typescript
// Good
interface FileUploadProps {
  onUploadComplete: (files: File[]) => void;
  maxFiles?: number;
}

const FileUpload: React.FC<FileUploadProps> = ({ 
  onUploadComplete, 
  maxFiles = 10 
}) => {
  // Component logic
};

export default FileUpload;
```

#### API Endpoints
- Use descriptive route names
- Implement proper error handling
- Validate input with Zod schemas
- Return consistent response format

```typescript
// Good
import { z } from 'zod';
import { validateRequest } from '../middleware/validation';

const uploadSchema = z.object({
  files: z.array(z.instanceof(File)).max(20),
  folderId: z.string().uuid().optional(),
});

router.post('/upload', 
  validateRequest(uploadSchema),
  async (req, res) => {
    try {
      // Implementation
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Upload failed',
        details: error.message
      });
    }
  }
);
```

### Database Changes

When making database changes:

1. **Update Prisma Schema**
   ```prisma
   model File {
     // Add new fields
     tags String[] // New field
   }
   ```

2. **Create Migration**
   ```bash
   cd server
   npx prisma migrate dev --name add_file_tags
   ```

3. **Update TypeScript Types**
   ```bash
   npx prisma generate
   ```

4. **Update Related Code**
   - Update service functions
   - Modify API endpoints
   - Update frontend components

### Testing Guidelines

#### Writing Tests

- Write tests for all new features
- Test both happy path and error cases
- Use descriptive test names
- Mock external dependencies

```typescript
// Example test
describe('FileService', () => {
  describe('uploadFile', () => {
    it('should upload file successfully', async () => {
      // Arrange
      const mockFile = createMockFile();
      
      // Act
      const result = await fileService.uploadFile(mockFile);
      
      // Assert
      expect(result).toBeDefined();
      expect(result.originalName).toBe(mockFile.originalName);
    });

    it('should throw error for oversized file', async () => {
      // Arrange
      const oversizedFile = createMockFile({ size: 200 * 1024 * 1024 });
      
      // Act & Assert
      await expect(fileService.uploadFile(oversizedFile))
        .rejects.toThrow('File size exceeds limit');
    });
  });
});
```

#### Test Coverage

- Aim for 80%+ code coverage
- Focus on critical business logic
- Test authentication and authorization
- Test file upload/download flows

## 📝 Documentation Contributions

### Improving Documentation

1. **README Updates**
   - Keep installation instructions current
   - Update feature lists
   - Add troubleshooting sections

2. **API Documentation**
   - Document new endpoints
   - Update existing endpoint docs
   - Add request/response examples

3. **Code Comments**
   - Add comments for complex logic
   - Document function parameters
   - Explain business rules

### Documentation Style

- Use clear, concise language
- Include code examples
- Add screenshots where helpful
- Follow markdown formatting

## 🔍 Code Review Process

### Reviewing Pull Requests

When reviewing PRs:

1. **Code Quality**
   - Is the code well-written?
   - Does it follow style guidelines?
   - Are there potential bugs?

2. **Functionality**
   - Does it work as expected?
   - Are edge cases handled?
   - Is it user-friendly?

3. **Testing**
   - Are tests included?
   - Do tests cover the functionality?
   - Are tests well-written?

4. **Documentation**
   - Is documentation updated?
   - Are comments clear?
   - Are commit messages descriptive?

### Getting Your PR Reviewed

1. **Self-Review First**
   - Read through your own changes
   - Run tests and linting
   - Check documentation

2. **Create Clear PR Description**
   - Explain what changes you made
   - Why these changes are needed
   - How to test the changes

3. **Respond to Feedback**
   - Address review comments
   - Explain your decisions
   - Make requested changes

## 🏷️ Issue Labels

We use labels to categorize issues:

- `bug`: Bug reports
- `enhancement`: Feature requests
- `documentation`: Documentation issues
- `good first issue`: Good for newcomers
- `help wanted`: Community help needed
- `priority/high`: High priority issues
- `priority/medium`: Medium priority issues
- `priority/low`: Low priority issues

## 🎯 Priority Areas

We're currently focusing on:

1. **Security Enhancements**
   - Improve authentication
   - Add security headers
   - Enhance file scanning

2. **Performance Optimization**
   - Optimize database queries
   - Improve file upload speed
   - Add caching

3. **User Experience**
   - Improve UI/UX
   - Add progress indicators
   - Better error messages

4. **Testing**
   - Increase test coverage
   - Add integration tests
   - Performance testing

## 🤝 Community Guidelines

### Code of Conduct

- Be respectful and inclusive
- Welcome newcomers and help them learn
- Focus on constructive feedback
- Avoid personal attacks or criticism

### Getting Help

- Ask questions in issues
- Join our discussions
- Check existing documentation
- Be patient with responses

## 🏆 Recognition

Contributors are recognized in several ways:

1. **Contributors List** - All contributors are listed in the README
2. **Release Notes** - Major contributors are mentioned in releases
3. **Community Recognition** - Active contributors may get maintainer access

## 📞 Contact

- **Issues**: For bug reports and feature requests
- **Discussions**: For general questions and ideas
- **Email**: For security issues or private matters

---

Thank you for contributing to SFMS! Your contributions help make this project better for everyone. 🎉
