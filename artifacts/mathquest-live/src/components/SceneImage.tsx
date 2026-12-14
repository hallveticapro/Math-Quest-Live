import { useEffect, useState } from "react";
import type { SceneImage as Illustration } from "../types";
import { worldArt } from "./QuestArt";

declare global {
  interface Window {
    __MATHQUEST_IMAGE_MAX_POLL_ATTEMPTS__?: number;
    __MATHQUEST_IMAGE_POLL_INTERVAL_MS__?: number;
  }
}

type SceneImageProps = {
  image: Illustration | null;
  genre?: string;
};

export function SceneImage({ image, genre }: SceneImageProps) {
  const [resolved, setResolved] = useState(image);

  useEffect(() => {
    setResolved(image);
    if (image?.status !== "pending") return;

    const controller = new AbortController();
    const limit = window.__MATHQUEST_IMAGE_MAX_POLL_ATTEMPTS__ ?? 10;
    const interval = window.__MATHQUEST_IMAGE_POLL_INTERVAL_MS__ ?? 2000;
    let timer: number;
    let attempts = 0;
    const deadline = window.setTimeout(() => {
      controller.abort();
      window.clearTimeout(timer);
      setResolved(null);
    }, limit * interval + 5000);

    const poll = async () => {
      let result: Illustration | null = null;
      try {
        const response = await fetch(image.statusUrl, { signal: controller.signal });
        if (response.ok) result = await response.json();
      } catch {
        if (controller.signal.aborted) return;
      }
      if (controller.signal.aborted) return;
      attempts += 1;
      if (result?.status === "pending" && attempts < limit) {
        timer = window.setTimeout(poll, interval);
        return;
      }
      window.clearTimeout(deadline);
      setResolved(result?.status === "ready" ? result : null);
    };
    timer = window.setTimeout(poll, interval);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      window.clearTimeout(deadline);
    };
  }, [image]);

  const ready = resolved?.status === "ready" ? resolved : null;
  if (!ready && !genre) return null;
  return (
    <figure className="scene-image">
      {ready ? (
        <img src={ready.url} alt={ready.alt} onError={() => setResolved(null)} />
      ) : (
        <img src={worldArt(genre!)} alt="" />
      )}
      {resolved?.status === "pending" && <span className="image-note" role="status">Illustration still loading...</span>}
    </figure>
  );
}
