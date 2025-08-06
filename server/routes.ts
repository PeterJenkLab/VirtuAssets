import type { Express } from "express";
import { createServer, type Server } from "http";
import multer from "multer";
import { storage } from "./storage";
import { getAuthUrl, getTokens, getUserInfo } from "./services/googleAuth";
import { GoogleDriveService } from "./services/googleDrive";
import { detectAssetType, getAssetCategoryFolder } from "./services/assetTypeDetector";
import { insertUserSchema, insertFolderSchema, insertModelSchema, insertClientSchema } from "@shared/schema";
import { NewGoogleDriveStructureService } from "./services/newGoogleDriveStructure";
import { MigrationService } from "./services/migrationService";
import { InitService } from "./services/initService";
import { CacheService } from "./services/cacheService";
import { DriveCleanupService } from "./services/driveCleanupService";
import { ClientService } from "./services/clientService";
import { z } from "zod";
import archiver from "archiver";
import path from "path";
import fs from "fs";
import { createCanvas, loadImage } from "canvas";
import { Readable } from "stream";

const upload = multer({ storage: multer.memoryStorage() });

// Helper function to extract base filename (without version suffix)
function getBaseFilename(filename: string): string {
  // Remove version suffix like _v1, _v2, etc.
  const nameWithoutExt = filename.replace(/\.[^/.]+$/, "");
  return nameWithoutExt.replace(/_v\d+$/, "");
}

// Helper function to generate versioned filename
function generateVersionedFilename(baseFilename: string, version: number, extension: string): string {
  return `${baseFilename}_v${version}.${extension}`;
}

// Helper function to get file extension
function getFileExtension(filename: string): string {
  return filename.split('.').pop() || '';
}

// Helper function to resize logo images
async function resizeLogoImage(buffer: Buffer, maxWidth: number = 200, maxHeight: number = 200): Promise<Buffer> {
  try {
    const image = await loadImage(buffer);
    
    // Calculate new dimensions while maintaining aspect ratio
    let { width, height } = image;
    const ratio = Math.min(maxWidth / width, maxHeight / height);
    
    // Only resize if the image is larger than max dimensions
    if (ratio < 1) {
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);
    }
    
    // Create canvas and draw resized image
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0, width, height);
    
    // Return as PNG buffer
    return canvas.toBuffer('image/png');
  } catch (error) {
    console.error('Error resizing logo image:', error);
    // Return original buffer if resizing fails
    return buffer;
  }
}

function generatePluginContent() {
  // This function generates the plugin files content if they don't exist
  const plugin = fs.readFileSync(path.join(process.cwd(), 'maya_plugin', 'model_library_plugin.py'), 'utf8');
  const readme = fs.readFileSync(path.join(process.cwd(), 'maya_plugin', 'README.md'), 'utf8');
  const installer = fs.readFileSync(path.join(process.cwd(), 'maya_plugin', 'install_plugin.py'), 'utf8');
  const installBat = fs.readFileSync(path.join(process.cwd(), 'maya_plugin', 'install_plugin.bat'), 'utf8');
  const installSh = fs.readFileSync(path.join(process.cwd(), 'maya_plugin', 'install_plugin.sh'), 'utf8');
  const requestsInstaller = fs.readFileSync(path.join(process.cwd(), 'maya_plugin', 'install_requests.py'), 'utf8');
  
  return {
    plugin,
    readme,
    installer,
    installBat,
    installSh,
    requestsInstaller
  };
}

