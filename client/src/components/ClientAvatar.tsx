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
  // Get initials from name (first letter of each word, max 2 letters)
  const getInitials = (name: string) => {
    if (!name || typeof name !== 'string') {
      return 'CL'; // Default fallback
    }
    const initials = name
      .split(' ')
      .map(word => word && word.charAt(0) ? word.charAt(0).toUpperCase() : '')
      .filter(char => char.length > 0)
      .slice(0, 2)
      .join('') || 'CL';
    return initials;
  };

  const initials = getInitials(name);
  const backgroundColor = color || '#3b82f6';

  if (logoUrl && logoUrl.trim()) {
    // Convert Google Drive download URLs to thumbnail format for better browser compatibility
    let imageSrc = logoUrl;
    if (logoUrl.includes('drive.google.com') && logoUrl.includes('id=')) {
      const fileIdMatch = logoUrl.match(/[?&]id=([a-zA-Z0-9_-]+)/);
      if (fileIdMatch) {
        imageSrc = `https://drive.google.com/thumbnail?id=${fileIdMatch[1]}&sz=w200-h200`;
      }
    }
    
    return (
      <div 
        className={`${sizeClasses[size]} rounded-lg flex items-center justify-center relative bg-white ${className}`}
      >
        {/* Logo image - no colored background when logo exists */}
        <img
          src={imageSrc}
          alt={`${name} logo`}
          className={`w-full h-full rounded-lg ${variant === 'header' ? 'object-contain p-1' : 'object-contain p-1'}`}
          onError={(e) => {
            // Replace with fallback colored avatar when image fails
            const target = e.target as HTMLImageElement;
            const container = target.parentElement;
            if (container) {
              container.style.backgroundColor = backgroundColor;
              container.classList.add('text-white', 'font-semibold');
              container.innerHTML = `<span>${initials}</span>`;
            }
          }}
        />
      </div>
    );
  }

  // Fallback to colored avatar with initials (when no logoUrl)
  return (
    <div
      className={`${sizeClasses[size]} rounded-lg flex items-center justify-center font-semibold text-white ${className}`}
      style={{ backgroundColor }}
    >
      {initials}
    </div>
  );
}