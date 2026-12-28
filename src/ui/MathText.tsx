import katex from "katex";
import { useMemo } from "react";

/** Draws LaTeX. Safe as HTML because KaTeX escapes whatever it is given. */
export function MathText({ latex }: { latex: string }) {
  const html = useMemo(() => katex.renderToString(latex, { throwOnError: false }), [latex]);
  return <span className="math" dangerouslySetInnerHTML={{ __html: html }} />;
}