function generateUnrealPluginContent() {
  // Generate Unreal Engine plugin files
  const uplugin = fs.readFileSync(path.join(process.cwd(), 'unreal_plugin', 'AssetLibrary.uplugin'), 'utf8');
  const buildCs = fs.readFileSync(path.join(process.cwd(), 'unreal_plugin', 'Source', 'AssetLibrary', 'AssetLibrary.Build.cs'), 'utf8');
  const moduleH = fs.readFileSync(path.join(process.cwd(), 'unreal_plugin', 'Source', 'AssetLibrary', 'Public', 'AssetLibraryModule.h'), 'utf8');
  const moduleCpp = fs.readFileSync(path.join(process.cwd(), 'unreal_plugin', 'Source', 'AssetLibrary', 'Private', 'AssetLibraryModule.cpp'), 'utf8');
  const widgetH = fs.readFileSync(path.join(process.cwd(), 'unreal_plugin', 'Source', 'AssetLibrary', 'Public', 'AssetLibraryWidget.h'), 'utf8');
  const widgetCpp = fs.readFileSync(path.join(process.cwd(), 'unreal_plugin', 'Source', 'AssetLibrary', 'Private', 'AssetLibraryWidget.cpp'), 'utf8');
  const readme = fs.readFileSync(path.join(process.cwd(), 'unreal_plugin', 'README.md'), 'utf8');
  const installBat = fs.readFileSync(path.join(process.cwd(), 'unreal_plugin', 'install_plugin.bat'), 'utf8');
  const installSh = fs.readFileSync(path.join(process.cwd(), 'unreal_plugin', 'install_plugin.sh'), 'utf8');
  
  return {
    uplugin,
    buildCs,
    moduleH,
    moduleCpp,
    widgetH,
    widgetCpp,
    readme,
    installBat,
    installSh
  };
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Start background thumbnail service
  try {
    const BackgroundThumbnailService = (await import('./services/backgroundThumbnailService')).default;
    const thumbnailService = BackgroundThumbnailService.getInstance();
    thumbnailService.start();
    console.log('🖼️ Background thumbnail service initialized');
  } catch (error) {
    console.error('Failed to start background thumbnail service:', error);
  }
  
  // Share link page
  app.get("/link", (req, res) => {
    const currentDomain = req.get('host');
    const protocol = req.get('x-forwarded-proto') || req.protocol;
    const shareUrl = `${protocol}://${currentDomain}`;
    
    res.send(`
      <html>
        <head><title>Asset Library Link</title></head>
        <body style="font-family: sans-serif; padding: 50px; text-align: center;">
          <h1>Asset Library Share Link</h1>
          <div style="background: #f5f5f5; padding: 20px; margin: 20px; border-radius: 8px;">
            <strong style="font-size: 18px;">${shareUrl}</strong>
          </div>
          <button onclick="navigator.clipboard.writeText('${shareUrl}').then(() => alert('Link copied!'))" 
                  style="background: #0066cc; color: white; border: none; padding: 15px 30px; border-radius: 5px; font-size: 16px; cursor: pointer;">
            Copy Link
          </button>
          <br><br>
          <a href="${shareUrl}" target="_blank" style="color: #0066cc; text-decoration: none; font-size: 16px;">
            ← Back to Asset Library
          </a>
        </body>
      </html>
    `);
  });
  // Demo auth route removed - was creating unwanted sample data

  // Authentication routes
  app.get("/api/auth/google", (req, res) => {
    const authUrl = getAuthUrl();
    res.json({ authUrl });
  });

  // Direct redirect endpoint for new tab navigation
  app.get("/api/auth/google-redirect", (req, res) => {
    const authUrl = getAuthUrl();
    res.redirect(authUrl);
  });

  // Debug endpoint to check OAuth configuration
  app.get("/api/auth/debug", (req, res) => {
    const currentDomain = req.get('host');
    const protocol = req.get('x-forwarded-proto') || req.protocol;
    const fullDomain = `${protocol}://${currentDomain}`;
    
    res.json({
      currentDomain: fullDomain,
      expectedRedirectUri: `${fullDomain}/auth/google/callback`,
      replitDomain: process.env.REPLIT_DEV_DOMAIN,
      clientIdExists: !!process.env.GOOGLE_CLIENT_ID,
      clientSecretExists: !!process.env.GOOGLE_CLIENT_SECRET,
      clientId: process.env.GOOGLE_CLIENT_ID,
      setupInstructions: {
        step1: "Go to Google Cloud Console → APIs & Services → Credentials",
        step2: `Find your OAuth 2.0 Client ID: ${process.env.GOOGLE_CLIENT_ID}`,
        step3: `Add this redirect URI: ${fullDomain}/auth/google/callback`,
        step4: "Enable Google Drive API and People API",
        step5: "In OAuth consent screen, either:",
        step5a: "- Publish the app to production (removes user restrictions)",
        step5b: "- Or add test users in 'Test users' section",
        step6: "Wait 5-15 minutes for changes to propagate"
      },
      troubleshooting: {
        error: "Access blocked: test can only be used within its organisation",
        solution: "App is in Testing mode or has incorrect user type setting",
        fixSteps: [
          "Go to OAuth consent screen",
          "Check 'Publishing status' - should be 'In production'", 
          "Check 'User Type' - should be 'External' not 'Internal'",
          "If Internal, change to External and republish",
          "Add your redirect URI to Authorized redirect URIs",
          "Wait 10-15 minutes for changes to take effect"
        ]
      }
    });
  });

  app.get("/auth/google/callback", async (req, res) => {
    try {
      const { code } = req.query;
      if (!code) {
        return res.status(400).json({ error: "Authorization code required" });
      }

      const tokens = await getTokens(code as string);
      if (!tokens.access_token) {
        throw new Error('No access token received');
      }
      
      const userInfo = await getUserInfo(tokens.access_token);

      let user = await storage.getUserByGoogleId(userInfo.id!);
      if (!user) {
        user = await storage.createUser({
          email: userInfo.email!,
          name: userInfo.name!,
          googleId: userInfo.id!,
          avatar: userInfo.picture
        });
      }

      // Create session
      const sessionId = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
      await storage.createSession({
        id: sessionId,
        userId: user.id,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
        accessToken: tokens.access_token!,
        refreshToken: tokens.refresh_token || null
      });

      // Set session cookie
      res.cookie('sessionId', sessionId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        maxAge: 24 * 60 * 60 * 1000,
        path: '/',
        sameSite: 'lax'
      });

      // Automatically sync Google Drive assets on login
      try {
        console.log('🔄 Auto-syncing Google Drive assets on login...');
        const { syncUserDrive } = await import('./services/driveSync');
        const syncResult = await syncUserDrive(tokens.access_token);
        
        // Invalidate all caches after sync
        const { CacheService } = await import('./services/cacheService');
        await CacheService.invalidateAllCache();
        
        // Preload fresh cache data
        await CacheService.preloadCaches();
        
        // Start background thumbnail generation for new assets
        try {
          const BackgroundThumbnailService = (await import('./services/backgroundThumbnailService')).default;
          const thumbnailService = BackgroundThumbnailService.getInstance();
          thumbnailService.processAllAssets();
        } catch (thumbError) {
          console.error('Background thumbnail processing failed:', thumbError);
        }
        
        console.log('✅ Auto-sync completed on login:', syncResult);
      } catch (syncError) {
        console.error('❌ Auto-sync failed on login:', syncError);
        // Continue with login even if sync fails
      }

      // Close the popup window and redirect parent to dashboard
      res.send(`
        <html>
          <head>
            <title>Login Success</title>
          </head>
          <body style="font-family: Arial, sans-serif; text-align: center; padding: 50px;">
            <h2 style="color: #4CAF50;">Login Successful!</h2>
            <p>Redirecting you to the dashboard...</p>
            <script>
              // Close popup and redirect parent window
              if (window.opener) {
                window.opener.location.href = '/dashboard';
                window.close();
              } else {
                // Fallback if not in popup
                window.location.href = '/dashboard';
              }
            </script>
          </body>
        </html>
      `);
    } catch (error: any) {
      console.error('Auth callback error:', error);
      
      // Handle domain restriction error specifically
      if (error.message?.includes('Access restricted to @thevirtulab.com')) {
        res.status(403).send(`
          <html>
            <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 50px auto; padding: 20px; text-align: center;">
              <h2 style="color: #d32f2f;">Access Restricted</h2>
              <p>This application is restricted to users with @thevirtulab.com email addresses.</p>
              <p style="color: #666;">Your email: ${error.userEmail || 'unknown'}</p>
              <p><a href="/" style="color: #1976d2;">Return to login</a></p>
              <script>
                // Close popup if opened in one
                if (window.opener) {
                  setTimeout(() => window.close(), 3000);
                }
              </script>
            </body>
          </html>
        `);
        return;
      }
      
      res.status(500).json({ error: "Authentication failed" });
    }
  });

  app.post("/api/auth/logout", async (req, res) => {
    const sessionId = req.cookies.sessionId;
    if (sessionId) {
      await storage.deleteSession(sessionId);
      res.clearCookie('sessionId');
    }
    res.json({ success: true });
  });

  // Authentication middleware
  const requireAuth = async (req: any, res: any, next: any) => {
    const sessionId = req.cookies.sessionId;
    if (!sessionId) {
      return res.status(401).json({ error: "Not authenticated" });
    }

    const session = await storage.getSession(sessionId);
    if (!session || session.expiresAt < new Date()) {
      return res.status(401).json({ error: "Session expired" });
    }

    const user = await storage.getUser(session.userId);
    if (!user) {
      return res.status(401).json({ error: "User not found" });
    }

    req.user = user;
    req.session = session;
    next();
  };

  // User routes
  app.get("/api/user", requireAuth, async (req: any, res) => {
    res.json(req.user);
  });

  // Basic clients route for sidebar
  app.get("/api/clients", requireAuth, async (req: any, res) => {
    try {
      const clients = await CacheService.getCachedClients();
      res.json(clients);
    } catch (error) {
      console.error("Error fetching clients:", error);
      res.status(500).json({ error: "Failed to fetch clients" });
    }
  });

  // Simple public endpoint to reset clients for debugging (temporary)
  app.get("/reset-clients-now", async (req: any, res) => {
    try {
      await storage.deleteAllClients();
      res.send(`
        <html>
          <head><title>Clients Reset</title></head>
          <body style="font-family: sans-serif; padding: 50px; text-align: center;">
            <h1 style="color: #22c55e;">✓ All Clients Deleted Successfully</h1>
            <p>All client data has been removed from the storage.</p>
            <p>The sidebar should now show "0" clients.</p>
            <br>
            <a href="/" style="background: #3b82f6; color: white; text-decoration: none; padding: 12px 24px; border-radius: 6px; display: inline-block;">
              Back to Dashboard
            </a>
          </body>
        </html>
      `);
    } catch (error) {
      console.error("Error resetting clients:", error);
      res.status(500).send(`
        <html>
          <head><title>Reset Failed</title></head>
          <body style="font-family: sans-serif; padding: 50px; text-align: center;">
            <h1 style="color: #ef4444;">Reset Failed</h1>
            <p>${error.message || 'Failed to delete clients'}</p>
            <br>
            <a href="/" style="background: #6b7280; color: white; text-decoration: none; padding: 12px 24px; border-radius: 6px; display: inline-block;">
              Back to Dashboard
            </a>
          </body>
        </html>
      `);
    }
  });

  // Admin endpoint to cleanup duplicate folders
  app.get("/api/admin/cleanup-duplicates", requireAuth, async (req: any, res) => {
    try {
      const { NewGoogleDriveStructureService } = await import('./services/newGoogleDriveStructure');
      const driveService = new NewGoogleDriveStructureService(req.session.accessToken);
      
      // Clean up all duplicate folders
      await driveService.cleanupAllDuplicateFolders();
      
      res.send(`
        <html>
          <head><title>Duplicate Cleanup Complete</title></head>
          <body style="font-family: sans-serif; padding: 50px; text-align: center;">
            <h1 style="color: #22c55e;">✅ Duplicate Folders Cleaned Up</h1>
            <p>All duplicate date and category folders have been removed.</p>
            <p>Only the oldest (original) folders have been kept.</p>
            <br>
            <a href="/" style="background: #3b82f6; color: white; text-decoration: none; padding: 12px 24px; border-radius: 6px; display: inline-block;">
              Back to Dashboard
            </a>
          </body>
        </html>
      `);
    } catch (error) {
      console.error("Error cleaning up duplicates:", error);
      res.status(500).send(`
        <html>
          <head><title>Cleanup Failed</title></head>
          <body style="font-family: sans-serif; padding: 50px; text-align: center;">
            <h1 style="color: #ef4444;">Cleanup Failed</h1>
            <p>${error.message || 'Failed to cleanup duplicate folders'}</p>
            <br>
            <a href="/" style="background: #6b7280; color: white; text-decoration: none; padding: 12px 24px; border-radius: 6px; display: inline-block;">
              Back to Dashboard
            </a>
          </body>
        </html>
      `);
    }
  });

  // Simple admin endpoint to reset clients (GET for easy access)
  app.get("/api/admin/reset-clients", requireAuth, async (req: any, res) => {
    try {
      await storage.deleteAllClients();
      res.send(`
        <html>
          <head><title>Clients Reset</title></head>
          <body style="font-family: sans-serif; padding: 50px; text-align: center;">
            <h1 style="color: #22c55e;">✓ All Clients Deleted</h1>
            <p>All client data has been successfully removed from the database.</p>
            <p>You can now start fresh with new clients.</p>
            <br>
            <a href="/" style="background: #3b82f6; color: white; text-decoration: none; padding: 12px 24px; border-radius: 6px; display: inline-block;">
              Back to Dashboard
            </a>
          </body>
        </html>
      `);
    } catch (error) {
      console.error("Error resetting clients:", error);
      res.status(500).send(`
        <html>
          <head><title>Reset Failed</title></head>
          <body style="font-family: sans-serif; padding: 50px; text-align: center;">
            <h1 style="color: #ef4444;">Reset Failed</h1>
            <p>${error.message || 'Failed to delete clients'}</p>
            <p>The database may still be disabled. Try again once it's re-enabled.</p>
            <br>
            <a href="/" style="background: #6b7280; color: white; text-decoration: none; padding: 12px 24px; border-radius: 6px; display: inline-block;">
              Back to Dashboard
            </a>
          </body>
        </html>
      `);
    }
  });

  // Client logo upload
  app.post("/api/clients/upload-logo", requireAuth, upload.single('logo'), async (req: any, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No logo file provided" });
      }

      const googleDrive = new GoogleDriveService(req.session.accessToken);
      
      // Resize logo image if it's too large
      const resizedBuffer = await resizeLogoImage(req.file.buffer);
      
      // Upload logo to Google Drive in a dedicated clients folder
      const logoFile = await googleDrive.uploadFile({
        filename: `client_logo_${Date.now()}_${req.file.originalname}`,
        buffer: resizedBuffer,
        mimeType: 'image/png', // Always save as PNG after resizing
        parentId: '1fS5j-kA_IZWrJhfKrYghSuBcHU8S7DC2' // Use the main asset folder
      });

      // Make the logo publicly viewable
      const logoUrl = `https://drive.google.com/uc?id=${logoFile.id}`;

      res.json({ logoUrl });
    } catch (error) {
      console.error("Error uploading client logo:", error);
      res.status(500).json({ error: "Failed to upload logo" });
    }
  });

  // Update client logo
  app.post("/api/clients/:id/logo", requireAuth, upload.single('logo'), async (req: any, res) => {
    try {
      const clientId = parseInt(req.params.id);
      
      if (!req.file) {
        return res.status(400).json({ error: "No logo file provided" });
      }

      const googleDrive = new GoogleDriveService(req.session.accessToken);
      
      // Resize logo image if it's too large
      const resizedBuffer = await resizeLogoImage(req.file.buffer);
      
      // Get the client's Google Drive folder ID
      const client = await storage.getClient(clientId);
      if (!client) {
        return res.status(404).json({ error: "Client not found" });
      }

      // Upload logo to client's Google Drive folder
      const logoFile = await googleDrive.uploadFile({
        filename: `logo.png`,
        buffer: resizedBuffer,
        mimeType: 'image/png',
        parentId: client.googleFolderId // Upload to client's folder
      });

      // Make the logo publicly viewable
      const logoUrl = `https://drive.google.com/uc?id=${logoFile.id}`;

      // Update client with new logo URL
      const updatedClient = await storage.updateClient(clientId, { logoUrl });
      
      if (!updatedClient) {
        return res.status(404).json({ error: "Client not found" });
      }

      res.json({ logoUrl, client: updatedClient });
    } catch (error) {
      console.error("Error updating client logo:", error);
      res.status(500).json({ error: "Failed to update client logo" });
    }
  });

  // Serve generated thumbnails
  app.get("/thumbnails/:filename", (req, res) => {
    const filename = req.params.filename;
    const thumbnailPath = path.join(process.cwd(), 'public', 'thumbnails', filename);
    
    // Check if file exists
    if (fs.existsSync(thumbnailPath)) {
      res.sendFile(thumbnailPath);
    } else {
      res.status(404).json({ error: "Thumbnail not found" });
    }
  });

  // Thumbnail proxy endpoint
  app.get("/api/thumbnail/:id", requireAuth, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const asset = await storage.getAsset(id);
      
      if (!asset) {
        return res.status(400).json({ error: "Asset not found" });
      }
      
      if (!asset.thumbnailUrl) {
        return res.status(400).json({ error: "No thumbnail available" });
      }
      
      // If it's a local thumbnail, serve it directly
      if (asset.thumbnailUrl.startsWith('/thumbnails/')) {
        const thumbnailPath = path.join(process.cwd(), 'public', asset.thumbnailUrl);
        if (fs.existsSync(thumbnailPath)) {
          return res.sendFile(thumbnailPath);
        }
      }
      
      // If it's an image-thumbnail endpoint, redirect to it
      if (asset.thumbnailUrl.includes('/image-thumbnail')) {
        return res.redirect(asset.thumbnailUrl);
      }
      
      return res.status(400).json({ error: "Invalid thumbnail URL" });
      
    } catch (error) {
      console.error('Thumbnail proxy error:', error);
      res.status(500).json({ error: "Failed to serve thumbnail" });
    }
  });

  // Client-captured 3D thumbnail endpoint (receives base64 data)
  app.post("/api/models/:id/thumbnail", requireAuth, async (req: any, res) => {
    try {
      const modelId = parseInt(req.params.id);
      const { thumbnailData } = req.body;
      
      if (!thumbnailData || !thumbnailData.startsWith('data:image/png;base64,')) {
        return res.status(400).json({ error: "Invalid thumbnail data provided" });
      }

      // Convert base64 to buffer
      const base64Data = thumbnailData.replace(/^data:image\/png;base64,/, '');
      const thumbnailBuffer = Buffer.from(base64Data, 'base64');
      
      // Get the asset to find its folder
      const asset = await storage.getAsset(modelId);
      if (!asset) {
        return res.status(404).json({ error: "Asset not found" });
      }

      console.log(`📸 Received client-captured thumbnail for asset ${modelId} (${thumbnailBuffer.length} bytes)`);

      // Upload to Google Drive using the new service
      let googleThumbnailUrl = null;
      try {
        if (asset.modelFolderId) {
          const { NewGoogleDriveStructureService } = await import('../services/newGoogleDriveStructure');
          const driveService = new NewGoogleDriveStructureService();
          
          // Upload thumbnail to the asset's Google Drive folder
          const thumbnailFile = await driveService.uploadThumbnailToAssetFolder(
            asset.modelFolderId,
            thumbnailBuffer,
            `${asset.name}_3d_thumbnail.png`
          );
          
          if (thumbnailFile && thumbnailFile.id) {
            // Make the thumbnail publicly accessible
            await driveService.makeFilePublic(thumbnailFile.id);
            googleThumbnailUrl = `https://drive.google.com/uc?export=download&id=${thumbnailFile.id}`;
            console.log(`📤 Uploaded 3D thumbnail to Google Drive: ${thumbnailFile.id}`);
          }
        }
      } catch (driveError) {
        console.warn('Could not upload thumbnail to Google Drive:', driveError);
      }

      // Save locally as fallback
      const fs = await import('fs/promises');
      const path = await import('path');
      const thumbnailDir = path.join(process.cwd(), 'public', 'thumbnails');
      await fs.mkdir(thumbnailDir, { recursive: true });
      const localPath = path.join(thumbnailDir, `${modelId}.png`);
      await fs.writeFile(localPath, thumbnailBuffer);

      const finalThumbnailUrl = googleThumbnailUrl || `/thumbnails/${modelId}.png`;
      
      // Update asset with real 3D thumbnail
      await storage.updateAsset(modelId, { 
        thumbnailUrl: finalThumbnailUrl
      });
      
      // Invalidate cache
      CacheService.invalidateAssetCache();
      
      console.log(`✅ Saved real 3D thumbnail for asset ${modelId}: ${finalThumbnailUrl}`);
      res.json({ success: true, thumbnailUrl: finalThumbnailUrl });
      
    } catch (error) {
      console.error("Failed to save client-captured thumbnail:", error);
      res.status(500).json({ error: "Failed to save thumbnail" });
    }
  });

  app.post("/api/assets/:id/thumbnail", requireAuth, upload.single('thumbnail'), async (req: any, res) => {
    try {
      const assetId = parseInt(req.params.id);
      const thumbnailFile = req.file;
      
      if (!thumbnailFile) {
        return res.status(400).json({ error: "No thumbnail file provided" });
      }

      const googleDrive = new GoogleDriveService(req.session.accessToken);
      
      // Resize thumbnail image if needed
      const resizedBuffer = await resizeLogoImage(thumbnailFile.buffer);
      
      // Upload thumbnail to Google Drive
      const thumbnailFileUpload = await googleDrive.uploadFile({
        filename: `custom_thumbnail_asset_${assetId}_${Date.now()}_${thumbnailFile.originalname}`,
        buffer: resizedBuffer,
        mimeType: 'image/png',
        parentId: '1fS5j-kA_IZWrJhfKrYghSuBcHU8S7DC2'
      });

      const thumbnailUrl = `https://drive.google.com/uc?id=${thumbnailFileUpload.id}`;
      
      // Update asset with custom thumbnail
      await storage.updateAsset(assetId, { 
        customThumbnailUrl: thumbnailUrl,
        thumbnailUrl: thumbnailUrl
      });
      
      // Invalidate cache
      CacheService.invalidateAssets();
      
      res.json({ success: true, thumbnailUrl });
    } catch (error) {
      console.error("Failed to upload custom thumbnail for asset:", error);
      res.status(500).json({ error: "Failed to upload custom thumbnail" });
    }
  });

  // Share routes
  app.post("/api/models/:id/share", requireAuth, async (req: any, res) => {
    try {
      const modelId = parseInt(req.params.id);
      const model = await storage.getModel(modelId);
      
      if (!model) {
        return res.status(404).json({ error: "Asset not found" });
      }

      const googleDrive = new GoogleDriveService(req.session.accessToken);
      const shareLink = await googleDrive.createShareLink(model.googleFileId, 'viewer');
      
      res.json({ shareLink });
    } catch (error) {
      console.error("Error creating share link:", error);
      res.status(500).json({ error: "Failed to create share link" });
    }
  });

  app.post("/api/assets/:id/share", requireAuth, async (req: any, res) => {
    try {
      const assetId = parseInt(req.params.id);
      const asset = await storage.getAsset(assetId);
      
      if (!asset) {
        return res.status(404).json({ error: "Asset not found" });
      }

      const googleDrive = new GoogleDriveService(req.session.accessToken);
      const shareLink = await googleDrive.createShareLink(asset.googleFileId, 'viewer');
      
      res.json({ shareLink });
    } catch (error) {
      console.error("Error creating share link:", error);
      res.status(500).json({ error: "Failed to create share link" });
    }
  });

  app.post("/api/folders/:id/share", requireAuth, async (req: any, res) => {
    try {
      const folderId = req.params.id;
      const googleDrive = new GoogleDriveService(req.session.accessToken);
      const shareLink = await googleDrive.createFolderShareLink(folderId);
      
      res.json({ shareLink });
    } catch (error) {
      console.error("Error creating folder share link:", error);
      res.status(500).json({ error: "Failed to create folder share link" });
    }
  });

  // Google Drive debug route
  app.get("/api/debug/drive-contents", requireAuth, async (req: any, res) => {
    try {
      const driveService = new GoogleDriveService(req.session.accessToken);
      const rootFolderId = '1fS5j-kA_IZWrJhfKrYghSuBcHU8S7DC2';
      
      // Get all files and folders in the Virt_assets folder
      const rootContents = await driveService.drive.files.list({
        q: `'${rootFolderId}' in parents`,
        fields: 'files(id, name, mimeType, parents, createdTime)',
        orderBy: 'name'
      });
      
      const contents = [];
      
      for (const item of rootContents.data.files || []) {
        const entry = {
          id: item.id,
          name: item.name,
          type: item.mimeType === 'application/vnd.google-apps.folder' ? 'folder' : 'file',
          created: item.createdTime,
          children: []
        };
        
        // If it's a folder, get its contents
        if (item.mimeType === 'application/vnd.google-apps.folder') {
          const folderContents = await driveService.drive.files.list({
            q: `'${item.id}' in parents`,
            fields: 'files(id, name, mimeType, createdTime)',
            orderBy: 'name'
          });
          
          for (const child of folderContents.data.files || []) {
            const childEntry = {
              id: child.id,
              name: child.name,
              type: child.mimeType === 'application/vnd.google-apps.folder' ? 'folder' : 'file',
              created: child.createdTime,
              children: []
            };
            
            // If child is also a folder, get its contents
            if (child.mimeType === 'application/vnd.google-apps.folder') {
              const subContents = await driveService.drive.files.list({
                q: `'${child.id}' in parents`,
                fields: 'files(id, name, mimeType, createdTime)',
                orderBy: 'name'
              });
              childEntry.children = subContents.data.files || [];
            }
            
            entry.children.push(childEntry);
          }
        }
        
        contents.push(entry);
      }
      
      res.json({
        rootFolder: 'Virt_assets',
        rootId: rootFolderId,
        totalItems: contents.length,
        contents: contents,
        timestamp: new Date().toISOString(),
        message: contents.length === 0 ? 'Folder appears empty' : `Found ${contents.length} items`
      });
    } catch (error) {
      console.error('Drive debug error:', error);
      res.status(500).json({ error: "Failed to get drive contents" });
    }
  });
  
  // Simple diagnostic for folder placement
  app.get("/api/debug/folder-status", requireAuth, async (req: any, res) => {
    try {
      const driveService = new GoogleDriveService(req.session.accessToken);
      
      // Check the crane 22 model folder structure
      const targetFolderId = '1IS2aHTLOlt7VEOiMRkQqmpPyZ0C3t5J8'; // crane 22 folder
      const thumbnailsFolderId = '1Z4jblqdq4w508M5uHkCoN92zVASAMNS5'; // thumbnails folder
      
      // Check if folders exist and list their contents
      const results = {};
      
      try {
        // Check main model folder
        const modelFolder = await driveService.drive.files.get({
          fileId: targetFolderId,
          fields: 'id, name, parents'
        });
        
        const modelContents = await driveService.drive.files.list({
          q: `'${targetFolderId}' in parents`,
          fields: 'files(id, name, mimeType, size)',
          orderBy: 'name'
        });
        
        results.modelFolder = {
          exists: true,
          info: modelFolder.data,
          contents: modelContents.data.files
        };
        
        // Check thumbnails folder
        const thumbsFolder = await driveService.drive.files.get({
          fileId: thumbnailsFolderId,
          fields: 'id, name, parents'
        });
        
        const thumbsContents = await driveService.drive.files.list({
          q: `'${thumbnailsFolderId}' in parents`,
          fields: 'files(id, name, mimeType, size)',
          orderBy: 'name'
        });
        
        results.thumbnailsFolder = {
          exists: true,
          info: thumbsFolder.data,
          contents: thumbsContents.data.files
        };
        
      } catch (error) {
        results.error = error.message;
      }
      
      res.json(results);
      
    } catch (error) {
      console.error('Folder status error:', error);
      res.status(500).json({ error: "Failed to check folder status" });
    }
  });

  // Check and fix folder structure
  app.post("/api/debug/check-folders", requireAuth, async (req: any, res) => {
    try {
      const driveService = new GoogleDriveService(req.session.accessToken);
      const rootFolderId = '1fS5j-kA_IZWrJhfKrYghSuBcHU8S7DC2';
      
      // Check specific folder from recent upload
      const targetFolderId = '1XbEf9-izcqX2TX0m_g38Hy6zf_dNoOgq';
      
      try {
        // Try to get the folder details
        const folderInfo = await driveService.drive.files.get({
          fileId: targetFolderId,
          fields: 'id, name, parents, mimeType, owners, capabilities'
        });
        
        console.log('Found folder:', folderInfo.data);
        
        // Check its contents  
        const contents = await driveService.drive.files.list({
          q: `'${targetFolderId}' in parents`,
          fields: 'files(id, name, mimeType, size)',
          orderBy: 'name'
        });
        
        console.log('Folder contents:', contents.data.files);
        
        res.json({
          success: true,
          folder: folderInfo.data,
          contents: contents.data.files,
          message: `Folder ${folderInfo.data.name} found with ${contents.data.files?.length || 0} items`
        });
        
      } catch (error) {
        console.log('Folder not found or not accessible:', error.message);
        
        // Check if we need to recreate the folder structure
        res.json({
          success: false,
          error: 'Folder not found or not accessible',
          folderId: targetFolderId,
          needsRecreation: true
        });
      }
      
    } catch (error) {
      console.error('Check folders error:', error);
      res.status(500).json({ error: "Failed to check folders" });
    }
  });

  // Fix folder structure route
  app.post("/api/debug/fix-folders", requireAuth, async (req: any, res) => {
    try {
      const driveService = new GoogleDriveService(req.session.accessToken);
      
      // First verify our uploaded asset folder exists
      const assetFolderId = '1XbEf9-izcqX2TX0m_g38Hy6zf_dNoOgq';
      const folderExists = await driveService.verifyFolder(assetFolderId);
      
      if (!folderExists) {
        // Need to recreate the folder structure and move the file
        console.log('Asset folder missing, need to recreate structure');
        
        // Recreate main folder structure
        await driveService.recreateFolderStructure();
        
        // The file should exist (ID: 1wXjS4u6D4-Oej45V17XnWvmuSw5osB2U)
        // We need to create a new folder for it
        const fileId = '1wXjS4u6D4-Oej45V17XnWvmuSw5osB2U';
        const fileExists = await driveService.verifyFolder(fileId); // Check if file exists
        
        if (fileExists) {
          // Get file info
          const fileInfo = await driveService.drive.files.get({
            fileId: fileId,
            fields: 'id, name, parents, mimeType'
          });
          
          console.log('Found orphaned file:', fileInfo.data);
          
          // Create proper folder structure for this file
          const response = await driveService.uploadFile({
            buffer: null, // No buffer needed, file already exists
            filename: 'Modern_1_2025.fbx',
            mimeType: 'application/octet-stream',
            parentId: null, // Will create proper structure
            tags: ['vehicle', 'tool'],
            assetType: '3d_asset'
          });
          
          res.json({
            success: true,
            message: 'Fixed folder structure and moved orphaned file',
            fixedFile: fileInfo.data,
            newStructure: response
          });
        } else {
          res.json({
            success: false,
            message: 'Both folder and file are missing - asset may have been deleted',
            needsReupload: true
          });
        }
      } else {
        res.json({
          success: true,
          message: 'Folder structure is intact',
          folderId: assetFolderId
        });
      }
      
    } catch (error) {
      console.error('Fix folders error:', error);
      res.status(500).json({ error: "Failed to fix folders" });
    }
  });

  // Debug endpoint to check database clients
  app.get("/api/debug/clients", requireAuth, async (req: any, res) => {
    try {
      const clients = await storage.getAllClients();
      const folders = await storage.getAllFolders();
      
      res.json({
        clients: clients.map(c => ({
          id: c.id,
          name: c.name,
          logoUrl: c.logoUrl,
          googleFolderId: c.googleFolderId,
          createdAt: c.createdAt
        })),
        folderCount: folders.length,
        cacheInfo: {
          cleared: 'Cache was cleared recently'
        }
      });
    } catch (error) {
      console.error("Debug clients error:", error);
      res.status(500).json({ error: "Failed to get debug info" });
    }
  });

  // Clean up orphaned folders route
  app.post("/api/debug/cleanup-drive", requireAuth, async (req: any, res) => {
    try {
      const driveService = new GoogleDriveService(req.session.accessToken);
      const rootFolderId = '1fS5j-kA_IZWrJhfKrYghSuBcHU8S7DC2';
      
      // Find any folders with ".fbx_thumbnail" in the name - these are errors
      const orphanedFolders = await driveService.drive.files.list({
        q: `mimeType='application/vnd.google-apps.folder' and name contains '.fbx_thumbnail'`,
        fields: 'files(id, name, parents)'
      });
      
      let deletedCount = 0;
      
      for (const folder of orphanedFolders.data.files || []) {
        try {
          await driveService.drive.files.delete({ fileId: folder.id });
          console.log(`Deleted orphaned thumbnail folder: ${folder.name} (ID: ${folder.id})`);
          deletedCount++;
        } catch (error) {
          console.error(`Failed to delete folder ${folder.name}:`, error);
        }
      }
      
      res.json({
        success: true,
        message: `Cleaned up ${deletedCount} orphaned folders`,
        deletedCount
      });
    } catch (error) {
      console.error('Cleanup error:', error);
      res.status(500).json({ error: "Failed to cleanup drive" });
    }
  });
  
  // Reorganize Google Drive structure
  app.post("/api/reorganize-drive", requireAuth, async (req: any, res) => {
    try {
      const driveService = new GoogleDriveService(req.session.accessToken);
      const rootFolderId = '1fS5j-kA_IZWrJhfKrYghSuBcHU8S7DC2';
      
      // Step 1: Get all current contents
      const currentContents = await driveService.drive.files.list({
        q: `'${rootFolderId}' in parents`,
        fields: 'files(id, name, mimeType)'
      });
      
      console.log('Current drive contents:', currentContents.data.files?.map(f => ({ name: f.name, type: f.mimeType })));
      
      // Step 2: Create main asset type folders if they don't exist
      const mainFolders = [
        { name: '3D_Assets', type: '3d_asset' },
        { name: 'Design_Assets', type: 'design_asset' },
        { name: 'Maya_Projects', type: 'maya_project' },
        { name: 'Unreal_Projects', type: 'unreal_project' }
      ];
      
      const createdFolders = [];
      const existingFolders = [];
      
      for (const folder of mainFolders) {
        // Check if folder already exists
        const existing = currentContents.data.files?.find(f => 
          f.name === folder.name && f.mimeType === 'application/vnd.google-apps.folder'
        );
        
        if (existing) {
          console.log(`Main folder ${folder.name} already exists`);
          existingFolders.push({ ...folder, id: existing.id });
        } else {
          // Create the main folder
          const newFolder = await driveService.drive.files.create({
            resource: {
              name: folder.name,
              mimeType: 'application/vnd.google-apps.folder',
              parents: [rootFolderId]
            },
            fields: 'id, name'
          });
          
          console.log(`Created main folder: ${folder.name} (ID: ${newFolder.data.id})`);
          createdFolders.push({ ...folder, id: newFolder.data.id });
        }
      }
      
      // Step 3: Delete old folders that don't match the new structure
      const foldersToDelete = currentContents.data.files?.filter(f => 
        f.mimeType === 'application/vnd.google-apps.folder' && 
        !mainFolders.some(main => main.name === f.name) &&
        !f.name?.startsWith('uploaded_models') // Keep this for now as it might have assets
      ) || [];
      
      const deletedFolders = [];
      for (const folder of foldersToDelete) {
        try {
          // Before deleting, check if it has any content we should preserve
          const folderContents = await driveService.drive.files.list({
            q: `'${folder.id}' in parents`,
            fields: 'files(id, name, mimeType)'
          });
          
          if (folderContents.data.files && folderContents.data.files.length > 0) {
            console.log(`Skipping deletion of ${folder.name} - contains ${folderContents.data.files.length} items`);
            continue;
          }
          
          await driveService.drive.files.delete({ fileId: folder.id });
          console.log(`Deleted empty old folder: ${folder.name}`);
          deletedFolders.push(folder.name);
        } catch (error) {
          console.error(`Failed to delete folder ${folder.name}:`, error);
        }
      }
      
      res.json({
        success: true,
        message: `Drive reorganized successfully`,
        created: createdFolders.map(f => f.name),
        existing: existingFolders.map(f => f.name),
        deleted: deletedFolders,
        totalMainFolders: mainFolders.length
      });
      
    } catch (error) {
      console.error('Drive reorganization error:', error);
      res.status(500).json({ 
        error: "Failed to reorganize drive",
        details: error.message 
      });
    }
  });

  // Test basic file creation in root folder
  app.post("/api/debug/test-upload", requireAuth, async (req: any, res) => {
    try {
      const driveService = new GoogleDriveService(req.session.accessToken);
      const rootFolderId = '1fS5j-kA_IZWrJhfKrYghSuBcHU8S7DC2';
      
      // Create a simple test file directly in the root folder
      const testContent = `Test file created at ${new Date().toISOString()}`;
      const buffer = Buffer.from(testContent, 'utf8');
      
      const { Readable } = await import('stream');
      const stream = Readable.from(buffer);
      
      const response = await driveService.drive.files.create({
        resource: {
          name: `test_file_${Date.now()}.txt`,
          parents: [rootFolderId]
        },
        media: {
          mimeType: 'text/plain',
          body: stream
        },
        fields: 'id, name, parents, webViewLink'
      });
      
      console.log('Test file created:', response.data);
      
      res.json({
        success: true,
        message: "Test file created successfully",
        file: response.data,
        driveUrl: `https://drive.google.com/drive/folders/${rootFolderId}`
      });
    } catch (error) {
      console.error('Test upload error:', error);
      res.status(500).json({ 
        error: "Failed to create test file",
        details: error.message 
      });
    }
  });

  // Folder routes
  app.get("/api/folders", requireAuth, async (req: any, res) => {
    try {
      const { parentId } = req.query;
      const folders = await storage.getFoldersByParent(parentId ? parseInt(parentId) : null);
      res.json(folders);
    } catch (error) {
      console.error('Get folders error:', error);
      res.status(500).json({ error: "Failed to fetch folders" });
    }
  });

  app.post("/api/folders", requireAuth, async (req: any, res) => {
    try {
      const folderData = insertFolderSchema.parse(req.body);
      
      // Create folder in Google Drive
      const driveService = new GoogleDriveService(req.session.accessToken);
      
      // If parentId is provided, get the Google folder ID from storage
      let parentFolderId = undefined;
      if (folderData.parentId) {
        const parentFolder = await storage.getFolder(folderData.parentId);
        parentFolderId = parentFolder?.googleFolderId;
      }
      
      const googleFolder = await driveService.createFolder(folderData.name, parentFolderId);
      
      // Save folder to storage
      const folder = await storage.createFolder({
        ...folderData,
        googleFolderId: googleFolder.id
      });
      
      res.json(folder);
    } catch (error) {
      console.error('Create folder error:', error);
      res.status(500).json({ error: "Failed to create folder" });
    }
  });

  app.delete("/api/folders/:id", requireAuth, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const folder = await storage.getFolder(id);
      
      if (!folder) {
        return res.status(404).json({ error: "Folder not found" });
      }

      // Delete from Google Drive
      const driveService = new GoogleDriveService(req.session.accessToken);
      await driveService.deleteFile(folder.googleFolderId);
      
      // Delete from storage
      await storage.deleteFolder(id);
      
      res.json({ success: true });
    } catch (error) {
      console.error('Delete folder error:', error);
      res.status(500).json({ error: "Failed to delete folder" });
    }
  });

  // Debug route to test Google Drive access
  app.get("/api/debug/drive-access", requireAuth, async (req: any, res) => {
    try {
      const driveService = new GoogleDriveService(req.session.accessToken);
      
      // Test different ways to access the folder
      const results = {
        directAccess: null,
        sharedFiles: null,
        allFiles: null,
        userInfo: null
      };
      
      // Test 1: Direct access
      try {
        const direct = await driveService.drive.files.get({
          fileId: '17qBHYr1niLB3Eou5zVmi4LG78tFGNStS',
          fields: 'id, name, mimeType, permissions, owners'
        });
        results.directAccess = direct.data;
      } catch (error: any) {
        results.directAccess = { error: error.message };
      }
      
      // Test 2: Shared files
      try {
        const shared = await driveService.drive.files.list({
          q: "sharedWithMe=true",
          fields: 'files(id, name, mimeType, owners)',
          pageSize: 10
        });
        results.sharedFiles = shared.data.files;
      } catch (error: any) {
        results.sharedFiles = { error: error.message };
      }
      
      // Test 3: Search all files
      try {
        const search = await driveService.drive.files.list({
          q: "name contains 'Virt_assets'",
          fields: 'files(id, name, mimeType, parents)',
          pageSize: 10
        });
        results.allFiles = search.data.files;
      } catch (error: any) {
        results.allFiles = { error: error.message };
      }
      
      // Test 4: User info
      try {
        const userInfo = await driveService.drive.about.get({
          fields: 'user, storageQuota'
        });
        results.userInfo = userInfo.data;
      } catch (error: any) {
        results.userInfo = { error: error.message };
      }
      
      res.json(results);
    } catch (error) {
      console.error('Debug error:', error);
      res.status(500).json({ error: 'Debug failed' });
    }
  });

  // Debug endpoint to list Google Drive folder contents
  app.get("/api/debug/drive-contents", requireAuth, async (req: any, res) => {
    try {
      const driveService = new GoogleDriveService(req.session.accessToken);
      
      // List contents of the main Virt_assets folder
      const contents = await driveService.drive.files.list({
        q: `'1fS5j-kA_IZWrJhfKrYghSuBcHU8S7DC2' in parents`,
        fields: 'files(id, name, mimeType, createdTime, size)',
        orderBy: 'createdTime desc'
      });
      
      res.json({
        folderId: '1fS5j-kA_IZWrJhfKrYghSuBcHU8S7DC2',
        folderName: 'Virt_assets',
        contents: contents.data.files
      });
    } catch (error) {
      console.error("Error listing drive contents:", error);
      res.status(500).json({ error: "Failed to list drive contents" });
    }
  });

  // Migration API Routes
  app.post("/api/migrate/init", requireAuth, async (req: any, res) => {
    try {
      await InitService.initialize();
      res.json({ success: true, message: "System initialized successfully" });
    } catch (error) {
      console.error("Initialization error:", error);
      res.status(500).json({ error: "Failed to initialize system" });
    }
  });

  app.post("/api/migrate/to-new-structure", requireAuth, async (req: any, res) => {
    try {
      await MigrationService.migrateToNewStructure(req.session.accessToken);
      res.json({ success: true, message: "Migration to new structure completed" });
    } catch (error) {
      console.error("Migration error:", error);
      res.status(500).json({ error: "Failed to migrate to new structure" });
    }
  });

  app.get("/api/migrate/status", requireAuth, async (req: any, res) => {
    try {
      const status = await MigrationService.getMigrationStatus();
      res.json(status);
    } catch (error) {
      console.error("Migration status error:", error);
      res.status(500).json({ error: "Failed to get migration status" });
    }
  });

  app.get("/api/migrate/validate", requireAuth, async (req: any, res) => {
    try {
      const validation = await MigrationService.validateMigration();
      res.json(validation);
    } catch (error) {
      console.error("Migration validation error:", error);
      res.status(500).json({ error: "Failed to validate migration" });
    }
  });

  app.post("/api/migrate/cleanup-thumbnails", requireAuth, async (req: any, res) => {
    try {
      const driveService = new NewGoogleDriveStructureService(req.session.accessToken);
      await driveService.cleanupDuplicateThumbnails();
      res.json({ success: true, message: "Thumbnail cleanup completed" });
    } catch (error) {
      console.error("Thumbnail cleanup error:", error);
      res.status(500).json({ error: "Failed to cleanup thumbnails" });
    }
  });

  app.post("/api/migrate/cleanup-drive", requireAuth, async (req: any, res) => {
    try {
      const cleanupService = new DriveCleanupService(req.session.accessToken);
      const results = await cleanupService.cleanupOldStructure();
      res.json({ 
        success: true, 
        message: "Drive cleanup completed", 
        results 
      });
    } catch (error) {
      console.error("Drive cleanup error:", error);
      res.status(500).json({ error: "Failed to cleanup drive structure" });
    }
  });

  // Enhanced Client Management Routes
  app.get("/api/clients/with-stats", requireAuth, async (req: any, res) => {
    try {
      const driveService = new NewGoogleDriveStructureService(req.session.accessToken);
      const clientService = new ClientService(storage, driveService);
      const clients = await clientService.getAllClientsWithStats();
      res.json(clients);
    } catch (error) {
      console.error("Failed to get clients with stats:", error);
      res.status(500).json({ error: "Failed to load clients" });
    }
  });

  app.post("/api/clients", requireAuth, async (req: any, res) => {
    try {
      const clientData = insertClientSchema.parse(req.body);
      const driveService = new NewGoogleDriveStructureService(req.session.accessToken);
      const clientService = new ClientService(storage, driveService);
      
      // Handle logo upload if provided
      if (clientData.logoUrl && clientData.logoUrl.startsWith('data:')) {
        // Pass the base64 logo data to client service for processing
        const client = await clientService.createClientWithLogo(clientData, clientData.logoUrl);
        
        console.log('Client created successfully with logo:', client.name, client.id);
        
        // Invalidate clients cache after creating new client
        await CacheService.invalidateClientsCache();
        
        res.json(client);
      } else {
        const client = await clientService.createClient(clientData);
        
        console.log('Client created successfully:', client.name, client.id);
        
        // Invalidate clients cache after creating new client
        await CacheService.invalidateClientsCache();
        
        res.json(client);
      }
    } catch (error: any) {
      console.error("Failed to create client:", error);
      res.status(500).json({ 
        error: "Failed to create client",
        details: error.message,
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
      });
    }
  });

  // Update client
  app.patch("/api/clients/:id", requireAuth, async (req: any, res) => {
    try {
      const clientId = parseInt(req.params.id);
      const updates = req.body;
      
      // Get existing client
      const existingClient = await storage.getClientById(clientId);
      if (!existingClient) {
        return res.status(404).json({ error: "Client not found" });
      }
      
      // Update client
      const updatedClient = await storage.updateClient(clientId, updates);
      
      // Invalidate clients cache
      await CacheService.invalidateClientsCache();
      
      res.json(updatedClient);
    } catch (error) {
      console.error("Failed to update client:", error);
      res.status(500).json({ error: "Failed to update client" });
    }
  });

  // Delete client
  app.delete("/api/clients/:id", requireAuth, async (req: any, res) => {
    try {
      const clientId = parseInt(req.params.id);
      
      // Prevent deletion of VirtuAssets
      const client = await storage.getClientById(clientId);
      if (client?.name === 'VirtuAssets') {
        return res.status(403).json({ error: "Cannot delete the default VirtuAssets client" });
      }
      
      // Delete client and all associated assets
      await storage.deleteClient(clientId);
      
      // Invalidate caches
      await CacheService.invalidateClientsCache();
      await CacheService.invalidateAssetCache();
      
      res.json({ success: true });
    } catch (error) {
      console.error("Failed to delete client:", error);
      res.status(500).json({ error: "Failed to delete client" });
    }
  });

  app.put("/api/clients/:id", requireAuth, async (req: any, res) => {
    try {
      const clientId = parseInt(req.params.id);
      const updateData = insertClientSchema.partial().parse(req.body);
      const driveService = new NewGoogleDriveStructureService(req.session.accessToken);
      const clientService = new ClientService(storage, driveService);
      const client = await clientService.updateClient(clientId, updateData);
      if (!client) {
        return res.status(404).json({ error: "Client not found" });
      }
      res.json(client);
    } catch (error) {
      console.error("Failed to update client:", error);
      res.status(500).json({ error: "Failed to update client" });
    }
  });

  app.delete("/api/clients/:id", requireAuth, async (req: any, res) => {
    try {
      const clientId = parseInt(req.params.id);
      const deleteGoogleFolder = req.query.deleteFolder === 'true';
      const driveService = new NewGoogleDriveStructureService(req.session.accessToken);
      const clientService = new ClientService(storage, driveService);
      await clientService.deleteClient(clientId, deleteGoogleFolder);
      res.json({ success: true });
    } catch (error) {
      console.error("Failed to delete client:", error);
      res.status(500).json({ error: "Failed to delete client" });
    }
  });

  app.post("/api/clients/:id/sync", requireAuth, async (req: any, res) => {
    try {
      const clientId = parseInt(req.params.id);
      const driveService = new NewGoogleDriveStructureService(req.session.accessToken);
      const clientService = new ClientService(storage, driveService);
      await clientService.syncClientWithDrive(clientId);
      res.json({ success: true });
    } catch (error) {
      console.error("Failed to sync client:", error);
      res.status(500).json({ error: "Failed to sync client" });
    }
  });

  app.get("/api/clients/:id/stats", requireAuth, async (req: any, res) => {
    try {
      const clientId = parseInt(req.params.id);
      const driveService = new NewGoogleDriveStructureService(req.session.accessToken);
      const clientService = new ClientService(storage, driveService);
      const stats = await clientService.getClientStats(clientId);
      if (!stats) {
        return res.status(404).json({ error: "Client not found" });
      }
      res.json(stats);
    } catch (error) {
      console.error("Failed to get client stats:", error);
      res.status(500).json({ error: "Failed to get client stats" });
    }
  });

  // Get cache and performance statistics endpoint
  app.get("/api/cache/stats", requireAuth, async (req: Request, res: Response) => {
    try {
      const stats = CacheService.getCacheStats();
      
      // Add thumbnail service status if available
      let thumbnailStatus = null;
      try {
        const BackgroundThumbnailService = (await import('./services/backgroundThumbnailService')).default;
        const thumbnailService = BackgroundThumbnailService.getInstance();
        thumbnailStatus = thumbnailService.getQueueStatus();
      } catch (error) {
        // Thumbnail service not available
      }
      
      res.json({
        cache: stats,
        thumbnails: thumbnailStatus,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error("Failed to get cache stats:", error);
      res.status(500).json({ error: "Failed to get cache statistics" });
    }
  });




  app.post("/api/clients/:id/move-assets", requireAuth, async (req: any, res) => {
    try {
      const targetClientId = parseInt(req.params.id);
      const { assetIds } = req.body;
      const driveService = new NewGoogleDriveStructureService(req.session.accessToken);
      const clientService = new ClientService(storage, driveService);
      await clientService.moveAssets(assetIds, targetClientId);
      res.json({ success: true, message: "Assets moved successfully" });
    } catch (error) {
      console.error("Failed to move assets:", error);
      res.status(500).json({ error: "Failed to move assets" });
    }
  });

  // Client logo upload endpoint
  app.post("/api/clients/:id/logo", requireAuth, upload.single('logo'), async (req: any, res) => {
    try {
      const clientId = parseInt(req.params.id);
      const logoFile = req.file;
      
      if (!logoFile) {
        return res.status(400).json({ error: "No logo file provided" });
      }

      const driveService = new NewGoogleDriveStructureService(req.session.accessToken);
      const clientService = new ClientService(storage, driveService);
      
      // Upload logo to client's Google Drive folder
      const logoUrl = await clientService.uploadClientLogo(clientId, logoFile);
      
      res.json({ 
        success: true, 
        logoUrl,
        message: "Logo updated successfully" 
      });
    } catch (error) {
      console.error("Failed to upload client logo:", error);
      res.status(500).json({ error: "Failed to upload logo" });
    }
  });

  // Asset migration endpoints
  app.post("/api/assets/migrate", requireAuth, async (req: any, res) => {
    try {
      console.log('Starting asset migration to VirtuAssets...');
      
      const { AssetMigrationService } = await import('./services/assetMigration');
      const { ClientService } = await import('./services/clientService');
      const { NewGoogleDriveStructureService } = await import('./services/newGoogleDriveStructure');
      
      const clientService = new ClientService(storage);
      const driveService = new NewGoogleDriveStructureService(req.session.accessToken);
      const migrationService = new AssetMigrationService(storage, clientService, driveService);
      
      const result = await migrationService.migrateUnassignedAssetsToVirtuAssets();
      
      console.log('Migration complete:', result);
      res.json({
        success: true,
        message: `Migration complete: ${result.migratedCount} assets migrated`,
        ...result
      });
    } catch (error) {
      console.error("Asset migration error:", error);
      res.status(500).json({ error: "Failed to migrate assets" });
    }
  });

  app.get("/api/assets/migration-status", requireAuth, async (req: any, res) => {
    try {
      const { AssetMigrationService } = await import('./services/assetMigration');
      const { ClientService } = await import('./services/clientService');
      const { NewGoogleDriveStructureService } = await import('./services/newGoogleDriveStructure');
      
      const clientService = new ClientService(storage);
      const driveService = new NewGoogleDriveStructureService(req.session.accessToken);
      const migrationService = new AssetMigrationService(storage, clientService, driveService);
      
      const status = await migrationService.getMigrationStatus();
      res.json(status);
    } catch (error) {
      console.error("Migration status error:", error);
      res.status(500).json({ error: "Failed to get migration status" });
    }
  });

  // Assets API Routes (supports all asset types)
  app.get("/api/assets", requireAuth, async (req: any, res) => {
    try {
      const { search, folderId, assetType, clientId } = req.query;
      console.log('Assets API called with params:', { search, folderId, assetType, clientId });
      
      let assets;

      if (search) {
        assets = await storage.searchAssets(search as string);
      } else if (clientId && clientId !== 'all') {
        assets = await storage.getAssetsByClient(parseInt(clientId as string));
      } else if (folderId) {
        assets = await storage.getAssetsByFolder(parseInt(folderId as string));
      } else if (assetType && assetType !== 'all') {
        assets = await storage.getAssetsByType(assetType as string);
      } else {
        // Get all assets directly (bypass cache for now to fix serialization issues)
        assets = await storage.getAssetsByFolder(null);
      }

      console.log(`Returning ${assets.length} assets`);
      
      // Add cache-busting headers
      res.set({
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      });
      
      res.json(assets);
    } catch (error) {
      console.error("Error fetching assets:", error);
      res.status(500).json({ error: "Failed to fetch assets" });
    }
  });

  // Asset update route with folder movement support
  app.put("/api/assets/:id", requireAuth, async (req: any, res) => {
    try {
      const assetId = parseInt(req.params.id);
      const updateData = req.body;
      
      // Get the current asset to compare changes
      const currentAsset = await storage.getAsset(assetId);
      if (!currentAsset) {
        return res.status(404).json({ error: "Asset not found" });
      }
      
      // Check if folder-moving properties have changed
      const needsFolderMove = (
        (updateData.clientId && updateData.clientId !== currentAsset.clientId) ||
        (updateData.assetType && updateData.assetType !== currentAsset.assetType) ||
        (updateData.tags && JSON.stringify(updateData.tags) !== JSON.stringify(currentAsset.tags))
      );
      
      // Update the asset in the database first
      const updatedAsset = await storage.updateAsset(assetId, updateData);
      if (!updatedAsset) {
        return res.status(404).json({ error: "Asset not found after update" });
      }
      
      // If folder structure needs to change, move the asset in Google Drive
      if (needsFolderMove && updatedAsset.googleFileId) {
        try {
          console.log(`Asset properties changed, moving to correct folder structure...`);
          const { NewGoogleDriveStructureService } = await import('./services/newGoogleDriveStructure');
          const driveService = new NewGoogleDriveStructureService(req.session.accessToken);
          
          // Determine the correct folder structure based on updated properties
          const targetClientId = updatedAsset.clientId || currentAsset.clientId;
          const targetAssetType = updatedAsset.assetType || currentAsset.assetType;
          
          if (targetClientId && targetAssetType) {
            // Create the new folder structure if needed
            const newFolderId = await driveService.ensureAssetFolderStructure(
              targetClientId,
              targetAssetType,
              undefined, // Use current date
              updatedAsset.baseFilename || updatedAsset.name
            );
            
            // Move the file in Google Drive
            const googleDriveService = new GoogleDriveService(req.session.accessToken);
            const currentFile = await googleDriveService.drive.files.get({
              fileId: updatedAsset.googleFileId,
              fields: 'id, name, parents'
            });
            
            if (currentFile.data.parents && currentFile.data.parents[0] !== newFolderId) {
              await googleDriveService.drive.files.update({
                fileId: updatedAsset.googleFileId,
                addParents: newFolderId,
                removeParents: currentFile.data.parents.join(','),
                fields: 'id, parents'
              });
              
              // Update the asset's Google folder ID in the database
              await storage.updateAsset(assetId, { googleFolderId: newFolderId });
              updatedAsset.googleFolderId = newFolderId;
              
              console.log(`Successfully moved asset ${updatedAsset.name} to new folder structure`);
            }
          }
        } catch (moveError) {
          console.error("Failed to move asset in Google Drive:", moveError);
          // Don't fail the entire request, just log the error
        }
      }
      
      // Invalidate caches after update
      CacheService.invalidateCache('assets');
      if (updatedAsset.clientId) {
        CacheService.invalidateCache(`client-${updatedAsset.clientId}`);
      }
      if (currentAsset.clientId && currentAsset.clientId !== updatedAsset.clientId) {
        CacheService.invalidateCache(`client-${currentAsset.clientId}`);
      }
      
      res.json(updatedAsset);
    } catch (error) {
      console.error("Error updating asset:", error);
      res.status(500).json({ error: "Failed to update asset" });
    }
  });

  // Legacy model routes (for backward compatibility)
  app.get("/api/models", requireAuth, async (req: any, res) => {
    try {
      const { folderId, search } = req.query;
      console.log('Models API called with params:', { folderId, search });
      
      let models;
      if (search) {
        models = await storage.searchModels(search);
      } else {
        models = await storage.getModelsByFolder(folderId ? parseInt(folderId) : null);
      }
      
      console.log(`Returning ${models.length} models`);
      
      // Add cache-busting headers
      res.set({
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      });
      
      res.json(models);
    } catch (error) {
      console.error('Get models error:', error);
      res.status(500).json({ error: "Failed to fetch models" });
    }
  });

  // Sync models with Google Drive
  app.post("/api/models/sync", requireAuth, async (req: any, res) => {
    try {
      console.log('🔄 Manual sync initiated by user');
      const session = req.session;
      if (!session?.accessToken) {
        return res.status(401).json({ error: "No access token available" });
      }

      const { syncUserDrive } = await import('./services/driveSync');
      const result = await syncUserDrive(session.accessToken);
      
      // Invalidate all caches after sync
      await CacheService.invalidateAllCache();
      
      // Preload fresh cache data for better performance
      await CacheService.preloadCaches();
      
      // Start background thumbnail generation for new assets
      try {
        const BackgroundThumbnailService = (await import('./services/backgroundThumbnailService')).default;
        const thumbnailService = BackgroundThumbnailService.getInstance();
        thumbnailService.processAllAssets();
      } catch (thumbError) {
        console.error('Background thumbnail processing failed:', thumbError);
      }
      
      console.log('✅ Manual sync completed successfully');
      
      res.json({
        success: true,
        message: `Sync complete: ${result.added} added, ${result.removed} removed, ${result.updated} updated`,
        ...result
      });
    } catch (error) {
      console.error("❌ Drive sync error:", error);
      res.status(500).json({ error: "Failed to sync with Google Drive" });
    }
  });

  app.get("/api/models/:id", requireAuth, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const model = await storage.getModel(id);
      
      if (!model) {
        return res.status(404).json({ error: "Model not found" });
      }
      
      res.json(model);
    } catch (error) {
      console.error('Get model error:', error);
      res.status(500).json({ error: "Failed to fetch model" });
    }
  });

  // Check for duplicate files route
  app.post("/api/models/check-duplicate", requireAuth, async (req: any, res) => {
    try {
      const { filename, folderId } = req.body;
      const existingModel = await storage.getModelByFilename(filename, folderId || null);
      
      if (existingModel) {
        const allModels = await storage.getModelsByFolder(folderId || null);
        res.json({ 
          exists: true, 
          model: existingModel,
          suggestedName: generateVersionedFilename(filename, allModels)
        });
      } else {
        res.json({ exists: false });
      }
    } catch (error) {
      console.error('Duplicate check error:', error);
      res.status(500).json({ error: "Failed to check for duplicates" });
    }
  });

  // Generic asset upload route (supports all file types)
  app.post("/api/assets/upload", requireAuth, upload.single('file'), async (req: any, res) => {
    try {
      console.log('Asset upload request received:', {
        file: req.file ? 'File present' : 'No file',
        body: req.body,
        headers: req.headers['content-type']
      });
      
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const { folderId, customFilename, overwrite, tags, createNewVersion, versionNotes, clientId } = req.body;
      
      // Parse tags if provided
      const parsedTags = tags ? JSON.parse(tags) : [];
      
      // Use custom filename if provided (for versioning or overwrite)
      const finalFilename = customFilename || req.file.originalname;
      const shouldOverwrite = overwrite === 'true';
      const shouldCreateNewVersion = createNewVersion === 'true';
      
      // Detect asset type based on file extension and MIME type
      const assetTypeInfo = detectAssetType(finalFilename, req.file.mimetype);
      console.log('Detected asset type:', assetTypeInfo);
      
      // Get base filename and version info
      const baseFilename = getBaseFilename(finalFilename);
      const extension = getFileExtension(finalFilename);
      
      // Check for existing assets with same base filename
      const existingVersions = await storage.getAssetVersions(baseFilename, folderId ? parseInt(folderId) : null);
      const latestVersion = await storage.getLatestAssetVersion(baseFilename, folderId ? parseInt(folderId) : null);
      
      // Determine version number and filename
      let versionNumber = 1;
      let actualFilename = finalFilename;
      
      if (existingVersions.length > 0) {
        if (shouldOverwrite && latestVersion) {
          // Overwrite latest version
          versionNumber = latestVersion.version || 1;
          actualFilename = latestVersion.filename;
        } else if (shouldCreateNewVersion || !customFilename) {
          // Create new version
          versionNumber = await storage.getNextVersionNumber(baseFilename, folderId ? parseInt(folderId) : null);
          actualFilename = generateVersionedFilename(baseFilename, versionNumber, extension);
        } else {
          // Check for exact filename match
          const exactMatch = await storage.getAssetByFilename(finalFilename, folderId ? parseInt(folderId) : null);
          if (exactMatch) {
            return res.status(409).json({ 
              error: "File already exists",
              exists: true,
              asset: exactMatch,
              suggestedName: generateVersionedFilename(baseFilename, await storage.getNextVersionNumber(baseFilename, folderId ? parseInt(folderId) : null), extension),
              message: `A file named "${finalFilename}" already exists in this location.`
            });
          }
        }
      }
      
      // Upload to Google Drive
      const driveService = new GoogleDriveService(req.session.accessToken);
      
      // If overwriting, delete the existing file from Google Drive first
      if (shouldOverwrite && latestVersion) {
        try {
          await driveService.deleteFile(latestVersion.googleFileId);
          await storage.deleteAsset(latestVersion.id);
          console.log('Existing file overwritten:', latestVersion.filename);
        } catch (deleteError) {
          console.warn('Warning: Failed to delete existing file:', deleteError);
        }
      } else if (shouldCreateNewVersion && latestVersion) {
        // Mark the previous latest version as no longer latest
        await storage.markAsOldVersion(latestVersion.id);
      }
      
      // If folderId is provided, get the Google folder ID from storage
      let parentFolderId = undefined;
      if (folderId) {
        const folder = await storage.getFolder(parseInt(folderId));
        parentFolderId = folder?.googleFolderId;
      }
      
      // Get or create VirtuAssets client for assignment if none provided
      let finalClientId = null;
      if (clientId) {
        finalClientId = parseInt(clientId);
      } else {
        // Auto-assign to VirtuAssets client for unassigned uploads
        let virtuAssetsClient = await storage.getClientByName('VirtuAssets');
        if (!virtuAssetsClient) {
          // Create VirtuAssets client if it doesn't exist
          const { ClientService } = await import('./services/clientService');
          const clientService = new ClientService(storage);
          virtuAssetsClient = await clientService.createClient({
            name: 'VirtuAssets',
            description: 'Default client for unassigned assets',
            status: 'active',
            color: '#6366F1'
          });
          console.log('Created VirtuAssets client for unassigned assets');
        }
        finalClientId = virtuAssetsClient.id;
        console.log(`Auto-assigned asset to VirtuAssets client (ID: ${finalClientId})`);
      }

      // Use new hierarchical folder structure
      const { NewGoogleDriveStructureService } = await import('./services/newGoogleDriveStructure');
      const newDriveService = new NewGoogleDriveStructureService(req.session.accessToken);
      
      // Create the hierarchical folder structure (Client -> Date -> Category -> Asset)
      const assetFolderId = await newDriveService.ensureAssetFolderStructure(
        finalClientId, 
        assetTypeInfo.assetType, 
        undefined, // Use current date
        baseFilename
      );

      // Upload file directly to the asset folder
      const stream = Readable.from(req.file.buffer);
      const uploadResponse = await driveService.drive.files.create({
        resource: {
          name: actualFilename,
          parents: [assetFolderId]
        },
        media: {
          mimeType: req.file.mimetype,
          body: stream
        },
        fields: 'id, name, size, mimeType, createdTime'
      });

      const googleFile = {
        ...uploadResponse.data,
        modelFolderId: assetFolderId
      };
      
      console.log('Google Drive upload successful:', googleFile);
      
      // Save asset to storage with version information
      const asset = await storage.createAsset({
        name: baseFilename,
        filename: actualFilename,
        googleFileId: googleFile.id,
        googleDriveFolderId: googleFile.modelFolderId, // Store the asset folder ID
        folderId: folderId ? parseInt(folderId) : null,
        size: parseInt(googleFile.size) || req.file.size || 0,
        mimeType: req.file.mimetype,
        assetType: assetTypeInfo.assetType,
        uploadedBy: req.user.id,
        tags: parsedTags,
        // Version tracking fields
        version: versionNumber,
        baseFilename: baseFilename,
        parentAssetId: existingVersions.length > 0 && existingVersions[0] ? existingVersions[0].id : null,
        isLatestVersion: true,
        versionNotes: versionNotes || null,
        // 3D asset specific fields
        polygons: assetTypeInfo.assetType === '3d_asset' ? null : undefined,
        vertices: assetTypeInfo.assetType === '3d_asset' ? null : undefined,
        textureCount: assetTypeInfo.assetType === '3d_asset' ? null : undefined,
        // Design asset specific fields
        dimensions: assetTypeInfo.assetType === 'design_asset' ? null : undefined,
        colorMode: assetTypeInfo.assetType === 'design_asset' ? null : undefined,
        // Project specific fields
        projectVersion: ['maya_project', 'unreal_project'].includes(assetTypeInfo.assetType) ? null : undefined,
        extractedFiles: ['maya_project', 'unreal_project'].includes(assetTypeInfo.assetType) ? null : undefined,
        thumbnailUrl: null,
        clientId: finalClientId
      });
      
      // Automatically add to thumbnail generation queue with authenticated Google Drive access
      try {
        const BackgroundThumbnailService = (await import('./services/backgroundThumbnailService')).default;
        const thumbnailService = BackgroundThumbnailService.getInstance();
        
        // Add access token to background service for Google Drive thumbnail upload
        console.log(`🔑 Setting access token for background thumbnail service (has token: ${!!req.session.accessToken})`);
        thumbnailService.setAccessToken(req.session.accessToken);
        thumbnailService.addToQueue(asset.id, assetTypeInfo.assetType, 'high'); // High priority for new uploads
        console.log(`🖼️ Added asset ${asset.id} to thumbnail generation queue`);
      } catch (error) {
        console.error('Failed to add asset to thumbnail queue:', error);
      }
      
      const needsThumbnailCapture = assetTypeInfo.assetType === '3d_asset';
      console.log(`${assetTypeInfo.assetType} uploaded successfully: ${finalFilename}${needsThumbnailCapture ? ' - 3D thumbnail will be captured when viewed' : ''}`);
      
      // Return asset with type info and thumbnail flag
      res.json({
        ...asset,
        assetTypeInfo,
        needsThumbnailCapture
      });
    } catch (error: any) {
      console.error('Upload asset error:', error);
      res.status(500).json({ 
        error: error.message || "Failed to upload asset",
        details: error.message?.includes('not accessible') ? 'Please check folder permissions' : undefined
      });
    }
  });

  // Create thumbnail for design assets (images)
  app.post("/api/assets/:id/image-thumbnail", requireAuth, async (req: any, res) => {
    try {
      const assetId = parseInt(req.params.id);
      const asset = await storage.getAsset(assetId);
      
      if (!asset) {
        return res.status(404).json({ error: "Asset not found" });
      }
      
      // Only process design assets (images)
      if (asset.assetType !== 'design_asset') {
        return res.status(400).json({ error: "This endpoint is only for design assets" });
      }
      
      const driveService = new GoogleDriveService(req.session.accessToken);
      
      // For images, we use the original file as thumbnail (Google Drive will auto-resize for display)
      // Or we could implement server-side image resizing here if needed
      const thumbnailUrl = `https://drive.google.com/uc?export=download&id=${asset.googleFileId}`;
      
      // Update asset with thumbnail URL
      const updatedAsset = await storage.updateAsset(assetId, { 
        thumbnailUrl: thumbnailUrl 
      });
      
      console.log(`Image thumbnail URL set for asset ${assetId}: ${thumbnailUrl}`);
      
      res.json({
        success: true,
        thumbnailUrl: thumbnailUrl,
        asset: updatedAsset
      });
      
    } catch (error: any) {
      console.error('Image thumbnail error:', error);
      res.status(500).json({ 
        error: error.message || "Failed to create image thumbnail" 
      });
    }
  });

  // New endpoint to save 3D thumbnail captured from client
  app.post("/api/models/:id/thumbnail", requireAuth, async (req: any, res) => {
    try {
      const modelId = parseInt(req.params.id);
      const { thumbnailData } = req.body; // Base64 image data
      const session = req.session;
      
      if (!thumbnailData) {
        return res.status(400).json({ error: "No thumbnail data provided" });
      }
      
      const model = await storage.getModel(modelId);
      if (!model) {
        return res.status(404).json({ error: "Model not found" });
      }
      
      // Convert base64 to buffer
      const base64Data = thumbnailData.replace(/^data:image\/png;base64,/, '');
      const buffer = Buffer.from(base64Data, 'base64');
      
      // Upload thumbnail to Google Drive - specifically to the model's thumbnails folder
      const driveService = new GoogleDriveService(session.accessToken);
      
      // Get the model's thumbnails folder ID
      const modelName = model.filename.replace(/\.[^/.]+$/, ""); // Remove extension
      const rootFolderId = '1fS5j-kA_IZWrJhfKrYghSuBcHU8S7DC2'; // Virt_assets folder
      
      // Use the stored google_folder_id from the model - this is more reliable
      const modelFolderId = model.googleFolderId;
      console.log(`Using stored model folder ID: ${modelFolderId} for model: ${modelName}`);
      
      let thumbnailsFolderId;
      if (modelFolderId) {
        
        // Find the thumbnails folder within the model folder
        const thumbnailFolders = await driveService.drive.files.list({
          q: `'${modelFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and name='thumbnails'`,
          fields: 'files(id, name)'
        });
        
        if (thumbnailFolders.data.files.length > 0) {
          thumbnailsFolderId = thumbnailFolders.data.files[0].id;
        }
      }
      
      // If thumbnails folder doesn't exist, create it
      if (!thumbnailsFolderId && modelFolderId) {
        console.log(`Creating thumbnails folder in model folder: ${modelFolderId}`);
        const thumbnailsFolder = await driveService.drive.files.create({
          resource: {
            name: 'thumbnails',
            parents: [modelFolderId],
            mimeType: 'application/vnd.google-apps.folder'
          },
          fields: 'id, name'
        });
        thumbnailsFolderId = thumbnailsFolder.data.id;
        console.log(`Created thumbnails folder: ${thumbnailsFolderId}`);
      }
      
      if (!thumbnailsFolderId) {
        return res.status(500).json({ error: "Could not find or create thumbnails folder for model" });
      }
      
      // Convert buffer to readable stream
      const { Readable } = await import('stream');
      const thumbnailStream = Readable.from(buffer);
      
      const thumbnailFile = await driveService.drive.files.create({
        resource: {
          name: `${modelName}_thumbnail.png`,
          parents: [thumbnailsFolderId]
        },
        media: {
          mimeType: 'image/png',
          body: thumbnailStream
        },
        fields: 'id, name'
      });
      
      // Create Google Drive direct link with proper format for images
      // Use drive.google.com/uc format which works better for direct image display
      const thumbnailUrl = `https://drive.google.com/uc?export=download&id=${thumbnailFile.data.id}`;
      
      // Update model with thumbnail URL
      const updatedModel = await storage.updateModel(modelId, { 
        thumbnailUrl: thumbnailUrl 
      });
      
      console.log(`Real 3D thumbnail captured and saved for model ${modelId}: ${thumbnailUrl}`);
      
      res.json({ success: true, thumbnailUrl, model: updatedModel });
    } catch (error) {
      console.error("Failed to save thumbnail:", error);
      res.status(500).json({ error: "Failed to save thumbnail" });
    }
  });

  // GET /api/assets/:id/versions - Get all versions of an asset
  app.get("/api/assets/:id/versions", requireAuth, async (req: any, res) => {
    try {
      const assetId = parseInt(req.params.id);
      const asset = await storage.getAsset(assetId);
      
      if (!asset) {
        return res.status(404).json({ error: "Asset not found" });
      }
      
      const baseFilename = asset.baseFilename || asset.name;
      const versions = await storage.getAssetVersions(baseFilename, asset.folderId);
      
      res.json(versions);
    } catch (error) {
      console.error('Error fetching asset versions:', error);
      res.status(500).json({ error: "Failed to fetch asset versions" });
    }
  });

  // POST /api/assets/:id/promote - Promote a version to be the latest
  app.post("/api/assets/:id/promote", requireAuth, async (req: any, res) => {
    try {
      const assetId = parseInt(req.params.id);
      const asset = await storage.getAsset(assetId);
      
      if (!asset) {
        return res.status(404).json({ error: "Asset not found" });
      }
      
      const baseFilename = asset.baseFilename || asset.name;
      
      // Mark all versions as not latest
      const allVersions = await storage.getAssetVersions(baseFilename, asset.folderId);
      for (const version of allVersions) {
        await storage.markAsOldVersion(version.id);
      }
      
      // Mark the selected version as latest
      await storage.updateAsset(assetId, { isLatestVersion: true });
      
      res.json({ success: true, message: "Version promoted to latest" });
    } catch (error) {
      console.error('Error promoting asset version:', error);
      res.status(500).json({ error: "Failed to promote asset version" });
    }
  });

  app.get("/api/models/:id/download", requireAuth, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const model = await storage.getModel(id);
      
      if (!model) {
        return res.status(404).json({ error: "Model not found" });
      }
      
      // Download from Google Drive using the Drive API directly
      const driveService = new GoogleDriveService(req.session.accessToken);
      
      const fileResponse = await driveService.drive.files.get({
        fileId: model.googleFileId,
        alt: 'media',
      }, { responseType: 'stream' });
      
      // Set appropriate headers
      res.setHeader('Content-Disposition', `attachment; filename="${model.filename}"`);
      res.setHeader('Content-Type', model.mimeType || 'application/octet-stream');
      
      // Pipe the file stream to response
      fileResponse.data.pipe(res);
      
    } catch (error) {
      console.error('Download model error:', error);
      res.status(500).json({ error: "Failed to download model" });
    }
  });

  // Stream route for 3D asset preview (returns file stream for Three.js)
  app.get("/api/models/:id/stream", requireAuth, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      console.log(`Stream request for model ${id} from authenticated user:`, req.user?.email);
      
      const model = await storage.getModel(id);
      
      if (!model) {
        console.log(`Model ${id} not found in database`);
        return res.status(404).json({ error: "Model not found" });
      }

      console.log(`Fetching FBX model: ${model.filename} (ID: ${model.googleFileId})`);

      const driveService = new GoogleDriveService(req.session.accessToken);
      
      // Get file stream from Google Drive
      const response = await driveService.drive.files.get({
        fileId: model.googleFileId,
        alt: 'media'
      }, { responseType: 'stream' });
      
      console.log(`Streaming FBX file for 3D viewer: ${model.filename}`);
      
      // Set appropriate headers for FBX files
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Disposition', 'inline');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      
      // Pipe the stream to the response for Three.js loading
      response.data.pipe(res);
      
    } catch (error) {
      console.error('Stream model error:', error);
      res.status(500).json({ error: "Failed to stream model" });
    }
  });

  // Image thumbnail endpoint - serves downscaled images for image assets
  app.get("/api/models/:id/image-thumbnail", requireAuth, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      console.log(`Image thumbnail request for asset ${id} from authenticated user:`, req.user?.email);
      
      const model = await storage.getModel(id);
      
      if (!model) {
        console.log(`Asset ${id} not found in database`);
        return res.status(404).json({ error: "Asset not found" });
      }

      // Check if this is an image asset
      const extension = model.filename.split('.').pop()?.toLowerCase();
      const isImageAsset = model.assetType === 'design_asset' || 
        ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'tiff', 'webp'].includes(extension || '');
      
      if (!isImageAsset) {
        return res.status(400).json({ error: "Asset is not an image" });
      }

      console.log(`Fetching image for thumbnail: ${model.filename} (ID: ${model.googleFileId})`);

      const driveService = new GoogleDriveService(req.session.accessToken);
      
      // Get file from Google Drive
      const response = await driveService.drive.files.get({
        fileId: model.googleFileId,
        alt: 'media'
      }, { responseType: 'arraybuffer' });
      
      console.log(`Processing image thumbnail for: ${model.filename}`);
      
      // For now, serve the image directly - we can add resizing later if needed
      const buffer = Buffer.from(response.data as ArrayBuffer);
      
      // Set appropriate headers for images
      const mimeType = model.mimeType || `image/${extension}`;
      res.setHeader('Content-Type', mimeType);
      res.setHeader('Cache-Control', 'public, max-age=86400'); // Cache for 24 hours
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      
      // Send the image
      res.send(buffer);
      
    } catch (error) {
      console.error('Image thumbnail error:', error);
      res.status(500).json({ error: "Failed to generate image thumbnail" });
    }
  });

  // Generate thumbnails for existing models route
  app.post("/api/models/generate-thumbnails", requireAuth, async (req: any, res) => {
    try {
      const models = await storage.getModelsByFolder(null);
      let generated = 0;
      
      for (const model of models) {
        if (!model.thumbnailUrl) {
          try {
            const { SimplePngThumbnailGenerator } = await import('./services/simplePngThumbnailGenerator');
            const thumbnailUrl = await SimplePngThumbnailGenerator.generateSimplePngThumbnail(
              model.id,
              model.filename,
              req.session.accessToken
            );
            
            await storage.updateModel(model.id, { thumbnailUrl });
            generated++;
            console.log(`Generated thumbnail for: ${model.filename}`);
          } catch (error) {
            console.error(`Failed to generate thumbnail for ${model.filename}:`, error);
          }
        }
      }
      
      res.json({
        success: true,
        message: `Generated ${generated} thumbnails`,
        generated
      });
    } catch (error) {
      console.error('Generate thumbnails error:', error);
      res.status(500).json({ error: "Failed to generate thumbnails" });
    }
  });

  // Delete model route
  app.delete("/api/models/:id", requireAuth, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const model = await storage.getModel(id);
      
      if (!model) {
        return res.status(404).json({ error: "Model not found" });
      }
      
      // Delete the model's entire folder from Google Drive
      const driveService = new GoogleDriveService(req.session.accessToken);
      try {
        const assetName = model.filename.replace(/\.[^/.]+$/, ""); // Remove extension
        const deleted = await driveService.deleteAssetFolder(assetName);
        
        if (!deleted) {
          // Fallback: delete just the file if folder structure doesn't exist
          await driveService.deleteFile(model.googleFileId);
          console.log(`Deleted model file: ${model.filename} (ID: ${model.googleFileId})`);
        }
      } catch (driveError) {
        console.warn('Warning: Failed to delete from Google Drive:', driveError);
        // Continue with database deletion even if Drive deletion fails
      }
      
      // Delete from database
      await storage.deleteModel(id);
      
      // Invalidate caches after deletion
      await CacheService.invalidateAssetCache();
      
      res.json({ success: true, message: "Model and folder deleted successfully" });
    } catch (error) {
      console.error('Delete model error:', error);
      res.status(500).json({ error: "Failed to delete model" });
    }
  });

  // Plugin download endpoint
  app.get("/api/plugin/download", (req, res) => {
    try {
      // Set headers for ZIP download
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="model_library_plugin.zip"');
      
      // Create ZIP archive
      const archive = archiver('zip', {
        zlib: { level: 9 } // Maximum compression
      });
      
      // Handle archive events
      archive.on('warning', (err) => {
        console.warn('Archive warning:', err);
      });
      
      archive.on('error', (err) => {
        console.error('Archive error:', err);
        res.status(500).json({ error: "Failed to create plugin archive" });
      });
      
      // Pipe archive to response
      archive.pipe(res);
      
      // Add plugin files to archive
      const pluginDir = path.join(process.cwd(), 'maya_plugin');
      
      if (fs.existsSync(pluginDir)) {
        archive.directory(pluginDir, false);
      } else {
        // If plugin directory doesn't exist, create files on the fly
        const pluginContent = generatePluginContent();
        archive.append(pluginContent.plugin, { name: 'model_library_plugin.py' });
        archive.append(pluginContent.readme, { name: 'README.md' });
        archive.append(pluginContent.installer, { name: 'install_plugin.py' });
        archive.append(pluginContent.installBat, { name: 'install_plugin.bat' });
        archive.append(pluginContent.installSh, { name: 'install_plugin.sh' });
        archive.append(pluginContent.requestsInstaller, { name: 'install_requests.py' });
      }
      
      // Finalize archive
      archive.finalize();
      
    } catch (error) {
      console.error('Plugin download error:', error);
      res.status(500).json({ error: "Failed to download plugin" });
    }
  });

  // Unreal Engine plugin download route
  app.get("/api/unreal-plugin/download", (req, res) => {
    try {
      const archive = archiver('zip', { zlib: { level: 9 } });
      
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="AssetLibrary_UnrealPlugin.zip"');
      
      archive.pipe(res);
      
      // Get plugin content
      const pluginContent = generateUnrealPluginContent();
      
      // Check if plugin directory exists, if not create files from memory
      const pluginDir = path.join(process.cwd(), 'unreal_plugin');
      if (fs.existsSync(pluginDir)) {
        // Add entire plugin directory
        archive.directory(pluginDir, 'AssetLibrary');
      } else {
        // Generate files from memory
        archive.append(pluginContent.uplugin, { name: 'AssetLibrary/AssetLibrary.uplugin' });
        archive.append(pluginContent.buildCs, { name: 'AssetLibrary/Source/AssetLibrary/AssetLibrary.Build.cs' });
        archive.append(pluginContent.moduleH, { name: 'AssetLibrary/Source/AssetLibrary/Public/AssetLibraryModule.h' });
        archive.append(pluginContent.moduleCpp, { name: 'AssetLibrary/Source/AssetLibrary/Private/AssetLibraryModule.cpp' });
        archive.append(pluginContent.widgetH, { name: 'AssetLibrary/Source/AssetLibrary/Public/AssetLibraryWidget.h' });
        archive.append(pluginContent.widgetCpp, { name: 'AssetLibrary/Source/AssetLibrary/Private/AssetLibraryWidget.cpp' });
        archive.append(pluginContent.readme, { name: 'AssetLibrary/README.md' });
        archive.append(pluginContent.installBat, { name: 'AssetLibrary/install_plugin.bat' });
        archive.append(pluginContent.installSh, { name: 'AssetLibrary/install_plugin.sh' });
      }
      
      archive.finalize();
      
    } catch (error) {
      console.error('Unreal plugin download error:', error);
      res.status(500).json({ error: "Failed to download Unreal plugin" });
    }
  });

  // Maya plugin uninstaller download endpoint
  app.get("/api/plugin/download-uninstaller", (req, res) => {
    try {
      // Set headers for ZIP download
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="maya_plugin_uninstaller.zip"');
      
      // Create ZIP archive
      const archive = archiver('zip', {
        zlib: { level: 9 } // Maximum compression
      });
      
      // Handle archive events
      archive.on('warning', (err) => {
        console.warn('Archive warning:', err);
      });
      
      archive.on('error', (err) => {
        console.error('Archive error:', err);
        res.status(500).json({ error: "Failed to create uninstaller archive" });
      });
      
      // Pipe archive to response
      archive.pipe(res);
      
      // Add uninstaller files
      const uninstallBat = path.join(process.cwd(), 'maya_plugin', 'uninstall_plugin.bat');
      const uninstallSh = path.join(process.cwd(), 'maya_plugin', 'uninstall_plugin.sh');
      
      if (fs.existsSync(uninstallBat)) {
        archive.file(uninstallBat, { name: 'uninstall_plugin.bat' });
      }
      
      if (fs.existsSync(uninstallSh)) {
        archive.file(uninstallSh, { name: 'uninstall_plugin.sh' });
      }
      
      // Add instructions
      const instructions = `Maya Plugin Uninstaller

Instructions:
- Windows: Run uninstall_plugin.bat as administrator
- macOS/Linux: Run chmod +x uninstall_plugin.sh && ./uninstall_plugin.sh

This will remove the Model Library plugin from your Maya installation.
`;
      archive.append(instructions, { name: 'UNINSTALL_INSTRUCTIONS.txt' });
      
      // Finalize archive
      archive.finalize();
      
    } catch (error) {
      console.error('Maya uninstaller download error:', error);
      res.status(500).json({ error: "Failed to download Maya uninstaller" });
    }
  });

  // Unreal Engine plugin uninstaller download endpoint
  app.get("/api/unreal-plugin/download-uninstaller", (req, res) => {
    try {
      // Set headers for ZIP download
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="AssetLibrary_UnrealPlugin_Uninstaller.zip"');
      
      // Create ZIP archive
      const archive = archiver('zip', {
        zlib: { level: 9 } // Maximum compression
      });
      
      // Handle archive events
      archive.on('warning', (err) => {
        console.warn('Archive warning:', err);
      });
      
      archive.on('error', (err) => {
        console.error('Archive error:', err);
        res.status(500).json({ error: "Failed to create uninstaller archive" });
      });
      
      // Pipe archive to response
      archive.pipe(res);
      
      // Add uninstaller files
      const uninstallBat = path.join(process.cwd(), 'unreal_plugin', 'uninstall_plugin.bat');
      const uninstallSh = path.join(process.cwd(), 'unreal_plugin', 'uninstall_plugin.sh');
      
      if (fs.existsSync(uninstallBat)) {
        archive.file(uninstallBat, { name: 'uninstall_plugin.bat' });
      }
      
      if (fs.existsSync(uninstallSh)) {
        archive.file(uninstallSh, { name: 'uninstall_plugin.sh' });
      }
      
      // Add instructions
      const instructions = `Asset Library Plugin Uninstaller for Unreal Engine

Instructions:
- Windows: Run uninstall_plugin.bat as administrator
- macOS/Linux: Run chmod +x uninstall_plugin.sh && ./uninstall_plugin.sh

This will remove the Asset Library plugin from your Unreal Engine project.

Important:
- Close Unreal Engine before running the uninstaller
- Regenerate project files after uninstalling
- Clean and rebuild your project
`;
      archive.append(instructions, { name: 'UNINSTALL_INSTRUCTIONS.txt' });
      
      // Finalize archive
      archive.finalize();
      
    } catch (error) {
      console.error('Unreal uninstaller download error:', error);
      res.status(500).json({ error: "Failed to download Unreal uninstaller" });
    }
  });

  app.get("/api/models/:id/download", requireAuth, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const model = await storage.getModel(id);
      
      if (!model) {
        return res.status(404).json({ error: "Model not found" });
      }

      const driveService = new GoogleDriveService(req.session.accessToken);
      const fileData = await driveService.downloadFile(model.googleFileId);
      
      res.setHeader('Content-Type', model.mimeType);
      res.setHeader('Content-Disposition', `attachment; filename="${model.filename}"`);
      res.send(fileData);
    } catch (error) {
      console.error('Download model error:', error);
      res.status(500).json({ error: "Failed to download model" });
    }
  });

  // Delete asset route (works for both models and other assets)
  // Clean up all duplicate folders
  app.post("/api/cleanup-all-duplicates", requireAuth, async (req: any, res) => {
    try {
      const driveStructure = new FolderHierarchyService(req.session.accessToken);
      await driveStructure.cleanupAllDuplicateFolders();
      res.json({ success: true, message: 'All duplicate folders cleaned up successfully' });
    } catch (error: any) {
      console.error('Duplicate folder cleanup failed:', error);
      res.status(500).json({ 
        error: 'Failed to cleanup duplicate folders',
        details: error.message 
      });
    }
  });

  app.delete("/api/assets/:id", requireAuth, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const asset = await storage.getAsset(id);
      
      if (!asset) {
        return res.status(404).json({ error: "Asset not found" });
      }
      
      // Delete the asset's entire folder from Google Drive
      const driveService = new GoogleDriveService(req.session.accessToken);
      try {
        const assetName = asset.filename.replace(/\.[^/.]+$/, ""); // Remove extension
        const deleted = await driveService.deleteAssetFolder(assetName);
        
        if (!deleted) {
          // Fallback: delete just the file if folder structure doesn't exist
          await driveService.deleteFile(asset.googleFileId);
          console.log(`Deleted asset file: ${asset.filename} (ID: ${asset.googleFileId})`);
        }
      } catch (driveError) {
        console.warn('Warning: Failed to delete from Google Drive:', driveError);
        // Continue with database deletion even if Drive deletion fails
      }
      
      // Delete from database
      await storage.deleteAsset(id);
      
      res.json({ success: true, message: "Asset and folder deleted successfully" });
    } catch (error) {
      console.error('Delete asset error:', error);
      res.status(500).json({ error: "Failed to delete asset" });
    }
  });

  app.patch("/api/models/:id", requireAuth, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const updateData = req.body;
      
      const model = await storage.updateModel(id, updateData);
      
      if (!model) {
        return res.status(404).json({ error: "Model not found" });
      }
      
      res.json(model);
    } catch (error) {
      console.error('Update model error:', error);
      res.status(500).json({ error: "Failed to update model" });
    }
  });

  // Image proxy for Google Drive thumbnails
  app.get("/api/thumbnail/:modelId", requireAuth, async (req: any, res) => {
    try {
      const modelId = parseInt(req.params.modelId);
      const model = await storage.getModel(modelId);
      
      if (!model || !model.thumbnailUrl) {
        return res.status(404).json({ error: "Thumbnail not found" });
      }
      
      // Extract Google Drive file ID from thumbnail URL
      const fileId = model.thumbnailUrl.match(/id=([^&]+)/)?.[1];
      if (!fileId) {
        return res.status(400).json({ error: "Invalid thumbnail URL" });
      }
      
      // Download the image from Google Drive
      const driveService = new GoogleDriveService(req.session.accessToken);
      
      try {
        const imageResponse = await driveService.drive.files.get({
          fileId: fileId,
          alt: 'media'
        }, { responseType: 'stream' });
        
        // Set proper headers for image display
        res.setHeader('Content-Type', 'image/png');
        res.setHeader('Cache-Control', 'public, max-age=3600'); // Cache for 1 hour
        
        // Stream the image data
        imageResponse.data.pipe(res);
        
      } catch (streamError) {
        console.error('Stream error, trying buffer approach:', streamError);
        
        // Fallback: get as buffer
        const bufferResponse = await driveService.drive.files.get({
          fileId: fileId,
          alt: 'media'
        });
        
        res.setHeader('Content-Type', 'image/png');
        res.setHeader('Cache-Control', 'public, max-age=3600');
        res.send(bufferResponse.data);
      }
      
    } catch (error) {
      console.error("Error serving thumbnail:", error);
      res.status(500).json({ error: "Failed to serve thumbnail" });
    }
  });

  // Temporary admin route to reset Thales client (for debugging)
  app.post('/api/admin/reset-thales', requireAuth, async (req: any, res) => {
    try {
      console.log('🔧 Admin: Resetting Thales client...');
      
      // Find and delete existing Thales client
      const allClients = await storage.getAllClients();
      const thalesClient = allClients.find(c => c.name === 'Thales');
      if (thalesClient) {
        console.log(`🗑️ Deleting existing Thales client (ID: ${thalesClient.id})`);
        await storage.deleteClient(thalesClient.id);
      }
      
      // Trigger sync to recreate Thales from Google Drive
      const syncService = new DriveSyncService(req.session.accessToken);
      await syncService.syncClientFolders();
      
      console.log('✅ Thales client reset completed');
      res.json({ success: true, message: 'Thales client reset successfully' });
    } catch (error) {
      console.error('❌ Failed to reset Thales client:', error);
      res.status(500).json({ error: 'Failed to reset Thales client' });
    }
  });

  // Logo proxy endpoint to serve client logos through our server
  app.get('/api/client/:clientId/logo', async (req: any, res) => {
    console.log(`🖼️ Logo proxy endpoint called for client ${req.params.clientId}`);
    try {
      const clientId = parseInt(req.params.clientId);
      console.log(`🖼️ Logo request for client ID: ${clientId}`);
      
      const client = await storage.getClient(clientId);
      console.log(`🖼️ Client data:`, client ? { id: client.id, name: client.name, logoUrl: client.logoUrl } : 'Not found');
      
      if (!client) {
        console.log(`🖼️ Client ${clientId} not found`);
        return res.status(404).json({ error: 'Client not found' });
      }
      
      if (!client.logoUrl) {
        console.log(`🖼️ No logo URL for client ${client.name} (ID: ${clientId})`);
        return res.status(404).json({ error: 'Client logo not found' });
      }

      console.log(`🖼️ Processing logo URL: ${client.logoUrl}`);
      
      // If it's already a Google Drive direct URL, extract the file ID
      let fileId = null;
      const driveIdMatch = client.logoUrl.match(/[?&]id=([a-zA-Z0-9_-]+)/);
      if (driveIdMatch) {
        fileId = driveIdMatch[1];
        console.log(`🖼️ Extracted Google Drive file ID: ${fileId}`);
      } else {
        console.log(`🖼️ Invalid logo URL format: ${client.logoUrl}`);
        return res.status(400).json({ error: 'Invalid logo URL format' });
      }

      // Create GoogleDriveService instance with access token from session
      console.log(`🖼️ Creating Google Drive service for client ${client.name}`);
      const googleDriveService = new GoogleDriveService(req.session.accessToken);
      
      try {
        // Get file metadata first
        console.log(`🖼️ Getting file metadata for ${fileId}`);
        const fileMetadata = await googleDriveService.drive.files.get({
          fileId: fileId,
          fields: 'mimeType, name'
        });
        console.log(`🖼️ File metadata retrieved: ${fileMetadata.data.name} (${fileMetadata.data.mimeType})`);

        // Download the file content
        console.log(`🖼️ Downloading file content for ${fileId}`);
        const fileResponse = await googleDriveService.drive.files.get({
          fileId: fileId,
          alt: 'media'
        });
        console.log(`🖼️ File content downloaded, size: ${fileResponse.data ? 'has data' : 'no data'}`);

        // Set appropriate headers
        res.setHeader('Content-Type', fileMetadata.data.mimeType || 'image/jpeg');
        res.setHeader('Cache-Control', 'public, max-age=3600'); // Cache for 1 hour
        
        // Send the file data
        console.log(`🖼️ Successfully serving logo for client ${client.name}`);
        res.send(fileResponse.data);
        
      } catch (driveError: any) {
        console.error(`🖼️ Error fetching logo from Google Drive for ${client.name}:`, driveError.message);
        console.error(`🖼️ File ID: ${fileId}`);
        console.error(`🖼️ Full error:`, driveError);
        return res.status(500).json({ error: 'Failed to fetch logo from Google Drive' });
      }

    } catch (error: any) {
      console.error('Error serving client logo:', error);
      res.status(500).json({ error: error.message || 'Internal server error' });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
