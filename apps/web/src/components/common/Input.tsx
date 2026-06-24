import React, { useId } from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
  ariaDescribedBy?: string;
}

export const Input: React.FC<InputProps> = ({
  id,
  label,
  error,
  hint,
  ariaDescribedBy,
  className = '',
  ...props
}) => {
  const fallbackId = useId();
  const inputId = id || fallbackId;
  const errorId = useId();
  const hintId = useId();

  const descriptionIds: string[] = [];
  if (error) descriptionIds.push(errorId);
  if (hint) descriptionIds.push(hintId);
  if (ariaDescribedBy) descriptionIds.push(ariaDescribedBy);
  
  const describedBy = descriptionIds.length > 0 ? descriptionIds.join(' ') : undefined;

  return (
    <div className="flex flex-col gap-1.5 w-full">
      <label
        htmlFor={inputId}
        className="text-sm font-semibold text-text-primary block"
      >
        {label}
      </label>
      <input
        id={inputId}
        className={`min-h-[48px] w-full px-4 rounded-lg bg-bg-secondary border border-neutral-800 text-white placeholder:text-neutral-500 transition-all focus:outline-none ${
          error ? 'border-[#FF4444]' : 'focus:border-accent-primary'
        } ${className}`}
        aria-describedby={describedBy}
        aria-invalid={error ? 'true' : 'false'}
        {...props}
      />
      {hint && !error && (
        <span id={hintId} className="text-xs text-text-secondary">
          {hint}
        </span>
      )}
      {error && (
        <span
          id={errorId}
          className="text-xs text-[#FF4444] font-semibold"
          role="alert"
        >
          {error}
        </span>
      )}
    </div>
  );
};

export default Input;
