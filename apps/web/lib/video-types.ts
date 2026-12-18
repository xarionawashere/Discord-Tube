export type VideoCardData = {
  id: string;
  title: string;
  channel: string;
  avatar: string;
  views: string;
  age: string;
  duration: string;
  category: string;
  poster: string;
  likes: string;
  featured?: boolean;
};

export type WatchSuggestion = {
  title: string;
  channel: string;
  duration: string;
  poster: string;
};
