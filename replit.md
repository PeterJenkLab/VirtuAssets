# Asset Library Application

## Overview
This is a full-stack web application designed for managing and viewing digital assets, leveraging Google Drive for storage. It provides a library-style interface for organizing, searching, previewing, and collaborating on digital assets, including 3D assets, design files, and project archives. Key capabilities include Google authentication, robust SVG-based thumbnail generation for 3D asset previews, and automated, intelligent asset organization within a designated shared Google Drive folder. The application aims to streamline digital asset workflows for teams by providing a centralized, accessible, and visually rich platform.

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
- **Asset Management**: **NEW HIERARCHICAL STRUCTURE** - Client → Date (YYYY-MM) → Category → Asset. Supports multiple asset types including After Effects projects alongside 3D assets, design assets, and 3D projects (Maya/Unreal).
- **Thumbnail Generation**: Robust SVG-based thumbnail system for 3D asset previews, with smart asset detection, multiple fallback systems, and dynamic graphical elements.
- **Performance**: Advanced caching system with performance metrics, background thumbnail generation, intelligent cache warming, and automatic sync on login with manual override option.

### Core Features
- **Authentication**: Secure Google OAuth 2.0 with session-based management.
- **File Management**: **NEW STRUCTURE** - Google Drive integration with hierarchical Client → Date → Category organization. VirtuAssets serves as the default non-deletable client for unassigned assets.
- **Asset Types**: Comprehensive support for 3D Assets, 3D Projects (Maya/Unreal), After Effects Projects, and Design Assets.
- **3D Asset Viewer**: Interactive Three.js viewer with orbit controls, lighting, and material rendering.
- **Search & Organization**: Enhanced sidebar with accurate asset counts per category, client-specific filtering, and improved tag system.
- **Asset Processing**: Automated metadata extraction, 3D thumbnail generation, and custom thumbnail support.
- **Performance**: Smart caching system with background sync and faster load times.

### Recent Changes (January 2025)
- **Database Schema Updates**: Enhanced schema with new folder hierarchy support, After Effects project type, custom thumbnail fields, and caching system.
- **Folder Hierarchy Service**: Implemented automatic folder structure management (Client → Date → Category).
- **Cache Service**: Added comprehensive caching for assets, clients, and folders with automatic invalidation.
- **Initialization Service**: Created default VirtuAssets client and asset type detection system.
- **Client Management System**: **COMPLETED** - Full client management with CRUD operations, Google Drive integration, statistics dashboard, and hierarchical asset organization.
- **Step 5: Asset Cards & Upload System**: **COMPLETED** - Created specialized AssetTypeCard component, enhanced upload system with background processing, custom thumbnail support, and asset-type-specific rendering.
- **Step 6: Performance & Caching**: **COMPLETED** - Implemented comprehensive caching system, background thumbnail generation, optimized sync behavior (manual-only), performance metrics, and intelligent cache warming.
- **Client Logo Storage**: **ENHANCED** - Client logos now support organized folder structure: first checks `Client/Logo/logo.jpg`, then falls back to `Client/logo.jpg`. Uses direct download URLs for reliable display without authentication issues.
- **Google Drive-Style Upload System**: **COMPLETED** - Implemented modern upload interface with multiple file support, background processing, real-time progress tracking in bottom-right corner, and individual cancel buttons.
- **Duplicate Folder Prevention**: **FIXED** - Updated folder creation logic to check for existing client folders before creating new ones, preventing duplicate VirtuAssets folders.
- **Comprehensive Asset Sync & Thumbnails**: **FIXED** - Resolved duplicate folder creation, expanded sync from FBX-only to all asset types (Maya, Unreal, After Effects, images), re-enabled thumbnail generation with asset-type-specific handling, and ensured proper image thumbnails for design assets instead of 3D previews.
- **Authentic Adobe Application Icons**: **COMPLETED** - Integrated user-provided Adobe application icons (Illustrator, Photoshop, After Effects, Maya, Unreal) into the thumbnail generation system. The system now displays authentic 500x500 Adobe icons for .ai, .psd, .aep files and project ZIP files based on asset type tags, replacing custom generated icons with professional Adobe branding.
- **Real 3D Model Thumbnail System**: **COMPLETED & TESTED** - Fixed broken thumbnail generation system to create authentic 3D model previews. System now properly skips placeholder generation during upload, captures real 3D screenshots when users view models with proper aspect ratio, automatically refreshes UI when thumbnails are ready, and saves authentic thumbnails to Google Drive hierarchical structure (Client/Date/Category/Asset/Thumbnail/thumbnail.png). Removed stuck loading states for clean user experience.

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