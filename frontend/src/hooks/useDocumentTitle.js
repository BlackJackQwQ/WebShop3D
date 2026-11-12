import { useEffect } from 'react';

/**
 * Keeps the document title in sync with the active page.
 * The value is passed already translated so switching language updates it.
 */
export default function useDocumentTitle(title) {
  useEffect(() => {
    if (title) document.title = `${title} · WebShop3D`;
  }, [title]);
}
