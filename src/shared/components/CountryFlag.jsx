import { alpha3ToAlpha2 } from 'i18n-iso-countries';

const flagAssets = import.meta.glob('/node_modules/flag-icons/flags/4x3/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
});

export function CountryFlag({ code, className = '' }) {
  const alpha2 = alpha3ToAlpha2(String(code ?? '').toUpperCase());
  if (!alpha2) return null;
  const src = flagAssets[`/node_modules/flag-icons/flags/4x3/${alpha2.toLowerCase()}.svg`];
  return src ? <img className={`country-flag ${className}`.trim()} src={src} alt="" aria-hidden="true" /> : null;
}
