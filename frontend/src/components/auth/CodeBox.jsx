import { useEffect, useRef, useState } from "react";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";

export function CodeBox({ value, onChange, onComplete, testid = "code-input", disabled }) {
  const ref = useRef(null);
  useEffect(() => { if (!disabled) ref.current?.focus(); }, [disabled]);
  const slot = "h-14 w-10 sm:w-12 text-xl font-mono font-bold border border-slate-300 first:rounded-none last:rounded-none first:border-l";
  return (
    <InputOTP ref={ref} maxLength={6} value={value} onChange={onChange} onComplete={onComplete} disabled={disabled}
      inputMode="numeric" pattern="[0-9]*" autoFocus data-testid={testid}
      containerClassName="justify-center">
      <InputOTPGroup>
        {[0, 1, 2, 3, 4, 5].map((i) => <InputOTPSlot key={i} index={i} className={slot} data-testid={`${testid}-slot-${i}`} />)}
      </InputOTPGroup>
    </InputOTP>
  );
}

export function useCountdown(initial = 60) {
  const [left, setLeft] = useState(initial);
  useEffect(() => {
    if (left <= 0) return undefined;
    const t = setTimeout(() => setLeft((l) => l - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  return [left, setLeft];
}
