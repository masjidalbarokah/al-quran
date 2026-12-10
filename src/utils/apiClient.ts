import type {
  CityItem,
  MonthlyPrayerDay,
  PrayerSchedule,
  QuranChapter,
  QuranPageData,
  WeatherData,
} from '../types';

const FALLBACK_CITIES: CityItem[] = [
  { id: '1301', lokasi: 'KOTA JAKARTA' },
  { id: '1219', lokasi: 'KOTA BANDUNG' },
  { id: '1638', lokasi: 'KOTA SURABAYA' },
  { id: '1505', lokasi: 'KOTA YOGYAKARTA' },
  { id: '1421', lokasi: 'KOTA SEMARANG' },
  { id: '0228', lokasi: 'KOTA MEDAN' },
  { id: '2622', lokasi: 'KOTA MAKASSAR' },
  { id: '1209', lokasi: 'KAB. INDRAMAYU' },
];

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();

function getCached<T>(key: string): T | null {
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  return entry.data as T;
}

function setCached<T>(key: string, data: T, ttlMs: number): void {
  memoryCache.set(key, { data, expiresAt: Date.now() + ttlMs });
}

let backendAvailable: boolean | null = null;

export function isBackendAvailable(): boolean {
  if (backendAvailable !== null) return backendAvailable;
  if (typeof window !== 'undefined') {
    const host = window.location.hostname.toLowerCase();
    if (host.endsWith('github.io') || host.endsWith('pages.dev') || host.endsWith('netlify.app')) {
      backendAvailable = false;
      return false;
    }
  }
  return true;
}

export function markBackendUnavailable(): void {
  backendAvailable = false;
}

async function tryBackendJson<T>(url: string, signal?: AbortSignal): Promise<T | null> {
  if (!isBackendAvailable()) return null;
  try {
    const res = await fetch(url, { signal });
    const ct = res.headers.get('content-type') || '';
    if (res.status === 404 || (!ct.includes('application/json') && res.ok)) {
      backendAvailable = false;
      return null;
    }
    if (!res.ok) {
      return null;
    }
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    return null;
  }
}

async function fetchExternalJson<T>(url: string, timeoutMs = 12000, signal?: AbortSignal): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  signal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}

export async function fetchCities(): Promise<CityItem[]> {
  const cacheKey = 'cities_all';
  const cached = getCached<CityItem[]>(cacheKey);
  if (cached) return cached;

  const backend = await tryBackendJson<{ cities?: CityItem[] }>('/api/cities');
  if (Array.isArray(backend?.cities) && backend.cities.length > 0) {
    setCached(cacheKey, backend.cities, 1000 * 60 * 60 * 12);
    return backend.cities;
  }

  try {
    const payload = await fetchExternalJson<{
      status?: boolean;
      data?: CityItem[];
    }>('https://api.myquran.com/v2/sholat/kota/semua');
    const cities = Array.isArray(payload?.data) && payload.data.length > 0 ? payload.data : FALLBACK_CITIES;
    setCached(cacheKey, cities, 1000 * 60 * 60 * 12);
    return cities;
  } catch {
    return FALLBACK_CITIES;
  }
}

export async function fetchPrayerTimes(cityId: string): Promise<PrayerSchedule | null> {
  const cleanId = String(cityId || '1301').replace(/[^a-zA-Z0-9_-]/g, '') || '1301';
  const now = new Date();
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');

  const cacheKey = `prayer_${cleanId}_${year}_${month}_${day}`;
  const cached = getCached<PrayerSchedule>(cacheKey);
  if (cached) return cached;

  const backend = await tryBackendJson<PrayerSchedule>(
    `/api/prayer-times?cityId=${encodeURIComponent(cleanId)}`
  );
  if (backend?.jadwal) {
    setCached(cacheKey, backend, 1000 * 60 * 30);
    return backend;
  }

  const payload = await fetchExternalJson<{
    status?: boolean;
    data?: PrayerSchedule;
  }>(`https://api.myquran.com/v2/sholat/jadwal/${cleanId}/${year}/${month}/${day}`);

  if (!payload?.status || !payload?.data?.jadwal) {
    return null;
  }
  setCached(cacheKey, payload.data, 1000 * 60 * 30);
  return payload.data;
}

