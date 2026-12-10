import type { PrayerPeriod, PrayerSchedule, WeatherCondition, WeatherData } from '../types';

export function parseTimeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map((n) => Number(n));
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

export interface PrayerStatus {
  currentPeriod: PrayerPeriod;
  nextPrayerName: string;
  nextPrayerKey: PrayerPeriod;
  nextPrayerTime: string;
  countdownText: string;
}

export function getPrayerStatus(schedule: PrayerSchedule | null, now: Date): PrayerStatus {
  const fallback = {
    subuh: '04:15',
    dzuhur: '11:50',
    ashar: '15:10',
    maghrib: '18:00',
    isya: '19:12',
  };

  const times = schedule?.jadwal ?? fallback;
  const currentSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();

  const entries: Array<{ key: PrayerPeriod; label: string; sec: number; time: string }> = [
    { key: 'subuh', label: 'Subuh', sec: parseTimeToMinutes(times.subuh) * 60, time: times.subuh },
    { key: 'dzuhur', label: 'Dzuhur', sec: parseTimeToMinutes(times.dzuhur) * 60, time: times.dzuhur },
    { key: 'ashar', label: 'Ashar', sec: parseTimeToMinutes(times.ashar) * 60, time: times.ashar },
    { key: 'maghrib', label: 'Maghrib', sec: parseTimeToMinutes(times.maghrib) * 60, time: times.maghrib },
    { key: 'isya', label: 'Isya', sec: parseTimeToMinutes(times.isya) * 60, time: times.isya },
  ];

  let currentPeriod: PrayerPeriod = 'isya';
  for (let i = entries.length - 1; i >= 0; i--) {
    if (currentSec >= entries[i].sec) {
      currentPeriod = entries[i].key;
      break;
    }
  }

  let nextEntry = entries.find((e) => e.sec > currentSec);
  let diffSec = 0;
  if (nextEntry) {
    diffSec = nextEntry.sec - currentSec;
  } else {
    nextEntry = entries[0];
    diffSec = 24 * 3600 - currentSec + nextEntry.sec;
  }

  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  const countdownText = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  return {
    currentPeriod,
    nextPrayerName: nextEntry.label,
    nextPrayerKey: nextEntry.key,
    nextPrayerTime: nextEntry.time,
    countdownText,
  };
}

export function resolveWeatherCondition(
  weather: WeatherData | null,
  period: PrayerPeriod
): { condition: WeatherCondition; label: string } {
  const isNightPeriod = period === 'isya' || period === 'subuh';

  if (!weather) {
    if (isNightPeriod) {
      return { condition: 'clear_night', label: 'Malam Cerah Berbintang' };
    }
    return { condition: 'clear_day', label: 'Cerah' };
  }

  const code = weather.weatherCode;
  const isRainCode =
    weather.rain > 0.1 ||
    weather.precipitation > 0.1 ||
    (code >= 51 && code <= 67) ||
    (code >= 80 && code <= 99);

  if (isRainCode) {
    if (code >= 95) return { condition: 'rain', label: 'Hujan Disertai Petir' };
    return { condition: 'rain', label: 'Hujan' };
  }

  const isCloudyCode = code === 3 || code === 45 || code === 48 || weather.cloudCover >= 75;
  if (isCloudyCode) {
    return { condition: 'cloudy', label: code >= 45 ? 'Berkabut' : 'Berawan Tebal' };
  }

  if (isNightPeriod || !weather.isDay) {
    return { condition: 'clear_night', label: 'Malam Cerah Berbintang' };
  }

  if (weather.temperature >= 30.5 || weather.apparentTemperature >= 33) {
    return { condition: 'hot', label: 'Terik Panas' };
  }

  return { condition: 'clear_day', label: code <= 1 ? 'Cerah' : 'Cerah Berawan' };
}

