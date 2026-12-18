"use client";

import Link from "next/link";
import { ArrowLeft, Eye, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { LiveVideoPlayer } from "./live-video-player";

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000").replace(/\/+$/, "");

type WatchVideo = {
  id: string;
  slug: string;
  title: string;
  description: string;
  thumbnailUrl: string | null;
  playbackUrl: string | null;
  duration_seconds: number | null;
  view_count: string | number;
  visibility: "public" | "unlisted" | "private";
  status: string;
  processing_status: string;
  moderation_status: string;
  channel_handle: string;
  channel_name: string;
  is_owner: boolean;
};

export function LiveVideoWatch({ id }: { id: string }) {
  const [video, setVideo] = useState<WatchVideo | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    setState("loading");
    fetch(API_BASE_URL + "/api/v1/videos/" + encodeURIComponent(id), {
      credentials: "include",
      cache: "no-store",
      signal: AbortSignal.timeout(15_000)
    }).then(async (response) => {
      if (!response.ok) {
        if (response.status === 404) {
          if (!cancelled) {
            setState("missing");
            setMessage("Video bulunamadı, henüz işlenmedi veya izleme izniniz yok.");
          }
          return;
        }
        throw new Error("Video bilgisi alınamadı (HTTP " + response.status + ").");
      }
      const result = await response.json() as WatchVideo;
      if (!cancelled) {
        setVideo(result);
        setState("ready");
      }
    }).catch((error: unknown) => {
      if (cancelled) return;
      setState("error");
      setMessage(error instanceof Error ? error.message : "Video bilgisi alınamadı.");
    });
    return () => { cancelled = true; };
  }, [id]);

  if (state === "loading") {
    return <div className="watch-page"><div className="watch-back-row"><Link href="/" className="back-link"><ArrowLeft size={16} /> Keşfe dön</Link></div><div className="watch-loading">Video bilgileri yükleniyor…</div></div>;
  }

  if (state !== "ready" || !video) {
    return (
      <div className="watch-page">
        <div className="watch-back-row"><Link href="/" className="back-link"><ArrowLeft size={16} /> Keşfe dön</Link><span className="watch-breadcrumb">VİDEO / İZLEME</span></div>
        <section className="watch-unavailable" role={state === "error" ? "alert" : "status"}>
          <ShieldCheck size={24} />
          <h1>Bu video şu anda oynatılamıyor.</h1>
          <p>{message}</p>
          <Link href="/studio" className="upload-button">İçerik stüdyosuna git</Link>
        </section>
      </div>
    );
  }

  const streamUrl = video.playbackUrl ? API_BASE_URL + video.playbackUrl : "";
  const posterUrl = video.thumbnailUrl ? API_BASE_URL + video.thumbnailUrl : null;
  const duration = video.duration_seconds ? Math.floor(video.duration_seconds / 60) + ":" + String(video.duration_seconds % 60).padStart(2, "0") : "—:—";

  return (
    <div className="watch-page">
      <div className="watch-back-row">
        <Link href="/" className="back-link"><ArrowLeft size={16} /> Keşfe dön</Link>
        <span className="watch-breadcrumb">VİDEO / GERÇEK OYNATMA</span>
      </div>
      <div className="watch-layout">
        <div className="watch-primary">
          {streamUrl ? <LiveVideoPlayer source={streamUrl} poster={posterUrl} title={video.title} /> : <div className="watch-player live-watch-player"><div className="live-player-error">Video henüz oynatmaya hazır değil.</div></div>}
          <div className="watch-title-row">
            <div>
              <div className="watch-category">{video.visibility.toLocaleUpperCase("tr-TR")} <span>•</span> {video.moderation_status === "pending" ? "İNCELEME BEKLİYOR" : "VİDEO"}</div>
              <h1>{video.title}</h1>
            </div>
          </div>
          <div className="watch-actions-row">
            <div className="watch-channel">
              <div className="creator-avatar large">{video.channel_name.trim().slice(0, 1).toLocaleUpperCase("tr-TR") || "D"}</div>
              <div><strong>{video.channel_name}</strong><span>@{video.channel_handle} · {video.is_owner ? "Senin kanalın" : "İçerik üreticisi"}</span></div>
            </div>
            <div className="watch-action-buttons"><span className="watch-view-count"><Eye size={14} /> {Number(video.view_count).toLocaleString("tr-TR")} izlenme</span><span className="watch-duration">{duration}</span></div>
          </div>
          {video.is_owner && video.moderation_status === "pending" ? (
            <div className="watch-review-notice"><ShieldCheck size={16} /><span>Video işlendi. Herkese açık hâle gelmeden önce moderasyon incelemesi bekleniyor.</span></div>
          ) : null}
          <section className="watch-description">
            <div className="description-meta">{Number(video.view_count).toLocaleString("tr-TR")} izlenme <span>·</span> {video.status === "published" ? "Yayında" : "Henüz herkese açık değil"}</div>
            <p>{video.description || "Bu video için henüz bir açıklama eklenmemiş."}</p>
          </section>
          <section className="comments-preview">
            <div className="comments-head"><h2>Yorumlar <span>· sıradaki geliştirme</span></h2></div>
            <div className="comments-disabled-note"><ShieldCheck size={15} /> Yorum API'si henüz bu video ekranına bağlanmadı.</div>
          </section>
        </div>
        <aside className="watch-sidebar">
          <div className="sidebar-heading"><strong>Öneriler</strong><span className="watch-breadcrumb">KEŞİF</span></div>
          <p className="watch-recommendation-note">Gerçek katalog önerileri sonraki aşamada bağlanacak.</p>
          <Link href="/" className="upload-button">Keşfe dön</Link>
        </aside>
      </div>
    </div>
  );
}
