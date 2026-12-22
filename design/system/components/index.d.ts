// BandUp components: window.BandUp (React 18, classic script). Types are documentation.
import type { ReactNode, MouseEventHandler } from 'react';

export type Level = 'B1' | 'B2' | 'C1' | 'none';

export interface ButtonProps {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'on-brand' | 'on-brand-soft';
  size?: 'sm' | 'md' | 'lg';
  /** Cartoon drop shadow; default on for primary and on-brand. */
  pop?: boolean;
  icon?: ReactNode;
  children?: ReactNode;
  disabled?: boolean;
  type?: 'button' | 'submit' | 'reset';
  onClick?: MouseEventHandler<HTMLButtonElement>;
  className?: string;
  'aria-label'?: string;
}

export interface LevelBadgeProps {
  level?: Level;
  /** /10 score; when level is omitted it is derived with levelFromScore. */
  score?: number;
  estimated?: boolean;
  estimatedLabel?: string;
  label?: string;
  size?: 'md' | 'lg';
}

export interface HeroAction { label: ReactNode; onClick?: () => void; icon?: ReactNode }
export interface HeroCardProps {
  title: ReactNode;
  description?: ReactNode;
  current?: number;
  target?: number;
  /** 0–1; overrides current/target for the bar. */
  progress?: number;
  currentLabel?: string;
  targetLabel?: string;
  meta?: ReactNode[];
  primaryAction?: HeroAction;
  secondaryAction?: HeroAction;
  mascotSrc?: string;
  mascotAlt?: string;
  className?: string;
}

export interface FeedbackSegment { kind?: 'keep' | 'fix' | 'gap'; text: string; fix?: string }
export interface FeedbackSample { level: Level; en: string; vi?: string; note?: ReactNode }
export interface MissingWord { vi: string; en: string; saved?: boolean }
export interface FeedbackCardProps {
  praise: ReactNode;
  mascotSrc?: string;
  segments?: FeedbackSegment[];
  sample?: FeedbackSample;
  upgrade?: FeedbackSample;
  missing?: MissingWord[];
  onSave?: (word: MissingWord) => void;
  attemptLabel?: string;
  sampleLabel?: string;
  upgradeLabel?: string;
  missingLabel?: string;
  className?: string;
}

export declare function Button(props: ButtonProps): JSX.Element;
export declare function LevelBadge(props: LevelBadgeProps): JSX.Element;
export declare function HeroCard(props: HeroCardProps): JSX.Element;
export declare function FeedbackCard(props: FeedbackCardProps): JSX.Element;
export declare function levelFromScore(score?: number | null): Level;
