import './FilterDialog.css'
import type { ComponentProps } from 'react'
import { Dialog } from 'primereact/dialog'

type FilterDialogProps = ComponentProps<typeof Dialog>

export function FilterDialog({ children, className = '', ...props }: FilterDialogProps) {
  return (
    <Dialog
      {...props}
      modal
      draggable={false}
      resizable={false}
      className={`auran-shared-filter-dialog ${className}`.trim()}
    >
      <div className="auran-shared-filter-content">{children}</div>
    </Dialog>
  )
}
