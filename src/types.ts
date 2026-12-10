export type PrayerPeriod = 'subuh' | 'dzuhur' | 'ashar' | 'maghrib' | 'isya';

export type WeatherCondition = 'clear_day' | 'hot' | 'cloudy' | 'rain' | 'clear_night';

export type ActiveView = 'home' | 'quran' | 'prayer' | 'guide' | 'qibla' | 'dzikir' | 'hijri' | 'infaq';

export interface CityItem {
  id: string;
  lokasi: string;
}

export interface PrayerSchedule {
  id: string;
  lokasi: string;
  daerah: string;
  jadwal: {
    tanggal: string;
    imsak: string;
    subuh: string;
    terbit: string;
    dhuha: string;
    dzuhur: string;
    ashar: string;
    maghrib: string;
    isya: string;
    date: string;
  };
}

export interface MonthlyPrayerDay {
  tanggal: string;
  imsak: string;
  subuh: string;
  terbit: string;
  dhuha: string;
  dzuhur: string;
  ashar: string;
  maghrib: string;
  isya: string;
  date: string;
}

export interface WeatherData {
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  isDay: boolean;
  precipitation: number;
  rain: number;
  weatherCode: number;
  cloudCover: number;
  windSpeed: number;
}

export interface QuranChapter {
  id: number;
  revelation_place: string;
  name_simple: string;
  name_arabic: string;
  verses_count: number;
  pages: [number, number];
  translated_name?: {
    language_name: string;
    name: string;
  };
}

export interface QuranWord {
  id: number;
  charType: string;
  text: string;
  lineNumber: number;
}

export interface QuranVerse {
  id: number;
  surahId: number;
  surahName: string;
  surahNameArabic: string;
  surahTranslated: string;
  versesCount?: number;
  revelationPlace?: string;
  bismillahPre: boolean;
  verseNumber: number;
  verseKey: string;
  juzNumber: number;
  hizbNumber: number;
  rubElHizbNumber?: number;
  rukuNumber?: number;
  rukuEnd?: boolean;
  sajdahNumber?: number | null;
  textUthmani: string;
  translation: string;
  words: QuranWord[];
}

export interface QuranPageData {
  pageNumber: number;
  juzNumber: number;
  hizbNumber: number;
  verses: QuranVerse[];
}

export interface BookmarkItem {
  page: number;
  label: string;
  savedAt: string;
}

export interface InfaqRecord {
  id: string;
  program: string;
  amount: number;
  date: string;
  note: string;
}
