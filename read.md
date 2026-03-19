# Secure File Management System (SFMS)

## Overview
Secure File Management System (SFMS) is a comprehensive web application designed for secure document storage, transfer, and management. It features an advanced architecture utilizing modern web technologies for a robust backend and an intuitive frontend interface.

## System Architecture

### Frontend (Client)
The frontend is built as a single-page application (SPA) focused on performance and user experience.
- **Framework:** React 18 with TypeScript
- **Build Tool:** Vite
- **Routing:** React Router v6
- **State Management & Data Fetching:** React Query (@tanstack/react-query)
- **API Communication:** Axios
- **File Uploads:** React Dropzone
- **UI Components:** Lucide React (Icons), React Hot Toast (Notifications)

### Backend (Server)
The backend is a RESTful API built to handle secure file operations, user authentication, and system integrations.
- **Runtime:** Node.js with Express & TypeScript
- **Database ORM:** Prisma
- **Authentication:** JWT (JSON Web Tokens) & bcrypt for password hashing
- **File Storage:** AWS S3 SDK (configured for MinIO local object storage, using presigned URLs)
- **Security:** Helmet, Express Rate Limit, CORS
- **Email/Notifications:** Nodemailer
- **Validation:** Zod
- **Logging:** Pino

### Infrastructure & Services
The application relies on containerized services for development and deployment.
- **Database:** MySQL 8.0
- **Cache & Message Broker:** Redis 7 (Alpine)
- **Object Storage:** MinIO (S3-compatible local storage)
- **Antivirus:** ClamAV (for scanning uploaded files)
- **Orchestration:** Docker Compose

## Quick Start

### Prerequisites
- Node.js (v18+)
- Docker & Docker Compose

### Running the Application

1. **Start Infrastructure Services**
   ```bash
   docker-compose up -d
   ```
   This will start MySQL, Redis, MinIO, and ClamAV.

2. **Setup the Backend**
   ```bash
   cd server
   npm install
   npm run db:migrate  # Run database migrations
   npm run db:seed     # Optional: Seed the database
   npm run dev         # Start the development server
   ```

3. **Setup the Frontend**
   ```bash
   cd client
   npm install
   npm run dev         # Start the Vite development server
   ```

## Development Commands

Available from the root directory (`package.json`):
- `npm run dev:server` - Starts the backend development server
- `npm run dev:client` - Starts the frontend development server
- `npm run build:server` - Builds the backend for production
- `npm run build:client` - Builds the frontend for production
- `npm run lint` - Lints both server and client code
