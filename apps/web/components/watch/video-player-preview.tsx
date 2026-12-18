export function VideoPlayerPreview() {
  return (
    <div className="watch-player">
      <div className="watch-player-art" />
      <div className="watch-player-overlay">
        <span className="player-preview-pill">PLATFORM ÖN İZLEMESİ</span>
        <div className="player-symbol">▶</div>
        <strong>Video oynatma altyapısı sıradaki geliştirme aşamasında</strong>
        <span>Gerçek oynatma için yükleme, HLS ve depolama bağlantısı tamamlanmalı.</span>
      </div>
      <div className="watch-player-controls">
        <span>00:00</span>
        <div className="fake-progress"><span /></div>
        <span>--:--</span>
        <span aria-hidden="true">⚙</span>
        <span aria-hidden="true">⛶</span>
      </div>
    </div>
  );
}