export async function fetchPrayerMonth(
  cityId: string,
  year: number,
  month: string
): Promise<MonthlyPrayerDay[]> {
  const cleanId = String(cityId || '1301').replace(/[^a-zA-Z0-9_-]/g, '') || '1301';
  const cleanYear = String(year).replace(/\D/g, '').slice(0, 4);
  const cleanMonth = String(month).replace(/\D/g, '').padStart(2, '0').slice(0, 2);

  const cacheKey = `prayer_month_${cleanId}_${cleanYear}_${cleanMonth}`;
  const cached = getCached<MonthlyPrayerDay[]>(cacheKey);
  if (cached) return cached;

  const backend = await tryBackendJson<{ jadwal?: MonthlyPrayerDay[] }>(
    `/api/prayer-month?cityId=${encodeURIComponent(cleanId)}&year=${cleanYear}&month=${cleanMonth}`
  );
  if (Array.isArray(backend?.jadwal)) {
    setCached(cacheKey, backend.jadwal, 1000 * 60 * 60 * 6);
    return backend.jadwal;
  }

  const payload = await fetchExternalJson<{
    status?: boolean;
    data?: { jadwal?: MonthlyPrayerDay[] };
  }>(`https://api.myquran.com/v2/sholat/jadwal/${cleanId}/${cleanYear}/${cleanMonth}`);

  const jadwal = Array.isArray(payload?.data?.jadwal) ? payload.data.jadwal : [];
  if (jadwal.length > 0) {
    setCached(cacheKey, jadwal, 1000 * 60 * 60 * 6);
  }
  return jadwal;
}

export async function fetchWeather(lat: number, lon: number): Promise<WeatherData | null> {
  const safeLat = Number.isFinite(lat) && lat >= -90 && lat <= 90 ? lat : -6.2088;
  const safeLon = Number.isFinite(lon) && lon >= -180 && lon <= 180 ? lon : 106.8456;

  const cacheKey = `weather_${safeLat.toFixed(2)}_${safeLon.toFixed(2)}`;
  const cached = getCached<WeatherData>(cacheKey);
  if (cached) return cached;

  const backend = await tryBackendJson<WeatherData>(
    `/api/weather?lat=${safeLat}&lon=${safeLon}`
  );
  if (backend && typeof backend.temperature === 'number') {
    setCached(cacheKey, backend, 1000 * 60 * 10);
    return backend;
  }

  const payload = await fetchExternalJson<{
    current?: {
      temperature_2m: number;
      apparent_temperature: number;
      relative_humidity_2m: number;
      is_day: number;
      precipitation: number;
      rain: number;
      weather_code: number;
      cloud_cover: number;
      wind_speed_10m: number;
    };
  }>(
    `https://api.open-meteo.com/v1/forecast?latitude=${safeLat}&longitude=${safeLon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,is_day,precipitation,rain,weather_code,cloud_cover,wind_speed_10m&timezone=auto`
  );

  if (!payload?.current) return null;
  const c = payload.current;
  const result: WeatherData = {
    temperature: c.temperature_2m,
    apparentTemperature: c.apparent_temperature,
    humidity: c.relative_humidity_2m,
    isDay: c.is_day === 1,
    precipitation: c.precipitation,
    rain: c.rain,
    weatherCode: c.weather_code,
    cloudCover: c.cloud_cover,
    windSpeed: c.wind_speed_10m,
  };
  setCached(cacheKey, result, 1000 * 60 * 10);
  return result;
}

interface RawChapterItem extends QuranChapter {
  bismillah_pre?: boolean;
}

