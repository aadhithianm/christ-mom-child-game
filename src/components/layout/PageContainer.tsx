import type { ReactNode } from 'react';

export type PageContainerSize = 'narrow' | 'default' | 'wide';

export interface PageContainerProps {
  children: ReactNode;
  size?: PageContainerSize;
  className?: string;
  as?: 'div' | 'section';
}

export function PageContainer({
  children,
  size = 'default',
  className,
  as: Component = 'div',
}: PageContainerProps) {
  const classes = ['cc-page-container', `cc-page-container--${size}`, className]
    .filter(Boolean)
    .join(' ');

  return <Component className={classes}>{children}</Component>;
}
