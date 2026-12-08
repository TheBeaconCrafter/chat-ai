import { Fragment, useEffect, useRef } from "react";
import { Dialog, Transition } from "@headlessui/react";
import { Trans } from "react-i18next";
import { Close } from "@carbon/icons-react";

// The app's double-click window. A dialog opened by a click sees the second
// click of that double click land on its own overlay, and Headless UI would
// treat it as "outside" and close the dialog before it is visible.
const OPEN_GRACE_MS = 300;

/**
 * BaseModal Component
 *
 * A reusable modal with Headless UI, TailwindCSS, and i18n.
 *
 * Props:
 * - isOpen (boolean): Modal open state
 * - onClose (function): Function to close the modal
 * - titleKey (string): i18n key for the modal title
 * - children (ReactNode): Modal inner content
 * - maxWidth (string): Tailwind class for max width (default: max-w-md)
 */
export default function BaseModal({
  isOpen,
  onClose,
  titleKey,
  titleNode,
  children,
  maxWidth = "max-w-md",
  isForced = false,
  minimal = false,
  titleValues,
  contentClassName = "p-5 pt-0 flex flex-col gap-0",
}) {

  const openedAtRef = useRef(0);
  useEffect(() => {
    if (isOpen) openedAtRef.current = Date.now();
  }, [isOpen]);

  // Only the dialog's own dismissal (overlay, Escape) waits. The close button
  // and the footers' cancel buttons call `onClose` directly.
  const dismiss = () => {
    const openedAt = openedAtRef.current;
    if (!openedAt || Date.now() - openedAt < OPEN_GRACE_MS) return;
    onClose?.();
  };

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog
        as="div"
        className="relative z-[1000]"
        onClose={isForced ? () => {} : dismiss}
      >
        {/* Overlay */}
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-200"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-150"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/40" data-modal-overlay="" />
        </Transition.Child>

        {/* Centered Modal */}
        <div className="fixed z-[999] inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-200"
              enterFrom="opacity-0 scale-95"
              enterTo="opacity-100 scale-100"
              leave="ease-in duration-150"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-95"
            >
              <Dialog.Panel
                className={`w-full ${maxWidth} rounded-2xl border border-base-300 bg-base-100 text-base-content shadow-2xl`}
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-3 p-5 pb-3">
                  <Dialog.Title className="pt-0.5 text-lg font-semibold leading-snug tracking-tight text-base-content">
                    {titleNode ?? (
                      <Trans i18nKey={titleKey} values={titleValues} />
                    )}
                  </Dialog.Title>

                  {/* Close button */}
                  {!minimal && !isForced && (
                  <button
                    onClick={onClose}
                    className="btn btn-ghost btn-sm btn-square -mr-1 text-base-content/60 hover:text-base-content"
                    aria-label="Close dialog"
                  >
                    <Close size={20} aria-hidden="true" />
                  </button>
                  )}
                </div>

                {/* Content */}
                <div className={contentClassName}>{children}</div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
}
