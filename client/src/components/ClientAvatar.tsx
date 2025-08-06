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
    // Try the direct Google Drive URL first since proxy might have auth issues
    const imageSrc = logoUrl;
    console.log(`ClientAvatar: Attempting to load logo for ${name}: ${imageSrc}`);
    
    // For header variant, create a different layout
    if (variant === 'header') {
      return (
        <div className={`${sizeClasses[size]} rounded-lg bg-white border-2 border-gray-200 dark:border-gray-600 flex items-center justify-center relative overflow-hidden ${className}`}>
          {/* Logo image with proper fitting */}
          <img
            src={imageSrc}
            alt={`${name} logo`}
            className="w-full h-full object-contain p-2"
            onError={(e) => {
              console.error(`Failed to load logo for ${name}:`, imageSrc);
              
              // Try alternative URL formats if the first one fails
              const img = e.target as HTMLImageElement;
              if (imageSrc.includes('export=download')) {
                const viewUrl = imageSrc.replace('export=download', 'export=view');
                console.log(`Trying alternative URL format: ${viewUrl}`);
                img.src = viewUrl;
              } else if (imageSrc.includes('export=view')) {
                const fileIdMatch = imageSrc.match(/[?&]id=([a-zA-Z0-9_-]+)/);
                if (fileIdMatch) {
                  const thumbnailUrl = `https://drive.google.com/thumbnail?id=${fileIdMatch[1]}&sz=w200-h200`;
                  console.log(`Trying thumbnail URL format: ${thumbnailUrl}`);
                  img.src = thumbnailUrl;
                } else {
                  // Show fallback initials on error
                  img.style.display = 'none';
                  const fallback = img.parentElement?.querySelector('.fallback-initials');
                  if (fallback) {
                    (fallback as HTMLElement).style.display = 'flex';
                  }
                }
              } else {
                // Show fallback initials on error
                img.style.display = 'none';
                const fallback = img.parentElement?.querySelector('.fallback-initials');
                if (fallback) {
                  (fallback as HTMLElement).style.display = 'flex';
                }
              }
            }}
            onLoad={() => {
              console.log(`Successfully loaded logo for ${name}:`, imageSrc);
            }}
          />
          {/* Fallback initials (hidden by default) */}
          <div 
            className="fallback-initials absolute inset-0 flex items-center justify-center font-semibold text-white rounded-lg"
            style={{ backgroundColor, display: 'none' }}
          >
            {initials}
          </div>
        </div>
      );
    }
    
    // Original square variant for sidebar
    return (
      <div 
        className={`${sizeClasses[size]} rounded-lg flex items-center justify-center font-semibold text-white relative ${className}`}
        style={{ backgroundColor }}
      >
        {/* Always show initials first */}
        <span className="z-10">{initials}</span>
        {/* Logo image overlay - will hide initials when loaded - use object-contain for better fitting */}
        <img
          src={imageSrc}
          alt={`${name} logo`}
          className="absolute inset-0 w-full h-full rounded-lg object-contain p-1"
          onError={(e) => {
            console.error(`Failed to load logo for ${name}:`, imageSrc);
            console.error('Logo URL in database:', logoUrl);
            
            // Try alternative URL formats if the first one fails
            const img = e.target as HTMLImageElement;
            if (imageSrc.includes('export=download')) {
              // Try the view format
              const viewUrl = imageSrc.replace('export=download', 'export=view');
              console.log(`Trying alternative URL format: ${viewUrl}`);
              img.src = viewUrl;
            } else if (imageSrc.includes('export=view')) {
              // Try thumbnail format
              const fileIdMatch = imageSrc.match(/[?&]id=([a-zA-Z0-9_-]+)/);
              if (fileIdMatch) {
                const thumbnailUrl = `https://drive.google.com/thumbnail?id=${fileIdMatch[1]}&sz=w200-h200`;
                console.log(`Trying thumbnail URL format: ${thumbnailUrl}`);
                img.src = thumbnailUrl;
              } else {
                // Remove the image on final error, showing initials underneath
                img.remove();
              }
            } else {
              // Remove the image on error, showing initials underneath
              img.remove();
            }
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