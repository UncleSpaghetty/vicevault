interface IconProps {
  name: string;
  weight?: 'regular' | 'fill' | 'bold';
  className?: string;
  decorative?: boolean;
  label?: string;
}

export function Icon({
  name,
  weight = 'regular',
  className = '',
  decorative = true,
  label,
}: IconProps) {
  const family = weight === 'regular' ? 'ph' : weight === 'fill' ? 'ph-fill' : 'ph-bold';
  const ligature = weight === 'regular' ? name : `${name}-${weight}`;
  return (
    <i
      className={`${family} ph-${name} ${className}`.trim()}
      aria-hidden={decorative ? 'true' : undefined}
      aria-label={decorative ? undefined : label}
      role={decorative ? undefined : 'img'}
    >
      {ligature}
    </i>
  );
}
