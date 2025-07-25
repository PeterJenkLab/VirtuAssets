import { createCanvas, loadImage } from 'canvas';

export async function generateDesignAssetThumbnail(
  buffer: Buffer,
  filename: string,
  mimeType: string
): Promise<Buffer> {
  const canvas = createCanvas(400, 300);
  const ctx = canvas.getContext('2d');

  // Create gradient background
  const gradient = ctx.createLinearGradient(0, 0, 400, 300);
  gradient.addColorStop(0, '#f0f9ff');
  gradient.addColorStop(1, '#e0e7ff');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 400, 300);

  try {
    // For images, try to load and display them
    if (['png', 'jpg', 'jpeg', 'gif', 'bmp'].some(ext => 
      filename.toLowerCase().endsWith(ext))) {
      
      const image = await loadImage(buffer);
      
      // Calculate scaling to fit within thumbnail while maintaining aspect ratio
      const maxWidth = 320;
      const maxHeight = 220;
      let { width, height } = image;
      
      if (width > maxWidth || height > maxHeight) {
        const scale = Math.min(maxWidth / width, maxHeight / height);
        width *= scale;
        height *= scale;
      }
      
      const x = (400 - width) / 2;
      const y = (300 - height) / 2 - 20;
      
      // Draw image
      ctx.drawImage(image, x, y, width, height);
      
      // Add file type badge
      const extension = filename.split('.').pop()?.toUpperCase() || 'IMG';
      ctx.fillStyle = '#3b82f6';
      ctx.fillRect(320, 20, 60, 24);
      ctx.fillStyle = 'white';
      ctx.font = 'bold 12px Arial';
      ctx.fillText(extension, 325, 37);
      
    } else {
      // For non-image files (PSD, AI, etc), create a file icon
      drawFileIcon(ctx, filename);
    }
  } catch (error) {
    // If image loading fails, draw a generic file icon
    drawFileIcon(ctx, filename);
  }

  // Add filename at bottom
  ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
  ctx.fillRect(0, 260, 400, 40);
  ctx.fillStyle = 'white';
  ctx.font = 'bold 14px Arial';
  const truncatedName = filename.length > 35 ? filename.substring(0, 32) + '...' : filename;
  ctx.fillText(truncatedName, 10, 285);

  return canvas.toBuffer('image/png');
}

function drawFileIcon(ctx: any, filename: string) {
  const extension = filename.split('.').pop()?.toLowerCase() || 'file';
  
  // Draw file icon background
  ctx.fillStyle = getColorForExtension(extension);
  ctx.fillRect(150, 80, 100, 120);
  
  // Draw file icon "fold"
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.beginPath();
  ctx.moveTo(230, 80);
  ctx.lineTo(230, 100);
  ctx.lineTo(250, 100);
  ctx.closePath();
  ctx.fill();
  
  // Draw extension text
  ctx.fillStyle = 'white';
  ctx.font = 'bold 18px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(extension.toUpperCase(), 200, 155);
  
  // Reset text alignment
  ctx.textAlign = 'left';
}

function getColorForExtension(extension: string): string {
  const colors: { [key: string]: string } = {
    'psd': '#31a8ff',
    'ai': '#ff9a00',
    'svg': '#ff6b6b',
    'png': '#4ecdc4',
    'jpg': '#45b7d1',
    'jpeg': '#45b7d1',
    'tiff': '#96ceb4',
    'bmp': '#feca57',
    'gif': '#ff9ff3'
  };
  
  return colors[extension] || '#74b9ff';
}