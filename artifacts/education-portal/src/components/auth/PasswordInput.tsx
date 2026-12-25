import { useState, type ComponentProps } from 'react';
import { Eye, EyeOff } from 'lucide-react';

import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

import './password-input.css';

type PasswordInputProps = Omit<ComponentProps<'input'>, 'type'> & {
  variant?: 'login' | 'form';
};

export function PasswordInput({
  variant = 'form',
  className,
  disabled,
  id,
  ...props
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const revealLabel = visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe';

  return (
    <div className={cn('password-input', `password-input--${variant}`)}>
      {variant === 'login' ? (
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          className={className}
          disabled={disabled}
          {...props}
        />
      ) : (
        <Input
          id={id}
          type={visible ? 'text' : 'password'}
          className={className}
          disabled={disabled}
          {...props}
        />
      )}
      <button
        type="button"
        className="password-input-toggle"
        onClick={() => setVisible((current) => !current)}
        aria-label={revealLabel}
        aria-pressed={visible}
        aria-controls={id}
        title={revealLabel}
        disabled={disabled}
      >
        {visible ? <EyeOff size={18} strokeWidth={2} aria-hidden="true" /> : <Eye size={18} strokeWidth={2} aria-hidden="true" />}
      </button>
    </div>
  );
}
