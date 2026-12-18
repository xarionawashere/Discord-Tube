import Link from "next/link";
import { ChevronRight, Flame, Sparkles } from "lucide-react";
import { VideoCard } from "../video-card";
import { demoTopics, demoVideos } from "../../lib/demo-content";

export function DiscoveryFeed() {
  return (
    <section className="content-section">
      <div className="section-heading">
        <div>
          <div className="section-kicker"><Flame size={14} /> BUGÜNÜN AKIŞI</div>
          <h2>Şimdi <span>keşfet.</span></h2>
          <p>Toplulukta konuşulanlar ve gözden kaçmaması gerekenler.</p>
        </div>
        <Link href="/?feed=trending" className="text-link">
          Tüm videolar <ChevronRight size={16} />
        </Link>
      </div>
      <div className="topic-strip" aria-label="Video kategorileri">
        {demoTopics.map((topic, index) => (
          <Link
            key={topic}
            href={"/?category=" + encodeURIComponent(topic.toLocaleLowerCase("tr-TR"))}
            className={"topic-chip" + (index === 0 ? " selected" : "")}
          >
            {index === 0 ? <Sparkles size={13} /> : null}
            {topic}
          </Link>
        ))}
      </div>
      <div className="video-grid">
        {demoVideos.map((video) => <VideoCard key={video.id} video={video} />)}
      </div>
    </section>
  );
}
