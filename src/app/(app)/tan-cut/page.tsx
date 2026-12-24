"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function TanCutRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/prop65-rsl?tab=TAN_CUT");
  }, [router]);
  return (
    <div className="flex min-h-[240px] items-center justify-center text-sm font-semibold text-slate-500">
      Đang chuyển sang mục Prop 65 · RSL · Cắt liệu (Tân)...
    </div>
  );
}
