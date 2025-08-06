import { storage } from "../storage";
import type { Client } from "@shared/schema";

/**
 * Service to handle application initialization
 */
export class InitService {
  
  /**
   * Ensure the default VirtuAssets client exists
   */
  static async ensureDefaultClient(): Promise<Client> {
    let defaultClient = await storage.getDefaultClient();
    
    if (!defaultClient) {
      // Create the default VirtuAssets client
      defaultClient = await storage.createClient({
        name: "VirtuAssets",
        description: "Default client for unassigned assets",
        color: "#6366f1", // Indigo color
        isDefault: true,
        isDeletable: false,
        googleFolderId: "1fS5j-kA_IZWrJhfKrYghSuBcHU8S7DC2" // The main shared folder
      });
      
      console.log('Created default VirtuAssets client');
    }
    
    return defaultClient;
  }

  /**
   * Initialize the application with required data
   */
  static async initialize(): Promise<void> {
    try {
      // Ensure default client exists
      await this.ensureDefaultClient();
      
      console.log('Application initialization complete');
    } catch (error) {
      console.error('Failed to initialize application:', error);
      throw error;
    }
  }

  /**
   * Get supported asset types with their configurations
   */
  static getAssetTypeConfig() {
    return {
      '3d_asset': {
        displayName: '3D Assets',
        category: '3d_assets',
        extensions: ['.fbx', '.obj', '.gltf', '.glb', '.blend', '.max', '.maya', '.c4d'],
        description: 'Three-dimensional models and assets'
      },
      '3d_project': {
        displayName: '3D Projects',
        category: '3d_projects',
        extensions: ['.zip', '.rar', '.7z'],
        description: 'Maya, Unreal, and other 3D project files',
        subTypes: {
          'maya': 'Maya Projects',
          'unreal': 'Unreal Engine Projects',
          'blender': 'Blender Projects'
        }
      },
      'afx_project': {
        displayName: 'After Effects Projects',
        category: 'afx_projects',
        extensions: ['.zip', '.rar', '.7z', '.aep'],
        description: 'After Effects project files and archives',
        subTypes: {
          'after_effects': 'After Effects Projects'
        }
      },
      'design_asset': {
        displayName: 'Design Assets',
        category: 'design_assets',
        extensions: ['.psd', '.ai', '.sketch', '.fig', '.jpg', '.jpeg', '.png', '.gif', '.svg', '.pdf'],
        description: 'Images, graphics, and design files'
      }
    };
  }

  /**
   * Determine asset type from file extension
   */
  static determineAssetType(filename: string): string {
    const ext = filename.toLowerCase().substring(filename.lastIndexOf('.'));
    const config = this.getAssetTypeConfig();
    
    for (const [assetType, typeConfig] of Object.entries(config)) {
      if (typeConfig.extensions.includes(ext)) {
        return assetType;
      }
    }
    
    // Default to design_asset for unknown types
    return 'design_asset';
  }

  /**
   * Determine project sub-type for project assets
   */
  static determineProjectType(filename: string, extractedFiles?: string[]): string {
    const lowerFilename = filename.toLowerCase();
    
    // Check for After Effects files
    if (lowerFilename.includes('after') || lowerFilename.includes('afx') || 
        extractedFiles?.some(f => f.toLowerCase().endsWith('.aep'))) {
      return 'after_effects';
    }
    
    // Check for Maya files
    if (lowerFilename.includes('maya') || 
        extractedFiles?.some(f => f.toLowerCase().endsWith('.ma') || f.toLowerCase().endsWith('.mb'))) {
      return 'maya';
    }
    
    // Check for Unreal files
    if (lowerFilename.includes('unreal') || lowerFilename.includes('ue4') || lowerFilename.includes('ue5') ||
        extractedFiles?.some(f => f.toLowerCase().endsWith('.uproject') || f.toLowerCase().includes('unreal'))) {
      return 'unreal';
    }
    
    // Check for Blender files
    if (lowerFilename.includes('blender') || 
        extractedFiles?.some(f => f.toLowerCase().endsWith('.blend'))) {
      return 'blender';
    }
    
    // Default to maya for unknown project types
    return 'maya';
  }
}