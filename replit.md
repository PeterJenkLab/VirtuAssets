# Asset Library Application

## Overview
This is a full-stack web application designed for managing and viewing digital assets, leveraging Google Drive for storage. It provides a library-style interface for organizing, searching, previewing, and collaborating on digital assets, including 3D models, design files, and project archives. Key capabilities include Google authentication, robust SVG-based thumbnail generation for 3D model previews, and automated, intelligent asset organization within a designated shared Google Drive folder. The application aims to streamline digital asset workflows for teams by providing a centralized, accessible, and visually rich platform.

## User Preferences
Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend
- **Framework**: React with TypeScript, using Vite for building.
- **UI/UX**: Shadcn/ui components built on Radix UI, styled with Tailwind CSS for a custom design system.
- **State Management**: TanStack Query for server state.
- **Routing**: Wouter for client-side routing.
- **3D Rendering**: Three.js for interactive 3D asset visualization.
- **Visuals**: Features a professional lighting system, dynamic gradient backgrounds, ACES filmic tone mapping, and physically-based rendering. Supports both light and dark themes with seamless transitions.
- **Asset Display**: Professional model card layouts with centered, auto-generated thumbnails, hover effects, and distinct visual feedback.

### Backend
- **Runtime**: Node.js with Express.js server, written in TypeScript.
- **Database**: PostgreSQL with Drizzle ORM for type-safe operations, hosted on Neon Database with connection pooling.
- **Authentication**: Google OAuth 2.0 for secure login and session management, with automatic token refresh.
- **File Storage**: Google Drive API for cloud storage, configured to use a specific shared folder (`1fS5j-kA_IZWrJhfKrYghSuBcHU8S7DC2`) with domain-restricted access (`@thevirtulab.com`).
- **Asset Management**: Automatic and intelligent folder organization based on asset type and selected tags. Supports multiple asset types (3D models, design assets, project files) with smart, context-aware tag categories.
- **Thumbnail Generation**: Robust SVG-based thumbnail system for 3D model previews, with smart model detection, multiple fallback systems, and dynamic graphical elements.

### Core Features
- **Authentication**: Secure Google OAuth 2.0 with session-based management.
- **File Management**: Google Drive integration for uploads, hierarchical folder structures, and comprehensive asset cleanup upon deletion. All uploads are automatically organized into a predefined shared drive structure (`Virt_assets → MainAssetTypeFolder → CategoryFolder → AssetFolder → files`).
- **3D Asset Viewer**: Interactive Three.js viewer with orbit controls, lighting, and material rendering.
- **Search & Organization**: Full-text search, tag-based categorization, dynamic category filtering (via dropdown, clickable tags, and sidebar), and various view modes (grid/list).
- **Asset Processing**: Automated metadata extraction and 3D thumbnail generation upon upload, with visual progress indicators.

## External Dependencies

### Google Services
- **Google OAuth 2.0**: User authentication.
- **Google Drive API**: Cloud file storage and management.
- **Google People API**: User profile information.

### Database
- **Neon Database**: PostgreSQL hosting.
- **Drizzle ORM**: Type-safe database interactions.

### Third-Party Libraries
- **Three.js**: 3D graphics rendering.
- **Multer**: File upload handling.
- **React Query**: Server state management.
- **Radix UI**: Accessible UI component primitives.