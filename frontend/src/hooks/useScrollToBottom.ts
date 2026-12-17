import { useEffect, useRef, useCallback, useState } from 'react';

/**
 * Tracks whether a scrollable container is near the bottom and auto-scrolls
 * when dependencies change, unless the user has manually scrolled up.
 */
export function useScrollToBottom(deps: unknown[]) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isAtBottom, setIsAtBottom] = useState(true);

  const checkAtBottom = useCallback(() => {
    const el = containerRef.current;
    if (!el) return true;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    return distanceFromBottom < 100;
  }, []);

  const handleScroll = useCallback(() => {
    setIsAtBottom(checkAtBottom());
  }, [checkAtBottom]);

  const scrollToBottom = useCallback((smooth = true) => {
    const el = containerRef.current;
    if (!el) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: smooth ? 'smooth' : 'auto',
    });
    setIsAtBottom(true);
  }, []);

  useEffect(() => {
    if (isAtBottom) {
      const id = requestAnimationFrame(() => scrollToBottom(false));
      return () => cancelAnimationFrame(id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, isAtBottom, scrollToBottom]);

  return { containerRef, isAtBottom, handleScroll, scrollToBottom };
}
