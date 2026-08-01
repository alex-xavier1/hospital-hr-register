import { F_MONO, INK, LINE, PAPER_RAISED } from "@/lib/constants";

interface SelectProps {
  value: string;
  onChange: (value: string) => void;
  options: string[];
  placeholder?: string;
}

export function Select({ value, onChange, options, placeholder }: SelectProps) {
  return (
    <select
      value={value || ""}
      onChange={(e) => onChange(e.target.value)}
      style={{
        fontFamily: F_MONO,
        fontSize: 12.5,
        color: INK,
        border: `1px solid ${LINE}`,
        background: "rgba(255,255,255,0.85)",
        borderRadius: 12,
        minHeight: 40,
      }}
      className="px-3 py-2"
    >
      {placeholder && <option value="">{placeholder}</option>}
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  );
}