export async function fetchQuranChapters(): Promise<QuranChapter[]> {
  const cacheKey = 'quran_chapters_id';
  const cached = getCached<QuranChapter[]>(cacheKey);
  if (cached) return cached;

  const backend = await tryBackendJson<{ chapters?: RawChapterItem[] }>('/api/quran/chapters');
  if (Array.isArray(backend?.chapters) && backend.chapters.length > 0) {
    setCached(cacheKey, backend.chapters, 1000 * 60 * 60 * 24);
    return backend.chapters;
  }

  const payload = await fetchExternalJson<{ chapters?: RawChapterItem[] }>(
    'https://api.quran.com/api/v4/chapters?language=id'
  );
  const chapters = Array.isArray(payload?.chapters) ? payload.chapters : [];
  if (chapters.length > 0) {
    setCached(cacheKey, chapters, 1000 * 60 * 60 * 24);
  }
  return chapters;
}

export async function fetchVersePage(
  surah: number,
  ayah: number
): Promise<{ verseKey: string; pageNumber: number }> {
  const backend = await tryBackendJson<{ verseKey?: string; pageNumber?: number }>(
    `/api/quran/verse-page?surah=${surah}&ayah=${ayah}`
  );
  if (backend?.pageNumber && Number.isInteger(backend.pageNumber)) {
    return {
      verseKey: backend.verseKey || `${surah}:${ayah}`,
      pageNumber: backend.pageNumber,
    };
  }

  const verseKey = `${surah}:${ayah}`;
  const payload = await fetchExternalJson<{
    verse?: { verse_key?: string; page_number?: number };
  }>(`https://api.quran.com/api/v4/verses/by_key/${verseKey}?fields=page_number,verse_key`);

  const pageNumber = payload?.verse?.page_number;
  if (!pageNumber || !Number.isInteger(pageNumber)) {
    throw new Error('Ayat tidak ditemukan.');
  }
  return {
    verseKey: payload.verse?.verse_key || verseKey,
    pageNumber,
  };
}