export function formatIndonesianDate(date: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

const HIJRI_MONTH_NAMES = [
  'Muharram',
  'Safar',
  'Rabiul Awal',
  'Rabiul Akhir',
  'Jumadil Awal',
  'Jumadil Akhir',
  'Rajab',
  'Sya’ban',
  'Ramadhan',
  'Syawal',
  'Dzulqa’dah',
  'Dzulhijjah',
];

const JAVANESE_MONTH_NAMES = [
  'Sura',
  'Sapar',
  'Mulud',
  'Bakda Mulud',
  'Jumadilawal',
  'Jumadilakhir',
  'Rejeb',
  'Ruwah',
  'Pasa',
  'Sawwal',
  'Kapit',
  'Besar',
];

export function formatHijriDate(date: Date): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    }).formatToParts(date);
    const day = Number(parts.find((p) => p.type === 'day')?.value);
    const month = Number(parts.find((p) => p.type === 'month')?.value);
    const year = Number(parts.find((p) => p.type === 'year')?.value);
    if (day && month >= 1 && month <= 12 && year) {
      const hijriMonth = HIJRI_MONTH_NAMES[month - 1];
      const javaMonth = JAVANESE_MONTH_NAMES[month - 1];
      return `${day} ${hijriMonth} (${javaMonth}) ${year} H`;
    }
    return new Intl.DateTimeFormat('id-ID-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  } catch {
    return 'Kalender Hijriah';
  }
}

export function toArabicDigits(num: number | string): string {
  const digits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return String(num).replace(/\d/g, (d) => digits[Number(d)] ?? d);
}

export function calculateQiblaBearing(lat: number, lon: number): {
  bearing: number;
  distanceKm: number;
  cardinal: string;
} {
  const kaabaLat = (21.4225 * Math.PI) / 180;
  const kaabaLon = (39.8262 * Math.PI) / 180;
  const userLat = (lat * Math.PI) / 180;
  const userLon = (lon * Math.PI) / 180;

  const dLon = kaabaLon - userLon;
  const y = Math.sin(dLon) * Math.cos(kaabaLat);
  const x =
    Math.cos(userLat) * Math.sin(kaabaLat) -
    Math.sin(userLat) * Math.cos(kaabaLat) * Math.cos(dLon);
  const rawBearing = (Math.atan2(y, x) * 180) / Math.PI;
  const bearing = (rawBearing + 360) % 360;

  // Haversine distance
  const R = 6371;
  const dLat = kaabaLat - userLat;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(userLat) * Math.cos(kaabaLat) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distanceKm = Math.round(R * c);

  const directions = [
    'Utara',
    'Timur Laut',
    'Timur',
    'Tenggara',
    'Selatan',
    'Barat Daya',
    'Barat',
    'Barat Laut',
  ];
  const cardinal = directions[Math.round(bearing / 45) % 8];

  return { bearing, distanceKm, cardinal };
}

// Approximate coordinates for major Indonesian cities when GPS is unavailable
export const CITY_COORDINATES: Record<string, { lat: number; lon: number; label: string }> = {
  '1301': { lat: -6.2088, lon: 106.8456, label: 'Jakarta' },
  '1219': { lat: -6.9175, lon: 107.6191, label: 'Bandung' },
  '1638': { lat: -7.2575, lon: 112.7521, label: 'Surabaya' },
  '1505': { lat: -7.7956, lon: 110.3695, label: 'Yogyakarta' },
  '1421': { lat: -6.9667, lon: 110.4167, label: 'Semarang' },
  '0228': { lat: 3.5952, lon: 98.6722, label: 'Medan' },
  '2622': { lat: -5.1477, lon: 119.4327, label: 'Makassar' },
  '1709': { lat: -8.6705, lon: 115.2126, label: 'Denpasar' },
  '0412': { lat: -2.9761, lon: 104.7754, label: 'Palembang' },
  '2011': { lat: -3.3186, lon: 114.5944, label: 'Banjarmasin' },
};

export interface AyahQuote {
  arabic: string;
  translation: string;
  source: string;
  tafsir: string;
  tadabbur: string;
}

