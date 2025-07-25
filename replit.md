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

### July 25, 2025 - 3D Thumbnail and File Organization System
- **Automatic Thumbnails**: Implemented automatic 3D thumbnail generation immediately after file upload
- **Smart Model Detection**: System detects model types from filenames (loader/machine, vehicle, building, character)
- **Organized Storage**: Files are automatically stored in "uploaded_models" folder in Google Drive
- **Multiple Thumbnail Systems**: 
  - Primary: Canvas-based realistic 3D representations with proper machine graphics
  - Fallback: Enhanced SVG thumbnails with model-specific shapes and colors
  - Final fallback: Basic SVG for guaranteed generation
- **Working Features**:
  - loader1.fbx automatically generates orange/yellow machine thumbnail with boom and tracks
  - Different colors for each model ID (purple, green, yellow, orange, blue rotation)
  - Professional grid backgrounds, lighting effects, and file type badges
  - Thumbnails persist in database and show in model cards
- **3D Preview Restored**: Fixed model centering and scaling to display FBX models properly in viewer
- **User Experience**: Beautiful, model-specific thumbnail previews that accurately represent machine types

### July 25, 2025 - Final UI Polish and User Experience
- **Removed Page Refresh**: Eliminated automatic page refresh after upload completion for smooth UI updates
- **Perfect Image Centering**: Enhanced thumbnail display with proper centering, padding, and object positioning
- **Visual Enhancements**: Added hover effects, gradient backgrounds, and "3D Preview" badges for models with thumbnails
- **Seamless Workflow**: Complete end-to-end thumbnail generation and display system working without user intervention
- **Professional Cards**: Improved model card styling with better shadows, spacing, and visual hierarchy
- **Loading States**: Added comprehensive progress indicators for thumbnail generation including:
  - Upload progress modal with "Generating 3D preview..." status
  - Model cards show animated loading state for recently uploaded files
  - Visual feedback throughout entire upload and thumbnail capture process
  - Smart detection for models less than 5 minutes old to show processing state
- **Optimized Thumbnails**: Perfected 3D thumbnail generation with:
  - Tighter camera positioning (1.8, 1.5, 1.8) for maximum model visibility
  - Larger model scaling (8x) to fill more viewport space
  - Transparent backgrounds for seamless card integration
  - Centered, professional 3D model previews with minimal empty space

### July 25, 2025 - ModelCard Layout Perfection - COMPLETED
- **Perfect Card Layout**: Achieved exact user-requested layout with clean white cards and proper gray borders
- **Thumbnail Centering RESOLVED**: Fixed image centering using absolute positioning with transform: translate(-50%, -50%)
- **CSS Solution**: Used position: absolute with top: 50%, left: 50%, and transform for reliable centering
- **Fixed Height Container**: Added 200px fixed height to thumbnail containers for proper absolute positioning
- **Removed Checkered Background**: Eliminated CSS checkered pattern that was overriding clean gray backgrounds
- **Border Styling**: Updated to use border-gray-300 to match demo appearance exactly
- **Menu Button Position**: Fixed three dots menu positioning to top-right corner with proper styling
- **Demo Testing Success**: Created demo page that confirmed centering works correctly before applying to main dashboard
- **Cleanup Completed**: Removed all demo components and routes while preserving improved card styling
- **Final Success**: User confirmed the layout is now perfect - clean white cards with centered thumbnails matching professional design

### July 25, 2025 - Professional Sketchfab-Style Lighting System - ENHANCED
- **5-Point Professional Lighting**: Implemented industry-standard lighting setup:
  - 🌫️ Ambient Light (0-1.0) - Global illumination with sky blue tint
  - ☀️ Key Light (0-5.0) - Main directional light with 4K shadows
  - 💡 Fill Light (0-3.0) - Soft opposite-side lighting to reduce harsh shadows
  - ✨ Rim Light (0-2.0) - Back lighting for edge definition
  - 🌍 Environment Light (0-1.5) - Hemisphere lighting for realistic sky/ground
- **Enhanced Visual Quality**: 
  - Professional gradient background (light blue to white)
  - ACES filmic tone mapping for cinematic color
  - Physically-based lighting with 4K soft shadow maps
  - Enhanced PBR material conversion for better surface definition
- **Advanced Controls**: Updated lighting panel with individual control over all 5 light sources
- **Sketchfab-Quality**: Achieved professional 3D presentation quality matching industry standards
- **User Experience**: Real-time lighting adjustments with professional defaults and one-click reset

