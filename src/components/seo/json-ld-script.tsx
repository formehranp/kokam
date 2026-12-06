import * as React from "react";

export function JsonLdScript({
  data,
}: {
  data: Record<string, unknown>;
}): React.JSX.Element {
  const safeJson = JSON.stringify(data).replace(/</g, "\\u003c");
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: safeJson }}
    />
  );
}
