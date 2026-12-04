import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { addLocale } from 'primereact/api'
import {
  getLanguagePreference,
  setLanguagePreference,
  type AppLanguage,
} from './lib/preferences'
import { namespaces, resources } from './translations'

const initialLanguage = getLanguagePreference()

addLocale('ar', {
  firstDayOfWeek: 6,
  dayNames: ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'],
  dayNamesShort: ['أحد', 'إثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'],
  dayNamesMin: ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'],
  monthNames: [
    'يناير',
    'فبراير',
    'مارس',
    'أبريل',
    'مايو',
    'يونيو',
    'يوليو',
    'أغسطس',
    'سبتمبر',
    'أكتوبر',
    'نوفمبر',
    'ديسمبر',
  ],
  monthNamesShort: [
    'ينا',
    'فبر',
    'مار',
    'أبر',
    'ماي',
    'يون',
    'يول',
    'أغس',
    'سبت',
    'أكت',
    'نوف',
    'ديس',
  ],
  today: 'اليوم',
  clear: 'مسح',
})

function applyLanguage(language: string) {
  const selectedLanguage: AppLanguage = language === 'ar' ? 'ar' : 'en'
  setLanguagePreference(selectedLanguage)

  if (typeof document !== 'undefined') {
    document.documentElement.lang = selectedLanguage
    document.documentElement.dir = selectedLanguage === 'ar' ? 'rtl' : 'ltr'
  }
}

i18n.on('languageChanged', applyLanguage)

void i18n.use(initReactI18next).init({
  lng: initialLanguage,
  fallbackLng: 'en',
  ns: [...namespaces],
  defaultNS: 'common',
  resources,
  interpolation: { escapeValue: false },
})

export default i18n
