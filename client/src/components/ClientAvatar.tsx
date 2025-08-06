interface ClientAvatarProps {
  name: string;
  logoUrl?: string | null;
  color?: string | null;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  clientId?: number; // Added to enable proxy endpoint
  variant?: 'square' | 'header'; // New variant prop
}

const sizeClasses = {
  sm: 'w-6 h-6 text-xs',
  md: 'w-8 h-8 text-sm',
  lg: 'w-12 h-12 text-base',
  xl: 'w-16 h-16 text-lg'
};

export function ClientAvatar({ 
  name, 
  logoUrl, 
  color = '#3b82f6', 
  size = 'md', 
  className = '',
  clientId,
  variant = 'square'
}: ClientAvatarProps) {
  console.log(`ClientAvatar rendering for: name="${name}", logoUrl="${logoUrl}", clientId=${clientId}, color="${color}"`);
  console.log(`Full logoUrl details:`, { logoUrl, type: typeof logoUrl, length: logoUrl?.length });
  
  // Get initials from name (first letter of each word, max 2 letters)
  const getInitials = (name: string) => {
    if (!name || typeof name !== 'string') {
      console.log('ClientAvatar: Invalid name, using fallback "CL"');
      return 'CL'; // Default fallback
    }
    const initials = name
      .split(' ')
      .map(word => word && word.charAt(0) ? word.charAt(0).toUpperCase() : '')
      .filter(char => char.length > 0)
      .slice(0, 2)
      .join('') || 'CL';
    console.log(`ClientAvatar: Generated initials "${initials}" from name "${name}"`);
    return initials;
  };

  // Always render the fallback initials as the base
  const initials = getInitials(name);
  const backgroundColor = color || '#3b82f6';
  
  console.log(`ClientAvatar: Will render initials "${initials}" with color ${backgroundColor}`);

  if (logoUrl && logoUrl.trim()) {
    // Convert Google Drive download URLs to thumbnail format for better browser compatibility
    let imageSrc = logoUrl;
    if (logoUrl.includes('drive.google.com') && logoUrl.includes('id=')) {
      const fileIdMatch = logoUrl.match(/[?&]id=([a-zA-Z0-9_-]+)/);
      if (fileIdMatch) {
        imageSrc = `https://drive.google.com/thumbnail?id=${fileIdMatch[1]}&sz=w200-h200`;
        console.log(`ClientAvatar: Converted to thumbnail URL for ${name}: ${imageSrc}`);
      }
    }
    console.log(`ClientAvatar: Attempting to load logo for ${name}: ${imageSrc}`);
    
    return (
      <div 
        className={`${sizeClasses[size]} rounded-lg flex items-center justify-center font-semibold text-white relative ${className}`}
        style={{ backgroundColor }}
      >
        {/* Always show initials first */}
        <span className="z-10">{initials}</span>
        {/* Logo image overlay - will hide initials when loaded */}
        <img
          src={imageSrc}
          alt={`${name} logo`}
          className={`absolute inset-0 w-full h-full rounded-lg ${variant === 'header' ? 'object-contain p-1' : 'object-contain p-1'}`}
          onError={(e) => {
            console.error(`❌ Failed to load logo for ${name}:`, imageSrc);
            console.error(`❌ Original logoUrl from database:`, logoUrl);
            console.error(`❌ Image error event:`, e);
            // Don't remove the image, just log the error so we can see what's wrong
            // (e.target as HTMLImageElement).remove();
          }}
          onLoad={() => {
            console.log(`Successfully loaded logo for ${name}:`, imageSrc);
          }}
        />
      </div>
    );
  }

  // Fallback to colored avatar with initials (when no logoUrl)
  console.log(`ClientAvatar: No logo URL, rendering fallback initials for ${name}`);
  
  return (
    <div
      className={`${sizeClasses[size]} rounded-lg flex items-center justify-center font-semibold text-white ${className}`}
      style={{ backgroundColor }}
    >
      {initials}
    </div>
  );
}