import type { Express } from "express";
import { createServer, type Server } from "http";
import multer from "multer";
import { storage } from "./storage";
import { getAuthUrl, getTokens, getUserInfo } from "./services/googleAuth";
import { GoogleDriveService } from "./services/googleDrive";
import { insertUserSchema, insertFolderSchema, insertModelSchema } from "@shared/schema";
import { z } from "zod";
import archiver from "archiver";
import path from "path";
import fs from "fs";

const upload = multer({ storage: multer.memoryStorage() });

// Helper function to generate versioned filename
function generateVersionedFilename(originalFilename: string, existingModels: any[]): string {
  const nameWithoutExt = originalFilename.replace(/\.[^/.]+$/, "");
  const extension = originalFilename.split('.').pop();
  
  const existingVersions = existingModels
    .filter(model => model.filename.startsWith(nameWithoutExt))
    .map(model => {
      const match = model.filename.match(new RegExp(`${nameWithoutExt}(?:_v(\\d+))?\\.${extension}$`));
      return match ? (match[1] ? parseInt(match[1]) : 1) : 0;
    })
    .filter(version => version > 0);
  
  const nextVersion = existingVersions.length > 0 ? Math.max(...existingVersions) + 1 : 2;
  return `${nameWithoutExt}_v${nextVersion}.${extension}`;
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

export async function registerRoutes(app: Express): Promise<Server> {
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
  // Demo authentication mode
  app.get("/api/auth/demo", async (req, res) => {
    try {
      // Create or get demo user
      let user = await storage.getUserByEmail("demo@example.com");
      if (!user) {
        user = await storage.createUser({
          email: "demo@example.com",
          name: "Demo User",
          googleId: "demo-user-id",
          avatar: "https://via.placeholder.com/150/4F46E5/FFFFFF?text=DU"
        });
        
        // Create some sample folders and models for demo
        const charactersFolder = await storage.createFolder({
          name: "Characters",
          path: "/Characters",
          parentId: null,
          googleFolderId: "demo-characters-folder"
        });
        
        const environmentsFolder = await storage.createFolder({
          name: "Environments", 
          path: "/Environments",
          parentId: null,
          googleFolderId: "demo-environments-folder"
        });
        
        // Add sample models
        const sampleModels = [
          {
            name: "Robot Character",
            filename: "robot_character.fbx",
            googleFileId: "demo-robot-file",
            folderId: charactersFolder.id,
            size: 2560000,
            mimeType: "application/octet-stream",
            uploadedBy: user.id,
            tags: ["character", "robot", "sci-fi"],
            polygons: 15000,
            vertices: 8500,
            textureCount: 4,
            thumbnailUrl: null
          },
          {
            name: "Fantasy Castle",
            filename: "fantasy_castle.obj", 
            googleFileId: "demo-castle-file",
            folderId: environmentsFolder.id,
            size: 5120000,
            mimeType: "application/octet-stream",
            uploadedBy: user.id,
            tags: ["environment", "castle", "fantasy"],
            polygons: 35000,
            vertices: 18000,
            textureCount: 8,
            thumbnailUrl: null
          }
        ];
        
        for (const modelData of sampleModels) {
          await storage.createModel(modelData);
        }
      }

      // Create session
      const sessionId = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
      await storage.createSession({
        id: sessionId,
        userId: user.id,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
        accessToken: "demo-token",
        refreshToken: null
      });

      // Set session cookie
      res.cookie('sessionId', sessionId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        maxAge: 24 * 60 * 60 * 1000,
        path: '/',
        sameSite: 'lax'
      });

      console.log('Demo auth: Created session', sessionId, 'for user', user.id);
      res.redirect('/dashboard');
    } catch (error) {
      console.error('Demo auth error:', error);
      res.status(500).json({ error: "Demo authentication failed" });
    }
  });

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

  // Google Drive info route
  app.get("/api/drive/info", requireAuth, async (req: any, res) => {
    try {
      const driveService = new GoogleDriveService(req.session.accessToken);
      
      // Get user's drive root folder info
      const rootFiles = await driveService.listFiles();
      const appFolders = rootFiles.filter((file: any) => 
        file.name.includes('3D Model Library') || file.mimeType === 'application/vnd.google-apps.folder'
      );
      
      res.json({
        message: "Files are stored in your specified Google Drive folder",
        googleDriveUrl: "https://drive.google.com/drive/folders/17qBHYr1niLB3Eou5zVmi4LG78tFGNStS",
        rootFolders: appFolders.slice(0, 5), // Show first 5 folders
        instructions: [
          "All files are stored in your specified Google Drive folder:",
          "https://drive.google.com/drive/folders/17qBHYr1niLB3Eou5zVmi4LG78tFGNStS",
          "All uploaded 3D models will appear directly in this folder",
          "Subfolders created in the app will be created within this folder"
        ]
      });
    } catch (error) {
      console.error('Drive info error:', error);
      res.status(500).json({ error: "Failed to get Google Drive info" });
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

  // Model routes
  app.get("/api/models", requireAuth, async (req: any, res) => {
    try {
      const { folderId, search } = req.query;
      
      let models;
      if (search) {
        models = await storage.searchModels(search);
      } else {
        models = await storage.getModelsByFolder(folderId ? parseInt(folderId) : null);
      }
      
      res.json(models);
    } catch (error) {
      console.error('Get models error:', error);
      res.status(500).json({ error: "Failed to fetch models" });
    }
  });

  // Sync models with Google Drive
  app.post("/api/models/sync", requireAuth, async (req: any, res) => {
    try {
      const session = req.session;
      if (!session?.accessToken) {
        return res.status(401).json({ error: "No access token available" });
      }

      const { syncUserDrive } = await import('./services/driveSync');
      const result = await syncUserDrive(session.accessToken);
      
      res.json({
        success: true,
        message: `Sync complete: ${result.added} added, ${result.removed} removed, ${result.updated} updated`,
        ...result
      });
    } catch (error) {
      console.error("Drive sync error:", error);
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

  app.post("/api/models/upload", requireAuth, upload.single('file'), async (req: any, res) => {
    try {
      console.log('Upload request received:', {
        file: req.file ? 'File present' : 'No file',
        body: req.body,
        headers: req.headers['content-type']
      });
      
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const { folderId, customFilename, overwrite, tags } = req.body;
      
      // Parse tags if provided
      const parsedTags = tags ? JSON.parse(tags) : [];
      
      // Use custom filename if provided (for versioning or overwrite)
      const finalFilename = customFilename || req.file.originalname;
      const shouldOverwrite = overwrite === 'true';
      
      // Check for duplicates if not overwriting
      if (!shouldOverwrite) {
        const existingModel = await storage.getModelByFilename(finalFilename, folderId ? parseInt(folderId) : null);
        if (existingModel) {
          return res.status(409).json({ 
            error: "File already exists",
            exists: true,
            model: existingModel,
            message: `A file named "${finalFilename}" already exists in this location. Use a different name or choose to overwrite.`
          });
        }
      }
      
      // Upload to Google Drive
      const driveService = new GoogleDriveService(req.session.accessToken);
      
      // If overwriting, delete the existing file from Google Drive first
      if (shouldOverwrite) {
        const existingModel = await storage.getModelByFilename(finalFilename, folderId ? parseInt(folderId) : null);
        if (existingModel) {
          try {
            await driveService.deleteFile(existingModel.googleFileId);
            await storage.deleteModel(existingModel.id);
            console.log('Existing file overwritten:', existingModel.filename);
          } catch (deleteError) {
            console.warn('Warning: Failed to delete existing file:', deleteError);
          }
        }
      }
      
      // If folderId is provided, get the Google folder ID from storage
      let parentFolderId = undefined;
      if (folderId) {
        const folder = await storage.getFolder(parseInt(folderId));
        parentFolderId = folder?.googleFolderId;
      }
      
      const googleFile = await driveService.uploadFile(
        req.file.buffer,
        finalFilename,
        req.file.mimetype,
        parentFolderId,
        parsedTags
      );
      
      console.log('Google Drive upload successful:', googleFile);
      
      // Save model to storage
      const model = await storage.createModel({
        name: finalFilename.replace(/\.[^/.]+$/, ""),
        filename: finalFilename,
        googleFileId: googleFile.id,
        folderId: folderId ? parseInt(folderId) : null,
        size: req.file.size,
        mimeType: req.file.mimetype,
        uploadedBy: req.user.id,
        tags: parsedTags,
        polygons: null,
        vertices: null,
        textureCount: null,
        thumbnailUrl: null
      });
      
      // Skip automatic thumbnail generation - will be captured from 3D viewer
      console.log(`File uploaded successfully: ${finalFilename} - real 3D thumbnail will be captured when viewed`);
      
      // Return model with a flag to trigger automatic thumbnail capture
      res.json({
        ...model,
        needsThumbnailCapture: true
      });
    } catch (error: any) {
      console.error('Upload model error:', error);
      res.status(500).json({ 
        error: error.message || "Failed to upload model",
        details: error.message?.includes('not accessible') ? 'Please check folder permissions' : undefined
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
      
      // Find the model folder
      const modelFolders = await driveService.drive.files.list({
        q: `'${rootFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and name='${modelName}'`,
        fields: 'files(id, name)'
      });
      
      let thumbnailsFolderId;
      if (modelFolders.data.files.length > 0) {
        const modelFolderId = modelFolders.data.files[0].id;
        
        // Find the thumbnails folder within the model folder
        const thumbnailFolders = await driveService.drive.files.list({
          q: `'${modelFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and name='thumbnails'`,
          fields: 'files(id, name)'
        });
        
        if (thumbnailFolders.data.files.length > 0) {
          thumbnailsFolderId = thumbnailFolders.data.files[0].id;
        }
      }
      
      // Upload thumbnail to the correct thumbnails folder
      const thumbnailFile = await driveService.uploadFile(
        buffer,
        `${model.filename}_thumbnail.png`,
        'image/png',
        thumbnailsFolderId // Upload to the thumbnails folder
      );
      
      // Create Google Drive direct link with proper format for images
      // Use drive.google.com/uc format which works better for direct image display
      const thumbnailUrl = `https://drive.google.com/uc?export=download&id=${thumbnailFile.id}`;
      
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

  // Stream route for 3D model preview (returns file stream for Three.js)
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
        const modelName = model.filename.replace(/\.[^/.]+$/, ""); // Remove extension
        const rootFolderId = '1fS5j-kA_IZWrJhfKrYghSuBcHU8S7DC2'; // Virt_assets folder
        
        // Find and delete the model folder (contains both FBX file and thumbnails folder)
        const modelFolders = await driveService.drive.files.list({
          q: `'${rootFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and name='${modelName}'`,
          fields: 'files(id, name)'
        });
        
        if (modelFolders.data.files.length > 0) {
          const modelFolderId = modelFolders.data.files[0].id;
          await driveService.drive.files.delete({ fileId: modelFolderId });
          console.log(`Deleted entire model folder: ${modelName} (ID: ${modelFolderId})`);
        } else {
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

  app.delete("/api/models/:id", requireAuth, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const model = await storage.getModel(id);
      
      if (!model) {
        return res.status(404).json({ error: "Model not found" });
      }

      // Delete from Google Drive
      const driveService = new GoogleDriveService(req.session.accessToken);
      await driveService.deleteFile(model.googleFileId);
      
      // Delete from storage
      await storage.deleteModel(id);
      
      res.json({ success: true });
    } catch (error) {
      console.error('Delete model error:', error);
      res.status(500).json({ error: "Failed to delete model" });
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

  const httpServer = createServer(app);
  return httpServer;
}
