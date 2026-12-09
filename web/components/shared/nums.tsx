import type { ReactNode } from "react";

export function Nums({ children }: { children: ReactNode }) {
  if (typeof children !== "string") return <>{children}</>;
  return (
    <>
      {children.split(/(\d[\d,./\-:]*)/g).map((chunk, i) =>
        /\d/.test(chunk) ? (
          <span key={i} className="font-number">
            {chunk}
          </span>
        ) : (
          chunk
        )
      )}
    </>
  );
}
