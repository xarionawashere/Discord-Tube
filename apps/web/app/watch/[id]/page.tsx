import Link from "next/link";
import { ArrowLeft, Bell, Flag, Heart, MessageCircle, MoreHorizontal, Share2, ThumbsUp } from "lucide-react";

type WatchPageProps = { params: Promise<{ id: string }> };

const suggestions = [
  { title: "Yeni bir bakış açısı", channel: "Atölye 01", duration: "09:34", poster: "https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=500&q=80" },
  { title: "Evrenin sessizliği", channel: "Merak Atlası", duration: "31:05", poster: "https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&fit=crop&w=500&q=80" },
  { title: "Sahnenin arkasında", channel: "Sahne Arkası", duration: "21:10", poster: "https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=500&q=80" },
  { title: "Bir odada, tek mikrofonla", channel: "Oda Sessions", duration: "12:08", poster: "https://images.unsplash.com/photo-1516280440614-37939bbacd81?auto=format&fit=crop&w=500&q=80" }
];

export default async function WatchPage({ params }: WatchPageProps) {
  const { id } = await params;
  const title = id === "night-drive" ? "Gece yarısı şehir ışıkları — 4K sinematik yolculuk" : "Discord Tube video ön izlemesi";
  return (
    <div className="watch-page">
      <div className="watch-back-row"><Link href="/" className="back-link"><ArrowLeft size={16} /> Keşfe dön</Link><span className="watch-breadcrumb">VİDEO / İZLEME SAYFASI</span></div>
      <div className="watch-layout">
        <div className="watch-primary">
          <div className="watch-player">
            <div className="watch-player-art" />
            <div className="watch-player-overlay"><span className="player-preview-pill">PLATFORM ÖN İZLEMESİ</span><div className="player-symbol">▶</div><strong>Video oynatma altyapısı sıradaki geliştirme aşamasında</strong><span>Gerçek oynatma için yükleme, HLS ve depolama bağlantısı tamamlanmalı.</span></div>
            <div className="watch-player-controls"><span>00:00</span><div className="fake-progress"><span /></div><span>--:--</span><span>⚙</span><span>⛶</span></div>
          </div>
          <div className="watch-title-row"><div><div className="watch-category">SİNEMATİK <span>•</span> TOPLULUK SEÇKİSİ</div><h1>{title}</h1></div><button className="icon-button" aria-label="Diğer seçenekler"><MoreHorizontal size={20} /></button></div>
          <div className="watch-actions-row">
            <div className="watch-channel"><div className="creator-avatar large" style={{ background: "#6545e8" }}>M</div><div><strong>Mert'in Kadrajı <span className="verified-mark">✓</span></strong><span>1,24 B takipçi · örnek kanal</span></div><button className="subscribe-button"><Bell size={14} /> Takip et</button></div>
            <div className="watch-action-buttons"><button><ThumbsUp size={16} /> 12,8 B</button><button><Share2 size={16} /> Paylaş</button><button><Heart size={16} /></button></div>
          </div>
          <div className="watch-description"><div className="description-meta">128 B izlenme <span>·</span> 18 Ara 2026</div><p>Bu ekran, Discord Tube'un video izleme deneyiminin görsel temelidir. Gerçek video varlığı, oynatma listesi ve görüntülenme verileri API ile bağlandığında bu alan gerçek içerikle doldurulacaktır.</p><button className="inline-expand">Açıklamanın tamamı <span>⌄</span></button></div>
          <section className="comments-preview"><div className="comments-head"><h2>Yorumlar <span>·</span> 248</h2><button><MessageCircle size={15} /> Sıralama</button></div><div className="comment-placeholder"><div className="creator-avatar" style={{ background: "#3d6c64" }}>A</div><div><strong>Yorum alanı hazırlanıyor</strong><p>Hesap ve yorum API'si tamamlandığında topluluk yorumları burada görünecek.</p></div></div><div className="comments-disabled-note"><Flag size={14} /> Topluluk güvenliği ve raporlama ilk sürümün bir parçası olacak.</div></section>
        </div>
        <aside className="watch-sidebar"><div className="sidebar-heading"><strong>Sıradaki keşifler</strong><Link href="/">Tümünü gör</Link></div>{suggestions.map((item) => <Link href="/" className="up-next-card" key={item.title}><div className="up-next-thumb" style={{ backgroundImage: "url(" + item.poster + ")" }}><span>{item.duration}</span></div><div><strong>{item.title}</strong><span>{item.channel}</span><small>Örnek video</small></div></Link>)}</aside>
      </div>
    </div>
  );
}
