import { useState, type ReactNode } from 'react';
import { Layers } from 'lucide-react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  loading?: 'eager' | 'lazy';
  fallbackTitle?: string;
  fallbackIcon?: ReactNode;
}

export function SafeImage({
  src,
  alt,
  className = '',
  loading = 'lazy',
  fallbackTitle = 'EW Digital Labs',
  fallbackIcon,
}: SafeImageProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#171A27] via-[#1F2333] to-[#0C0E17] text-[#A5AAB9] ${className}`}
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/10 bg-[#0C0E17]/60 text-[#9164FF]">
          {fallbackIcon ?? <Layers className="h-5 w-5" aria-hidden="true" />}
        </span>
        <span className="text-xs font-medium tracking-wide text-[#A5AAB9]">
          {fallbackTitle}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
