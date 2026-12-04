import './DateField.css'
import { Calendar } from 'primereact/calendar'
import { useTranslation } from 'react-i18next'

interface DateFieldProps {
  value: string
  onChange: (value: string) => void
  ariaLabel: string
  disabled?: boolean
  inputId?: string
}

function parseLocalDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
    ? date
    : null
}

function formatLocalDate(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function DateField({
  value,
  onChange,
  ariaLabel,
  disabled,
  inputId,
}: DateFieldProps) {
  const { i18n } = useTranslation()

  return (
    <Calendar
      aria-label={ariaLabel}
      className="auran-date-field auran-prime-field"
      dateFormat="yy-mm-dd"
      disabled={disabled}
      inputId={inputId}
      locale={i18n.language === 'ar' ? 'ar' : 'en'}
      onChange={(event) =>
        onChange(event.value instanceof Date ? formatLocalDate(event.value) : '')
      }
      panelClassName="auran-prime-panel"
      readOnlyInput
      showButtonBar
      showIcon
      value={parseLocalDate(value)}
    />
  )
}
