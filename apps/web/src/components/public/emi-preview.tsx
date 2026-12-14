"use client";
import { useState } from 'react';
import { Calculator } from 'lucide-react';
import { estimateEmi, inr } from '@/lib/public-finance';
export function EmiPreview() {
  const [amount, setAmount] = useState(500000);
  const [rate, setRate] = useState(12);
  const [months, setMonths] = useState(36);
  const result = estimateEmi(amount, rate, months);
  const share = amount / result.total * 100;
  return <section aria-label="Illustrative EMI calculator" className="rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-xl sm:p-7">
    <div className="flex items-center gap-3"><span className="grid size-11 place-items-center rounded-xl bg-secondary text-secondary-foreground"><Calculator aria-hidden="true" className="size-5"/></span><div><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Plan your repayments</p><h2 className="font-semibold text-lg">Monthly EMI preview</h2></div></div>
    <div className="mt-6 space-y-5">
      <label className="block"><span className="flex justify-between gap-2 text-sm font-medium"><span>Loan amount</span><span className="tabular-nums">{inr(amount)}</span></span><input className="mt-2 w-full accent-primary" type="range" min={10000} max={5000000} step={10000} value={amount} onChange={e=>setAmount(Number(e.target.value))} aria-valuetext={inr(amount)}/></label>
      <label className="block"><span className="flex justify-between gap-2 text-sm font-medium"><span>Annual interest rate</span><span>{rate}%</span></span><input className="mt-2 w-full accent-primary" type="range" min={0} max={30} step={0.5} value={rate} onChange={e=>setRate(Number(e.target.value))} aria-valuetext={`${rate} percent`}/></label>
      <label className="block"><span className="flex justify-between gap-2 text-sm font-medium"><span>Tenure</span><span>{months} months</span></span><input className="mt-2 w-full accent-primary" type="range" min={6} max={360} step={6} value={months} onChange={e=>setMonths(Number(e.target.value))} aria-valuetext={`${months} months`}/></label>
    </div>
    <div className="mt-6 rounded-xl bg-brand p-5 text-white"><p className="text-sm text-mint">Estimated monthly EMI</p><p className="mt-1 text-3xl font-bold tracking-tight tabular-nums" aria-live="polite">{inr(result.emi)}</p><div className="mt-4 flex h-2 overflow-hidden rounded-full bg-gold" aria-hidden="true"><div className="h-full bg-[#a5dab7]" style={{width:`${share}%`}}/></div><div className="mt-2 flex justify-between text-xs text-mint"><span>Principal</span><span>Interest</span></div></div>
    <dl className="mt-4 grid grid-cols-2 gap-3 text-sm"><div><dt className="text-muted-foreground">Total interest</dt><dd className="font-semibold tabular-nums">{inr(result.interest)}</dd></div><div><dt className="text-muted-foreground">Total repayment</dt><dd className="font-semibold tabular-nums">{inr(result.total)}</dd></div></dl>
    <p className="mt-4 border-t pt-3 text-xs leading-relaxed text-muted-foreground">Illustration only. Fixed rate, monthly reducing balance; excludes fees, taxes and rate changes. Inputs stay in this browser.</p>
  </section>;
}
