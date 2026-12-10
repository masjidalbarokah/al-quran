import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '1mb' }));

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry<unknown>>();

function getCached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.data as T;
}

function setCached<T>(key: string, data: T, ttlMs: number): void {
  cache.set(key, { data, expiresAt: Date.now() + ttlMs });
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 10000): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'MushafBahriyahApp/1.0',
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${url}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

// 1. Daftar seluruh kota/kabupaten Kemenag RI (via myQuran v2)
app.get('/api/cities', async (_req: Request, res: Response) => {
  try {
    const cacheKey = 'myquran_cities_all';
    const cached = getCached<unknown>(cacheKey);
    if (cached) {
      return res.json(cached);
    }
    const payload = (await fetchJsonWithTimeout('https://api.myquran.com/v2/sholat/kota/semua')) as {
      status?: boolean;
      data?: Array<{ id: string; lokasi: string }>;
    };
    const cities = Array.isArray(payload?.data) ? payload.data : [];
    setCached(cacheKey, { cities }, 1000 * 60 * 60 * 24);
    return res.json({ cities });
  } catch (err) {
    console.error('Error fetching cities:', err);
    return res.status(502).json({
      error: 'Gagal memuat daftar kota Kemenag RI.',
      cities: [
        { id: '1301', lokasi: 'KOTA JAKARTA' },
        { id: '1219', lokasi: 'KOTA BANDUNG' },
        { id: '1638', lokasi: 'KOTA SURABAYA' },
        { id: '1505', lokasi: 'KOTA YOGYAKARTA' },
        { id: '1421', lokasi: 'KOTA SEMARANG' },
        { id: '0228', lokasi: 'KOTA MEDAN' },
        { id: '2622', lokasi: 'KOTA MAKASSAR' },
      ],
    });
  }
});

// 2. Jadwal sholat harian Kemenag RI + fallback koordinat Aladhan jika diperlukan
app.get('/api/prayer-times', async (req: Request, res: Response) => {
  const cityId = String(req.query.cityId || '1301').replace(/[^a-zA-Z0-9_-]/g, '');
  const now = new Date();
  const dateParam = String(req.query.date || '');
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateParam);
  const year = match ? match[1] : String(now.getFullYear());
  const month = match ? match[2] : String(now.getMonth() + 1).padStart(2, '0');
  const day = match ? match[3] : String(now.getDate()).padStart(2, '0');

  const cacheKey = `prayer_${cityId}_${year}_${month}_${day}`;
  const cached = getCached<unknown>(cacheKey);
  if (cached) {
    return res.json(cached);
  }

  try {
    const url = `https://api.myquran.com/v2/sholat/jadwal/${cityId}/${year}/${month}/${day}`;
    const payload = (await fetchJsonWithTimeout(url)) as {
      status?: boolean;
      data?: {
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
      };
    };

    if (!payload?.status || !payload?.data?.jadwal) {
      throw new Error('Invalid myQuran payload');
    }

    setCached(cacheKey, payload.data, 1000 * 60 * 30);
    return res.json(payload.data);
  } catch (err) {
    console.error('Error fetching prayer times:', err);
    return res.status(502).json({ error: 'Gagal memuat jadwal sholat harian.' });
  }
});

