import fs from 'fs/promises';
import path from 'path';

export class SVGThumbnailGenerator {
  /**
   * Generate a simple SVG thumbnail for FBX models
   */
  static async generateSVGThumbnail(modelId: number, filename: string): Promise<string> {
    try {
      // Create gradient colors based on model ID
      const gradients = [
        ['#ddd6fe', '#c7d2fe'], // purple to blue
        ['#dcfce7', '#bbf7d0'], // green
        ['#fef3c7', '#fed7aa'], // yellow to orange
        ['#fce7f3', '#fbcfe8'], // pink
        ['#e0f2fe', '#bae6fd'], // light blue
      ];
      
      const gradientIndex = modelId % gradients.length;
      const [color1, color2] = gradients[gradientIndex];
      
      // Get display name (truncated if too long)
      const displayName = filename.length > 15 ? filename.substring(0, 12) + '...' : filename;
      
      // Create SVG content
      const svgContent = `
<svg width="400" height="300" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:${color1};stop-opacity:1" />
      <stop offset="100%" style="stop-color:${color2};stop-opacity:1" />
    </linearGradient>
  </defs>
  
  <!-- Background -->
  <rect width="400" height="300" fill="url(#bg-gradient)" />
  
  <!-- 3D Box Icon -->
  <g transform="translate(200, 120)">
    <!-- Back face -->
    <polygon points="-30,-20 30,-20 40,-30 -20,-30" fill="#6b7280" opacity="0.8"/>
    <polygon points="30,-20 30,20 40,10 40,-30" fill="#4b5563" opacity="0.9"/>
    
    <!-- Front face -->
    <polygon points="-30,-20 30,-20 30,20 -30,20" fill="#9ca3af" stroke="#374151" stroke-width="2"/>
    
    <!-- Top face -->
    <polygon points="-30,-20 -20,-30 40,-30 30,-20" fill="#d1d5db" opacity="0.7"/>
  </g>
  
  <!-- File type -->
  <text x="200" y="180" text-anchor="middle" font-family="Arial, sans-serif" font-size="24" font-weight="bold" fill="#374151">FBX</text>
  
  <!-- Filename -->
  <text x="200" y="220" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" fill="#6b7280">${displayName}</text>
  
  <!-- Model ID -->
  <text x="200" y="280" text-anchor="middle" font-family="Arial, sans-serif" font-size="12" fill="#9ca3af">ID: ${modelId}</text>
</svg>`.trim();

      // Ensure thumbnails directory exists
      const thumbnailsDir = path.join(process.cwd(), 'public', 'thumbnails');
      await fs.mkdir(thumbnailsDir, { recursive: true });
      
      // Write SVG file
      const thumbnailPath = path.join(thumbnailsDir, `${modelId}.svg`);
      await fs.writeFile(thumbnailPath, svgContent, 'utf8');
      
      return `/thumbnails/${modelId}.svg`;
    } catch (error) {
      console.error('Failed to generate SVG thumbnail:', error);
      throw error;
    }
  }
}