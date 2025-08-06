interface ClientAvatarProps {
  name: string;
  logoUrl?: string | null;
  color?: string | null;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  clientId?: number; // Added to enable proxy endpoint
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
  clientId
}: ClientAvatarProps) {
  // Get initials from name (first letter of each word, max 2 letters)
  const getInitials = (name: string) => {
    if (!name || typeof name !== 'string') {
      return 'CL'; // Default fallback
    }
    return name
      .split(' ')
      .map(word => word && word.charAt(0) ? word.charAt(0).toUpperCase() : '')
      .filter(char => char.length > 0)
      .slice(0, 2)
      .join('') || 'CL';
  };

  if (logoUrl) {
    // If we have a clientId, use our proxy endpoint for better reliability
    const imageSrc = clientId ? `/api/client/${clientId}/logo` : logoUrl;
    console.log(`ClientAvatar for ${name}: clientId=${clientId}, logoUrl=${logoUrl}, imageSrc=${imageSrc}`);
    
    return (
      <img
        src={imageSrc}
        alt={`${name} logo`}
        className={`${sizeClasses[size]} rounded-lg object-cover ${className}`}
        onError={(e) => {
          console.warn(`Failed to load logo for ${name}:`, imageSrc);
          console.warn('Logo URL in database:', logoUrl);
          // Hide the image on error so it falls back to initials
          (e.target as HTMLImageElement).style.display = 'none';
        }}
        onLoad={() => {
          console.log(`Successfully loaded logo for ${name}:`, imageSrc);
        }}
      />
    );
  }

  // Fallback to colored avatar with initials
  const initials = getInitials(name);
  const backgroundColor = color || '#3b82f6';

  return (
    <div
      className={`${sizeClasses[size]} rounded-lg flex items-center justify-center font-semibold text-white ${className}`}
      style={{ backgroundColor }}
    >
      {initials}
    </div>
  );
}