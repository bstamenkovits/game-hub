export interface GameEntry {
  /** URL-safe identifier. The game route is `/games/<id>`. */
  readonly id: string;
  readonly title: string;
  /**
   * Full URL path to the icon. Prefix the base path, because the site is not at `/`:
   * `${import.meta.env.BASE_URL}icons/<id>.svg`.
   */
  readonly iconUrl: string;
}
