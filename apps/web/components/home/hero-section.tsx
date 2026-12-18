import Link from "next/link";
import {
  ArrowUpRight,
  CirclePlay,
  Compass,
  MoveRight,
  Sparkles,
  TrendingUp
} from "lucide-react";

export function HeroSection() {
  return (
    <section className="hero">
      <div className="hero-backdrop" />
      <div className="hero-copy">
        <div className="eyebrow">
          <span className="eyebrow-icon"><Sparkles size={13} /></span>
          YENİ BİR VİDEO KÜLTÜRÜ
        </div>
        <h1>
          İyi içerik,
          <br />
          <span>kendi kitlesini</span> bulur.
        </h1>
        <p>
          Keşfedilmeyi bekleyen videolar, bağımsız üreticiler ve ortak bir topluluk.
          Sıradaki favorini henüz görmedin.
        </p>
        <div className="hero-actions">
          <Link href="/?feed=discover" className="button-primary">
            <Compass size={17} />
            Keşfe başla
            <MoveRight size={16} />
          </Link>
          <Link href="/studio" className="button-quiet">
            <CirclePlay size={17} />
            Üretmeye başla
          </Link>
        </div>
        <div className="hero-proof">
          <div className="proof-avatars">
            <span>M</span><span>A</span><span>E</span><span>+</span>
          </div>
          <span>Topluluğun ilk halkasına katıl.</span>
        </div>
      </div>
      <div className="hero-art">
        <div className="hero-art-orbit orbit-one" />
        <div className="hero-art-orbit orbit-two" />
        <div className="hero-art-frame frame-back" />
        <div className="hero-art-frame frame-mid" />
        <div className="hero-art-frame frame-front">
          <div className="hero-art-photo" />
          <div className="hero-art-label">
            <span className="hero-art-dot" />
            <span>STORYTELLING / 001</span>
            <strong>Her kare bir hikâye.</strong>
          </div>
        </div>
        <div className="floating-stat">
          <span className="floating-stat-icon"><TrendingUp size={16} /></span>
          <div>
            <strong>Keşfe açık</strong>
            <span>Yeni sesler, yeni bakışlar</span>
          </div>
          <ArrowUpRight size={16} />
        </div>
        <div className="hero-index">01 <span>/</span> 04</div>
      </div>
      <div className="hero-bottom-line">
        <span>İÇERİĞİN YENİ ADRESİ</span>
        <span>01 — TOPLULUK ÖN İZLEMESİ</span>
      </div>
    </section>
  );
}
