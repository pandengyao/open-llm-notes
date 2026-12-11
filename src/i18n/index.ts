import zh from './zh';

export type Locale = 'zh';
const dict = { zh } as const;

export function t(locale: Locale = 'zh') {
  return dict[locale];
}
