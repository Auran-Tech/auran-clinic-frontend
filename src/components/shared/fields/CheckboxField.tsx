import { useId } from 'react'
import { Checkbox } from 'primereact/checkbox'

interface CheckboxFieldProps {
  checked: boolean
  onChange: (event: { target: { checked: boolean } }) => void
  disabled?: boolean
  id?: string
  name?: string
  className?: string
  'aria-label'?: string
}

export function CheckboxField({
  checked,
  onChange,
  disabled,
  id,
  name,
  className,
  'aria-label': ariaLabel,
}: CheckboxFieldProps) {
  const generatedId = useId()
  return (
    <Checkbox
      inputId={id ?? generatedId}
      name={name}
      className={className}
      aria-label={ariaLabel}
      checked={checked}
      disabled={disabled}
      onChange={(event) => onChange({ target: { checked: Boolean(event.checked) } })}
    />
  )
}
