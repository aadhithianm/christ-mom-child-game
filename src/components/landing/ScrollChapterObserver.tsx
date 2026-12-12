import { useEffect, type RefObject } from 'react';
import { useChristmasInteraction } from '../interactions';
import { SCROLL_CHAPTER_THRESHOLDS } from '../world/scrollTimeline';

export interface ScrollChapterObserverProps {
  rootRef: RefObject<HTMLDivElement | null>;
}

/**
 * Passively tracks native scroll progress [0..1] across the landing story without
 * hijacking scroll. Writes raw progress into scrollRef; smooth damping and
 * --p CSS progress updates happen per-frame inside the world frame loop.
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
      const scrollable = Math.max(1, el.offsetHeight - window.innerHeight * 0.85);
      const raw = Math.min(1, Math.max(0, -rect.top / scrollable));

      interaction.scrollRef.current.progress = raw;
      interaction.scrollRef.current.isScrolling = true;
      interaction.scrollRef.current.lastScrollMs = performance.now();

      // Notify on-demand listeners (e.g., reduced-motion scrubbed WebGL canvas)
      window.dispatchEvent(new CustomEvent('cc:scroll-progress'));

      // Keep CSS rail synced when static fallback or JSDOM is active (no active WebGL frame loop)
      if (!el.closest('.cc-landing-page')?.querySelector('canvas')) {
        document.documentElement.style.setProperty('--p', raw.toFixed(4));
      }

      const nextChapter: 0 | 1 | 2 | 3 =
        raw < SCROLL_CHAPTER_THRESHOLDS.invitationEnd
          ? 0
          : raw < SCROLL_CHAPTER_THRESHOLDS.joinMagicEnd
            ? 1
            : raw < SCROLL_CHAPTER_THRESHOLDS.waitingEnd
              ? 2
              : 3;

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
    window.addEventListener('resize', handleScroll, { passive: true });

    let intersectionObserver: IntersectionObserver | null = null;
    const sections = rootRef.current?.querySelectorAll('[data-chapter]');
    if (sections && sections.length > 0 && typeof IntersectionObserver === 'function') {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            entry.target.classList.toggle('cc-story-section--in', entry.isIntersecting);
          }
        },
        { threshold: 0.2 },
      );
      for (const sec of sections) {
        intersectionObserver.observe(sec);
      }
    } else if (sections) {
      for (const sec of sections) {
        sec.classList.add('cc-story-section--in');
      }
    }

    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
      intersectionObserver?.disconnect();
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
