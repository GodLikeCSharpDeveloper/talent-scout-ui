import { useState, type ReactNode } from 'react';
import * as Primitive from '@radix-ui/react-tooltip';

export function Tooltip({
  content,
  children,
  interactive = false,
}: {
  content: string;
  children: ReactNode;
  interactive?: boolean;
}) {
  const [anchor, setAnchor] = useState<HTMLSpanElement | null>(null);
  return (
    <Primitive.Provider delayDuration={250}>
      <Primitive.Root>
        <Primitive.Trigger asChild>
          <span className="tooltip-trigger" ref={setAnchor} tabIndex={interactive ? undefined : 0}>
            {children}
          </span>
        </Primitive.Trigger>
        <Primitive.Portal container={anchor?.closest('dialog') ?? undefined}>
          <Primitive.Content
            className="tooltip-content"
            side="top"
            sideOffset={8}
            collisionPadding={12}
          >
            {content}
            <Primitive.Arrow className="tooltip-arrow" width={10} height={5} />
          </Primitive.Content>
        </Primitive.Portal>
      </Primitive.Root>
    </Primitive.Provider>
  );
}
