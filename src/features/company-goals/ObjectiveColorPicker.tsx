
import { Check } from 'lucide-react';

export const OBJECTIVE_COLORS = [
  { name: 'Blue', value: '#2563EB' },
  { name: 'Teal', value: '#0D9488' },
  { name: 'Purple', value: '#7C3AED' },
  { name: 'Amber', value: '#D97706' },
  { name: 'Rose', value: '#E11D48' },
  { name: 'Green', value: '#16A34A' },
  { name: 'Indigo', value: '#4F46E5' },
  { name: 'Slate', value: '#475569' },
  { name: 'Orange', value: '#EA580C' },
  { name: 'Pink', value: '#DB2777' },
] as const;

interface ObjectiveColorPickerProps {
  value: string;
  onChange: (color: string) => void;
  disabled?: boolean;
}

export function ObjectiveColorPicker({
  value,
  onChange,
  disabled = false,
}: ObjectiveColorPickerProps) {
  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-semibold text-ink">
          Objective colour
        </h3>
        <p className="mt-1 text-xs text-muted">
          Choose a colour to identify this Objective throughout HELM.
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        {OBJECTIVE_COLORS.map((color) => {
          const selected =
            value.toLowerCase() === color.value.toLowerCase();

          return (
            <button
              key={color.value}
              type="button"
              disabled={disabled}
              onClick={() => onChange(color.value)}
              aria-label={`Select ${color.name}`}
              aria-pressed={selected}
              title={color.name}
              className={`group flex flex-col items-center gap-1.5 rounded-lg p-1 transition ${
                selected
                  ? 'ring-2 ring-offset-2 ring-ink'
                  : 'hover:bg-black/5'
              } ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}
            >
              <span
                className="flex h-8 w-8 items-center justify-center rounded-full"
                style={{ backgroundColor: color.value }}
              >
                {selected && (
                  <Check className="h-4 w-4 text-white" />
                )}
              </span>

              <span className="text-[10px] text-muted">
                {color.name}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
