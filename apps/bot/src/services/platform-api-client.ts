export type PublicVideo = {
  title?: string;
  slug?: string;
  channel_name?: string;
  view_count?: string | number;
};

export type VideoLookupResult =
  | { kind: "found"; video: PublicVideo }
  | { kind: "not-found" }
  | { kind: "unavailable" };

export class PlatformApiClient {
  constructor(private readonly apiBaseUrl: string) {}

  async isReady(): Promise<{ ready: boolean; statusCode?: number }> {
    try {
      const response = await fetch(this.apiBaseUrl + "/api/v1/health/ready", {
        signal: AbortSignal.timeout(5000)
      });
      return { ready: response.ok, statusCode: response.status };
    } catch {
      return { ready: false };
    }
  }

  async getPublicVideo(idOrSlug: string): Promise<VideoLookupResult> {
    try {
      const response = await fetch(this.apiBaseUrl + "/api/v1/videos/" + encodeURIComponent(idOrSlug), {
        signal: AbortSignal.timeout(7000)
      });
      if (response.status === 404) return { kind: "not-found" };
      if (!response.ok) return { kind: "unavailable" };
      const video = await response.json() as PublicVideo;
      return { kind: "found", video };
    } catch {
      return { kind: "unavailable" };
    }
  }
}