### July 25, 2025 - Tag Selection System - COMPLETED
- **Pre-Upload Tag Selection**: Added comprehensive tag selection dialog that appears before upload
- **Common Tags**: Predefined tags for quick selection (machine, vehicle, building, character, etc.)
- **Custom Tags**: Users can add custom tags with input field and Plus button
- **Tag Management**: Selected tags displayed as removable badges with X buttons
- **Visual Tag Display**: Tags shown on model cards with badge styling, max 3 visible + count
- **Backend Integration**: Server properly handles and stores tags with uploaded models
- **Database Storage**: Tags stored as array field in models table for efficient querying
- **User Workflow**: Upload → Select Tags → Continue Upload → Tags visible on cards

### July 25, 2025 - Category Filtering System - COMPLETED
- **Dynamic Category Filter**: Added category dropdown that automatically populates with all available tags from uploaded models
- **Real-time Filtering**: Models filter instantly when category is selected, showing only models with matching tags
- **Visual Feedback**: Filter stats display showing "X of Y models" with current category selection
- **Clear Filter Options**: X button to clear filter and "All Categories" option for easy reset
- **Active Filter Badge**: Visual indicator showing currently selected category with click-to-remove functionality
- **Smart UI**: Category filter only shows when models with tags exist in the library
- **Professional Integration**: Seamlessly integrated into existing dashboard header layout

### July 25, 2025 - Tag-Based Folder Organization - RESTORED
- **Main Tag + Sub Tag System**: Restored two-tier tag selection during upload
- **Main Category Selection**: First tag creates organized folder structure (Vehicle_Models, Machine_Models, etc.)
- **Additional Tags**: Secondary tags stored as metadata for app filtering and search
- **Folder Structure**: Virt_assets → MainTag_Models → ModelName → files + thumbnails/
- **Enhanced UI**: Clear distinction between folder-creating main tag and additional metadata tags
- **Visual Feedback**: Shows resulting folder name (e.g., "Vehicle_Models") during selection
- **Required Main Tag**: Upload button disabled until main category is selected
- **User Requested**: Organized structure with main tag creating folders and sub tags as metadata

### July 25, 2025 - Clickable Tag System - COMPLETED
- **Interactive Tags**: All tags on model cards are now clickable for instant category filtering
- **Visual Feedback**: Tags have hover effects showing they're clickable (color change on hover)
- **Smart Click Handling**: Tag clicks don't trigger model card click, only filter by that tag
- **Grid and List Views**: Clickable tags work in both grid view (3 tags max) and list view (2 tags max)
- **Immediate Filtering**: Clicking a tag instantly filters the dashboard to show only models with that tag
- **Enhanced UX**: Users can quickly explore related models by clicking tags without using the dropdown filter
- **Professional Styling**: Hover effects with primary color transition for clear interaction feedback

### July 25, 2025 - Sidebar Category Navigation - COMPLETED
- **Dynamic Sidebar Categories**: Added category navigation section to sidebar with real-time category detection
- **Live Category Counts**: Shows model count for each category with automatic updates
- **Interactive Navigation**: Click any category in sidebar to filter dashboard instantly
- **Visual State Management**: Active category highlighting with proper visual feedback
- **"All Models" Option**: Clear navigation back to all models with total count display
- **Seamless Integration**: Works together with existing category dropdown and clickable tags
- **Complete Category System**: Users can now browse categories via sidebar, dropdown, or clickable tags

### July 25, 2025 - Dark Theme Toggle - COMPLETED
- **Theme Toggle Button**: Added dark/light theme toggle button in header next to notifications
- **ThemeProvider Integration**: Implemented React context-based theme management with localStorage persistence
- **Complete Dark Mode Support**: Full dark mode styling for all components including sidebar, cards, and UI elements
- **Theme Options**: Light, Dark, and System (follows device preference) theme options
- **Smooth Transitions**: Animated theme switching with proper icon transitions (sun/moon)
- **Persistent Settings**: Theme preference saved to localStorage and restored on app reload
- **Professional UI**: Clean dropdown menu for theme selection integrated seamlessly into header

