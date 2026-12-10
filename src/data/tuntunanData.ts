export interface PrayerGuideStep {
  id: string;
  order: number;
  title: string;
  posture: 'stand' | 'takbir' | 'ruku' | 'itidal' | 'sujud' | 'sit' | 'salam' | 'wudhu';
  summary: string;
  arabic: string;
  latin: string;
  translation: string;
  note?: string;
}

export const WUDHU_STEPS: PrayerGuideStep[] = [
  {
    id: 'wudhu-niat',
    order: 1,
    title: 'Niat & Membasuh Telapak Tangan',
    posture: 'wudhu',
    summary: 'Membaca Basmalah lalu membasuh kedua telapak tangan hingga pergelangan sebanyak 3 kali sambil berniat wudhu.',
    arabic: 'نَوَيْتُ الْوُضُوْءَ لِرَفْعِ الْحَدَثِ الْاَصْغَرِ فَرْضًا لِلّٰهِ تَعَالَى',
    latin: "Nawaitul wudhu'a liraf'il hadatsil ashghari fardhan lillahi ta'ala",
    translation: 'Aku niat berwudhu untuk menghilangkan hadas kecil fardu karena Allah Taala.',
  },
  {
    id: 'wudhu-muka',
    order: 2,
    title: 'Berkumur, Istinsyaq, & Membasuh Muka',
    posture: 'wudhu',
    summary: 'Berkumur dan menghirup air ke hidung (3x), kemudian membasuh seluruh wajah dari batas tumbuhnya rambut hingga dagu dan dari telinga kanan ke kiri (3x).',
    arabic: 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ',
    latin: 'Bismillahirrahmanirrahim',
    translation: 'Dengan menyebut nama Allah Yang Maha Pengasih lagi Maha Penyayang.',
  },
  {
    id: 'wudhu-tangan-kepala-kaki',
    order: 3,
    title: 'Tangan hingga Siku, Kepala, Telinga, & Kaki',
    posture: 'wudhu',
    summary: 'Membasuh kedua tangan hingga siku (3x), mengusap sebagian kepala dan telinga, lalu membasuh kedua kaki hingga mata kaki secara tertib (3x), ditutup doa setelah wudhu.',
    arabic: 'أَشْهَدُ أَنْ لَا إِلٰهَ إِلَّا اللّٰهُ وَحْدَهُ لَا شَرِيْكَ لَهُ وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُوْلُهُ',
    latin: "Asyhadu alla ilaha illallahu wahdahu la syarika lah, wa asyhadu anna Muhammadan 'abduhu wa rasuluh.",
    translation: 'Aku bersaksi tiada Tuhan selain Allah Yang Maha Esa tiada sekutu bagi-Nya, dan aku bersaksi Muhammad adalah hamba dan utusan-Nya.',
  },
];

