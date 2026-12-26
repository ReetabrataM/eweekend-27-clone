"use client";

import { useEffect, useState } from "react";

export default function LoadingScreen() {
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const images = Array.from(document.images);
    const total = images.length + 1;
    let complete = 0;

    const update = () => {
      complete += 1;
      if (!cancelled) setProgress(Math.min(100, Math.round((complete / total) * 100)));
    };

    const imagePromises = images.map((image) => {
      if (image.complete) return Promise.resolve();
      return new Promise<void>((resolve) => {
        image.addEventListener("load", () => resolve(), { once: true });
        image.addEventListener("error", () => resolve(), { once: true });
      });
    });

    Promise.all([Promise.all(imagePromises), document.fonts?.ready]).then(() => {
      update();
      if (cancelled) return;
      setProgress(100);
      document.body.classList.remove("is-loading");
      window.setTimeout(() => setVisible(false), 450);
    });

    document.body.classList.add("is-loading");
    images.forEach((image) => {
      if (image.complete) return;
      image.addEventListener("load", update, { once: true });
      image.addEventListener("error", update, { once: true });
    });

    return () => {
      cancelled = true;
      document.body.classList.remove("is-loading");
    };
  }, []);

  if (!visible) return null;

  return (
    <div className="loading-screen" role="status" aria-live="polite" aria-label={`Loading website ${progress}%`}>
      <div className="loading-mark" aria-hidden>
        <span />
        <span />
        <span />
      </div>
      <p className="loading-kicker">JU Entrepreneurship Cell</p>
      <p className="loading-number">{progress}%</p>
      <div className="loading-track" aria-hidden>
        <div style={{ width: `${progress}%` }} />
      </div>
      <p className="loading-caption">Preparing your weekend</p>
    </div>
  );
}
