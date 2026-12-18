import type { VideoCardData, WatchSuggestion } from "./video-types";

export const demoVideos: VideoCardData[] = [
  { id: "night-drive", title: "Gece yarısı şehir ışıkları — 4K sinematik yolculuk", channel: "Mert'in Kadrajı", avatar: "#6545e8", views: "128 B", age: "2 saat önce", duration: "18:42", category: "SİNEMATİK", poster: "https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=1000&q=85", likes: "98%", featured: true },
  { id: "indie-sessions", title: "Bir odada, tek mikrofonla: canlı akustik seans", channel: "Oda Sessions", avatar: "#d65d6d", views: "42,6 B", age: "5 saat önce", duration: "12:08", category: "MÜZİK", poster: "https://images.unsplash.com/photo-1516280440614-37939bbacd81?auto=format&fit=crop&w=1000&q=85", likes: "96%" },
  { id: "game-worlds", title: "2026'nın en iyi açık dünya oyunları — detaylı inceleme", channel: "Checkpoint", avatar: "#357c69", views: "86 B", age: "1 gün önce", duration: "24:16", category: "OYUN", poster: "https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1000&q=85", likes: "94%" },
  { id: "creative-process", title: "Sıfırdan bir fikir: yaratıcı süreç nasıl işliyor?", channel: "Atölye 01", avatar: "#bd7c31", views: "19,3 B", age: "1 gün önce", duration: "09:34", category: "TASARIM", poster: "https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1000&q=85", likes: "99%" },
  { id: "deep-space", title: "Evrenin sessizliği: uzayın en uzak köşelerine bakış", channel: "Merak Atlası", avatar: "#4274d9", views: "203 B", age: "2 gün önce", duration: "31:05", category: "BİLİM", poster: "https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&fit=crop&w=1000&q=85", likes: "97%" },
  { id: "street-food", title: "İstanbul sokaklarında bir gün: küçük lezzetlerin peşinde", channel: "Lokma Rotası", avatar: "#ad4651", views: "67,1 B", age: "3 gün önce", duration: "15:51", category: "YAŞAM", poster: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1000&q=85", likes: "95%" },
  { id: "code-craft", title: "Bir arayüzü özel hissettiren küçük tasarım kararları", channel: "Pixel Notları", avatar: "#8066dc", views: "31 B", age: "4 gün önce", duration: "14:23", category: "TEKNOLOJİ", poster: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1000&q=85", likes: "98%" },
  { id: "live-stage", title: "Sahnenin arkasında: ışık, ses ve birkaç güzel hata", channel: "Sahne Arkası", avatar: "#ca6c40", views: "54,2 B", age: "5 gün önce", duration: "21:10", category: "KÜLTÜR", poster: "https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=1000&q=85", likes: "93%" }
];

export const demoTopics = ["Tümü", "Teknoloji", "Oyun", "Müzik", "Bilim", "Sinematik", "Eğitim", "Tasarım", "Yaşam"];

export const demoWatchSuggestions: WatchSuggestion[] = [
  {
    title: "Yeni bir bakış açısı",
    channel: "Atölye 01",
    duration: "09:34",
    poster: "https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=500&q=80"
  },
  {
    title: "Evrenin sessizliği",
    channel: "Merak Atlası",
    duration: "31:05",
    poster: "https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&fit=crop&w=500&q=80"
  },
  {
    title: "Sahnenin arkasında",
    channel: "Sahne Arkası",
    duration: "21:10",
    poster: "https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=500&q=80"
  },
  {
    title: "Bir odada, tek mikrofonla",
    channel: "Oda Sessions",
    duration: "12:08",
    poster: "https://images.unsplash.com/photo-1516280440614-37939bbacd81?auto=format&fit=crop&w=500&q=80"
  }
];