export const SHOLAT_STEPS: PrayerGuideStep[] = [
  {
    id: 'berdiri-niat',
    order: 1,
    title: 'Berdiri Tegak Menghadap Kiblat & Niat',
    posture: 'stand',
    summary: 'Berdiri tegak menghadap arah kiblat dengan pandangan ke tempat sujud, menghadirkan niat sholat fardhu di dalam hati.',
    arabic: 'أُصَلِّي فَرْضَ الصُّبْحِ رَكْعَتَيْنِ مُسْتَقْبِلَ الْقِبْلَةِ أَدَاءً لِلّٰهِ تَعَالَى',
    latin: "Ushalli fardhash-shubhi rak'ataini mustaqbilal qiblati ada'an lillahi ta'ala (sesuaikan nama & jumlah rakaat sholat)",
    translation: 'Aku berniat sholat fardhu Subuh dua rakaat menghadap kiblat karena Allah Taala.',
    note: 'Untuk Dzuhur, Ashar, dan Isya 4 rakaat (arba’a raka’atin); Maghrib 3 rakaat (tsalatsa raka’atin).',
  },
  {
    id: 'takbiratul-ihram',
    order: 2,
    title: 'Takbiratul Ihram & Doa Iftitah',
    posture: 'takbir',
    summary: 'Mengangkat kedua tangan sejajar bahu atau daun telinga sambil mengucap Takbir, lalu bersedekap membaca Doa Iftitah.',
    arabic: 'اَللّٰهُ أَكْبَرُ ۝ كَبِيْرًا وَالْحَمْدُ لِلّٰهِ كَثِيْرًا وَسُبْحَانَ اللّٰهِ بُكْرَةً وَأَصِيْلًا',
    latin: "Allahu Akbar. Kabiran walhamdu lillahi katsiran wa subhanallahi bukratan wa ashila...",
    translation: 'Allah Mahabesar. Segala puji bagi Allah dengan pujian yang banyak, dan Mahasuci Allah pada waktu pagi dan petang.',
  },
  {
    id: 'fatihah-surah',
    order: 3,
    title: 'Membaca Surah Al-Fatihah & Surah Pendek',
    posture: 'stand',
    summary: 'Membaca Taawudz lalu Surah Al-Fatihah secara tertib (rukun sholat), dilanjutkan membaca surah/ayat Al-Qur’an pada rakaat ke-1 dan ke-2.',
    arabic: 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ ۝ الْحَمْدُ لِلّٰهِ رَبِّ الْعَالَمِيْنَ',
    latin: "Bismillahirrahmanirrahim. Alhamdu lillahi rabbil 'alamin... (hingga Waladh-dhallin, Amin).",
    translation: 'Dengan nama Allah Yang Maha Pengasih, Maha Penyayang. Segala puji bagi Allah, Tuhan seluruh alam...',
  },
  {
    id: 'ruku',
    order: 4,
    title: 'Rukuk dengan Tuma’ninah',
    posture: 'ruku',
    summary: 'Membungkukkan badan hingga punggung dan kepala rata sejajar, kedua telapak tangan memegang lutut dengan jari renggang, tenang sejenak.',
    arabic: 'سُبْحَانَ رَبِّيَ الْعَظِيْمِ وَبِحَمْدِهِ',
    latin: "Subhana rabbiyal 'azhimi wa bihamdih (3x)",
    translation: 'Mahasuci Tuhanku Yang Maha Agung dan segala puji bagi-Nya.',
  },
  {
    id: 'itidal',
    order: 5,
    title: "I'tidal (Bangkit dari Rukuk)",
    posture: 'itidal',
    summary: 'Bangkit berdiri tegak kembali sambil mengangkat kedua tangan, lalu tenang sejenak sebelum turun bersujud.',
    arabic: 'سَمِعَ اللّٰهُ لِمَنْ حَمِدَهُ ۝ رَبَّنَا لَكَ الْحَمْدُ مِلْءُ السَّمٰوَاتِ وَمِلْءُ الْاَرْضِ',
    latin: "Sami'allahu liman hamidah. Rabbana lakal hamdu mil'us-samawati wa mil'ul ardhi...",
    translation: 'Allah mendengar orang yang memuji-Nya. Ya Tuhan kami, bagi-Mu segala puji sepenuh langit dan bumi.',
  },
  {
    id: 'sujud',
    order: 6,
    title: 'Sujud Dua Kali dengan Tuma’ninah',
    posture: 'sujud',
    summary: 'Meletakkan tujuh anggota sujud: dahi & hidung, kedua telapak tangan, kedua lutut, dan ujung jari-jari kedua kaki menghadap kiblat.',
    arabic: 'سُبْحَانَ رَبِّيَ الْاَعْلٰى وَبِحَمْدِهِ',
    latin: "Subhana rabbiyal a'la wa bihamdih (3x)",
    translation: 'Mahasuci Tuhanku Yang Maha Tinggi dan segala puji bagi-Nya.',
  },
  {
    id: 'duduk-antara-sujud',
    order: 7,
    title: 'Duduk di Antara Dua Sujud',
    posture: 'sit',
    summary: 'Duduk iftirasy (duduk di atas telapak kaki kiri dan menegakkan kaki kanan), kedua telapak tangan di atas paha menjelang lutut.',
    arabic: 'رَبِّ اغْفِرْ لِيْ وَارْحَمْنِيْ وَاجْبُرْنِيْ وَارْفَعْنِيْ وَارْزُقْنِيْ وَاهْدِنِيْ وَعَافِنِيْ وَاعْفُ عَنِّيْ',
    latin: "Rabbighfirli warhamni wajburni warfa'ni warzuqni wahdini wa'afini wa'fu 'anni.",
    translation: 'Ya Tuhanku, ampunilah aku, rahmatilah aku, cukupkanlah kekuranganku, angkatlah derajatku, berilah rezeki, tunjukilah aku, sehatkanlah aku, dan maafkanlah aku.',
  },
  {
    id: 'tasyahud',
    order: 8,
    title: 'Tasyahud Awal & Tasyahud Akhir',
    posture: 'sit',
    summary: 'Membaca bacaan Tahiyat dan Shalawat Nabi (pada tasyahud akhir duduk tawarruk dan ditambah doa mohon perlindungan sebelum salam).',
    arabic: 'التَّحِيَّاتُ الْمُبَارَكَاتُ الصَّلَوَاتُ الطَّيِّبَاتُ لِلّٰهِ ۝ السَّلَامُ عَلَيْكَ أَيُّهَا النَّبِيُّ وَرَحْمَةُ اللّٰهِ وَبَرَكَاتُهُ',
    latin: "At-tahiyyatul mubarakatush-shalawatuth-thayyibatu lillah. As-salamu 'alaika ayyuhan-nabiyyu wa rahmatullahi wa barakatuh...",
    translation: 'Segala penghormatan, keberkahan, shalawat, dan kebaikan adalah milik Allah. Semoga keselamatan tercurah atasmu wahai Nabi beserta rahmat dan berkah Allah.',
  },
  {
    id: 'salam',
    order: 9,
    title: 'Mengucapkan Salam ke Kanan & Kiri',
    posture: 'salam',
    summary: 'Menoleh ke kanan hingga pipi kanan terlihat dari belakang sambil membaca salam, kemudian menoleh ke kiri sambil membaca salam.',
    arabic: 'اَلسَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللّٰهِ',
    latin: "Assalamu'alaikum wa rahmatullah",
    translation: 'Semoga keselamatan dan rahmat Allah tercurah kepada kalian.',
  },
];

