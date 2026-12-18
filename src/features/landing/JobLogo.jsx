import { useState } from 'react';
import { safeJobLogoUrl } from './jobRecommendationsApi';

function companyInitial(item) {
  const label = (item?.companyName || item?.title || '?').trim();
  return label ? label[0].toUpperCase() : '?';
}

export function JobLogo({ item, fallbackItem, className = 'job-rec-item__avatar' }) {
  const [failedUrls, setFailedUrls] = useState([]);
  const logoUrl = [safeJobLogoUrl(item), safeJobLogoUrl(fallbackItem)]
    .find(url => url && !failedUrls.includes(url));

  return (
    <span className={`${className}${logoUrl ? ` ${className}--image` : ''}`} aria-hidden="true">
      {logoUrl ? (
        <img
          src={logoUrl}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailedUrls(urls => [...urls, logoUrl])}
        />
      ) : (
        companyInitial(item)
      )}
    </span>
  );
}
