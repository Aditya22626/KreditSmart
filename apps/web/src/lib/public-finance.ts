/** Fixed-rate reducing-balance monthly loan estimate. No fees, tax or rate resets. */
export function estimateEmi(principal: number, annualRate: number, months: number) {
  if (![principal, annualRate, months].every(Number.isFinite) || principal <= 0 || annualRate < 0 || annualRate > 100 || !Number.isInteger(months) || months < 1 || months > 600) throw new RangeError('Invalid loan inputs');
  const rate = annualRate / 1200;
  const emi = rate === 0 ? principal / months : principal * rate / -Math.expm1(-months * Math.log1p(rate));
  const total = emi * months;
  return { emi, total, interest: Math.max(0, total - principal) };
}
export const inr = (value: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value);
