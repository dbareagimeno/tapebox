export interface Session {
  username: string;
  name: string;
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
  suffix?: string;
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
  genres?: { name: string }[];
  created?: string;
  song?: Song[];
}

export interface Artist {
  id: string;
  name: string;
  coverArt?: string;
  albumCount?: number;
  album?: Album[];
}

export interface Playlist {
  id: string;
  name: string;
  comment?: string;
  owner?: string;
  public?: boolean;
  /** OpenSubsonic: whether the current user is not allowed to change it. */
  readonly?: boolean;
  songCount: number;
  duration: number;
  changed?: string;
  coverArt?: string;
  entry?: Song[];
}

export type RepeatMode = 'off' | 'all' | 'one';

export type LibraryTab = 'albums' | 'artists' | 'favorites' | 'playlists';

export type Route =
  | { view: 'home' }
  | { view: 'search' }
  | { view: 'library'; tab?: LibraryTab }
  | { view: 'requests' }
  | { view: 'album'; id: string }
  | { view: 'artist'; id: string }
  | { view: 'playlist'; id: string };
