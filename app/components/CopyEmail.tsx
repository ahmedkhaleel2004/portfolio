"use client";

import { useEffect, useRef, useState } from "react";
import { siteConfig } from "@/lib/site";

type CopyStatus = "idle" | "copied" | "failed";

const VISIBLE_MS = 1600;

const CopyEmail = () => {
  const timeoutRef = useRef<number | null>(null);
  const [status, setStatus] = useState<CopyStatus>("idle");
  // Keeps the last message on screen while it fades out.
  const [message, setMessage] = useState("");

  useEffect(
    () => () => {
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current);
      }
    },
    [],
  );

  const handleCopy = async () => {
    let next: CopyStatus;
    try {
      await navigator.clipboard.writeText(siteConfig.email);
      next = "copied";
    } catch {
      next = "failed";
    }
    setStatus(next);
    setMessage(next === "copied" ? "copied" : "copy failed");

    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
    }
    timeoutRef.current = window.setTimeout(() => {
      setStatus("idle");
      timeoutRef.current = null;
    }, VISIBLE_MS);
  };

  return (
    <span>
      <button
        type="button"
        onClick={handleCopy}
        aria-label="Copy email address"
        className="link text-email inline-block cursor-pointer active:scale-[0.97]"
      >
        {siteConfig.email}
      </button>
      <span
        role="status"
        data-show={status !== "idle" || undefined}
        className="text-tagline ml-2 inline-block translate-y-0.5 text-xs opacity-0 blur-[2px] transition-[opacity,translate,filter] duration-150 ease-out data-show:translate-y-0 data-show:opacity-100 data-show:blur-none data-show:duration-200 data-show:ease-(--ease-out) motion-reduce:translate-y-0 motion-reduce:blur-none"
      >
        {status !== "idle" ? message : ""}
        <span aria-hidden="true">{status === "idle" ? message : ""}</span>
      </span>
    </span>
  );
};

export default CopyEmail;
