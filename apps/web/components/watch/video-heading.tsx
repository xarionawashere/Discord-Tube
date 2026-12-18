import { MoreHorizontal } from "lucide-react";

export function VideoHeading({ title }: { title: string }) {
  return (
    <div className="watch-title-row">
      <div>
        <div className="watch-category">SİNEMATİK <span>•</span> TOPLULUK SEÇKİSİ</div>
        <h1>{title}</h1>
      </div>
      <button type="button" className="icon-button" aria-label="Diğer seçenekler">
        <MoreHorizontal size={20} />
      </button>
    </div>
  );
}
