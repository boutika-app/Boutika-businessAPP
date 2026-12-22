"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

export function CreatorAccessTrigger({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const count = useRef(0);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timeout.current) clearTimeout(timeout.current);
  }, []);

  function handleClick() {
    count.current += 1;
    if (timeout.current) clearTimeout(timeout.current);
    if (count.current === 7) {
      count.current = 0;
      router.push("/createur");
      return;
    }
    timeout.current = setTimeout(() => { count.current = 0; }, 1800);
  }

  return <button type="button" className="creator-trigger" onClick={handleClick} aria-label="Signature DTECH">{children}</button>;
}
