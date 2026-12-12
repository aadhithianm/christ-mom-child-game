import { useEffect, type RefObject } from 'react';
import { useChristmasInteraction } from '../interactions';

export interface ScrollChapterObserverProps {
  rootRef: RefObject<HTMLDivElement | null>;
}

/**
 * Passively tracks native scroll progress across the landing page without
 * hijacking browser scrolling, updating mutable choreography refs each scroll
 * tick and syncing activeChapter only on discrete chapter transitions.
 */
export function ScrollChapterObserver({ rootRef }: ScrollChapterObserverProps) {
  const interaction = useChristmasInteraction();

  useEffect(() => {
    if (!interaction || typeof window === 'undefined') {
      return;
    }

    let scrollClearTimer: number | null = null;
    let rafId: number | null = null;

    const updateProgress = () => {
      rafId = null;
      const el = rootRef.current;
      if (!el) {
        return;
      }

      const rect = el.getBoundingClientRect();
      const scrollable = Math.max(1, el.offsetHeight - window.innerHeight * 0.65);
      const raw = Math.min(1, Math.max(0, -rect.top / scrollable));

      interaction.scrollRef.current.progress = raw;
      interaction.scrollRef.current.isScrolling = true;
      interaction.scrollRef.current.lastScrollMs = performance.now();

      const nextChapter: 0 | 1 | 2 | 3 = raw < 0.25 ? 0 : raw < 0.55 ? 1 : raw < 0.8 ? 2 : 3;

      if (interaction.scrollRef.current.activeChapter !== nextChapter) {
        interaction.scrollRef.current.activeChapter = nextChapter;
        interaction.setActiveChapter(nextChapter);
      }
    };

    const handleScroll = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(updateProgress);
      }

      if (scrollClearTimer !== null) {
        window.clearTimeout(scrollClearTimer);
      }
      scrollClearTimer = window.setTimeout(() => {
        interaction.scrollRef.current.isScrolling = false;
      }, 180);
    };

    updateProgress();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      if (scrollClearTimer !== null) {
        window.clearTimeout(scrollClearTimer);
      }
    };
  }, [interaction, rootRef]);

  return null;
}
