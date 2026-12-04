import React, { useEffect, useState } from 'react';
import './CatalogImage.css';

const CatalogImage = ({ src, alt, className = '', loading = 'lazy' }) => {
  const [failed, setFailed] = useState(!src);

  useEffect(() => {
    setFailed(!src);
  }, [src]);

  if (failed) {
    return (
      <div className={`catalog-image-fallback ${className}`} role="img" aria-label={`${alt} image unavailable`}>
        Image unavailable
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      className={className}
      onError={() => setFailed(true)}
    />
  );
};

export default CatalogImage;