export async function fetchQuranPage(pageNum: number): Promise<QuranPageData> {
  const cacheKey = `quran_page_${pageNum}`;
  const cached = getCached<QuranPageData>(cacheKey);
  if (cached) return cached;

  const backend = await tryBackendJson<QuranPageData>(`/api/quran/page/${pageNum}`);
  if (backend?.verses && Array.isArray(backend.verses)) {
    setCached(cacheKey, backend, 1000 * 60 * 60 * 24);
    return backend;
  }

  const url = `https://api.quran.com/api/v4/verses/by_page/${pageNum}?words=true&word_fields=text_uthmani,line_number&fields=text_uthmani,verse_key,juz_number,hizb_number,rub_el_hizb_number,ruku_number,sajdah_number,page_number&translations=33&per_page=50`;
  const nextPagePromise =
    pageNum < 604
      ? fetchExternalJson<{ verses?: Array<{ ruku_number?: number }> }>(
          `https://api.quran.com/api/v4/verses/by_page/${pageNum + 1}?per_page=1&fields=ruku_number`,
          8000
        ).catch(() => null)
      : Promise.resolve(null);

  const [payload, nextPageRaw, chapters] = await Promise.all([
    fetchExternalJson<{
      verses?: Array<{
        id: number;
        verse_number: number;
        verse_key: string;
        juz_number: number;
        hizb_number: number;
        rub_el_hizb_number?: number;
        ruku_number?: number;
        sajdah_number?: number | null;
        page_number: number;
        text_uthmani: string;
        words?: Array<{
          id: number;
          position: number;
          char_type_name: string;
          text_uthmani: string;
          line_number: number;
        }>;
        translations?: Array<{
          id: number;
          resource_id: number;
          text: string;
        }>;
      }>;
    }>(url, 14000),
    nextPagePromise,
    fetchQuranChapters().catch(() => [] as RawChapterItem[]),
  ]);

  if (!Array.isArray(payload?.verses)) {
    throw new Error(`Gagal memuat halaman Mushaf ${pageNum}.`);
  }

  const chaptersMap = new Map<number, RawChapterItem>();
  for (const ch of chapters as RawChapterItem[]) {
    chaptersMap.set(ch.id, ch);
  }

  const nextPageFirstRuku = nextPageRaw?.verses?.[0]?.ruku_number ?? null;

  const verses = payload.verses.map((v, idx) => {
    const [surahStr] = v.verse_key.split(':');
    const surahId = Number(surahStr);
    const chap = chaptersMap.get(surahId);
    const rawTranslation = v.translations?.[0]?.text || '';
    const cleanTranslation = rawTranslation
      .replace(/<sup[^>]*>.*?<\/sup>/gi, '')
      .replace(/<[^>]+>/g, '')
      .trim();

    const nextRuku =
      idx < payload.verses!.length - 1
        ? payload.verses![idx + 1].ruku_number ?? null
        : nextPageFirstRuku;
    const rukuEnd =
      v.ruku_number !== undefined && nextRuku !== null
        ? v.ruku_number !== nextRuku
        : pageNum === 604 && idx === payload.verses!.length - 1;

    return {
      id: v.id,
      surahId,
      surahName: chap?.name_simple || `Surah ${surahId}`,
      surahNameArabic: chap?.name_arabic || '',
      surahTranslated: chap?.translated_name?.name || '',
      versesCount: chap?.verses_count,
      revelationPlace: chap?.revelation_place || 'makkah',
      bismillahPre: chap?.bismillah_pre ?? surahId !== 9,
      verseNumber: v.verse_number,
      verseKey: v.verse_key,
      juzNumber: v.juz_number,
      hizbNumber: v.hizb_number,
      rubElHizbNumber: v.rub_el_hizb_number,
      rukuNumber: v.ruku_number,
      rukuEnd,
      sajdahNumber: v.sajdah_number ?? null,
      textUthmani: v.text_uthmani,
      translation: cleanTranslation,
      words: (v.words ?? []).map((w) => ({
        id: w.id,
        charType: w.char_type_name,
        text: w.text_uthmani,
        lineNumber: w.line_number,
      })),
    };
  });

  const result: QuranPageData = {
    pageNumber: pageNum,
    juzNumber: verses[0]?.juzNumber || 1,
    hizbNumber: verses[0]?.hizbNumber || 1,
    verses,
  };

  setCached(cacheKey, result, 1000 * 60 * 60 * 24);
  return result;
}

interface SurahTafsirData {
  surah: number;
  surahName: string;
  surahNameArabic: string;
  jumlahAyat: number;
  tempatTurun: string;
  arti: string;
  tafsir: Array<{ ayat: number; teks: string }>;
}

async function fetchSurahTafsirDirect(
  surahNum: number,
  signal?: AbortSignal
): Promise<SurahTafsirData> {
  const cacheKey = `tafsir_surah_${surahNum}`;
  const cached = getCached<SurahTafsirData>(cacheKey);
  if (cached) return cached;

  const payload = await fetchExternalJson<{
    data?: {
      nomor: number;
      nama: string;
      namaLatin: string;
      jumlahAyat: number;
      tempatTurun: string;
      arti: string;
      tafsir?: Array<{ ayat: number; teks: string }>;
    };
  }>(`https://equran.id/api/v2/tafsir/${surahNum}`, 12000, signal);

  if (!payload?.data || !Array.isArray(payload.data.tafsir)) {
    throw new Error('Gagal memuat tafsir ayat tersebut.');
  }

  const parsed: SurahTafsirData = {
    surah: payload.data.nomor || surahNum,
    surahName: payload.data.namaLatin || `Surah ${surahNum}`,
    surahNameArabic: payload.data.nama || '',
    jumlahAyat: payload.data.jumlahAyat || payload.data.tafsir.length,
    tempatTurun: payload.data.tempatTurun || '',
    arti: payload.data.arti || '',
    tafsir: payload.data.tafsir.map((t) => ({
      ayat: Number(t.ayat),
      teks: String(t.teks || '').trim(),
    })),
  };

  setCached(cacheKey, parsed, 1000 * 60 * 60 * 24);
  return parsed;
}

