"use client";

import { usePathname } from "next/navigation";

export default function NotFoundMessage() {
  const match = usePathname()?.match(/^\/candidates\/([^/]+)$/);
  return (
    <>
      <h1>{match ? "Candidate not found" : "Page not found"}</h1>
      <p className="text-muted">
        {match
          ? `No candidate called ${decodeURIComponent(match[1]).slice(0, 20)}. It may already be confirmed or rejected.`
          : "There is nothing at this address."}
      </p>
    </>
  );
}
