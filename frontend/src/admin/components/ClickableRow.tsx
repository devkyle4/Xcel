import type { MouseEvent, ReactNode } from 'react';
import { useNavigate } from 'react-router';

/**
 * A table row that opens `to` when clicked anywhere. The row keeps a real link
 * inside (its name) for keyboard and screen-reader users, so the click handler
 * is only a larger mouse target.
 */
export function ClickableRow({ to, children }: { to: string; children: ReactNode }) {
  const navigate = useNavigate();
  const onClick = (event: MouseEvent<HTMLTableRowElement>) => {
    // Let links, buttons and text selection behave normally.
    if ((event.target as HTMLElement).closest('a, button, input, select')) return;
    if (window.getSelection()?.toString()) return;
    if (event.metaKey || event.ctrlKey) {
      window.open(to, '_blank', 'noopener');
      return;
    }
    void navigate(to);
  };
  return (
    <tr onClick={onClick} className="cursor-pointer hover:bg-blue-50">
      {children}
    </tr>
  );
}