export const PRAYER_AYAH_QUOTES: Record<PrayerPeriod, AyahQuote> = {
  subuh: {
    arabic: 'وَقُرْآنَ الْفَجْرِ ۖ إِنَّ قُرْآنَ الْفَجْرِ كَانَ مَشْهُودًا',
    translation: '“Sesungguhnya sholat Subuh itu disaksikan (oleh malaikat).”',
    source: "QS. Al-Isra' : 78",
    tafsir:
      "Menurut para ahli tafsir, ayat ini menegaskan keutamaan sholat Subuh dan bacaan Al-Qur'an di waktu fajar. Pada waktu tersebut, malaikat malam dan malaikat siang berkumpul menyaksikan hamba yang mendirikan sholat serta memanjatkan doa di awal hari.",
    tadabbur:
      'Bagaimana cara kita mengawali pagi hari ini? Mari jadikan sholat Subuh tepat waktu dan beberapa ayat Al-Qur’an sebagai pembuka hari sebelum menyentuh kesibukan dunia.',
  },
  dzuhur: {
    arabic: 'فَاذْكُرُونِي أَذْكُرْكُمْ وَاشْكُرُوا لِي وَلَا تَكْفُرُونِ',
    translation: '“Ingatlah kepada-Ku, niscaya Aku ingat kepadamu, dan bersyukurlah kepada-Ku.”',
    source: 'QS. Al-Baqarah : 152',
    tafsir:
      'Ayat ini merupakan janji Allah bagi hamba yang senantiasa mengingat-Nya di tengah kesibukan siang hari melalui sholat, dzikir, dan syukur atas nikmat-Nya. Barang siapa mengingat Allah dengan ketaatan, Allah akan mengingatnya dengan rahmat, pertolongan, dan ampunan.',
    tadabbur:
      'Di tengah padatnya aktivitas hari ini, sudahkah hati kita menyempatkan diri mengingat dan bersyukur kepada Allah? Ingatlah bahwa setiap tarikan napas dan kelancaran urusan adalah bentuk perhatian-Nya kepada kita.',
  },
  ashar: {
    arabic: 'حَافِظُوا عَلَى الصَّلَوَاتِ وَالصَّلَاةِ الْوُسْطَىٰ وَقُومُوا لِلَّهِ قَانِتِينَ',
    translation:
      '“Peliharalah semua sholat dan sholat wustha (Ashar), serta berdirilah untuk Allah dengan khusyuk.”',
    source: 'QS. Al-Baqarah : 238',
    tafsir:
      'Mayoritas ulama menafsirkan "sholat wustha" sebagai sholat Ashar karena letaknya di pertengahan waktu saat manusia sering sibuk bekerja atau beristirahat. Allah memerintahkan agar menjaga waktunya dan berdiri mengerjakannya dengan penuh khusyuk serta ketundukan.',
    tadabbur:
      'Sering kali kesibukan sore atau rasa lelah membuat kita menunda sholat. Refleksi untuk diri kita hari ini: mari hentikan sejenak aktivitas dunia saat panggilan sholat tiba dan hadirkan hati dengan penuh ketundukan.',
  },
  maghrib: {
    arabic: 'فَسُبْحَانَ اللَّهِ حِينَ تُمْسُونَ وَحِينَ تُصْبِحُونَ',
    translation:
      '“Maka bertasbihlah kepada Allah di waktu kamu berada di petang hari dan waktu subuh.”',
    source: 'QS. Ar-Rum : 17',
    tafsir:
      'Ayat ini mengajak mukmin menyucikan dan memuji Allah saat memasuki waktu petang (Maghrib dan Isya) serta saat fajar menyingsing. Pergantian siang menuju malam menjadi pengingat akan kebesaran Allah sekaligus waktu terbaik memperbanyak tasbih dan sholat.',
    tadabbur:
      'Saat matahari tenggelam dan malam tiba, mari lakukan muhasabah atas apa yang telah kita lakukan sepanjang siang. Tutup hari dengan tasbih, syukur, dan istighfar atas segala khilaf.',
  },
  isya: {
    arabic: 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ',
    translation: '“Ingatlah, hanya dengan mengingat Allah hati menjadi tenteram.”',
    source: "QS. Ar-Ra'd : 28",
    tafsir:
      'Penghujung hari adalah saat jiwa mencari ketenangan setelah lelah beraktivitas. Ayat ini menegaskan bahwa ketenteraman hati yang sejati tidak datang semata dari urusan dunia, melainkan dari kedekatan kepada Allah melalui sholat, dzikir, dan tilawah.',
    tadabbur:
      'Jika hati hari ini terasa gelisah atau terbebani oleh urusan dunia, obat sejatinya bukan pelarian sesaat, melainkan kembali mendekat kepada Allah dalam doa, dzikir, dan sujud.',
  },
};

