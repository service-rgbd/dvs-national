import { ChevronDown, Filter } from 'lucide-react';

type Option = { value: string; label: string };
export function MobileModuleSelect({ label, value, options, onChange }: {
  label: string; value: string; options: Option[]; onChange: (value: string) => void;
}) {
  return <label className="pnigvs-mobile-select">
    <Filter size={18} aria-hidden="true" />
    <span>{label}</span>
    <select aria-label={label} value={value} onChange={event => onChange(event.currentTarget.value)}>
      {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
    <ChevronDown size={16} aria-hidden="true" />
  </label>;
}
