import { useEffect } from 'react';

export function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | CarePulse` : 'CarePulse — Healthcare Management System';
  }, [title]);
}