export async function fetchQuranTafsir(
  surahNum: number,
  ayahNum: number
): Promise<{ teks: string; tempatTurun?: string; arti?: string }> {
  const backend = await tryBackendJson<{
    teks?: string;
    tempatTurun?: string;
    arti?: string;
  }>(`/api/quran/tafsir/${surahNum}?ayah=${ayahNum}`);
  if (backend?.teks) {
    return {
      teks: backend.teks,
      tempatTurun: backend.tempatTurun,
      arti: backend.arti,
    };
  }

  const surahTafsir = await fetchSurahTafsirDirect(surahNum);
  const entry = surahTafsir.tafsir.find((t) => t.ayat === ayahNum);
  if (!entry) {
    throw new Error(`Tafsir untuk ayat ${ayahNum} tidak ditemukan.`);
  }
  return {
    teks: entry.teks,
    tempatTurun: surahTafsir.tempatTurun,
    arti: surahTafsir.arti,
  };
}

function buildTadabburReflection(
  surahLabel: string,
  ayahNumber: number,
  translation: string,
  tafsirText: string
): string {
  const haystack = `${translation} ${tafsirText}`.toLowerCase();

  if (/(salat|sholat|sujud|rukuk|doa|berdoa|tasbih|dzikir|zikir|mengingat allah)/.test(haystack)) {
    return `Melalui QS. ${surahLabel} ayat ${ayahNumber}, mari kita bercermin tentang kedekatan hati kita kepada Allah hari ini. Sudahkah sholat dan doa kita hadir dengan kesadaran penuh, bukan sekadar rutinitas yang terburu-buru?`;
  }
  if (/(infak|sedekah|zakat|harta|menafkahkan|fakir|miskin|yatim)/.test(haystack)) {
    return `QS. ${surahLabel} ayat ${ayahNumber} mengajak kita menengok kembali cara kita memandang harta dan rezeki. Harta sejati bukan sekadar yang kita simpan, melainkan yang ikhlas kita alirkan untuk menolong sesama dan memakmurkan rumah Allah.`;
  }
  if (/(sabar|ujian|cobaan|kesulitan|tawakal|duka|sedih|takut|pertolongan)/.test(haystack)) {
    return `Saat langkah terasa berat, QS. ${surahLabel} ayat ${ayahNumber} mengingatkan bahwa setiap ujian tidak pernah lepas dari pengawasan dan kasih sayang Allah. Mari perkuat kesabaran serta sandarkan hati sepenuhnya kepada pertolongan-Nya.`;
  }
  if (/(syukur|nikmat|mata air|kebun|hujan|bumi|langit|rezeki|makanan|tumbuh)/.test(haystack)) {
    return `Perhatikan sekeliling kita sebagaimana diingatkan dalam QS. ${surahLabel} ayat ${ayahNumber}: air yang mengalir, rezeki yang kita nikmati, dan kehidupan di bumi ini adalah tanda kasih sayang Allah. Sudahkah kita mensyukurinya dengan menjaga amanah dan menjauhi sifat lalai?`;
  }
  if (/(ampun|taubat|tobat|dosa|rahmat|khilaf|kembali kepada)/.test(haystack)) {
    return `QS. ${surahLabel} ayat ${ayahNumber} menjadi cermin lembut bagi jiwa untuk bermuhasabah. Tidak ada hari yang terlambat untuk beristighfar, memperbaiki niat, dan melangkah kembali menuju ampunan serta rahmat Allah.`;
  }
  if (/(orang tua|ibu|bapak|keluarga|saudara|tetangga|adil|jujur|amanah|maaf)/.test(haystack)) {
    return `Melalui QS. ${surahLabel} ayat ${ayahNumber}, mari evaluasi bagaimana sikap, ucapan, dan amanah kita terhadap orang tua, keluarga, serta sesama hari ini. Ketakwaan sejati selalu tercermin dalam akhlak yang lembut dan jujur.`;
  }
  if (/(kiamat|akhirat|hisab|surga|neraka|balasan|amal)/.test(haystack)) {
    return `QS. ${surahLabel} ayat ${ayahNumber} mengingatkan bahwa setiap ucapan, niat, dan amal kecil yang kita kerjakan hari ini akan dipertanggungjawabkan kelak. Mari periksa apakah langkah kita hari ini lebih mendekatkan diri pada ridho-Nya.`;
  }
  return `Melalui QS. ${surahLabel} ayat ${ayahNumber}, mari luangkan waktu sejenak merenungkan pesan Allah bagi hidup kita hari ini: apa satu kebaikan nyata atau perbaikan diri yang bisa segera kita amalkan setelah membaca ayat dan tafsir ini?`;
}

