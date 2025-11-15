// ActionDialog component
// Purpose: Lightweight modal dialog to surface placeholder actions until real backend flows are wired.

import React, { useEffect, useMemo, useRef } from "react";

const FOCUSABLE = [
  "a[href]",
  "button:not([disabled])",
  "textarea:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
];

const VARIANT_CLASS = {
  primary:
    "bg-primary text-white hover:opacity-90 focus-visible:ring-primary",
  secondary:
    "bg-slate-100 text-slate-900 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-100 dark:hover:bg-slate-600 focus-visible:ring-slate-400",
  subtle:
    "bg-transparent text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700 focus-visible:ring-slate-500",
};

const SIZE_CLASS = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-3xl",
  xl: "max-w-5xl",
};

export default function ActionDialog({ open, onClose, title, body, actions, size = "md" }) {
  const overlayRef = useRef(null);
  const dialogRef = useRef(null);
  const lastActiveRef = useRef(null);
  const headingId = useMemo(
    () => `action-dialog-title-${Math.random().toString(36).slice(2)}`,
    []
  );
  const bodyId = useMemo(
    () => `action-dialog-body-${Math.random().toString(36).slice(2)}`,
    []
  );

  const safeActions = useMemo(() => {
    if (!Array.isArray(actions)) return [];
    return actions
      .filter(Boolean)
      .map((action, index) => ({
        ...action,
        variant: action?.variant || (index === 0 ? "primary" : "secondary"),
      }));
  }, [actions]);

  useEffect(() => {
    if (!open) return;
    lastActiveRef.current = document.activeElement;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const selectors = FOCUSABLE.join(",");
    const actionCount = safeActions.length;
    void actionCount;

    const focusFirst = () => {
      const nodes = dialog.querySelectorAll(selectors);
      const first = nodes.length ? nodes[0] : dialog;
      if (first && typeof first.focus === "function") {
        first.focus({ preventScroll: true });
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose?.();
        return;
      }

      if (event.key !== "Tab") return;
      const nodes = dialog.querySelectorAll(selectors);
      if (!nodes.length) {
        event.preventDefault();
        dialog.focus({ preventScroll: true });
        return;
      }

      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      const active = document.activeElement;

      if (event.shiftKey) {
        if (active === first || active === dialog) {
          event.preventDefault();
          last.focus({ preventScroll: true });
        }
        return;
      }

      if (active === last) {
        event.preventDefault();
        first.focus({ preventScroll: true });
      }
    };

    const handleFocusIn = (event) => {
      if (!dialog.contains(event.target)) {
        focusFirst();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("focusin", handleFocusIn);
    focusFirst();

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("focusin", handleFocusIn);
      const previous = lastActiveRef.current;
      if (previous && typeof previous.focus === "function") {
        previous.focus({ preventScroll: true });
      }
    };
  }, [open, onClose, safeActions.length]);

  const closeDialog = () => {
    onClose?.();
  };

  const handleOverlayMouseDown = (event) => {
    if (event.target === overlayRef.current) {
      event.preventDefault();
      closeDialog();
    }
  };

  if (!open) return null;

  const bodyContent =
    body === undefined || body === null
      ? "This interaction is a placeholder. Connect it to backend APIs when ready."
      : body;

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 transition-opacity duration-150"
      role="presentation"
      onMouseDown={handleOverlayMouseDown}
    >
      <div
        ref={dialogRef}
        className={`relative w-full rounded-xl bg-card-light dark:bg-card-dark shadow-xl border border-slate-200/70 dark:border-slate-700/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary transform transition-all duration-150 ease-out scale-100 ${SIZE_CLASS[size] || SIZE_CLASS.md}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        aria-describedby={bodyId}
        tabIndex={-1}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="border-b border-slate-200/70 dark:border-slate-700/70 px-5 py-4">
          <h2
            id={headingId}
            className="text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            {title || "Coming Soon"}
          </h2>
        </div>
        <div
          id={bodyId}
          className="px-5 py-4 text-sm text-slate-700 dark:text-slate-300"
        >
          {typeof bodyContent === "string" ? (
            <p>{bodyContent}</p>
          ) : (
            bodyContent
          )}
        </div>
        <div className="flex flex-wrap justify-end gap-2 px-5 py-4">
          {safeActions.map((action, index) => {
            const variant = VARIANT_CLASS[action.variant] || VARIANT_CLASS.secondary;
            const handleClick = (event) => {
              action.onClick?.(event);
            };
            return (
              <button
                key={`${action.label}-${index}`}
                type="button"
                onClick={handleClick}
                className={`inline-flex items-center rounded-md px-4 py-2 text-sm font-medium shadow-sm transition focus:outline-none focus-visible:ring-2 ${variant}`}
              >
                {action.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={closeDialog}
            className="inline-flex items-center rounded-md px-4 py-2 text-sm font-medium shadow-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 bg-slate-100 text-slate-900 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-100 dark:hover:bg-slate-600"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
