# Asset Library Application

## Overview

This is a full-stack web application for managing and viewing digital assets integrated with Google Drive. The application provides a library-style interface for organizing, searching, and previewing assets with Google authentication and cloud storage capabilities. The app now features a robust SVG-based thumbnail system for 3D model previews.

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
- **3D Rendering**: Three.js for 3D asset visualization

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
- **Models**: Asset metadata including file information and rendering details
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
- **Single shared drive policy**: Users can create subfolders within the shared Virt_assets folder, but cannot create separate drives
- Hierarchical folder structure with breadcrumb navigation
- File upload with progress tracking and validation
- Metadata extraction for 3D assets (polygons, vertices, textures)
- All uploads and folders are created within the designated shared Google Drive folder
- **Domain restricted access**: Only @thevirtulab.com users can authenticate and upload

### 3D Asset Viewer
- Three.js-based interactive 3D preview
- Orbit controls for asset manipulation
- Lighting and material rendering
- SVG-based thumbnail generation system
- Colorful gradient thumbnails with 3D icons and file metadata
- Fallback display for unsupported formats

### Search and Organization
- Full-text search across assets and folders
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
   - User selects asset files
   - Files uploaded to Google Drive via API
   - Metadata extracted and stored in database
   - UI updated with new asset entries

3. **Asset Viewing Flow**:
   - User selects asset from library
   - Asset data fetched from Google Drive
   - Three.js renderer loads and displays asset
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

## Recent Changes

### July 25, 2025 - SVG Thumbnail System Implementation
- **Issue Resolved**: Fixed server crashes caused by canvas dependency conflicts
- **New System**: Implemented SVG-based thumbnail generation replacing canvas-based system
- **Features Added**: 
  - Colorful gradient backgrounds (purple, green, yellow, pink, blue)
  - 3D box icons for visual representation
  - File metadata display (filename, model ID, file type)
  - Automatic thumbnail generation during file sync
  - Database integration with proper camelCase/snake_case mapping
- **Performance**: Lightweight SVG files eliminate system dependency issues
- **User Experience**: Beautiful, consistent thumbnail previews in grid and list views

The application follows a modern full-stack architecture with clear separation of concerns, type safety throughout, and integration with Google's ecosystem for authentication and file storage.