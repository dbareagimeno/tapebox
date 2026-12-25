export interface Session {
  username: string;
  name: string;
  token?: string;
  subsonicSalt: string;
  subsonicToken: string;
  isAdmin: boolean;
  mode: 'sso' | 'password';
}

export interface Song {
  id: string;
  title: string;
  album?: string;
  albumId?: string;
  artist?: string;
  artistId?: string;
  track?: number;
  discNumber?: number;
  year?: number;
  duration: number;
  coverArt?: string;
  starred?: string;
  bitRate?: number;
  suffix?: string;
  size?: number;
  genre?: string;
  playCount?: number;
}

export interface Album {
  id: string;
  name: string;
  artist?: string;
  artistId?: string;
  coverArt?: string;
  songCount: number;
  duration: number;
  year?: number;
  genre?: string;
  starred?: string;
  created?: string;
  playCount?: number;
  song?: Song[];
}

export interface Artist {
  id: string;
  name: string;
  coverArt?: string;
  albumCount?: number;
  starred?: string;
  artistImageUrl?: string;
  album?: Album[];
}

export interface Playlist {
  id: string;
  name: string;
  comment?: string;
  owner?: string;
  public?: boolean;
  songCount: number;
  duration: number;
  created?: string;
  changed?: string;
  coverArt?: string;
  entry?: Song[];
}

export type RepeatMode = 'off' | 'all' | 'one';

export type Route =
  | { view: 'home' }
  | { view: 'search' }
  | { view: 'library'; tab?: 'albums' | 'artists' | 'favorites' | 'playlists' }
  | { view: 'album'; id: string }
  | { view: 'artist'; id: string }
  | { view: 'playlist'; id: string };
