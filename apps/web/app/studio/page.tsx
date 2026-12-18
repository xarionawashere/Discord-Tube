import type { Metadata } from "next";
import { ArrowLeft, BadgeCheck, ChartNoAxesCombined, CircleHelp, Clapperboard, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";
import { Uploader } from "./uploader";

export const metadata: Metadata = { title: "İçerik stüdyosu" };

export default function StudioPage() {
  return (
    <div className="studio-page">
      <div className="watch-back-row"><Link href="/" className="back-link"><ArrowLeft size={16} /> Ana sayfaya dön</Link><span className="watch-breadcrumb">ÜRETİCİ ALANI / STÜDYO</span></div>
      <div className="studio-heading"><div><div className="section-kicker"><Sparkles size={14} /> CREATOR STUDIO</div><h1>İçerik <span>stüdyosu.</span></h1><p>Videonu hazırla, detaylarını düzenle ve yayına giden yolunu takip et.</p></div><div className="studio-preview-label"><span className="status-indicator" /> STÜDYO ÖN İZLEMESİ</div></div>
      <div className="studio-stats"><div><span>Yüklenen videolar</span><strong>—</strong><small>Hesap bağlantısı bekleniyor</small></div><div><span>Toplam izlenme</span><strong>—</strong><small>Analitik henüz bağlı değil</small></div><div><span>Kanal sağlığı</span><strong className="studio-state"><ShieldCheck size={19} /> Hazırlanıyor</strong><small>Moderasyon kurallarıyla uyumlu</small></div></div>
      <div className="studio-content-grid"><section className="studio-panel upload-panel"><div className="panel-heading"><div><h2>Yeni video</h2><p>Video dosyanı seçerek yerel ön izlemeyi başlat.</p></div><Clapperboard size={21} /></div><Uploader /></section>
        <aside className="studio-side-stack"><div className="studio-panel"><div className="panel-heading"><div><h2>Yayın kontrolü</h2><p>Yayımlamadan önce kontrol edilecekler.</p></div><BadgeCheck size={20} /></div><ul className="checklist"><li><span className="check-pending">1</span><div><strong>Dosya doğrulama</strong><small>Format ve boyut kontrolü API aşamasında bağlanacak.</small></div></li><li><span className="check-pending">2</span><div><strong>İşleme ve küçük resim</strong><small>FFmpeg işleme kuyruğuyla tamamlanacak.</small></div></li><li><span className="check-pending">3</span><div><strong>Topluluk kuralları</strong><small>Gerektiğinde moderasyon onayı istenecek.</small></div></li></ul></div>
        <div className="studio-tip"><div className="tip-icon"><ChartNoAxesCombined size={17} /></div><div><strong>İyi içerik, iyi sunumla başlar.</strong><p>Başlık, açıklama ve küçük resim video keşfedilirken fark yaratır.</p><Link href="/">Keşif sayfasını incele ↗</Link></div><CircleHelp className="tip-watermark" size={42} /></div></aside></div>
    </div>
  );
}
