import { useEffect } from 'react';

export const useDocumentTitle = (title) => {
  useEffect(() => {
    const prevTitle = document.title;
    document.title = title
      ? `${title} | Sultan Carpet Gallery`
      : 'Sultan Carpet Gallery | Handcrafted Luxury Rugs';
    return () => {
      document.title = prevTitle;
    };
  }, [title]);
};