// 3. Jadwal sholat bulanan Kemenag RI
app.get('/api/prayer-month', async (req: Request, res: Response) => {
  const cityId = String(req.query.cityId || '1301').replace(/[^a-zA-Z0-9_-]/g, '');
  const now = new Date();
  const year = String(req.query.year || now.getFullYear()).replace(/\D/g, '').slice(0, 4);
  const month = String(req.query.month || String(now.getMonth() + 1).padStart(2, '0'))
    .replace(/\D/g, '')
    .padStart(2, '0')
    .slice(0, 2);

  const cacheKey = `prayer_month_${cityId}_${year}_${month}`;
  const cached = getCached<unknown>(cacheKey);
  if (cached) {
    return res.json(cached);
  }

  try {
    const url = `https://api.myquran.com/v2/sholat/jadwal/${cityId}/${year}/${month}`;
    const payload = (await fetchJsonWithTimeout(url)) as {
      status?: boolean;
      data?: unknown;
    };
    if (!payload?.status || !payload?.data) {
      throw new Error('Invalid monthly payload');
    }
    setCached(cacheKey, payload.data, 1000 * 60 * 60 * 6);
    return res.json(payload.data);
  } catch (err) {
    console.error('Error fetching monthly prayer times:', err);
    return res.status(502).json({ error: 'Gagal memuat jadwal sholat bulanan.' });
  }
});

// 4. Cuaca real-time Open-Meteo berdasarkan koordinat + geocoding balik sederhana
app.get('/api/weather', async (req: Request, res: Response) => {
  const latNum = Number(req.query.lat);
  const lonNum = Number(req.query.lon);
  const lat = Number.isFinite(latNum) && latNum >= -90 && latNum <= 90 ? latNum : -6.2088;
  const lon = Number.isFinite(lonNum) && lonNum >= -180 && lonNum <= 180 ? lonNum : 106.8456;

  const cacheKey = `weather_${lat.toFixed(2)}_${lon.toFixed(2)}`;
  const cached = getCached<unknown>(cacheKey);
  if (cached) {
    return res.json(cached);
  }

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,is_day,precipitation,rain,weather_code,cloud_cover,wind_speed_10m&timezone=auto`;
    const payload = (await fetchJsonWithTimeout(url)) as {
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
    };

    if (!payload?.current) {
      throw new Error('Invalid Open-Meteo response');
    }

    const c = payload.current;
    const result = {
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
    return res.json(result);
  } catch (err) {
    console.error('Error fetching weather:', err);
    return res.status(502).json({ error: 'Gagal memuat data cuaca.' });
  }
});

// 5. Daftar 114 Surah Al-Qur'an (Bahasa Indonesia + Arab + halaman awal)
app.get('/api/quran/chapters', async (_req: Request, res: Response) => {
  const cacheKey = 'quran_chapters_id';
  const cached = getCached<unknown>(cacheKey);
  if (cached) {
    return res.json(cached);
  }

  try {
    const payload = (await fetchJsonWithTimeout(
      'https://api.quran.com/api/v4/chapters?language=id'
    )) as {
      chapters?: unknown[];
    };
    if (!Array.isArray(payload?.chapters)) {
      throw new Error('Invalid chapters payload');
    }
    setCached(cacheKey, payload, 1000 * 60 * 60 * 24);
    return res.json(payload);
  } catch (err) {
    console.error('Error fetching chapters:', err);
    return res.status(502).json({ error: 'Gagal memuat daftar surah.' });
  }
});

// 5b. Resolve exact Mushaf Bahriyah page (1..604) for a specific Surah + Ayat
app.get('/api/quran/verse-page', async (req: Request, res: Response) => {
  const surah = Number(req.query.surah);
  const ayah = Number(req.query.ayah);
  if (!Number.isInteger(surah) || surah < 1 || surah > 114 || !Number.isInteger(ayah) || ayah < 1) {
    return res.status(400).json({ error: 'Nomor surah (1–114) dan ayat harus valid.' });
  }

  const verseKey = `${surah}:${ayah}`;
  const cacheKey = `quran_verse_page_${verseKey}`;
  const cached = getCached<unknown>(cacheKey);
  if (cached) {
    return res.json(cached);
  }

  try {
    const payload = (await fetchJsonWithTimeout(
      `https://api.quran.com/api/v4/verses/by_key/${verseKey}?fields=page_number,verse_key`
    )) as {
      verse?: {
        verse_key: string;
        page_number: number;
      };
    };

    const pageNumber = payload?.verse?.page_number;
    if (!pageNumber || !Number.isInteger(pageNumber)) {
      return res.status(404).json({ error: 'Ayat tidak ditemukan.' });
    }

    const result = { verseKey: payload.verse?.verse_key || verseKey, pageNumber };
    setCached(cacheKey, result, 1000 * 60 * 60 * 24);
    return res.json(result);
  } catch (err) {
    console.error(`Error resolving verse page for ${verseKey}:`, err);
    return res.status(502).json({ error: 'Gagal mencari halaman ayat tersebut.' });
  }
});

