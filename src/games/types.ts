export interface GameEntry {
  /** URL-safe identifier. The game route is `/games/<id>`. */
  readonly id: string;
  readonly title: string;
  /** Path to the icon, relative to the site root, for example `/icons/snake.svg`. */
  readonly iconUrl: string;
}
