import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, BadgeCheck, ChevronRight, CirclePlay, Compass, Flame, MoveRight, Sparkles, TrendingUp, Clapperboard } from "lucide-react";
import { VideoCard, type VideoCardData } from "../components/video-card";

const videos: VideoCardData[] = [
  { id: "night-drive", title: "Gece yarısı şehir ışıkları — 4K sinematik yolculuk", channel: "Mert'in Kadrajı", avatar: "#6545e8", views: "128 B", age: "2 saat önce", duration: "18:42", category: "SİNEMATİK", poster: "https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=1000&q=85", likes: "98%", featured: true },
  { id: "indie-sessions", title: "Bir odada, tek mikrofonla: canlı akustik seans", channel: "Oda Sessions", avatar: "#d65d6d", views: "42,6 B", age: "5 saat önce", duration: "12:08", category: "MÜZİK", poster: "https://images.unsplash.com/photo-1516280440614-37939bbacd81?auto=format&fit=crop&w=1000&q=85", likes: "96%" },
  { id: "game-worlds", title: "2026'nın en iyi açık dünya oyunları — detaylı inceleme", channel: "Checkpoint", avatar: "#357c69", views: "86 B", age: "1 gün önce", duration: "24:16", category: "OYUN", poster: "https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1000&q=85", likes: "94%" },
  { id: "creative-process", title: "Sıfırdan bir fikir: yaratıcı süreç nasıl işliyor?", channel: "Atölye 01", avatar: "#bd7c31", views: "19,3 B", age: "1 gün önce", duration: "09:34", category: "TASARIM", poster: "https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1000&q=85", likes: "99%" },
  { id: "deep-space", title: "Evrenin sessizliği: uzayın en uzak köşelerine bakış", channel: "Merak Atlası", avatar: "#4274d9", views: "203 B", age: "2 gün önce", duration: "31:05", category: "BİLİM", poster: "https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&fit=crop&w=1000&q=85", likes: "97%" },
  { id: "street-food", title: "İstanbul sokaklarında bir gün: küçük lezzetlerin peşinde", channel: "Lokma Rotası", avatar: "#ad4651", views: "67,1 B", age: "3 gün önce", duration: "15:51", category: "YAŞAM", poster: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1000&q=85", likes: "95%" },
  { id: "code-craft", title: "Bir arayüzü özel hissettiren küçük tasarım kararları", channel: "Pixel Notları", avatar: "#8066dc", views: "31 B", age: "4 gün önce", duration: "14:23", category: "TEKNOLOJİ", poster: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1000&q=85", likes: "98%" },
  { id: "live-stage", title: "Sahnenin arkasında: ışık, ses ve birkaç güzel hata", channel: "Sahne Arkası", avatar: "#ca6c40", views: "54,2 B", age: "5 gün önce", duration: "21:10", category: "KÜLTÜR", poster: "https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=1000&q=85", likes: "93%" }
];
const topics = ["Tümü", "Teknoloji", "Oyun", "Müzik", "Bilim", "Sinematik", "Eğitim", "Tasarım", "Yaşam"];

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
