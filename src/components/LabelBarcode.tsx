"use client";

import { useEffect, useRef } from "react";
import JsBarcode from "jsbarcode";

export function LabelBarcode({
  value,
  height = 36,
}: {
  value: string;
  height?: number;
}) {
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!ref.current || !value) return;
    try {
      JsBarcode(ref.current, value, {
        format: "CODE128",
        displayValue: false,
        margin: 0,
        height,
        width: 1.4,
        background: "transparent",
      });
    } catch {
      // código no válido para CODE128
    }
  }, [value, height]);

  if (!value) return null;
  return <svg ref={ref} className="label-barcode" />;
}
