import { Bell, Heart, Share2, ThumbsUp } from "lucide-react";

export function ChannelActions() {
  return (
    <div className="watch-actions-row">
      <div className="watch-channel">
        <div className="creator-avatar large" style={{ background: "#6545e8" }}>M</div>
        <div>
          <strong>Mert'in Kadrajı <span className="verified-mark">✓</span></strong>
          <span>1,24 B takipçi · örnek kanal</span>
        </div>
        <button type="button" className="subscribe-button">
          <Bell size={14} />
          Takip et
        </button>
      </div>
      <div className="watch-action-buttons">
        <button type="button"><ThumbsUp size={16} /> 12,8 B</button>
        <button type="button"><Share2 size={16} /> Paylaş</button>
        <button type="button" aria-label="Beğenilere ekle"><Heart size={16} /></button>
      </div>
    </div>
  );
}
