"use client";

import { useEffect, useRef } from "react";
import * as echarts from "echarts";

export function EChartBox({
  option,
  height = 280,
  className = "",
}: {
  option: echarts.EChartsOption;
  height?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!ref.current) return;
    if (!instanceRef.current) {
      instanceRef.current = echarts.init(ref.current, undefined, { renderer: "canvas" });
    }
    instanceRef.current.setOption(option, { notMerge: true });

    const handleResize = () => instanceRef.current?.resize();
    const observer = new ResizeObserver(handleResize);
    observer.observe(ref.current);
    window.addEventListener("resize", handleResize);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", handleResize);
    };
  }, [option]);

  useEffect(() => {
    return () => {
      instanceRef.current?.dispose();
      instanceRef.current = null;
    };
  }, []);

  return (
    <div
      ref={ref}
      style={className.includes("h-") ? undefined : { height }}
      className={`w-full min-w-0 ${className}`}
    />
  );
}
