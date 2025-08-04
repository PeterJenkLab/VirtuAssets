export interface AssetTypeInfo {
  assetType: '3d_model' | 'design_asset' | 'maya_project' | 'unreal_project';
  category: string;
  subCategory?: string;
}

export function detectAssetType(filename: string, mimeType: string): AssetTypeInfo {
  const extension = filename.toLowerCase().split('.').pop() || '';
  
  // 3D Model files
  if (['fbx', 'obj', 'dae', 'gltf', 'glb', '3ds', 'max', 'blend', 'ma', 'mb'].includes(extension)) {
    return {
      assetType: '3d_model',
      category: 'model',
      subCategory: detectModelSubCategory(filename)
    };
  }
  
  // Design asset files
  if (['png', 'jpg', 'jpeg', 'psd', 'ai', 'svg', 'tiff', 'tga', 'bmp', 'ttf', 'otf', 'woff', 'woff2', 'eot'].includes(extension)) {
    return {
      assetType: 'design_asset',
      category: 'design',
      subCategory: detectDesignSubCategory(filename, extension)
    };
  }
  
  // Maya project files (zipped)
  if (extension === 'zip' && filename.toLowerCase().includes('maya')) {
    return {
      assetType: 'maya_project',
      category: 'project',
      subCategory: 'maya'
    };
  }
  
  // Unreal project files (zipped)
  if (extension === 'zip' && (filename.toLowerCase().includes('unreal') || filename.toLowerCase().includes('ue4') || filename.toLowerCase().includes('ue5'))) {
    return {
      assetType: 'unreal_project',
      category: 'project', 
      subCategory: 'unreal'
    };
  }
  
  // Generic zip files - try to detect based on content or naming
  if (extension === 'zip') {
    return {
      assetType: 'maya_project', // Default to maya for now
      category: 'project',
      subCategory: 'unknown'
    };
  }
  
  // Default to design asset for unknown files
  return {
    assetType: 'design_asset',
    category: 'design',
    subCategory: 'unknown'
  };
}

function detectModelSubCategory(filename: string): string {
  const name = filename.toLowerCase();
  
  if (name.includes('loader') || name.includes('excavator') || name.includes('bulldozer') || name.includes('machine')) {
    return 'machine';
  }
  if (name.includes('vehicle') || name.includes('car') || name.includes('truck') || name.includes('bike')) {
    return 'vehicle';
  }
  if (name.includes('building') || name.includes('house') || name.includes('structure')) {
    return 'building';
  }
  if (name.includes('character') || name.includes('person') || name.includes('human')) {
    return 'character';
  }
  
  return 'general';
}

function detectDesignSubCategory(filename: string, extension: string): string {
  const name = filename.toLowerCase();
  
  if (['ttf', 'otf', 'woff', 'woff2', 'eot'].includes(extension)) {
    return 'font';
  }
  if (['psd', 'ai'].includes(extension)) {
    return 'source';
  }
  if (['png', 'jpg', 'jpeg'].includes(extension)) {
    if (name.includes('texture') || name.includes('material')) {
      return 'texture';
    }
    if (name.includes('ui') || name.includes('interface')) {
      return 'ui';
    }
    return 'image';
  }
  if (extension === 'svg') {
    return 'vector';
  }
  
  return 'general';
}

export function getAssetCategoryFolder(assetType: string, mainTag?: string, subCategory?: string): string {
  // New organized structure: Main folder (by type) + sub folder (by tag)
  const mainFolder = getMainAssetTypeFolder(assetType);
  
  if (mainTag) {
    const capitalizedTag = mainTag.charAt(0).toUpperCase() + mainTag.slice(1);
    return `${mainFolder}/${capitalizedTag}_${getAssetTypeSuffix(assetType)}`;
  }
  
  // Fallback to subcategory-based naming within main folders
  const subFolder = getSubFolderFromCategory(assetType, subCategory);
  return `${mainFolder}/${subFolder}`;
}

export function getMainAssetTypeFolder(assetType: string): string {
  switch (assetType) {
    case '3d_model':
      return '3D_Models';
    case 'design_asset':
      return 'Design_Assets';
    case 'maya_project':
      return 'Maya_Projects';
    case 'unreal_project':
      return 'Unreal_Projects';
    default:
      return '3D_Models';
  }
}

function getAssetTypeSuffix(assetType: string): string {
  switch (assetType) {
    case '3d_model':
      return 'Models';
    case 'design_asset':
      return 'Assets';
    case 'maya_project':
    case 'unreal_project':
      return 'Projects';
    default:
      return 'Assets';
  }
}

function getSubFolderFromCategory(assetType: string, subCategory?: string): string {
  switch (assetType) {
    case '3d_model':
      if (subCategory === 'machine') return 'Machine_Models';
      if (subCategory === 'vehicle') return 'Vehicle_Models';  
      if (subCategory === 'building') return 'Building_Models';
      if (subCategory === 'character') return 'Character_Models';
      return 'General_Models';
      
    case 'design_asset':
      if (subCategory === 'texture') return 'Texture_Assets';
      if (subCategory === 'ui') return 'UI_Assets';
      if (subCategory === 'icon') return 'Icon_Assets';
      return 'General_Assets';
      
    case 'maya_project':
      return 'Maya_Projects';
      
    case 'unreal_project':
      return 'Unreal_Projects'; 
      
    default:
      return 'General_Assets';
  }
}