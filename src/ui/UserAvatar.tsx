import { useState } from 'react';

type UserAvatarProps = {
  name?: string | null;
  email?: string | null;
  avatarUrl?: string | null;
  size?: number;
  className?: string;
  alt?: string;
};

function computeInitials(name?: string | null, email?: string | null): string {
  const source = (name?.trim() || email?.split('@')[0] || 'MF').replace(/[^a-zA-Z0-9\s]/g, ' ');
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toLocaleUpperCase();
  }
  return (parts[0]?.slice(0, 2) || 'MF').toLocaleUpperCase();
}

export function UserAvatar({
  name,
  email,
  avatarUrl,
  size = 36,
  className = '',
  alt,
}: UserAvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);

  const showImage = Boolean(avatarUrl && failedUrl !== avatarUrl);
  const isLoaded = Boolean(avatarUrl && loadedUrl === avatarUrl);
  const initials = computeInitials(name, email);
  const fontSize = Math.max(10, Math.round(size * 0.36));

  return (
    <span
      className={`ui-user-avatar${className ? ` ${className}` : ''}`}
      style={{ width: size, height: size, fontSize }}
      aria-hidden={!alt}
    >
      <span className="ui-user-avatar-fallback" aria-hidden="true">
        {initials}
      </span>
      {showImage && avatarUrl && (
        <img
          src={avatarUrl}
          alt={alt ?? ''}
          className={`ui-user-avatar-img${isLoaded ? ' is-loaded' : ''}`}
          onLoad={() => setLoadedUrl(avatarUrl)}
          onError={() => setFailedUrl(avatarUrl)}
        />
      )}
    </span>
  );
}