export const RAKAAT_TABLE = [
  { name: 'Subuh', rakaat: 2, qunut: 'Sunnah (Qunut Subuh / Mazhab Syafii)', waktu: 'Fajar Shadiq – Terbit' },
  { name: 'Dzuhur', rakaat: 4, qunut: 'Tasyahud awal di rakaat ke-2', waktu: 'Matahari tergelincir – Ashar' },
  { name: 'Ashar', rakaat: 4, qunut: 'Tasyahud awal di rakaat ke-2', waktu: 'Bayangan sama panjang – Terbenam' },
  { name: 'Maghrib', rakaat: 3, qunut: 'Tasyahud awal di rakaat ke-2', waktu: 'Matahari terbenam – Hilang syafaq' },
  { name: 'Isya', rakaat: 4, qunut: 'Tasyahud awal di rakaat ke-2', waktu: 'Hilang mega merah – Fajar' },
];

export const DZIKIR_SESUDAH_SHOLAT = [
  {
    title: 'Istighfar (3x)',
    arabic: 'أَسْتَغْفِرُ اللّٰهَ الْعَظِيْمَ',
    latin: "Astaghfirullahal 'azhim (3x)",
    translation: 'Aku memohon ampun kepada Allah Yang Maha Agung.',
  },
  {
    title: 'Doa Keselamatan',
    arabic: 'اَللّٰهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ',
    latin: 'Allahumma antas-salam wa minkas-salam tabarakta ya dzal jalali wal ikram.',
    translation: 'Ya Allah, Engkaulah sumber keselamatan dan dari-Mu datang keselamatan, Mahaberkah Engkau wahai Pemilik keagungan dan kemuliaan.',
  },
  {
    title: 'Tasbih, Tahmid, Takbir (33x)',
    arabic: 'سُبْحَانَ اللّٰهِ ۝ اَلْحَمْدُ لِلّٰهِ ۝ اَللّٰهُ أَكْبَرُ',
    latin: 'Subhanallah (33x), Alhamdulillah (33x), Allahu Akbar (33x)',
    translation: 'Mahasuci Allah, segala puji bagi Allah, Allah Mahabesar.',
  },
];
