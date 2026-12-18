"use client";

import Hls from "hls.js";
import { useEffect, useRef, useState } from "react";

export function LiveVideoPlayer({ source, poster, title }: { source: string; poster: string | null; title: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playbackError, setPlaybackError] = useState(false);

  useEffect(() => {
    const media = videoRef.current;
    if (!media || !source) return;
    let hls: Hls | undefined;
    setPlaybackError(false);

    if (media.canPlayType("application/vnd.apple.mpegurl")) {
      media.src = source;
    } else if (Hls.isSupported()) {
      hls = new Hls({
        xhrSetup: (request) => {
          request.withCredentials = true;
        }
      });
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) setPlaybackError(true);
      });
      hls.loadSource(source);
      hls.attachMedia(media);
    } else {
      setPlaybackError(true);
    }

    return () => {
      hls?.destroy();
      media.removeAttribute("src");
      media.load();
    };
  }, [source]);

  return (
    <div className="watch-player live-watch-player">
      <video ref={videoRef} controls playsInline preload="metadata" poster={poster ?? undefined} aria-label={title} />
      {playbackError ? <div className="live-player-error" role="alert">Video oynatılamadı. Oturumunuzu, işleme durumunu veya depolama bağlantısını kontrol edin.</div> : null}
    </div>
  );
}