### July 25, 2025 - VirtuLab Branded Loading Animations - COMPLETED
- **Replaced All Loading Spinners**: Updated all loading wheels throughout the app with spinning VirtuLab logo
- **App-wide Consistency**: Applied to main app loading, 3D model preview, upload progress, model card processing, and sync button
- **Proper Asset Integration**: Used Vite asset imports for reliable image loading and bundling
- **Professional Branding**: Maintains consistent VirtuLab visual identity across all loading states
- **Smooth Animations**: All logos spin smoothly using CSS animations with appropriate sizing for each context
- **Loading States Covered**: 
  - Main app authentication loading (48x48px)
  - 3D model viewer loading (64x64px)
  - Upload modal thumbnail generation (16x16px)
  - Model card processing state (32x32px)
  - Sync button loading (16x16px)

### July 25, 2025 - Multi-Asset Type Support with Smart Tag Categories - COMPLETED
- **Expanded Asset Types**: Extended beyond 3D models to support design assets (PNG, JPG, PSD, AI), Maya projects, and Unreal projects (ZIP files)
- **Smart Tag System**: Created asset-specific tag categories that adapt based on file type:
  - **3D Models**: machine, vehicle, building, character, weapon, furniture, environment, tool, equipment, architecture, industrial, construction
  - **Design Assets**: texture, ui, icon, logo, concept, illustration, pattern, material, background, mockup, branding, graphics  
  - **Projects**: maya, unreal, scene, animation, rigging, lighting, environment, character, vfx, game, architectural, product
- **Dynamic Folder Naming**: Folders automatically named based on asset type (Vehicle_Models, Texture_Assets, Maya_Projects, etc.)
- **Asset Type Detection**: Automatic detection of asset type from file extensions with appropriate thumbnail generation
- **Enhanced Upload Experience**: Tag dialog shows relevant categories based on selected file types
- **Database Migration**: Successfully migrated from "models" table to "assets" table with asset type support
- **Backward Compatibility**: Legacy model routes maintained for existing functionality

### July 25, 2025 - Separate Asset Type Dashboards - COMPLETED
- **Asset Type Navigation**: Added dedicated sidebar section with buttons for each asset type (3D Models, Design Assets, Maya Projects, Unreal Projects)
- **Dynamic Asset Counts**: Shows real-time count of assets in each category with visual badges
- **Filtered Dashboard Views**: Each asset type button filters the main dashboard to show only that type of content
- **Combined Data Sources**: Seamlessly integrates new assets table with legacy models for backward compatibility
- **Enhanced Filtering**: Users can filter by both asset type and category tags simultaneously
- **Professional UI**: Updated sidebar with clear asset type sections and interactive navigation buttons
- **API Endpoints**: Created new `/api/assets` endpoint with asset type filtering support

### July 25, 2025 - Automatic Folder Organization - COMPLETED
- **Removed Manual Button**: Eliminated "Organize Drive" button for cleaner UI
- **Automatic Main Folders**: System now automatically creates main asset folders during upload:
  - **3D_Models** folder for FBX, OBJ, GLTF files
  - **Design_Assets** folder for PNG, JPG, PSD, AI files
  - **Maya_Projects** folder for Maya ZIP files
  - **Unreal_Projects** folder for Unreal ZIP files
- **Nested Organization**: Within main folders, assets organized by category tags (Vehicle_Models, Texture_Assets, etc.)
- **Smart Upload Flow**: Upload system detects asset type and creates proper folder structure automatically
- **Clean Hierarchy**: Virt_assets → MainAssetTypeFolder → CategoryFolder → AssetFolder → files
- **No User Intervention**: Folders created seamlessly without user needing to manage structure

### July 25, 2025 - Checkpoint "return1" - SAFE STATE SAVED
- **CHECKPOINT REQUESTED**: User requested save point "return1" for potential rollback
- **Sync Safety Mode**: Disabled automatic model removal to prevent data loss during debugging
- **Issue Identified**: Sync finds category folders (Vehicle_Models) but misses model subfolders within them
- **Working Features**: Upload, thumbnail generation, 3D preview, and all UI components fully functional
- **Data Protection**: Models remain safe from accidental deletion while sync search logic is being debugged
- **Upload Structure Confirmed**: Virt_assets → Vehicle_Models → Modern_1_2025 → files + thumbnails/
- **Next Steps**: Debug why sync shows "Found 0 items" in Vehicle_Models when model folders exist there

