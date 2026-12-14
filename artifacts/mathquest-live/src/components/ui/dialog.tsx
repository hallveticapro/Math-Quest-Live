import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;
export const DialogTitle = DialogPrimitive.Title;
export const DialogDescription = DialogPrimitive.Description;

export function DialogHeader({ children }: { children: ReactNode }) {
  return <div className="dialog-heading">{children}</div>;
}

export function DialogContent(props: ComponentProps<typeof DialogPrimitive.Content>) {
  const { children, className = "", ...content } = props;
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="dialog-scrim" />
      <DialogPrimitive.Content {...content} className={`dialog-panel ${className}`}>
        {children}
        <DialogClose className="dialog-close" aria-label="Close">
          <X aria-hidden="true" />
        </DialogClose>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
