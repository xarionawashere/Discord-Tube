import Link from "next/link";
import { Clapperboard, MoveRight } from "lucide-react";

export function CreatorCallToAction() {
  return (
    <section className="creator-cta">
      <div className="creator-cta-icon"><Clapperboard size={26} /></div>
      <div className="creator-cta-copy">
        <span className="section-kicker">SIRADAKİ HİKÂYE SENİN</span>
        <h2>İzlemek güzel.<br /><span>Üretmek daha güzel.</span></h2>
        <p>Kanalını oluştur, videonu hazırla ve kendi topluluğunu kurmaya ilk adımı at.</p>
      </div>
      <Link href="/studio" className="button-primary">
        İçerik stüdyosuna git <MoveRight size={16} />
      </Link>
      <div className="creator-cta-orb" />
    </section>
  );
}
