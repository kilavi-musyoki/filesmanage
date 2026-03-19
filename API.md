# API Documentation

This document provides comprehensive API documentation for the Secure File Management System.

## Base URL
- Development: `http://localhost:3000/api`
- Production: `https://your-domain.com/api`

## Authentication

The API uses JWT (JSON Web Tokens) for authentication. Include the token in the Authorization header:

```
Authorization: Bearer <access_token>
```

## Response Format

All API responses follow this format:

### Success Response
```json
{
  "success": true,
  "data": {
    // Response data here
  },
  "message": "Operation completed successfully"
}
```

### Error Response
```json
{
  "success": false,
  "error": "Error message",
  "details": {
    // Additional error details
  }
}
```

## Authentication Endpoints

### POST /auth/register
Register a new user account.

**Request Body:**
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "securePassword123"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "name": "John Doe",
      "email": "john@example.com",
      "role": "user",
      "createdAt": "2024-01-01T00:00:00.000Z"
    },
    "tokens": {
      "accessToken": "jwt_access_token",
      "refreshToken": "jwt_refresh_token"
    }
  }
}
```

### POST /auth/login
Authenticate user and return tokens.

**Request Body:**
```json
{
  "email": "john@example.com",
  "password": "securePassword123"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "name": "John Doe",
      "email": "john@example.com",
      "role": "user",
      "lastLoginAt": "2024-01-01T00:00:00.000Z"
    },
    "tokens": {
      "accessToken": "jwt_access_token",
      "refreshToken": "jwt_refresh_token"
    }
  }
}
```

### POST /auth/refresh
Refresh access token using refresh token.

**Request Body:**
```json
{
  "refreshToken": "jwt_refresh_token"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "accessToken": "new_jwt_access_token",
    "refreshToken": "new_jwt_refresh_token"
  }
}
```

### POST /auth/logout
Logout user and invalidate tokens.

**Headers:** `Authorization: Bearer <access_token>`

**Response:**
```json
{
  "success": true,
  "message": "Logged out successfully"
}
```

### POST /auth/forgot-password
Request password reset email.

**Request Body:**
```json
{
  "email": "john@example.com"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Password reset email sent"
}
```

### POST /auth/reset-password
Reset password using token.

**Request Body:**
```json
{
  "token": "reset_token",
  "newPassword": "newSecurePassword123"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Password reset successfully"
}
```

## File Management Endpoints

### GET /files
List files with pagination and filtering.

**Headers:** `Authorization: Bearer <access_token>`

**Query Parameters:**
- `page` (number): Page number (default: 1)
- `limit` (number): Items per page (default: 20)
- `folderId` (string): Filter by folder ID
- `search` (string): Search in file names
- `sortBy` (string): Sort field (name, size, createdAt)
- `sortOrder` (string): Sort direction (asc, desc)

**Response:**
```json
{
  "success": true,
  "data": {
    "files": [
      {
        "id": "uuid",
        "originalName": "document.pdf",
        "mimeType": "application/pdf",
        "sizeBytes": 1024000,
        "uploadStatus": "published",
        "description": "Important document",
        "createdAt": "2024-01-01T00:00:00.000Z",
        "uploader": {
          "id": "uuid",
          "name": "John Doe"
        },
        "folder": {
          "id": "uuid",
          "name": "Documents"
        },
        "permissions": [
          {
            "userId": "uuid",
            "grantedBy": "uuid",
            "grantedAt": "2024-01-01T00:00:00.000Z"
          }
        ]
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 100,
      "totalPages": 5
    }
  }
}
```

### POST /files/upload
Upload one or more files.

**Headers:** 
- `Authorization: Bearer <access_token>`
- `Content-Type: multipart/form-data`

**Form Data:**
- `files` (File[]): Files to upload (max 20 files)
- `folderId` (string, optional): Target folder ID
- `description` (string, optional): File description

**Response:**
```json
{
  "success": true,
  "data": {
    "uploadedFiles": [
      {
        "id": "uuid",
        "originalName": "document.pdf",
        "mimeType": "application/pdf",
        "sizeBytes": 1024000,
        "uploadStatus": "published",
        "createdAt": "2024-01-01T00:00:00.000Z"
      }
    ],
    "failedFiles": []
  }
}
```

### GET /files/:id/download
Download a file.

**Headers:** `Authorization: Bearer <access_token>`

**Path Parameters:**
- `id` (string): File ID

**Response:** File download with appropriate headers

### GET /files/:id
Get file details.

**Headers:** `Authorization: Bearer <access_token>`

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "originalName": "document.pdf",
    "mimeType": "application/pdf",
    "sizeBytes": 1024000,
    "uploadStatus": "published",
    "description": "Important document",
    "createdAt": "2024-01-01T00:00:00.000Z",
    "uploader": {
      "id": "uuid",
      "name": "John Doe",
      "email": "john@example.com"
    },
    "folder": {
      "id": "uuid",
      "name": "Documents"
    },
    "permissions": [
      {
        "user": {
          "id": "uuid",
          "name": "Jane Smith"
        },
        "grantedBy": "uuid",
        "grantedAt": "2024-01-01T00:00:00.000Z"
      }
    ]
  }
}
```

### PUT /files/:id
Update file metadata.

**Headers:** `Authorization: Bearer <access_token>`

**Path Parameters:**
- `id` (string): File ID

**Request Body:**
```json
{
  "description": "Updated description",
  "folderId": "new_folder_uuid"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "originalName": "document.pdf",
    "description": "Updated description",
    "updatedAt": "2024-01-01T00:00:00.000Z"
  }
}
```

### DELETE /files/:id
Delete a file (soft delete with grace period).

**Headers:** `Authorization: Bearer <access_token>`

**Path Parameters:**
- `id` (string): File ID

**Response:**
```json
{
  "success": true,
  "message": "File marked for deletion"
}
```

### POST /files/:id/permissions
Grant file permissions to a user.

**Headers:** `Authorization: Bearer <access_token>`

**Path Parameters:**
- `id` (string): File ID

**Request Body:**
```json
{
  "userId": "user_uuid",
  "permissions": ["read", "write"]
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "permission_uuid",
    "fileId": "file_uuid",
    "userId": "user_uuid",
    "grantedBy": "current_user_uuid",
    "grantedAt": "2024-01-01T00:00:00.000Z"
  }
}
```

### DELETE /files/:id/permissions/:userId
Revoke file permissions.

**Headers:** `Authorization: Bearer <access_token>`

**Path Parameters:**
- `id` (string): File ID
- `userId` (string): User ID

**Response:**
```json
{
  "success": true,
  "message": "Permissions revoked successfully"
}
```

## Folder Management Endpoints

### GET /folders
List folders with hierarchy.

**Headers:** `Authorization: Bearer <access_token>`

**Query Parameters:**
- `parentId` (string, optional): Parent folder ID
- `includeFiles` (boolean): Include files in response

**Response:**
```json
{
  "success": true,
  "data": {
    "folders": [
      {
        "id": "uuid",
        "name": "Documents",
        "parentId": null,
        "createdAt": "2024-01-01T00:00:00.000Z",
        "creator": {
          "id": "uuid",
          "name": "John Doe"
        },
        "children": [
          {
            "id": "uuid",
            "name": "Work",
            "parentId": "parent_uuid"
          }
        ],
        "fileCount": 5
      }
    ]
  }
}
```

### POST /folders
Create a new folder.

**Headers:** `Authorization: Bearer <access_token>`

**Request Body:**
```json
{
  "name": "New Folder",
  "parentId": "parent_uuid"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "name": "New Folder",
    "parentId": "parent_uuid",
    "createdBy": "current_user_uuid",
    "createdAt": "2024-01-01T00:00:00.000Z"
  }
}
```

### PUT /folders/:id
Update folder details.

**Headers:** `Authorization: Bearer <access_token>`

**Path Parameters:**
- `id` (string): Folder ID

**Request Body:**
```json
{
  "name": "Updated Folder Name",
  "parentId": "new_parent_uuid"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "name": "Updated Folder Name",
    "updatedAt": "2024-01-01T00:00:00.000Z"
  }
}
```

### DELETE /folders/:id
Delete a folder and its contents.

**Headers:** `Authorization: Bearer <access_token>`

**Path Parameters:**
- `id` (string): Folder ID

**Response:**
```json
{
  "success": true,
  "message": "Folder deleted successfully"
}
```

## User Management Endpoints

### GET /users
List users (admin only).

**Headers:** `Authorization: Bearer <access_token>`

**Query Parameters:**
- `page` (number): Page number
- `limit` (number): Items per page
- `role` (string): Filter by role
- `search` (string): Search in names/emails

**Response:**
```json
{
  "success": true,
  "data": {
    "users": [
      {
        "id": "uuid",
        "name": "John Doe",
        "email": "john@example.com",
        "role": "user",
        "status": 1,
        "canUpload": 1,
        "lastLoginAt": "2024-01-01T00:00:00.000Z",
        "createdAt": "2024-01-01T00:00:00.000Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 50,
      "totalPages": 3
    }
  }
}
```

### POST /users
Create a new user (admin only).

**Headers:** `Authorization: Bearer <access_token>`

**Request Body:**
```json
{
  "name": "Jane Smith",
  "email": "jane@example.com",
  "password": "securePassword123",
  "role": "user",
  "canUpload": 1
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "name": "Jane Smith",
    "email": "jane@example.com",
    "role": "user",
    "status": 1,
    "canUpload": 1,
    "createdAt": "2024-01-01T00:00:00.000Z"
  }
}
```

### GET /users/:id
Get user details.

**Headers:** `Authorization: Bearer <access_token>`

**Path Parameters:**
- `id` (string): User ID

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "name": "John Doe",
    "email": "john@example.com",
    "role": "user",
    "status": 1,
    "canUpload": 1,
    "mustChangePw": 0,
    "lastLoginAt": "2024-01-01T00:00:00.000Z",
    "createdAt": "2024-01-01T00:00:00.000Z",
    "fileCount": 15,
    "folderCount": 3
  }
}
```

### PUT /users/:id
Update user information.

**Headers:** `Authorization: Bearer <access_token>`

**Path Parameters:**
- `id` (string): User ID

**Request Body:**
```json
{
  "name": "Updated Name",
  "email": "updated@example.com",
  "role": "admin",
  "canUpload": 1,
  "status": 1
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "name": "Updated Name",
    "email": "updated@example.com",
    "updatedAt": "2024-01-01T00:00:00.000Z"
  }
}
```

### DELETE /users/:id
Delete a user (admin only).

**Headers:** `Authorization: Bearer <access_token>`

**Path Parameters:**
- `id` (string): User ID

**Response:**
```json
{
  "success": true,
  "message": "User deleted successfully"
}
```

## Admin Endpoints

### GET /admin/activity-logs
Get system activity logs.

**Headers:** `Authorization: Bearer <access_token>`

**Query Parameters:**
- `page` (number): Page number
- `limit` (number): Items per page
- `eventType` (string): Filter by event type
- `userId` (string): Filter by user ID
- `startDate` (string): Start date filter
- `endDate` (string): End date filter

**Response:**
```json
{
  "success": true,
  "data": {
    "logs": [
      {
        "id": "uuid",
        "eventType": "file_uploaded",
        "actor": {
          "id": "uuid",
          "name": "John Doe"
        },
        "targetFile": {
          "id": "uuid",
          "originalName": "document.pdf"
        },
        "ipAddress": "192.168.1.1",
        "metadata": {
          "fileSize": 1024000
        },
        "createdAt": "2024-01-01T00:00:00.000Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 100,
      "totalPages": 5
    }
  }
}
```

### GET /admin/stats
Get system statistics.

**Headers:** `Authorization: Bearer <access_token>`

**Response:**
```json
{
  "success": true,
  "data": {
    "users": {
      "total": 150,
      "active": 145,
      "admins": 5
    },
    "files": {
      "total": 2500,
      "totalSize": 1073741824,
      "uploadsToday": 25
    },
    "storage": {
      "used": 1073741824,
      "available": 10737418240
    }
  }
}
```

## Error Codes

| Status Code | Description | Example |
|-------------|-------------|---------|
| 400 | Bad Request | Invalid input data |
| 401 | Unauthorized | Missing or invalid token |
| 403 | Forbidden | Insufficient permissions |
| 404 | Not Found | Resource doesn't exist |
| 409 | Conflict | Resource already exists |
| 413 | Payload Too Large | File size exceeds limit |
| 422 | Unprocessable Entity | Validation failed |
| 429 | Too Many Requests | Rate limit exceeded |
| 500 | Internal Server Error | Server error |

## Rate Limiting

API endpoints are rate-limited to prevent abuse:

- Authentication endpoints: 5 requests per minute
- File upload: 10 requests per minute
- Other endpoints: 100 requests per minute

Rate limit headers are included in responses:
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 99
X-RateLimit-Reset: 1640995200
```

## File Upload Limits

- Maximum file size: 100MB
- Maximum batch size: 500MB
- Maximum files per batch: 20
- Supported file types: All (with virus scanning)

## Webhooks

The system supports webhooks for real-time notifications:

### POST /webhooks/register
Register a webhook endpoint.

**Request Body:**
```json
{
  "url": "https://your-app.com/webhook",
  "events": ["file_uploaded", "file_deleted", "user_created"],
  "secret": "webhook_secret"
}
```

### Webhook Payload Format
```json
{
  "event": "file_uploaded",
  "data": {
    "fileId": "uuid",
    "fileName": "document.pdf",
    "uploadedBy": "user_uuid"
  },
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```
