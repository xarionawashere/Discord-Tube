import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, BadgeCheck, ChevronRight, CirclePlay, Compass, Flame, MoveRight, Sparkles, TrendingUp, Clapperboard } from "lucide-react";
import { VideoCard } from "../components/video-card";
import { demoTopics aMüzik", "Bilim", "Sinematik", "Eğitim", "Tasarım", "Yaşam"];

export default function HomePage() {
  return (
    <div className="home-page">
      <section className="hero">
        <div className="hero-backdrop" />
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-icon"><Sparkles size={13} /></span> YENİ BİR VİDEO KÜLTÜRÜ</div>
          <h1>İyi içerik,<br /><span>kendi kitlesini</span> bulur.</h1>
          <p>Keşfedilmeyi bekleyen videolar, bağımsız üreticiler ve ortak bir topluluk. Sıradaki favorini henüz görmedin.</p>
          <div className="hero-actions">
            <Link href="/?feed=discover" className="button-primary"><Compass size={17} /> Keşfe başla <MoveRight size={16} /></Link>
            <Link href="/studio" className="button-quiet"><CirclePlay size={17} /> Üretmeye başla</Link>
          </div>
          <div className="hero-proof"><div className="proof-avatars"><span>M</span><span>A</span><span>E</span><span>+</span></div><span>Topluluğun ilk halkasına katıl.</span></div>
        </div>
        <div className="hero-art">
          <div className="hero-art-orbit orbit-one" /><div className="hero-art-orbit orbit-two" />
          <div className="hero-art-frame frame-back" /><div className="hero-art-frame frame-mid" />
          <div className="hero-art-frame frame-front">
            <div className="hero-art-photo" />
            <div className="hero-art-label"><span className="hero-art-dot" /><span>STORYTELLING / 001</span><strong>Her kare bir hikâye.</strong></div>
          </div>
          <div className="floating-stat"><span className="floating-stat-icon"><TrendingUp size={16} /></span><div><strong>Keşfe açık</strong><span>Yeni sesler, yeni bakışlar</span></div><ArrowUpRight size={16} /></div>
          <div className="hero-index">01 <span>/</span> 04</div>
        </div>
        <div className="hero-bottom-line"><span>İÇERİĞİN YENİ ADRESİ</span><span>01 — TOPLULUK ÖN İZLEMESİ</span></div>
      </section>

      <section className="discovery-stats" aria-label="Platform özellikleri">
        <div className="discovery-stat"><span className="stat-number">01</span><div><strong>Üretici odaklı</strong><span>İyi içerik öne çıkar.</span></div></div>
        <div className="discovery-stat"><span className="stat-number">∞</span><div><strong>Keşif alanı</strong><span>Her kategoride yeni bir dünya.</span></div></div>
        <div className="discovery-stat"><span className="stat-number"><BadgeCheck size={22} /></span><div><strong>Topluluk temelli</strong><span>Katkı, güven ve şeffaflık.</span></div></div>
        <div className="stats-note"><span className="status-indicator" /> ÜRÜN ÖN İZLEMESİ <ArrowDownRight size={16} /></div>
      </section>

      <section className="content-section">
        <div className="section-heading">
          <div><div className="section-kicker"><Flame size={14} /> BUGÜNÜN AKIŞI</div><h2>Şimdi <span>keşfet.</span></h2><p>Toplulukta konuşulanlar ve gözden kaçmaması gerekenler.</p></div>
          <Link href="/?feed=trending" className="text-link">Tüm videolar <ChevronRight size={16} /></Link>
        </div>
        <div className="topic-strip" aria-label="Video kategorileri">
          {topics.map((topic, index) => <Link key={topic} href={"/?category=" + encodeURIComponent(topic.toLocaleLowerCase("tr-TR"))} className={"topic-chip" + (index === 0 ? " selected" : "")}>{index === 0 ? <Sparkles size={13} /> : null}{topic}</Link>)}
        </div>
        <div className="video-grid">{videos.map((video) => <VideoCard key={video.id} video={video} />)}</div>
      </section>

      <section className="creator-cta">
        <div className="creator-cta-icon"><Clapperboard size={26} /></div>
        <div className="creator-cta-copy"><span className="section-kicker">SIRADAKİ HİKÂYE SENİN</span><h2>İzlemek güzel.<br /><span>Üretmek daha güzel.</span></h2><p>Kanalını oluştur, videonu hazırla ve kendi topluluğunu kurmaya ilk adımı at.</p></div>
        <Link href="/studio" className="button-primary">İçerik stüdyosuna git <MoveRight size={16} /></Link>
        <div className="creator-cta-orb" />
      </section>
    </div>
  );
}
