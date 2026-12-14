import { useEffect, useId, useState } from "react";
import { Maximize2 } from "lucide-react";
import type { SceneImage as Illustration } from "../types";
import type { SceneArt } from "../sceneArt";
import { playClick } from "../lib/sounds";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "./ui/dialog";

declare global {
  interface Window {
    __MATHQUEST_IMAGE_MAX_POLL_ATTEMPTS__?: number;
    __MATHQUEST_IMAGE_POLL_INTERVAL_MS__?: number;
  }
}

type SceneImageProps = {
  image: Illustration | null;
  fallback?: SceneArt;
};

function localImage(image: Illustration | null) {
  if (!image || image.status === "failed") return null;
  if (typeof image.alt !== "string" || typeof image.imageId !== "string") return null;
  if (image.status === "ready" && /^img_[\w-]+$/.test(image.imageId)
    && image.url === `/api/images/${image.imageId}`) return image;
  if (image.status === "pending" && /^imgjob_[\w-]+$/.test(image.imageId)
    && image.statusUrl === `/api/images/status/${image.imageId}`) return image;
  return null;
}

export function SceneImage({ image, fallback }: SceneImageProps) {
  const [resolved, setResolved] = useState(() => localImage(image));
  const [failedFallback, setFailedFallback] = useState("");
  const descriptionId = useId();

  useEffect(() => {
    const initial = localImage(image);
    setResolved(initial);
    if (initial?.status !== "pending") return;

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
      let result = null;
      let retry = false;
      try {
        const response = await fetch(initial.statusUrl, { signal: controller.signal, redirect: "error" });
        if (response.ok) result = localImage(await response.json());
        retry = response.status >= 500 || result?.status === "pending";
      } catch {
        retry = true;
      }
      if (controller.signal.aborted) return;
      if (retry && ++attempts < limit) {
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

  const generated = resolved?.status === "ready" ? resolved : null;
  const art = generated ?? fallback;
  if (!art || art.url === failedFallback) return null;
  const focusY = generated ? undefined : fallback?.focusY;
  function handleImageError(url: string) {
    if (generated) setResolved(null);
    else setFailedFallback(url);
  }

  return (
    <figure className="scene-image">
      <Dialog>
        <DialogTrigger asChild>
          <button className="enlarge-art" aria-label="View full illustration" aria-describedby={descriptionId} onClick={playClick}>
            <img key={art.url} id={descriptionId} src={art.url} alt={art.alt}
              style={focusY === undefined ? undefined : { objectPosition: `center ${focusY}%` }}
              onError={() => handleImageError(art.url)} />
            <Maximize2 aria-hidden="true" />
          </button>
        </DialogTrigger>
        <DialogContent className="art-dialog" aria-describedby={undefined}>
          <DialogTitle className="sr-only">Story illustration</DialogTitle>
          <img src={art.url} alt={art.alt} />
        </DialogContent>
      </Dialog>
      {resolved?.status === "pending" && <span className="image-note" role="status">Illustration still loading...</span>}
    </figure>
  );
}
