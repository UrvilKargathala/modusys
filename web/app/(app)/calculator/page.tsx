"use client";

import { Suspense } from "react";
import { CalculatorSection } from "@/components/templates/calculator-section";

export default function CalculatorPage() {
  return (
    <Suspense>
      <div className="templates-dense">
        <CalculatorSection />
      </div>
    </Suspense>
  );
}
