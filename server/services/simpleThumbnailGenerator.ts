import { createCanvas } from 'canvas';
import fs from 'fs/promises';
import path from 'path';

export class SimpleThumbnailGenerator {
  /**
   * Generate a simple gradient thumbnail for FBX models
   */
  static async generateFallbackThumbnail(modelId: number, filename: string, outputPath: string): Promise<string> {
    try {
      const canvas = createCanvas(400, 300);
      const ctx = canvas.getContext('2d');

      // Create gradient background based on model ID
      const gradients = [
        ['#ddd6fe', '#c7d2fe'], // purple to blue
        ['#dcfce7', '#bbf7d0'], // green
        ['#fef3c7', '#fed7aa'], // yellow to orange
        ['#fce7f3', '#fbcfe8'], // pink
        ['#e0f2fe', '#bae6fd'], // light blue
      ];
      
      const gradientIndex = modelId % gradients.length;
      const [color1, color2] = gradients[gradientIndex];
      
      const gradient = ctx.createLinearGradient(0, 0, 400, 300);
      gradient.addColorStop(0, color1);
      gradient.addColorStop(1, color2);
      
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 400, 300);

      // Add 3D box icon
      ctx.fillStyle = '#6b7280';
      ctx.font = 'bold 48px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('📦', 200, 120);

      // Add file type
      ctx.fillStyle = '#374151';
      ctx.font = 'bold 24px Arial';
      ctx.fillText('FBX', 200, 160);

      // Add filename (truncated if too long)
      const displayName = filename.length > 20 ? filename.substring(0, 17) + '...' : filename;
      ctx.fillStyle = '#6b7280';
      ctx.font = '16px Arial';
      ctx.fillText(displayName, 200, 190);

      // Add "3D Model" label
      ctx.fillStyle = '#9ca3af';
      ctx.font = '14px Arial';
      ctx.fillText('3D Model', 200, 220);

      // Save the thumbnail
      const buffer = canvas.toBuffer('image/png');
      await fs.writeFile(outputPath, buffer);

      console.log(`Generated fallback thumbnail: ${outputPath}`);
      return outputPath;

    } catch (error) {
      console.error('Failed to generate fallback thumbnail:', error);
      throw error;
    }
  }
}