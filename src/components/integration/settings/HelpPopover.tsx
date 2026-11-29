/**
 * @file HelpPopover.tsx
 * @component HelpPopover
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 *
 * @description
 * A circled "?" button that discloses a small popover on click or from the keyboard. It is a
 * non-modal disclosure: the button carries `aria-expanded` and `aria-controls`, and the popover is
 * a labelled group. Escape (while focus is in the button or the popover) closes it and returns
 * focus to the button; tabbing out of both, or a click outside, closes it without moving focus.
 */
import React, { useEffect, useRef, useState } from 'react';
import { helpButtonLabel } from './texts';

export type HelpPopoverProps = {
  /** Unique id; the popover gets `<id>-pop`. */
  id: string;
  /** The field label, used in the accessible names. */
  label: string;
  /** Paragraphs of the popover, in order. Nothing is rendered when the list is empty. */
  paragraphs: string[];
};

const HelpPopover: React.FC<HelpPopoverProps> = ({ id, label, paragraphs }) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popId = `${id}-pop`;

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      const wrap = wrapRef.current;
      if (!wrap) return;
      // composedPath: the form can live inside a shadow root, where `target` is retargeted.
      const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
      const inside = path.length > 0 ? path.includes(wrap) : wrap.contains(e.target as Node);
      if (!inside) setOpen(false);
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [open]);

  if (paragraphs.length === 0) return null;

  const name = helpButtonLabel(label);
  return (
    <span
      className="boomi-settings-help"
      ref={wrapRef}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !open) return;
        e.stopPropagation();
        setOpen(false);
        buttonRef.current?.focus();
      }}
      onBlur={(e) => {
        // Focus left both the button and the popover (for example by Tab): close, keep focus where it went.
        const next = e.relatedTarget as Node | null;
        if (open && next && !wrapRef.current?.contains(next)) setOpen(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        className="boomi-settings-help-btn"
        aria-label={name}
        aria-expanded={open}
        aria-controls={popId}
        onClick={() => {
          if (!open) buttonRef.current?.focus();
          setOpen((v) => !v);
        }}
      >
        ?
      </button>
      {open && (
        <div id={popId} role="group" aria-label={name} tabIndex={-1} className="boomi-settings-popover">
          {paragraphs.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      )}
    </span>
  );
};

export default HelpPopover;