export interface RotatingQuoteResult {
  slot: number;
  arabic: string;
  translation: string;
  source: string;
  tafsir: string;
  tadabbur: string;
}

export async function fetchRotatingQuote(
  slot: number,
  signal?: AbortSignal
): Promise<RotatingQuoteResult | null> {
  const cacheKey = `rotating_quote_${slot}`;
  const cached = getCached<RotatingQuoteResult>(cacheKey);
  if (cached) return cached;

  const backend = await tryBackendJson<RotatingQuoteResult>(
    `/api/quran/rotating-quote?slot=${slot}`,
    signal
  );
  if (backend?.arabic && backend?.translation && backend?.source && backend?.tafsir) {
    setCached(cacheKey, backend, 1000 * 60 * 35);
    return backend;
  }

  try {
    const chapters = await fetchQuranChapters();
    const totalAyahs = chapters.reduce((sum, ch) => sum + (ch.verses_count || 0), 0);
    if (totalAyahs <= 0) return null;

    const globalIndex = (((slot * 2657 + 1049) % totalAyahs) + totalAyahs) % totalAyahs;
    let remaining = globalIndex;
    let chosenSurah = chapters[0];
    let ayahNumber = 1;

    for (const ch of chapters) {
      const count = ch.verses_count || 0;
      if (remaining < count) {
        chosenSurah = ch;
        ayahNumber = remaining + 1;
        break;
      }
      remaining -= count;
    }

    const verseKey = `${chosenSurah.id}:${ayahNumber}`;
    const [versePayload, tafsirSurah] = await Promise.all([
      fetchExternalJson<{
        verse?: {
          text_uthmani?: string;
          translations?: Array<{ text?: string }>;
        };
      }>(
        `https://api.quran.com/api/v4/verses/by_key/${verseKey}?fields=text_uthmani,verse_key&translations=33`,
        10000,
        signal
      ),
      fetchSurahTafsirDirect(chosenSurah.id, signal).catch(() => null),
    ]);

    const arabic = String(versePayload?.verse?.text_uthmani || '').trim();
    const rawTranslation = String(versePayload?.verse?.translations?.[0]?.text || '')
      .replace(/<sup[^>]*>.*?<\/sup>/gi, '')
      .replace(/<[^>]+>/g, '')
      .trim();

    if (!arabic || !rawTranslation) return null;

    const tafsirEntry = tafsirSurah?.tafsir.find((t) => t.ayat === ayahNumber);
    const tafsirText =
      tafsirEntry?.teks?.replace(/\r\n/g, '\n').trim() ||
      `Ayat ke-${ayahNumber} dari Surah ${chosenSurah.name_simple} ini mengajak kita merenungkan petunjuk Allah dalam Al-Qur’an.`;

    const surahLabel = tafsirSurah?.surahName || chosenSurah.name_simple;
    const tadabburText = buildTadabburReflection(
      surahLabel,
      ayahNumber,
      rawTranslation,
      tafsirText
    );

    const result: RotatingQuoteResult = {
      slot,
      arabic,
      translation: `“${rawTranslation}”`,
      source: `QS. ${surahLabel} : ${ayahNumber}`,
      tafsir: tafsirText,
      tadabbur: tadabburText,
    };

    setCached(cacheKey, result, 1000 * 60 * 35);
    return result;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return null;
    }
    return null;
  }
}
