import Link from "next/link";
import { Clock3, MoreHorizontal, Play, ThumbsUp } from "lucide-react";

export type VideoCardData = {
  id: string;
  title: string;
  channel: string;
  avatar: string;
  views: string;
  age: string;
  duration: string;
  category: string;
  poster: string;
  likes: string;
  featured?: boolean;
};

export function VideoCard({ video }: { video: VideoCardData }) {
  return (
    <article className="video-card">
      <Link href={"/watch/" + video.id} className="video-poster-link" aria-label={video.title + " videosunu izle"}>
        <div className="video-poster" style={{ backgroundImage: "linear-gradient(180deg, transparent 54%, rgba(4,6,11,.78)), url(" + video.poster + ")" }}>
          {video.featured ? <span className="poster-featured">EDITÖRÜN SEÇİMİ</span> : null}
          <span className="poster-play"><Play size={21} fill="currentColor" /></span>
          <span className="poster-duration">{video.duration}</span>
          <span className="poster-category">{video.category}</span>
        </div>
      </Link>
      <div className="video-card-body">
        <div className="creator-avatar" style={{ background: video.avatar }}>{video.channel.slice(0, 1).toLocaleUpperCase("tr-TR")}</div>
        <div className="video-card-copy">
          <Link href={"/watch/" + video.id} className="video-title">{video.title}</Link>
          <Link href="/?view=channels" className="channel-name">{video.channel}<span className="verified-mark">✓</span></Link>
          <div className="video-meta"><span>{video.views} izlenme</span><span className="meta-dot">·</span><span>{video.age}</span></div>
          <div className="video-card-extra"><span><ThumbsUp size={12} /> {video.likes}</span><span><Clock3 size={12} /> {video.duration}</span></div>
        </div>
        <button className="card-more" aria-label="Video seçenekleri"><MoreHorizontal size={18} /></button>
      </div>
    </article>
  );
}
