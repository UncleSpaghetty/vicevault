import { Icon } from './Icon';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label?: string;
}

export function SearchBar({ value, onChange, placeholder, label = placeholder }: SearchBarProps) {
  return (
    <label className="search-bar">
      <span className="sr-only">{label}</span>
      <Icon name="magnifying-glass" />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        autoComplete="off"
      />
      {value ? (
        <button type="button" onClick={() => onChange('')} aria-label="Clear search">
          <Icon name="x-circle" weight="fill" />
        </button>
      ) : null}
    </label>
  );
}