### July 25, 2025 - Dark Theme Polish and 3D Viewer Enhancement - COMPLETED
- **Fixed Dark Theme Contrast**: Eliminated harsh white backgrounds in dark mode for better visual harmony
- **Enhanced Model Cards**: Updated all model card backgrounds, thumbnails, and text for proper dark mode display
- **White Logo in Dark Mode**: Logo automatically inverts to white in dark theme using CSS filters
- **Improved Sidebar**: Toned down bright blue sidebar colors to subtle dark theme in dark mode
- **Fixed Menu Icons**: Three dots menu button now properly visible with white icons on dark background
- **Brighter 3D Viewer**: Updated 3D preview background to light gray for better model visibility in both themes
- **Complete Dark Mode**: All UI components now seamlessly blend together in dark theme

### July 25, 2025 - Asset Deletion Bug Fix - COMPLETED
- **Fixed Folder Deletion**: Created `deleteAssetFolder()` method that properly removes entire asset folders from Google Drive
- **Updated Delete Routes**: Added new `/api/assets/:id` delete endpoint that handles complete folder cleanup
- **Frontend Integration**: Updated ModelCard component to use new asset deletion endpoint with proper cache invalidation
- **Comprehensive Cleanup**: Asset deletion now removes the entire folder structure (asset folder + thumbnails subfolder) automatically
- **User Feedback**: Updated deletion confirmation message to clearly indicate folder deletion
- **Legacy Support**: Maintained backward compatibility with existing model deletion routes

### July 25, 2025 - Smart Asset Preview System - COMPLETED
- **Asset Type Detection**: System now automatically detects asset types (3D models, design assets, project files) and shows appropriate viewers
- **Professional Image Viewer**: Created dedicated ImageViewer component with zoom controls, pan functionality, and fullscreen mode
- **Enhanced User Experience**: Image assets now open with proper zoom options (150%, 200%, 500%) and pan-and-drag functionality
- **Multi-Format Support**: Image viewer supports PNG, JPG, PSD, AI and other design asset formats with proper preview
- **Smart Preview Selection**: 3D models use Three.js viewer, images use zoom viewer, projects show download option
- **Unified AssetPreview**: Single preview modal that adapts interface based on asset type with appropriate controls and metadata
- **User Requested**: Fixed issue where image assets were incorrectly trying to display in 3D model viewer

### July 25, 2025 - Image Thumbnail Optimization - COMPLETED
- **Direct Image Thumbnails**: Design assets now use the actual image file as thumbnail instead of generating 3D previews
- **Automatic Thumbnail Assignment**: When uploading PNG, JPG, PSD, AI files, thumbnailUrl is immediately set to the image file
- **Smart Asset Detection**: ModelCard component detects asset type and shows images directly without 3D processing
- **Eliminated Processing Delay**: Image assets no longer show "Generating 3D thumbnail" since they use the image itself
- **Fallback System**: Proper SVG fallbacks for images that fail to load with asset-specific icons
- **User Requested**: Fixed issue where image uploads showed unnecessary 3D thumbnail generation process

### July 25, 2025 - Image Viewer Authentication Fix - COMPLETED
- **Fixed Image Authentication**: Updated thumbnail endpoint to properly handle both models and assets tables
- **Smart File Detection**: Thumbnail proxy automatically uses original image file for design assets
- **Enhanced Image Viewer**: ImageViewer now loads images through authenticated thumbnail endpoint
- **Backward Compatibility**: Maintains support for both legacy models table and new assets table
- **Resolved Loading Issues**: Fixed broken image display in asset preview modal
- **User Reported**: Resolved issue where image viewer showed broken display due to authentication problems

### July 25, 2025 - 3D Model Viewer Camera Fix - COMPLETED
- **Dynamic Camera Positioning**: Fixed cut-off 3D model display by implementing dynamic camera positioning based on model dimensions
- **Improved Model Framing**: Camera now automatically positions at optimal distance to frame entire model without cropping
- **Smart Scaling**: Reduced model scaling from 5x to 4x for better viewport fitting and adjusted camera distance calculations
- **Enhanced Zoom Range**: Increased maximum zoom distance to 30 units to accommodate large models like cranes
- **Better FOV**: Optimized field of view to 45 degrees for better 3D model perspective
- **User Reported**: Fixed issue where 3D models appeared cut off in the preview window

The application follows a modern full-stack architecture with clear separation of concerns, type safety throughout, and integration with Google's ecosystem for authentication and file storage.