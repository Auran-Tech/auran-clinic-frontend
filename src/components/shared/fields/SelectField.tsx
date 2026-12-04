import { Children, isValidElement, useId, type ReactNode } from 'react'
import { Dropdown } from 'primereact/dropdown'

interface SelectFieldProps {
  children: ReactNode
  value: string
  onChange: (event: { target: { value: string } }) => void
  disabled?: boolean
  id?: string
  name?: string
  className?: string
  'aria-label'?: string
}

function optionText(children: ReactNode): string {
  return Children.toArray(children)
    .map((child) => (typeof child === 'string' || typeof child === 'number' ? child : ''))
    .join('')
}

export function SelectField({
  children,
  value,
  onChange,
  disabled,
  id,
  name,
  className = '',
  'aria-label': ariaLabel,
}: SelectFieldProps) {
  const generatedId = useId()
  const options = Children.toArray(children)
    .filter(isValidElement)
    .filter((child) => child.type === 'option')
    .map((child) => {
      const props = child.props as { value?: string; children?: ReactNode }
      return { label: optionText(props.children), value: props.value ?? '' }
    })

  return (
    <Dropdown
      inputId={id ?? generatedId}
      name={name}
      aria-label={ariaLabel}
      className={`auran-prime-field ${className}`.trim()}
      value={value}
      options={options}
      optionLabel="label"
      optionValue="value"
      filter={options.length > 6}
      disabled={disabled}
      panelClassName="auran-prime-panel"
      onChange={(event) => onChange({ target: { value: String(event.value ?? '') } })}
    />
  )
}
