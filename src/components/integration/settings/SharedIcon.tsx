/**
 * @file SharedIcon.tsx
 * @component SharedIcon
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 *
 * @description
 * A small "shared" (linked squares) icon next to the label of a box that stands for the same
 * key in several components. Hovering or focusing it shows a tooltip; Escape, blur and mouse
 * leave hide it. The icon is focusable and carries the tooltip text as its accessible name.
 */
import React, { useState } from 'react';

export type SharedIconProps = {
  /** Unique id; the tooltip gets `<id>-tip`. */
  id: string;
  /** The tooltip text, also the accessible name. */
  text: string;
};

const SharedIcon: React.FC<SharedIconProps> = ({ id, text }) => {
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const visible = (hover || focus) && !dismissed;

  return (
    <span className="boomi-settings-shared">
      <span
        className="boomi-settings-shared-icon"
        role="img"
        tabIndex={0}
        aria-label={text}
        onMouseEnter={() => {
          setDismissed(false);
          setHover(true);
        }}
        onMouseLeave={() => setHover(false)}
        onFocus={() => {
          setDismissed(false);
          setFocus(true);
        }}
        onBlur={() => setFocus(false)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && visible) {
            e.stopPropagation();
            setDismissed(true);
          }
        }}
      >
        <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" focusable="false">
          <rect x="1.75" y="5.75" width="8.5" height="8.5" rx="1.5" />
          <rect x="5.75" y="1.75" width="8.5" height="8.5" rx="1.5" />
        </svg>
      </span>
      {visible && (
        <span id={`${id}-tip`} role="tooltip" className="boomi-settings-shared-tip">
          {text}
        </span>
      )}
    </span>
  );
};

export default SharedIcon;
