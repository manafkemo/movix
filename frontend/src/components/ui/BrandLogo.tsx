interface BrandLogoProps {
  compact?: boolean;
  inverted?: boolean;
}

export function BrandLogo({ compact = false, inverted = false }: BrandLogoProps) {
  if (compact) {
    return (
      <img
        src="/favicon.ico"
        alt="MOVIX"
        className="h-9 w-9 shrink-0 rounded-xl object-contain"
      />
    );
  }

  return (
    <div className="flex items-center gap-2.5 select-none">
      <img
        src={inverted ? '/images/movix-logo-dark.png' : '/images/movix-logo-light.png'}
        alt="MOVIX"
        className="h-7 w-auto object-contain"
      />
      <span
        className={`hidden text-[11px] font-semibold sm:inline ${
          inverted ? 'text-movix-100' : 'text-slate-500'
        }`}
      >
        الإدارة
      </span>
    </div>
  );
}
