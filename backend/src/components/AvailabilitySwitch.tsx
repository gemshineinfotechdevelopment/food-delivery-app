"use client";

interface AvailabilitySwitchProps {
  checked: boolean;
  onChange: (nextValue: boolean) => void;
  disabled?: boolean;
  label: string;
}

export function AvailabilitySwitch({
  checked,
  onChange,
  disabled = false,
  label,
}: AvailabilitySwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`avail-switch ${checked ? "avail-switch-on" : "avail-switch-off"}`}
    >
      <span className="avail-switch-track">
        <span className="avail-switch-thumb" />
      </span>
      <span className="avail-switch-text">{checked ? "ON" : "OFF"}</span>
    </button>
  );
}
