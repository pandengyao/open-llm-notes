import zh from './zh';
import en from './en';

export type Locale = 'zh' | 'en';
const dict = { zh, en } as const;

export function t(locale: Locale = 'zh') {
  return dict[locale];
}
