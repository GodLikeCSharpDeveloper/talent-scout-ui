import { useState } from 'react';
import * as Primitive from '@radix-ui/react-select';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface SelectProps {
  options: readonly SelectOption[];
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  name?: string;
  disabled?: boolean;
  required?: boolean;
  id?: string;
  'aria-label'?: string;
  className?: string;
}

export function Select({ options, value, onValueChange, placeholder, name, disabled, required, id, className = '', 'aria-label': label }: SelectProps) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  return (
    <Primitive.Root value={value} onValueChange={onValueChange} name={name} disabled={disabled} required={required}>
      <Primitive.Trigger ref={setAnchor} id={id} aria-label={label} className={`select-trigger ${className}`}>
        <span className="select-value"><Primitive.Value placeholder={placeholder} /></span>
        <Primitive.Icon asChild><ChevronDown size={16} aria-hidden="true" /></Primitive.Icon>
      </Primitive.Trigger>
      <Primitive.Portal container={anchor?.closest('dialog') ?? undefined}>
        <Primitive.Content className="select-content" position="popper" sideOffset={6} collisionPadding={12}>
          <Primitive.ScrollUpButton className="select-scroll"><ChevronUp size={15} /></Primitive.ScrollUpButton>
          <Primitive.Viewport className="select-viewport">
            {options.map(option => (
              <Primitive.Item key={option.value} value={option.value} disabled={option.disabled} className="select-option">
                <Primitive.ItemText>{option.label}</Primitive.ItemText>
                <Primitive.ItemIndicator className="select-check"><Check size={15} aria-hidden="true" /></Primitive.ItemIndicator>
              </Primitive.Item>
            ))}
          </Primitive.Viewport>
          <Primitive.ScrollDownButton className="select-scroll"><ChevronDown size={15} /></Primitive.ScrollDownButton>
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}
