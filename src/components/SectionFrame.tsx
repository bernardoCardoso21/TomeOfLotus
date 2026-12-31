'use client';

import { useRef, useState, type ReactNode } from 'react';
import { SectionDate } from './SectionDate';

export function SectionFrame({
  name,
  createdOn,
  title,
  actions,
  children,
  onBlur,
}: {
  name: string;
  createdOn: string;
  title: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  onBlur?: () => void;
}) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const pressedHeader = useRef(false);
  const toggle = () => setIsCollapsed(!isCollapsed);

  return (
    <section aria-label={name} className="section" onBlur={onBlur}>
      <header
        onMouseDown={(event) => {
          pressedHeader.current = !(event.target as Element).closest(
            'input, button',
          );
        }}
        onClick={(event) => {
          // Dragging to select the title also ends in a click on the header.
          const isSelecting =
            !pressedHeader.current || !window.getSelection()?.isCollapsed;
          const isControl = (event.target as Element).closest('input, button');
          if (!isControl && !isSelecting) toggle();
        }}
      >
        <button
          type="button"
          className="collapse"
          aria-label={isCollapsed ? 'Expand' : 'Collapse'}
          aria-expanded={!isCollapsed}
          onClick={toggle}
        >
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path
              d="M4 6l4 4 4-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            />
          </svg>
        </button>
        {title}
        <SectionDate date={createdOn} />
        {actions}
      </header>
      {/* Hidden, not unmounted: the editor keeps its text and undo history. */}
      <div hidden={isCollapsed}>{children}</div>
    </section>
  );
}
