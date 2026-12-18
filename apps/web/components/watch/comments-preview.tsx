import { Flag, MessageCircle } from "lucide-react";

export function CommentsPreview() {
  return (
    <section className="comments-preview">
      <div className="comments-head">
        <h2>Yorumlar <span>·</span> 248</h2>
        <button type="button"><MessageCircle size={15} /> Sıralama</button>
      </div>
      <div className="comment-placeholder">
        <div className="creator-avatar" style={{ background: "#3d6c64" }}>A</div>
        <div>
          <strong>Yorum alanı hazırlanıyor</strong>
          <p>Hesap ve yorum API'si tamamlandığında topluluk yorumları burada görünecek.</p>
        </div>
      </div>
      <div className="comments-disabled-note">
        <Flag size={14} />
        Topluluk güvenliği ve raporlama ilk sürümün bir parçası olacak.
      </div>
    </section>
  );
}
