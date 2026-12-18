import { ArrowDownRight, BadgeCheck } from "lucide-react";

export function DiscoveryStats() {
  return (
    <section className="discovery-stats" aria-label="Platform özellikleri">
      <div className="discovery-stat">
        <span className="stat-number">01</span>
        <div><strong>Üretici odaklı</strong><span>İyi içerik öne çıkar.</span></div>
      </div>
      <div className="discovery-stat">
        <span className="stat-number">∞</span>
        <div><strong>Keşif alanı</strong><span>Her kategoride yeni bir dünya.</span></div>
      </div>
      <div className="discovery-stat">
        <span className="stat-number"><BadgeCheck size={22} /></span>
        <div><strong>Topluluk temelli</strong><span>Katkı, güven ve şeffaflık.</span></div>
      </div>
      <div className="stats-note">
        <span className="status-indicator" />
        ÜRÜN ÖN İZLEMESİ
        <ArrowDownRight size={16} />
      </div>
    </section>
  );
}
