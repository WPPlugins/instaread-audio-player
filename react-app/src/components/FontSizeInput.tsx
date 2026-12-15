import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { FONT_SIZE_MAX, FONT_SIZE_MIN } from "@/utils/fontSizes";

interface FontSizeInputProps {
  id: string;
  label: string;
  /** Size shown in the field: the saved value, or the design default when unset. */
  value: number;
  onChange: (size: number) => void;
  disabled?: boolean;
}

/**
 * Number field (px) with the browser's ▲▼ stepper. Every valid value is
 * pushed up immediately so the preview resizes while the customer types or
 * clicks the arrows. Out-of-range values are clamped on blur; an emptied
 * field snaps back to the current size.
 */
export default function FontSizeInput({ id, label, value, onChange, disabled }: FontSizeInputProps) {
  const [text, setText] = useState(String(value));

  useEffect(() => {
    setText(String(value));
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setText(e.target.value);
    const n = parseInt(e.target.value, 10);
    if (Number.isInteger(n) && n >= FONT_SIZE_MIN && n <= FONT_SIZE_MAX) {
      onChange(n);
    }
  };

  const handleBlur = () => {
    const n = parseInt(text, 10);
    if (!Number.isInteger(n)) {
      setText(String(value));
      return;
    }
    const clamped = Math.min(FONT_SIZE_MAX, Math.max(FONT_SIZE_MIN, n));
    setText(String(clamped));
    if (clamped !== value) onChange(clamped);
  };

  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="text-xs text-gray-600 w-14">
        {label}
      </label>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={FONT_SIZE_MIN}
        max={FONT_SIZE_MAX}
        step={1}
        value={text}
        onChange={handleChange}
        onBlur={handleBlur}
        className="w-20"
        disabled={disabled}
      />
      <span className="text-xs text-gray-500">px</span>
    </div>
  );
}
