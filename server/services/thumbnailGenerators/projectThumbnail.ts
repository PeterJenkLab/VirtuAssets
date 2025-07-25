import { createCanvas } from 'canvas';

export async function generateProjectThumbnail(
  filename: string,
  assetType: 'maya_project' | 'unreal_project'
): Promise<Buffer> {
  const canvas = createCanvas(400, 300);
  const ctx = canvas.getContext('2d');

  // Create gradient background based on project type
  const gradient = ctx.createLinearGradient(0, 0, 400, 300);
  if (assetType === 'maya_project') {
    gradient.addColorStop(0, '#0f172a'); // Dark blue
    gradient.addColorStop(1, '#1e40af'); // Blue
  } else {
    gradient.addColorStop(0, '#1a1a1a'); // Dark gray
    gradient.addColorStop(1, '#374151'); // Gray
  }
  
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 400, 300);

  // Draw project icon
  drawProjectIcon(ctx, assetType);
  
  // Add project type badge
  const label = assetType === 'maya_project' ? 'MAYA' : 'UNREAL';
  const badgeColor = assetType === 'maya_project' ? '#00d4aa' : '#ff6b35';
  
  ctx.fillStyle = badgeColor;
  ctx.fillRect(300, 20, 80, 30);
  ctx.fillStyle = 'white';
  ctx.font = 'bold 14px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(label, 340, 40);
  
  // Add filename at bottom
  ctx.fillStyle = 'rgba(0, 0, 0, 0.9)';
  ctx.fillRect(0, 260, 400, 40);
  ctx.fillStyle = 'white';
  ctx.font = 'bold 14px Arial';
  ctx.textAlign = 'left';
  const truncatedName = filename.length > 35 ? filename.substring(0, 32) + '...' : filename;
  ctx.fillText(truncatedName, 10, 285);
  
  // Add ZIP indicator
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(10, 20, 40, 24);
  ctx.fillStyle = 'black';
  ctx.font = 'bold 12px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('ZIP', 30, 37);

  return canvas.toBuffer('image/png');
}

function drawProjectIcon(ctx: any, assetType: 'maya_project' | 'unreal_project') {
  if (assetType === 'maya_project') {
    drawMayaIcon(ctx);
  } else {
    drawUnrealIcon(ctx);
  }
}

function drawMayaIcon(ctx: any) {
  // Draw Maya-style 3D cube icon
  ctx.fillStyle = '#00d4aa';
  
  // Front face
  ctx.fillRect(160, 120, 80, 80);
  
  // Top face (isometric)
  ctx.fillStyle = '#00b894';
  ctx.beginPath();
  ctx.moveTo(160, 120);
  ctx.lineTo(180, 100);
  ctx.lineTo(260, 100);
  ctx.lineTo(240, 120);
  ctx.closePath();
  ctx.fill();
  
  // Right face (isometric)
  ctx.fillStyle = '#00a085';
  ctx.beginPath();
  ctx.moveTo(240, 120);
  ctx.lineTo(260, 100);
  ctx.lineTo(260, 180);
  ctx.lineTo(240, 200);
  ctx.closePath();
  ctx.fill();
  
  // Add Maya "M" symbol
  ctx.fillStyle = 'white';
  ctx.font = 'bold 32px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('M', 200, 170);
}

function drawUnrealIcon(ctx: any) {
  // Draw Unreal Engine style icon
  ctx.fillStyle = '#ff6b35';
  
  // Main circle
  ctx.beginPath();
  ctx.arc(200, 150, 50, 0, 2 * Math.PI);
  ctx.fill();
  
  // Inner design
  ctx.fillStyle = 'white';
  ctx.font = 'bold 24px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('UE', 200, 160);
  
  // Add geometric elements around
  ctx.fillStyle = '#ff6b35';
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const x = 200 + Math.cos(angle) * 70;
    const y = 150 + Math.sin(angle) * 70;
    
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, 2 * Math.PI);
    ctx.fill();
  }
}