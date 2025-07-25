# 3D Model Library Application

## Overview

This is a full-stack web application for managing and viewing 3D models integrated with Google Drive. The application provides a library-style interface for organizing, searching, and previewing 3D models with Google authentication and cloud storage capabilities.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React with TypeScript
- **Build Tool**: Vite for fast development and optimized builds
- **UI Library**: Shadcn/ui components built on Radix UI primitives
- **Styling**: Tailwind CSS with custom design system
- **State Management**: TanStack Query for server state management
- **Routing**: Wouter for lightweight client-side routing
- **3D Rendering**: Three.js for 3D model visualization

### Backend Architecture
- **Runtime**: Node.js with Express.js server
- **Language**: TypeScript with ES modules
- **Database**: PostgreSQL with Drizzle ORM
- **Authentication**: Google OAuth 2.0 via Google APIs
- **File Storage**: Google Drive API integration
- **Session Management**: Cookie-based sessions stored in database

### Database Schema
The application uses PostgreSQL with four main tables:
- **Users**: Stores user profiles linked to Google accounts
- **Folders**: Hierarchical folder structure mirroring Google Drive
- **Models**: 3D model metadata including file information and rendering details
- **Sessions**: User authentication sessions with Google tokens

## Key Components

### Authentication System
- Google OAuth 2.0 integration for secure login
- Session-based authentication with refresh token support
- Automatic token refresh for persistent sessions
- User profile management with Google account linking

### File Management
- Google Drive API integration for cloud storage
- **Configured to use specific shared folder**: 1fS5j-kA_IZWrJhfKrYghSuBcHU8S7DC2 (Virt_assets folder owned by peter.jenkinson@thevirtulab.com)
- **Single shared folder policy**: No new folders created - all users must use the shared folder from peter.jenkinson@thevirtulab.com
- Hierarchical folder structure with breadcrumb navigation
- File upload with progress tracking and validation
- Metadata extraction for 3D models (polygons, vertices, textures)
- All uploads and folders are created within the designated shared Google Drive folder
- **Domain restricted access**: Only @thevirtulab.com users can authenticate and upload

### 3D Model Viewer
- Three.js-based interactive 3D preview
- Orbit controls for model manipulation
- Lighting and material rendering
- Fallback display for unsupported formats

### Search and Organization
- Full-text search across models and folders
- Tag-based categorization system
- Folder-based organization
- Grid and list view modes

## Data Flow

1. **Authentication Flow**:
   - User initiates Google OAuth login
   - Backend exchanges authorization code for tokens
   - Session created with access/refresh tokens
   - Frontend receives authenticated user state

2. **File Upload Flow**:
   - User selects 3D model files
   - Files uploaded to Google Drive via API
   - Metadata extracted and stored in database
   - UI updated with new model entries

3. **Model Viewing Flow**:
   - User selects model from library
   - Model data fetched from Google Drive
   - Three.js renderer loads and displays model
   - Interactive controls enabled for manipulation

## External Dependencies

### Google Services
- **Google OAuth 2.0**: User authentication
- **Google Drive API**: File storage and management
- **Google People API**: User profile information

### Database
- **Neon Database**: PostgreSQL hosting (via @neondatabase/serverless)
- **Drizzle ORM**: Type-safe database operations
- **Connection Pooling**: Efficient database connections

### Third-Party Libraries
- **Three.js**: 3D graphics rendering
- **Multer**: File upload handling
- **React Query**: Server state management
- **Radix UI**: Accessible component primitives

## Deployment Strategy

### Development Setup
- Vite dev server for frontend with HMR
- Express server with TypeScript compilation
- Database migrations via Drizzle Kit
- Environment variables for Google API credentials

### Production Build
- Vite builds optimized frontend bundle
- esbuild compiles server code for Node.js
- Static files served from Express
- Database schema pushed to production

### Environment Configuration
- Google OAuth credentials (client ID, secret, redirect URI)
- Database connection URL
- Session configuration
- API endpoints and CORS settings

The application follows a modern full-stack architecture with clear separation of concerns, type safety throughout, and integration with Google's ecosystem for authentication and file storage.