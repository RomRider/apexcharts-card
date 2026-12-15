import { FrontendLocaleData } from 'custom-card-helpers';

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

// Home Assistant's languages whose week doesn't start on Monday, as the `weekstart` library it uses says
const SUNDAY = ['bn', 'en', 'he', 'hi', 'id', 'ja', 'ko', 'ml', 'pt-BR', 'ta', 'te', 'th', 'ur', 'zh-Hant'];
const SATURDAY = ['ar', 'fa'];

/**
 * The first day of the week in the user's Home Assistant profile, 0 for Sunday. Found as Home Assistant does, so that
 * "this week" is the same as in its own date picker: on Auto, from the language.
 */
export function firstWeekday(locale: FrontendLocaleData | undefined): number {
  const setting: string | undefined = locale?.first_weekday;
  if (setting !== 'language') {
    const day = DAYS.indexOf(setting ?? '');
    return day < 0 ? 1 : day;
  }
  const language = locale?.language ?? '';
  return SUNDAY.includes(language) ? 0 : SATURDAY.includes(language) ? 6 : 1;
}
