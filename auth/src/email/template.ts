import type { ReactElement } from "react";
import type { EmailProps } from "./layout";
export type Template = {
  // event name -> [Vietnamese title, English title]
  titles: Record<string, [string, string]>;
  Body: (props: EmailProps) => ReactElement;
};
