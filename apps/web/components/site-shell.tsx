"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  Bell, Compass, Flame, Film, History, House, ListVideo, LogIn, Menu, Search,
  Sparkles, Upload, Users, X, Clapperboard
} from "lucide-react";

type AuthUser = {
  id: string;
  displayName: string;
  role: "user" | "moderator" | "admin";
  avatarUrl: string | null;
  channel: { id: string; handle: string; displayName: string } | null;
};

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000").replace(/\/+$/, "");

const primaryNav = [
  { label: "Ana sayfa", href: "/", icon: House },
  { label: "Keşfet", href: "/?feed=discover", icon: Compass },
  { label: "Trendler", href: "/?feed=trending", icon: Flame },
  { label: "Kategoriler", href: "/?feed=categories", icon: Film }
];

const libraryNav = [
  { label: "İzleme geçmişi", href: "/?view=history", icon: History },
  { label: "Listelerim", href: "/?view=playlists", icon: ListVideo },
  { label: "Kanallar", href: "/?view=channels", icon: Users }
];

export function SiteShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [account, setAccount] = useState<AuthUser | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(API_BASE_URL + "/api/v1/auth/me", { credentials: "include", cache: "no-store" })
      .then(async (response) => response.ok ? response.json() : null)
      .then((payload: { user?: AuthUser } | null) => {
        if (!cancelled) setAccount(payload?.user ?? null);
      })
      .catch(() => {
        if (!cancelled) setAccount(null);
      });
    return () => { cancelled = true; };
  }, [pathname]);

  async function signOut() {
    try {
      await fetch(API_BASE_URL + "/api/v1/auth/logout", { method: "POST", credentials: "include" });
    } finally {
      setAccount(null);
    }
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = search.trim();
    if (value) window.location.href = "/?q=" + encodeURIComponent(value);
  }

  const navContent = (
    <>
      <div className="sidebar-brand-row">
        <Link href="/" className="brand" onClick={() => setMobileOpen(false)}>
          <span className="brand-mark"><Clapperboard size={20} strokeWidth={2.4} /></span>
          <span className="brand-word">discord<span>tube</span><i>.</i></span>
        </Link>
        <button className="icon-button mobile-close" onClick={() => setMobileOpen(false)} aria-label="Menüyü kapat"><X size={19} /></button>
      </div>
      <div className="sidebar-label">KEŞFET</div>
      <nav className="side-nav" aria-label="Ana gezinme">
        {primaryNav.map((item) => {
          const Icon = item.icon;
          const active = item.href === "/" ? pathname === "/" : false;
          return <Link key={item.label} href={item.href} onClick={() => setMobileOpen(false)} className={"nav-link" + (active ? " active" : "")}><Icon size={18} /><span>{item.label}</span>{item.label === "Trendler" ? <span className="nav-live-dot" /> : null}</Link>;
        })}
      </nav>
      <div className="sidebar-divider" />
      <div className="sidebar-label">KÜTÜPHANEM</div>
      <nav className="side-nav" aria-label="Kütüphane">
        {libraryNav.map((item) => {
          const Icon = item.icon;
          return <Link key={item.label} href={item.href} onClick={() => setMobileOpen(false)} className="nav-link"><Icon size={18} /><span>{item.label}</span></Link>;
        })}
      </nav>
      <div className="sidebar-promo">
        <div className="promo-orb"><Sparkles size={17} /></div>
        <p className="promo-title">Sahne senin.</p>
        <p className="promo-copy">İlk videonu yükle, topluluğunu oluşturmaya başla.</p>
        <Link href="/studio" onClick={() => setMobileOpen(false)} className="promo-link">İçerik stüdyosu <span>↗</span></Link>
      </div>
      <div className="sidebar-bottom">
        <span className="status-indicator" /><span>Platform ön izlemesi</span><span className="preview-badge">ALPHA</span>
      </div>
    </>
  );

  return (
    <div className="app-frame">
      <aside className="sidebar desktop-sidebar">{navContent}</aside>
      {mobileOpen ? <div className="mobile-backdrop" onClick={() => setMobileOpen(false)} /> : null}
      <aside className={"sidebar mobile-sidebar" + (mobileOpen ? " open" : "")}>{navContent}</aside>
      <div className="main-column">
        <header className="topbar">
          <button className="icon-button mobile-menu" onClick={() => setMobileOpen(true)} aria-label="Menüyü aç"><Menu size={20} /></button>
          <form className="search-form" role="search" onSubmit={submitSearch}>
            <Search size={18} />
            <input aria-label="Video, kanal veya konu ara" placeholder="Video, kanal veya konu ara..." value={search} onChange={(event) => setSearch(event.target.value)} />
            <kbd>↵</kbd>
          </form>
          <div className="topbar-actions">
            <button className="icon-button notification-button" aria-label="Bildirimler"><Bell size={19} /><span /></button>
            <Link href="/studio" className="upload-button"><Upload size={16} /><span>Video yükle</span></Link>
            {account ? (
              <button className="avatar-button" title={account.displayName + " — çıkış yap"} aria-label={account.displayName + " hesabından çıkış yap"} onClick={() => { void signOut(); }}>
                {account.displayName.trim().slice(0, 1).toLocaleUpperCase("tr-TR") || "D"}
              </button>
            ) : (
              <a className="upload-button" href={API_BASE_URL + "/api/v1/auth/discord"} aria-label="Discord ile giriş yap"><LogIn size={16} /><span>Discord ile giriş</span></a>
            )}
          </div>
        </header>
        <main>{children}</main>
        <footer className="site-footer">
          <span>© 2026 Discord Tube</span><span>İzle. Keşfet. Topluluğunu bul.</span>
          <span className="footer-status"><span className="status-indicator" /> Sistem ön izlemesi</span>
        </footer>
      </div>
    </div>
  );
}
