import { useEffect, useRef } from 'react';

export function useDialogFocus(open: boolean) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open || !ref.current) return;
    const previous = document.activeElement as HTMLElement | null;
    const dialog = ref.current;
    const buttons = () => [
      ...dialog.querySelectorAll<HTMLElement>(
        'button:not(:disabled), a[href], [tabindex="0"]'
      ),
    ];
    buttons()[0]?.focus();
    const trap = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const dialogs = document.querySelectorAll(
        '[role="dialog"][aria-modal="true"]'
      );
      if (dialogs[dialogs.length - 1] !== dialog) return;
      const elements = buttons();
      const first = elements[0];
      const last = elements.at(-1);
      if (
        !dialog.contains(document.activeElement) ||
        (event.shiftKey && document.activeElement === first) ||
        (!event.shiftKey && document.activeElement === last)
      ) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
      event.stopImmediatePropagation();
    };
    window.addEventListener('keydown', trap, true);
    return () => {
      window.removeEventListener('keydown', trap, true);
      if (previous?.isConnected) previous.focus();
    };
  }, [open]);
  return ref;
}