// 6. Halaman Mushaf Standar Bahriyah 15 baris (1..604) lengkap dengan word line_number + terjemahan Kemenag
app.get('/api/quran/page/:page', async (req: Request, res: Response) => {
  const pageNum = Number(req.params.page);
  if (!Number.isInteger(pageNum) || pageNum < 1 || pageNum > 604) {
    return res.status(400).json({ error: 'Nomor halaman harus antara 1 sampai 604.' });
  }

  const cacheKey = `quran_page_v4_${pageNum}`;
  const cached = getCached<unknown>(cacheKey);
  if (cached) {
    return res.json(cached);
  }

  try {
    const url = `https://api.quran.com/api/v4/verses/by_page/${pageNum}?words=true&word_fields=text_uthmani,line_number&fields=text_uthmani,verse_key,juz_number,hizb_number,rub_el_hizb_number,ruku_number,sajdah_number,page_number&translations=33&per_page=50`;
    const nextPagePromise =
      pageNum < 604
        ? fetchJsonWithTimeout(
            `https://api.quran.com/api/v4/verses/by_page/${pageNum + 1}?per_page=1&fields=ruku_number`,
            8000
          ).catch(() => null)
        : Promise.resolve(null);

    const [payloadRaw, nextPageRaw] = await Promise.all([
      fetchJsonWithTimeout(url, 12000),
      nextPagePromise,
    ]);

    const payload = payloadRaw as {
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
    };

    const nextPageFirstRuku =
      (nextPageRaw as { verses?: Array<{ ruku_number?: number }> } | null)?.verses?.[0]
        ?.ruku_number ?? null;

    if (!Array.isArray(payload?.verses)) {
      throw new Error('Invalid verses payload');
    }

    // Also fetch Indonesian chapter metadata to resolve surah headers that begin on this page
    let chaptersMap = getCached<
      Record<
        number,
        {
          nameSimple: string;
          nameArabic: string;
          translatedName: string;
          bismillahPre: boolean;
          versesCount: number;
          revelationPlace: string;
        }
      >
    >('chapters_lookup_map_v2');
    if (!chaptersMap) {
      const chapPayload = (await fetchJsonWithTimeout(
        'https://api.quran.com/api/v4/chapters?language=id'
      )) as {
        chapters?: Array<{
          id: number;
          name_simple: string;
          name_arabic: string;
          bismillah_pre: boolean;
          verses_count?: number;
          revelation_place?: string;
          translated_name?: { name: string };
        }>;
      };
      chaptersMap = {};
      for (const ch of chapPayload.chapters ?? []) {
        chaptersMap[ch.id] = {
          nameSimple: ch.name_simple,
          nameArabic: ch.name_arabic,
          translatedName: ch.translated_name?.name || '',
          bismillahPre: ch.bismillah_pre,
          versesCount: ch.verses_count ?? 0,
          revelationPlace: ch.revelation_place || 'makkah',
        };
      }
      setCached('chapters_lookup_map_v2', chaptersMap, 1000 * 60 * 60 * 24);
    }

    const verses = payload.verses.map((v, idx) => {
      const [surahStr] = v.verse_key.split(':');
      const surahId = Number(surahStr);
      const chap = chaptersMap?.[surahId];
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
        surahName: chap?.nameSimple || `Surah ${surahId}`,
        surahNameArabic: chap?.nameArabic || '',
        surahTranslated: chap?.translatedName || '',
        versesCount: chap?.versesCount,
        revelationPlace: chap?.revelationPlace,
        bismillahPre: chap?.bismillahPre ?? surahId !== 9,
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

    const result = {
      pageNumber: pageNum,
      juzNumber: verses[0]?.juzNumber || 1,
      hizbNumber: verses[0]?.hizbNumber || 1,
      verses,
    };

    setCached(cacheKey, result, 1000 * 60 * 60 * 24);
    return res.json(result);
  } catch (err) {
    console.error(`Error fetching Quran page ${pageNum}:`, err);
    return res.status(502).json({ error: `Gagal memuat halaman Mushaf ${pageNum}.` });
  }
});

interface CachedSurahTafsir {
  surah: number;
  surahName: string;
  surahNameArabic: string;
  jumlahAyat: number;
  tempatTurun: string;
  arti: string;
  tafsir: Array<{ ayat: number; teks: string }>;
}

async function getSurahTafsirCached(surahNum: number): Promise<CachedSurahTafsir> {
  const cacheKey = `quran_tafsir_surah_${surahNum}`;
  const cached = getCached<CachedSurahTafsir>(cacheKey);
  if (cached) return cached;

  const payload = (await fetchJsonWithTimeout(
    `https://equran.id/api/v2/tafsir/${surahNum}`,
    12000
  )) as {
    code?: number;
    data?: {
      nomor: number;
      nama: string;
      namaLatin: string;
      jumlahAyat: number;
      tempatTurun: string;
      arti: string;
      tafsir?: Array<{ ayat: number; teks: string }>;
    };
  };

  if (!payload?.data || !Array.isArray(payload.data.tafsir)) {
    throw new Error('Invalid tafsir payload');
  }

  const surahTafsir: CachedSurahTafsir = {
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

  setCached(cacheKey, surahTafsir, 1000 * 60 * 60 * 24);
  return surahTafsir;
}

// 7. Tafsir Kemenag RI per Surah / Ayat (Bahasa Indonesia via equran.id v2)
app.get('/api/quran/tafsir/:surah', async (req: Request, res: Response) => {
  const surahNum = Number(req.params.surah);
  if (!Number.isInteger(surahNum) || surahNum < 1 || surahNum > 114) {
    return res.status(400).json({ error: 'Nomor surah harus antara 1 sampai 114.' });
  }

  const ayahParam = req.query.ayah !== undefined ? Number(req.query.ayah) : null;
  if (ayahParam !== null && (!Number.isInteger(ayahParam) || ayahParam < 1)) {
    return res.status(400).json({ error: 'Nomor ayat harus berupa bilangan bulat positif.' });
  }

  try {
    const surahTafsir = await getSurahTafsirCached(surahNum);

    if (ayahParam !== null) {
      const entry = surahTafsir.tafsir.find((t) => t.ayat === ayahParam);
      if (!entry) {
        return res.status(404).json({ error: `Tafsir untuk ayat ${ayahParam} tidak ditemukan.` });
      }
      return res.json({
        surah: surahTafsir.surah,
        surahName: surahTafsir.surahName,
        surahNameArabic: surahTafsir.surahNameArabic,
        jumlahAyat: surahTafsir.jumlahAyat,
        tempatTurun: surahTafsir.tempatTurun,
        arti: surahTafsir.arti,
        ayah: entry.ayat,
        teks: entry.teks,
      });
    }

    return res.json(surahTafsir);
  } catch (err) {
    console.error(`Error fetching Tafsir surah ${surahNum}:`, err);
    return res.status(502).json({ error: 'Gagal memuat tafsir ayat tersebut.' });
  }
});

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

// 7b. Kutipan ayat + tafsir otomatis dari seluruh 6.236 ayat Al-Qur'an (berganti tiap 30 menit)
app.get('/api/quran/rotating-quote', async (req: Request, res: Response) => {
  const serverSlot = Math.floor(Date.now() / (30 * 60 * 1000));
  const requestedSlot = Number(req.query.slot);
  const slot =
    Number.isInteger(requestedSlot) && Math.abs(requestedSlot - serverSlot) <= 2
      ? requestedSlot
      : serverSlot;

  const cacheKey = `quran_rotating_quote_v2_${slot}`;
  const cached = getCached<unknown>(cacheKey);
  if (cached) {
    return res.json(cached);
  }

  try {
    let chaptersPayload = getCached<{
      chapters: Array<{ id: number; name_simple: string; verses_count: number }>;
    }>('quran_chapters_id');

    if (!chaptersPayload?.chapters) {
      const fetched = (await fetchJsonWithTimeout(
        'https://api.quran.com/api/v4/chapters?language=id',
        10000
      )) as {
        chapters?: Array<{ id: number; name_simple: string; verses_count: number }>;
      };
      if (!Array.isArray(fetched?.chapters) || fetched.chapters.length === 0) {
        throw new Error('Invalid chapters list');
      }
      setCached('quran_chapters_id', fetched, 1000 * 60 * 60 * 24);
      chaptersPayload = { chapters: fetched.chapters };
    }

    const chapters = chaptersPayload.chapters;
    const totalAyahs = chapters.reduce((sum, ch) => sum + (ch.verses_count || 0), 0);
    if (totalAyahs <= 0) {
      throw new Error('Invalid total ayahs count');
    }

    // Coprime stride (2657) guarantees full cycle across all 6,236 ayahs before repeating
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
    const [verseRaw, tafsirSurah] = await Promise.all([
      fetchJsonWithTimeout(
        `https://api.quran.com/api/v4/verses/by_key/${verseKey}?fields=text_uthmani,verse_key&translations=33`,
        10000
      ),
      getSurahTafsirCached(chosenSurah.id).catch(() => null),
    ]);

    const versePayload = verseRaw as {
      verse?: {
        verse_key?: string;
        text_uthmani?: string;
        translations?: Array<{ text?: string }>;
      };
    };

    const arabic = String(versePayload?.verse?.text_uthmani || '').trim();
    const rawTranslation = String(versePayload?.verse?.translations?.[0]?.text || '')
      .replace(/<sup[^>]*>.*?<\/sup>/gi, '')
      .replace(/<[^>]+>/g, '')
      .trim();

    if (!arabic || !rawTranslation) {
      throw new Error(`Incomplete verse data for ${verseKey}`);
    }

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

    const result = {
      slot,
      verseKey,
      arabic,
      translation: `“${rawTranslation}”`,
      source: `QS. ${surahLabel} : ${ayahNumber}`,
      tafsir: tafsirText,
      tadabbur: tadabburText,
    };

    setCached(cacheKey, result, 1000 * 60 * 35);
    return res.json(result);
  } catch (err) {
    console.error('Error building rotating Quran quote:', err);
    return res.status(502).json({ error: 'Gagal memuat kutipan ayat Al-Qur’an.' });
  }
});

function splitTextForTts(text: string, maxChars = 1500): string[] {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];
  if (normalized.length <= maxChars) return [normalized];

  const paragraphs = normalized
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const chunks: string[] = [];
  let current = '';

  const pushSentenceChunks = (paragraph: string) => {
    const sentences = paragraph.split(/(?<=[.!?])\s+/);
    for (const sentence of sentences) {
      if (!sentence) continue;
      if (sentence.length > maxChars) {
        if (current) {
          chunks.push(current.trim());
          current = '';
        }
        for (let i = 0; i < sentence.length; i += maxChars) {
          chunks.push(sentence.slice(i, i + maxChars).trim());
        }
        continue;
      }
      if (current.length + sentence.length + 1 > maxChars) {
        if (current) chunks.push(current.trim());
        current = sentence;
      } else {
        current = current ? `${current} ${sentence}` : sentence;
      }
    }
  };

  for (const para of paragraphs) {
    if (para.length > maxChars) {
      if (current) {
        chunks.push(current.trim());
        current = '';
      }
      pushSentenceChunks(para);
      continue;
    }
    if (current.length + para.length + 2 > maxChars) {
      if (current) chunks.push(current.trim());
      current = para;
    } else {
      current = current ? `${current}\n${para}` : para;
    }
  }

  if (current.trim()) {
    chunks.push(current.trim());
  }
  return chunks;
}

function extractWavPcmData(wav: Buffer): {
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
  pcm: Buffer;
} {
  if (wav.length < 44 || wav.toString('ascii', 0, 4) !== 'RIFF') {
    return { sampleRate: 24000, channels: 1, bitsPerSample: 16, pcm: wav };
  }
  let channels = 1;
  let sampleRate = 24000;
  let bitsPerSample = 16;
  let offset = 12;

  while (offset + 8 <= wav.length) {
    const chunkId = wav.toString('ascii', offset, offset + 4);
    const chunkSize = wav.readUInt32LE(offset + 4);
    if (chunkId === 'fmt ' && offset + 24 <= wav.length) {
      channels = wav.readUInt16LE(offset + 10);
      sampleRate = wav.readUInt32LE(offset + 12);
      bitsPerSample = wav.readUInt16LE(offset + 22);
    } else if (chunkId === 'data') {
      const start = offset + 8;
      const end = Math.min(wav.length, start + chunkSize);
      return { sampleRate, channels, bitsPerSample, pcm: wav.subarray(start, end) };
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }

  return { sampleRate, channels, bitsPerSample, pcm: wav.subarray(44) };
}

function buildWavFromPcm(
  pcmChunks: Buffer[],
  sampleRate = 24000,
  channels = 1,
  bitsPerSample = 16
): Buffer {
  const pcmData = Buffer.concat(pcmChunks);
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);

  header.write('RIFF', 0, 4, 'ascii');
  header.writeUInt32LE(36 + pcmData.length, 4);
  header.write('WAVE', 8, 4, 'ascii');
  header.write('fmt ', 12, 4, 'ascii');
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36, 4, 'ascii');
  header.writeUInt32LE(pcmData.length, 40);

  return Buffer.concat([header, pcmData]);
}

// 7c. Audio narasi Tafsir Ayat & Tadabbur menggunakan Gemini Text-to-Speech
app.post('/api/quran/tafsir-audio', async (req: Request, res: Response) => {
  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({
      error: 'Layanan audio tafsir belum aktif karena API key belum tersedia pada server.',
    });
  }

  const body = (req.body || {}) as {
    source?: unknown;
    translation?: unknown;
    tafsir?: unknown;
    tadabbur?: unknown;
  };

  const source = String(body.source || '').trim().slice(0, 120);
  const translation = String(body.translation || '')
    .replace(/[“”"]/g, '')
    .trim()
    .slice(0, 1500);
  const tafsir = String(body.tafsir || '').trim().slice(0, 10000);
  const tadabbur = String(body.tadabbur || '').trim().slice(0, 2000);

  if (!tafsir) {
    return res.status(400).json({ error: 'Teks tafsir tidak boleh kosong.' });
  }

  const narrationSections = [
    source ? `Tafsir ${source}.` : 'Tafsir ayat Al-Qur’an.',
    translation ? `Artinya: ${translation}.` : '',
    tafsir,
    tadabbur ? `Tadabbur dan refleksi diri. ${tadabbur}` : '',
  ].filter(Boolean);

  const fullScript = narrationSections.join('\n\n');
  const scriptHash = crypto.createHash('sha256').update(fullScript).digest('hex').slice(0, 24);
  const cacheKey = `tafsir_tts_wav_${scriptHash}`;

  const cachedWav = getCached<Buffer>(cacheKey);
  if (cachedWav) {
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Cache-Control', 'public, max-age=1800');
    return res.send(cachedWav);
  }

  try {
    const chunks = splitTextForTts(fullScript, 1500);
    const wavClips: Buffer[] = [];

    for (const chunkText of chunks) {
      const response = await ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: chunkText,
                speechMetadata: {
                  style:
                    'Tenang, hangat, jelas, dan khidmat dalam Bahasa Indonesia seperti membaca tafsir Al-Qur’an',
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        throw new Error('Model TTS tidak mengembalikan data audio.');
      }
      wavClips.push(Buffer.from(base64Audio, 'base64'));
    }

    let finalWav: Buffer;
    if (wavClips.length === 1) {
      finalWav = wavClips[0];
    } else {
      const firstInfo = extractWavPcmData(wavClips[0]);
      const pcmBuffers = wavClips.map((clip) => extractWavPcmData(clip).pcm);
      finalWav = buildWavFromPcm(
        pcmBuffers,
        firstInfo.sampleRate,
        firstInfo.channels,
        firstInfo.bitsPerSample
      );
    }

    setCached(cacheKey, finalWav, 1000 * 60 * 35);
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Cache-Control', 'public, max-age=1800');
    return res.send(finalWav);
  } catch (err: unknown) {
    console.error('Error generating Tafsir TTS audio:', err);
    const errMsg = err instanceof Error ? err.message : 'Gagal membuat audio tafsir.';
    const status =
      typeof (err as { status?: unknown })?.status === 'number'
        ? (err as { status: number }).status
        : 502;
    return res.status(status >= 400 && status < 600 ? status : 502).json({
      error:
        status === 429
          ? 'Batas kuota audio sementara tercapai. Silakan coba lagi sebentar lagi.'
          : status === 403 || status === 400
            ? 'Konfigurasi API key untuk audio tafsir belum valid.'
            : `Gagal memutar audio tafsir (${errMsg}).`,
    });
  }
});

// 8. Ambil data CSV publik dari Google Sheets berdasarkan Spreadsheet ID (anti-SSRF strict allowlist)
app.get('/api/sheets/public-csv', async (req: Request, res: Response) => {
  const rawId = String(req.query.spreadsheetId || '').trim();
  const rawGid = String(req.query.gid || '0').trim();

  if (!/^[a-zA-Z0-9_-]{15,120}$/.test(rawId)) {
    return res.status(400).json({ error: 'ID Google Spreadsheet tidak valid.' });
  }
  const gid = /^\d+$/.test(rawGid) ? rawGid : '0';

  const exportUrl = `https://docs.google.com/spreadsheets/d/${rawId}/export?format=csv&gid=${gid}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(exportUrl, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': 'AlBarokahApp/1.0',
      },
    });
    if (!response.ok) {
      return res.status(response.status === 401 || response.status === 403 ? 403 : 502).json({
        error:
          'Spreadsheet belum dibuka untuk publik. Silakan bagikan akses lihat publik atau masuk dengan akun Google Anda.',
      });
    }
    const contentType = response.headers.get('content-type') || '';
    const csvText = await response.text();
    if (contentType.includes('text/html') || csvText.trim().startsWith('<!DOCTYPE')) {
      return res.status(403).json({
        error:
          'Spreadsheet masih bersifat privat. Silakan masuk dengan Google atau atur akses link menjadi "Siapa saja yang memiliki link dapat melihat".',
      });
    }
    return res.json({ csvText });
  } catch (err) {
    console.error('Error fetching public spreadsheet CSV:', err);
    return res.status(502).json({ error: 'Gagal menghubungi Google Sheets.' });
  } finally {
    clearTimeout(timer);
  }
});

// Serve frontend (Vite middleware in development, static dist in production)
async function startServer() {
  const audioDir = path.resolve(__dirname, 'public', 'audio');
  if (fs.existsSync(audioDir)) {
    app.use('/audio', express.static(audioDir, { acceptRanges: true }));
  }

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