export const ROTATING_AYAH_QUOTES: AyahQuote[] = [
  PRAYER_AYAH_QUOTES.subuh,
  PRAYER_AYAH_QUOTES.dzuhur,
  PRAYER_AYAH_QUOTES.ashar,
  PRAYER_AYAH_QUOTES.maghrib,
  PRAYER_AYAH_QUOTES.isya,
  {
    arabic: 'فَإِنَّ مَعَ الْعُسْرِ يُسْرًا ۝ إِنَّ مَعَ الْعُسْرِ يُسْرًا',
    translation: '“Maka sesungguhnya bersama kesulitan ada kemudahan, sesungguhnya bersama kesulitan ada kemudahan.”',
    source: 'QS. Al-Insyirah : 5–6',
    tafsir:
      'Allah mengulang janji ini dua kali sebagai peneguh hati orang beriman: tidak ada satu pun kesulitan yang berdiri sendiri tanpa disertai jalan keluar dan kemudahan dari-Nya. Sabar dan tawakal akan membuka pintu kelapangan.',
    tadabbur:
      'Masalah apa yang sedang terasa berat saat ini? Yakinilah bahwa Allah tidak hanya menjanjikan kemudahan setelahnya, melainkan menyertai setiap kesulitan dengan kelapangan bagi hamba yang bersabar dan berprasangka baik.',
  },
  {
    arabic: 'لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا',
    translation: '“Allah tidak membebani seseorang melainkan sesuai dengan kesanggupannya.”',
    source: 'QS. Al-Baqarah : 286',
    tafsir:
      'Ayat ini menegaskan kasih sayang Allah dalam setiap syariat dan ujian hidup. Setiap amanah serta cobaan yang datang selalu berada dalam batas kemampuan hamba untuk memikul dan melaluinya dengan pertolongan Allah.',
    tadabbur:
      'Ketika merasa langkah hampir goyah oleh ujian, ingatlah bahwa Allah lebih tahu batas kekuatan kita daripada diri kita sendiri. Jangan ragu meminta pertolongan-Nya dalam setiap sujud.',
  },
  {
    arabic: 'لَئِنْ شَكَرْتُمْ لَأَزِيدَنَّكُمْ',
    translation: '“Sesungguhnya jika kamu bersyukur, niscaya Aku akan menambah (nikmat) kepadamu.”',
    source: 'QS. Ibrahim : 7',
    tafsir:
      'Syukur bukan sekadar ucapan lisan, melainkan pengakuan hati atas karunia Allah dan pemanfaatan nikmat di jalan ketaatan. Semakin seorang hamba pandai bersyukur, semakin Allah meluaskan keberkahan dan tambahan nikmat baginya.',
    tadabbur:
      'Sudahkah kita menyukuri nikmat sederhana hari ini—kesehatan, iman, keluarga, dan waktu luang? Syukur yang tulus bukan hanya di lisan, tapi diwujudkan lewat amal baik dan berbagi.',
  },
  {
    arabic: 'وَمَنْ يَتَّقِ اللَّهَ يَجْعَلْ لَهُ مَخْرَجًا ۝ وَيَرْزُقْهُ مِنْ حَيْثُ لَا يَحْتَسِبُ',
    translation:
      '“Barang siapa bertakwa kepada Allah, niscaya Dia akan membukakan jalan keluar baginya dan memberinya rezeki dari arah yang tidak disangka-sangka.”',
    source: 'QS. At-Talaq : 2–3',
    tafsir:
      'Ketakwaan yang tulus—menjaga perintah Allah dan menjauhi larangan-Nya—menjadi sebab turunnya pertolongan Allah di saat sempit serta datangnya rezeki yang penuh berkah dari jalan yang tidak pernah terduga.',
    tadabbur:
      'Saat mencari solusi atau kelapangan rezeki, mari periksa kembali kualitas ketakwaan dan kejujuran kita. Terkadang jalan keluar terbaik datang ketika kita berani meninggalkan hal yang tidak Allah ridhoi.',
  },
  {
    arabic: 'وَإِذَا سَأَلَكَ عِبَادِي عَنِّي فَإِنِّي قَرِيبٌ ۖ أُجِيبُ دَعْوَةَ الدَّاعِ إِذَا دَعَانِ',
    translation:
      '“Apabila hamba-hamba-Ku bertanya kepadamu tentang Aku, maka sesungguhnya Aku dekat. Aku mengabulkan permohonan orang yang berdoa apabila ia berdoa kepada-Ku.”',
    source: 'QS. Al-Baqarah : 186',
    tafsir:
      'Allah menyampaikan langsung kedekatan-Nya kepada setiap hamba yang menengadahkan tangan dalam doa. Tidak ada perantara antara hamba dan Tuhannya; setiap rintihan tulus didengar dan dijawab dengan kebijaksanaan-Nya.',
    tadabbur:
      'Jangan pernah menunda doa hanya karena merasa diri penuh kekurangan. Allah Maha Dekat; sampaikan seluruh harapan, keresahan, dan permohonan ampun langsung kepada-Nya hari ini.',
  },
  {
    arabic: 'لَا تَقْنَطُوا مِنْ رَحْمَةِ اللَّهِ ۚ إِنَّ اللَّهَ يَغْفِرُ الذُّنُوبَ جَمِيعًا',
    translation:
      '“Janganlah kamu berputus asa dari rahmat Allah. Sesungguhnya Allah mengampuni dosa-dosa semuanya.”',
    source: 'QS. Az-Zumar : 53',
    tafsir:
      'Ayat penuh harapan ini mengingatkan agar seorang hamba tidak pernah berpaling dari pintu taubat sebesar apa pun kekhilafannya. Rahmat dan ampunan Allah jauh lebih luas daripada dosa hamba yang bersungguh-sungguh kembali kepada-Nya.',
    tadabbur:
      'Sebesar apa pun kekeliruan di masa lalu, pintu rahmat Allah selalu terbuka bagi hati yang mau bertaubat. Mari perbarui niat hari ini dengan memperbanyak istighfar dan melangkah menuju kebaikan.',
  },
  {
    arabic: 'يَا أَيُّهَا الَّذِينَ آمَنُوا اسْتَعِينُوا بِالصَّبْرِ وَالصَّلَاةِ ۚ إِنَّ اللَّهَ مَعَ الصَّابِرِينَ',
    translation:
      '“Wahai orang-orang yang beriman, mohonlah pertolongan dengan sabar dan sholat. Sesungguhnya Allah beserta orang-orang yang sabar.”',
    source: 'QS. Al-Baqarah : 153',
    tafsir:
      'Sabar menjaga keteguhan jiwa agar tidak goyah saat menghadapi ujian, sementara sholat menghubungkan hati langsung dengan Sang Pemilik Pertolongan. Keduanya adalah bekal terkuat seorang mukmin dalam menapaki kehidupan.',
    tadabbur:
      'Ketika menghadapi persoalan hidup, ke mana langkah pertama kita tertuju—mengeluh atau sujud memohon pertolongan? Jadikan sabar dan sholat sebagai sandaran utama dalam setiap keadaan.',
  },
  {
    arabic: 'إِنَّ الصَّلَاةَ تَنْهَىٰ عَنِ الْفَحْشَاءِ وَالْمُنْكَرِ ۗ وَلَذِكْرُ اللَّهِ أَكْبَرُ',
    translation:
      '“Sesungguhnya sholat itu mencegah dari perbuatan keji dan mungkar. Dan sungguh, mengingat Allah itu lebih besar (keutamaannya).”',
    source: 'QS. Al-Ankabut : 45',
    tafsir:
      'Sholat yang dikerjakan dengan khusyuk dan penuh penghayatan akan membentuk akhlak mulia serta menjadi benteng diri dari perbuatan tercela, karena di dalamnya hati senantiasa mengingat keagungan Allah.',
    tadabbur:
      'Mari bercermin dari sholat kita sehari-hari: apakah sholat kita sudah membimbing ucapan, pandangan, dan akhlak kita di luar sholat? Perbaiki kekhusyukan agar sholat benar-benar menjaga hati kita.',
  },
  {
    arabic: 'إِنَّ رَحْمَتَ اللَّهِ قَرِيبٌ مِنَ الْمُحْسِنِينَ',
    translation: '“Sesungguhnya rahmat Allah sangat dekat kepada orang-orang yang berbuat kebaikan.”',
    source: "QS. Al-A'raf : 56",
    tafsir:
      'Orang-orang yang berbuat ihsan—beribadah seakan melihat Allah dan menebar kebaikan kepada sesama—selalu berada dalam naungan kasih sayang dan pertolongan-Nya yang dekat.',
    tadabbur:
      'Kebaikan kecil apa yang bisa kita berikan kepada orang tua, tetangga, atau jamaah di sekitar kita hari ini? Setiap ketulusan dalam berbuat baik akan mendekatkan kita pada rahmat Allah.',
  },
  {
    arabic: 'وَأَقِيمُوا الصَّلَاةَ وَآتُوا الزَّكَاةَ وَأَقْرِضُوا اللَّهَ قَرْضًا حَسَنًا',
    translation:
      '“Dirikanlah sholat, tunaikanlah zakat, dan berikanlah pinjaman kepada Allah pinjaman yang baik (infak di jalan-Nya).”',
    source: 'QS. Al-Muzzammil : 20',
    tafsir:
      'Setiap kebaikan berupa sholat, zakat, dan sedekah yang tulus di jalan Allah tidak pernah sia-sia. Semua kebaikan yang kita dahulukan di dunia akan kita temui balasannya di sisi Allah jauh lebih baik dan berlipat ganda.',
    tadabbur:
      'Harta yang kita simpan suatu saat akan habis atau ditinggalkan, sedangkan apa yang kita infakkan ikhlas di jalan Allah akan kekal menanti kita sebagai pahala yang berlipat ganda.',
  },
  {
    arabic: 'مَثَلُ الَّذِينَ يُنْفِقُونَ أَمْوَالَهُمْ فِي سَبِيلِ اللَّهِ كَمَثَلِ حَبَّةٍ أَنْبَتَتْ سَبْعَ سَنَابِلَ',
    translation:
      '“Perumpamaan orang yang menginfakkan hartanya di jalan Allah seperti sebutir biji yang menumbuhkan tujuh tangkai.”',
    source: 'QS. Al-Baqarah : 261',
    tafsir:
      'Ayat ini menggambarkan betapa besarnya pelipatgandaan pahala bagi orang yang ikhlas menginfakkan hartanya untuk kemaslahatan umat dan rumah Allah. Harta yang diinfakkan justru tumbuh abadi menjadi bekal akhirat.',
    tadabbur:
      'Berinfaq bukanlah mengurangi apa yang kita miliki, melainkan menanam benih keberkahan yang terus tumbuh. Mari luruskan niat agar setiap sedekah yang keluar semata-mata mengharap ridho Allah.',
  },
];

const THIRTY_MINUTES_MS = 30 * 60 * 1000;

export function getRotatingAyahQuote(now: Date): { quote: AyahQuote; slotIndex: number } {
  const slotIndex = Math.floor(now.getTime() / THIRTY_MINUTES_MS);
  const idx = ((slotIndex % ROTATING_AYAH_QUOTES.length) + ROTATING_AYAH_QUOTES.length) % ROTATING_AYAH_QUOTES.length;
  return { quote: ROTATING_AYAH_QUOTES[idx], slotIndex };
}

