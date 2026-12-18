import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ChannelActions } from "../../../components/watch/channel-actions";
import { CommentsPreview } from "../../../components/watch/comments-preview";
import { UpNextSidebar } from "../../../components/watch/up-next-sidebar";
import { VideoDescription } from "../../../components/watch/video-description";
import { VideoHeading } from "../../../components/watch/video-heading";
import { VideoPlayerPreview } from "../../../components/watch/video-player-preview";

type WatchPageProps = { params: Promise<{ id: string }> };

export default async function WatchPage({ params }: WatchPageProps) {
  const { id } = await params;
  const title = id === "night-drive"
    ? "Gece yarısı şehir ışıkları — 4K sinematik yolculuk"
    : "Discord Tube video ön izlemesi";

  return (
    <div className="watch-page">
      <div className="watch-back-row">
        <Link href="/" className="back-link"><ArrowLeft size={16} /> Keşfe dön</Link>
        <span className="watch-breadcrumb">VİDEO / İZLEME SAYFASI</span>
      </div>
      <div className="watch-layout">
        <div className="watch-primary">
          <VideoPlayerPreview />
          <VideoHeading title={title} />
          <ChannelActions />
          <VideoDescription />
          <CommentsPreview />
        </div>
        <UpNextSidebar />
      </div>
    </div>
  );
}
