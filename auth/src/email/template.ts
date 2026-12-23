/** Vietnamese, then English. */
export type Text = readonly [vi: string, en: string];
export type Content = {
  title: Text;
  body: Text;
  /** The button. Without a path it opens the single-use link of this email. */
  action?: { label: Text; path?: string };
  /** What to do when the reader did not ask for this. */
  note: Text;
  /** Shows when it happened and in which browser. */
  details?: boolean;
  /** Bu says hello. Security mail stays plain. */
  mascot?: boolean;
};
/** Event name to what its email says. */
export type Template = Record<string, Content>;
