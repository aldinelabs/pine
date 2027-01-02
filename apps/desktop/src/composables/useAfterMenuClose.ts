/**
 * For a menu item that moves the focus somewhere else: it runs once the menu
 * is gone, and the menu then leaves the focus instead of taking it back.
 */
export function useAfterMenuClose() {
  let pending: (() => void) | undefined;
  const afterClose = (action: () => void): void => {
    pending = action;
  };
  const onCloseAutoFocus = (event: Event): void => {
    const action = pending;
    if (!action) return;
    pending = undefined;
    event.preventDefault();
    action();
  };
  return { afterClose, onCloseAutoFocus };
}
