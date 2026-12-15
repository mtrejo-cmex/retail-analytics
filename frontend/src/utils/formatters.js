export const formatCompact = (num, isCurrency = false) => {
  if (num === null || num === undefined || Number.isNaN(num) || num === 0) {
    return isCurrency ? '$0' : '0';
  }
  const absNum = Math.abs(num);
  let formatted = '';

  if (absNum >= 1_000_000) {
    formatted = `${(num / 1_000_000).toFixed(1)}M`;
  } else if (absNum >= 1_000) {
    formatted = `${(num / 1_000).toFixed(1)}K`;
  } else {
    formatted = Number(num).toLocaleString('es-MX');
  }

  return isCurrency ? `$${formatted}` : formatted;
};

export const formatNumber = (num) => Number(num || 0).toLocaleString('es-MX');
