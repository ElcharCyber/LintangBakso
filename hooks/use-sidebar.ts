'use client';

import { useCallback, useEffect, useState } from 'react';

const MOBILE_BREAKPOINT_QUERY = '(max-width: 1024px)';

export function useSidebar() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia(MOBILE_BREAKPOINT_QUERY);

    const syncViewport = (matches: boolean) => {
      setIsMobile(matches);
      setSidebarOpen(!matches);
    };

    syncViewport(mediaQuery.matches);

    const handleChange = (event: MediaQueryListEvent) => {
      syncViewport(event.matches);
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    if (!isMobile || !sidebarOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSidebarOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobile, sidebarOpen]);

  const toggleSidebar = useCallback(() => {
    setSidebarOpen((prev) => !prev);
  }, []);

  const closeSidebarOnMobile = useCallback(() => {
    if (typeof window !== 'undefined' && window.matchMedia(MOBILE_BREAKPOINT_QUERY).matches) {
      setSidebarOpen(false);
    }
  }, []);

  return {
    sidebarOpen,
    setSidebarOpen,
    isMobile,
    toggleSidebar,
    closeSidebarOnMobile,
  };
}
