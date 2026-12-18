import Link from "next/link";
import { demoWatchSuggestions } from "../../lib/demo-content";

export function UpNextSidebar() {
  return (
    <aside className="watch-sidebar">
      <div className="sidebar-heading">
        <strong>Sıradaki keşifler</strong>
        <Link href="/">Tümünü gör</Link>
      </div>
      {demoWatchSuggestions.map((video) => (
        <Link href="/" className="up-next-card" key={video.title}>
          <div className="up-next-thumb" style={{ backgroundImage: "url(" + video.poster + ")" }}>
            <span>{video.duration}</span>
          </div>
          <div>
            <strong>{video.title}</strong>
            <span>{video.channel}</span>
            <small>Örnek video</small>
          </div>
        </Link>
      ))}
    </aside>
  );
}
