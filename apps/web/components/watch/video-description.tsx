export function VideoDescription() {
  return (
    <section className="watch-description">
      <div className="description-meta">128 B izlenme <span>·</span> 18 Ara 2026</div>
      <p>
        Bu ekran, Discord Tube'un video izleme deneyiminin görsel temelidir.
        Gerçek video varlığı, oynatma listesi ve görüntülenme verileri API ile
        bağlandığında bu alan gerçek içerikle doldurulacaktır.
      </p>
      <button type="button" className="inline-expand">
        Açıklamanın tamamı <span>⌄</span>
      </button>
    </section>
  );
}
