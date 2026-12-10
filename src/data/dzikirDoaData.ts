export type DzikirCategory = 'pagi' | 'petang' | 'sholat' | 'harian';

export interface DzikirItem {
  id: string;
  category: DzikirCategory;
  title: string;
  targetCount: number;
  source: string;
  arabic: string;
  latin: string;
  translation: string;
}

export const DZIKIR_DOA_ITEMS: DzikirItem[] = [
  // ================= DZIKIR PAGI =================
  {
    id: 'pagi-kursi',
    category: 'pagi',
    title: 'Ayat Kursi',
    targetCount: 1,
    source: 'QS. Al-Baqarah: 255 · HR. An-Nasa’i',
    arabic:
      'اَللّٰهُ لَا إِلٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّوْمُ ۚ لَا تَأْخُذُهٗ سِنَةٌ وَّلَا نَوْمٌ ۗ لَهٗ مَا فِى السَّمٰوٰتِ وَمَا فِى الْاَرْضِ ۗ مَنْ ذَا الَّذِيْ يَشْفَعُ عِنْدَهٗٓ إِلَّا بِإِذْنِهٖ ۗ يَعْلَمُ مَا بَيْنَ أَيْدِيْهِمْ وَمَا خَلْفَهُمْ ۚ وَلَا يُحِيْطُوْنَ بِشَيْءٍ مِّنْ عِلْمِهٖٓ إِلَّا بِمَا شَاۤءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمٰوٰتِ وَالْاَرْضَ ۚ وَلَا يَـُٔوْدُهٗ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيْمُ',
    latin:
      "Allāhu lā ilāha illā huwal-ḥayyul-qayyūm, lā ta'khużuhū sinatuw wa lā naum, lahū mā fis-samāwāti wa mā fil-arḍ, man żallażī yasyfa'u 'indahū illā bi'iżnih, ya'lamu mā baina aidīhim wa mā khalfahum, wa lā yuḥīṭūna bisyai'im min 'ilmihī illā bimā syā', wasi'a kursiyyuhus-samāwāti wal-arḍ, wa lā ya'ūduhū ḥifẓuhumā, wa huwal-'aliyyul-'aẓīm.",
    translation:
      'Allah, tidak ada Tuhan selain Dia. Yang Mahahidup, Yang terus-menerus mengurus (makhluk-Nya), tidak mengantuk dan tidak tidur. Milik-Nya apa yang di langit dan di bumi. Tidak ada yang dapat memberi syafaat di sisi-Nya tanpa izin-Nya. Dia mengetahui apa yang di hadapan dan di belakang mereka. Kursi-Nya meliputi langit dan bumi, dan Dia tidak merasa berat memelihara keduanya. Dialah Yang Mahatinggi lagi Mahabesar.',
  },
  {
    id: 'pagi-muawwidzat',
    category: 'pagi',
    title: 'Al-Ikhlas, Al-Falaq & An-Nas',
    targetCount: 3,
    source: 'HR. Abu Dawud & At-Tirmidzi',
    arabic:
      'قُلْ هُوَ اللّٰهُ أَحَدٌ ۝ اَللّٰهُ الصَّمَدُ ۝ لَمْ يَلِدْ وَلَمْ يُوْلَدْ ۝ وَلَمْ يَكُنْ لَّهٗ كُفُوًا أَحَدٌ',
    latin:
      'Qul huwallāhu aḥad, Allāhuṣ-ṣamad, lam yalid wa lam yūlad, wa lam yakul lahū kufuwan aḥad. (Dilanjutkan QS. Al-Falaq & QS. An-Nas masing-masing 3x)',
    translation:
      'Katakanlah: Dialah Allah, Yang Maha Esa. Allah tempat bergantung segala sesuatu. Dia tidak beranak dan tidak pula diperanakkan, dan tidak ada sesuatu yang setara dengan Dia. (Membaca 3 surat ini di pagi dan petang mencukupkan perlindungan diri).',
  },
  {
    id: 'pagi-ashbahna',
    category: 'pagi',
    title: 'Dzikir Memasuki Waktu Pagi',
    targetCount: 1,
    source: 'HR. Muslim',
    arabic:
      'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلّٰهِ، وَالْحَمْدُ لِلّٰهِ، لَا إِلٰهَ إِلَّا اللّٰهُ وَحْدَهُ لَا شَرِيْكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلٰى كُلِّ شَيْءٍ قَدِيْرٌ',
    latin:
      "Aṣbaḥnā wa aṣbaḥal-mulku lillāh, wal-ḥamdu lillāh, lā ilāha illallāhu waḥdahū lā syarīka lah, lahul-mulku wa lahul-ḥamdu wa huwa 'alā kulli syai'in qadīr.",
    translation:
      'Kami telah memasuki waktu pagi dan kerajaan hanya milik Allah, segala puji bagi Allah. Tidak ada sesembahan yang berhak disembah selain Allah semata, tiada sekutu bagi-Nya. Bagi-Nya kerajaan dan pujian, dan Dia Mahakuasa atas segala sesuatu.',
  },
  {
    id: 'pagi-sayyidul-istighfar',
    category: 'pagi',
    title: 'Sayyidul Istighfar',
    targetCount: 1,
    source: 'HR. Al-Bukhari',
    arabic:
      'اَللّٰهُمَّ أَنْتَ رَبِّيْ لَا إِلٰهَ إِلَّا أَنْتَ، خَلَقْتَنِيْ وَأَنَا عَبْدُكَ، وَأَنَا عَلٰى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوْذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوْءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوْءُ بِذَنْبِيْ فَاغْفِرْ لِيْ فَإِنَّهُ لَا يَغْفِرُ الذُّنُوْبَ إِلَّا أَنْتَ',
    latin:
      "Allāhumma anta rabbī lā ilāha illā anta, khalaqtanī wa ana 'abduka, wa ana 'alā 'ahdika wa wa'dika mastaṭa'tu, a'ūżu bika min syarri mā ṣana'tu, abū'u laka bini'matika 'alayya, wa abū'u biżanbī fagfir lī fa innahū lā yagfiruż-żunūba illā anta.",
    translation:
      'Ya Allah, Engkau adalah Rabbku, tidak ada Tuhan selain Engkau. Engkau menciptakanku dan aku adalah hamba-Mu. Aku berada di atas perjanjian-Mu semampuku. Aku berlindung kepada-Mu dari keburukan perbuatanku, aku mengakui nikmat-Mu dan mengakui dosaku, maka ampunilah aku karena tidak ada yang mengampuni dosa kecuali Engkau.',
  },
  {
    id: 'pagi-bismillah-perlindungan',
    category: 'pagi',
    title: 'Doa Perlindungan dari Bahaya',
    targetCount: 3,
    source: 'HR. Abu Dawud & At-Tirmidzi',
    arabic:
      'بِسْمِ اللّٰهِ الَّذِيْ لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيْعُ الْعَلِيْمُ',
    latin:
      "Bismillāhillażī lā yaḍurru ma'asmihī syai'un fil-arḍi wa lā fis-samā'i wa huwas-samī'ul-'alīm.",
    translation:
      'Dengan menyebut nama Allah yang bersama nama-Nya tidak ada sesuatu pun di bumi maupun di langit yang dapat membahayakan, dan Dialah Yang Maha Mendengar lagi Maha Mengetahui.',
  },
  {
    id: 'pagi-ilmu-rizki',
    category: 'pagi',
    title: 'Doa Ilmu, Rezeki Halal & Amal Diterima',
    targetCount: 1,
    source: 'HR. Ibnu Majah',
    arabic:
      'اَللّٰهُمَّ إِنِّيْ أَسْأَلُكَ عِلْمًا نَافِعًا، وَرِزْقًا طَيِّبًا، وَعَمَلًا مُتَقَبَّلًا',
    latin:
      "Allāhumma innī as'aluka 'ilman nāfi'ā, wa rizqan ṭayyibā, wa 'amalan mutaqabbalā.",
    translation:
      'Ya Allah, sesungguhnya aku memohon kepada-Mu ilmu yang bermanfaat, rezeki yang baik lagi halal, dan amal shalih yang diterima.',
  },
  {
    id: 'pagi-tasbih-100',
    category: 'pagi',
    title: 'Tasbih & Tahmid Pagi',
    targetCount: 100,
    source: 'HR. Muslim',
    arabic: 'سُبْحَانَ اللّٰهِ وَبِحَمْدِهِ',
    latin: 'Subḥānallāhi wa biḥamdih.',
    translation:
      'Mahasuci Allah dan segala puji bagi-Nya. (Barang siapa membacanya 100 kali pada pagi dan petang, diampuni kesalahannya).',
  },

  // ================= DZIKIR PETANG =================
  {
    id: 'petang-amsayna',
    category: 'petang',
    title: 'Dzikir Memasuki Waktu Petang',
    targetCount: 1,
    source: 'HR. Muslim',
    arabic:
      'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلّٰهِ، وَالْحَمْدُ لِلّٰهِ، لَا إِلٰهَ إِلَّا اللّٰهُ وَحْدَهُ لَا شَرِيْكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلٰى كُلِّ شَيْءٍ قَدِيْرٌ',
    latin:
      "Amsainā wa amsal-mulku lillāh, wal-ḥamdu lillāh, lā ilāha illallāhu waḥdahū lā syarīka lah, lahul-mulku wa lahul-ḥamdu wa huwa 'alā kulli syai'in qadīr.",
    translation:
      'Kami telah memasuki waktu petang dan kerajaan hanya milik Allah, segala puji bagi Allah. Tidak ada sesembahan yang berhak disembah selain Allah semata, tiada sekutu bagi-Nya.',
  },
  {
    id: 'petang-bika-amsayna',
    category: 'petang',
    title: 'Doa Memasuki Petang dengan Rahmat Allah',
    targetCount: 1,
    source: 'HR. At-Tirmidzi',
    arabic:
      'اَللّٰهُمَّ بِكَ أَمْسَيْنَا، وَبِكَ أَصْبَحْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوْتُ، وَإِلَيْكَ الْمَصِيْرُ',
    latin:
      'Allāhumma bika amsainā, wa bika aṣbaḥnā, wa bika naḥyā, wa bika namūtu, wa ilaikal-maṣīr.',
    translation:
      'Ya Allah, dengan rahmat dan pertolongan-Mu kami memasuki waktu petang, dengan-Mu kami memasuki waktu pagi, dengan-Mu kami hidup, dengan-Mu kami mati, dan hanya kepada-Mu tempat kembali.',
  },
  {
    id: 'petang-radhitu',
    category: 'petang',
    title: 'Ikrar Ridha kepada Allah, Islam & Rasul',
    targetCount: 3,
    source: 'HR. Abu Dawud & Ahmad',
    arabic:
      'رَضِيْتُ بِاللّٰهِ رَبًّا، وَبِالْإِسْلَامِ دِيْنًا، وَبِمُحَمَّدٍ صَلَّى اللّٰهُ عَلَيْهِ وَسَلَّمَ نَبِيًّا',
    latin:
      'Raḍītu billāhi rabbā, wa bil-islāmi dīnā, wa bi-Muḥammadin ṣallallāhu ‘alaihi wa sallama nabiyyā.',
    translation:
      'Aku ridha Allah sebagai Rabbku, Islam sebagai agamaku, dan Nabi Muhammad shallallahu ‘alaihi wa sallam sebagai nabiku.',
  },
  {
    id: 'petang-kalimatillah',
    category: 'petang',
    title: 'Perlindungan di Waktu Malam',
    targetCount: 3,
    source: 'HR. Muslim',
    arabic: 'أَعُوْذُ بِكَلِمَاتِ اللّٰهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ',
    latin: "A'ūżu bikalimātillāhit-tāmmāti min syarri mā khalaq.",
    translation:
      'Aku berlindung dengan kalimat-kalimat Allah yang sempurna dari kejahatan makhluk yang Dia ciptakan.',
  },
  {
    id: 'petang-sayyidul-istighfar',
    category: 'petang',
    title: 'Sayyidul Istighfar (Petang)',
    targetCount: 1,
    source: 'HR. Al-Bukhari',
    arabic:
      'اَللّٰهُمَّ أَنْتَ رَبِّيْ لَا إِلٰهَ إِلَّا أَنْتَ، خَلَقْتَنِيْ وَأَنَا عَبْدُكَ، وَأَنَا عَلٰى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوْذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوْءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوْءُ بِذَنْبِيْ فَاغْفِرْ لِيْ فَإِنَّهُ لَا يَغْفِرُ الذُّنُوْبَ إِلَّا أَنْتَ',
    latin:
      "Allāhumma anta rabbī lā ilāha illā anta, khalaqtanī wa ana 'abduka, wa ana 'alā 'ahdika wa wa'dika mastaṭa'tu, a'ūżu bika min syarri mā ṣana'tu, abū'u laka bini'matika 'alayya, wa abū'u biżanbī fagfir lī fa innahū lā yagfiruż-żunūba illā anta.",
    translation:
      'Ya Allah, Engkau adalah Rabbku, tidak ada Tuhan selain Engkau. Aku mengakui nikmat-Mu atas diriku dan mengakui dosaku, maka ampunilah aku.',
  },
  {
    id: 'petang-hasbiyallah',
    category: 'petang',
    title: 'Tawakkal Mencukupkan Diri kepada Allah',
    targetCount: 7,
    source: 'HR. Abu Dawud (mawquf Abu Darda)',
    arabic:
      'حَسْبِيَ اللّٰهُ لَا إِلٰهَ إِلَّا هُوَ عَلَيْهِ تَوَكَّلْتُ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيْمِ',
    latin:
      "Ḥasbiyallāhu lā ilāha illā huwa 'alaihi tawakkaltu wa huwa rabbul-'arsyil-'aẓīm.",
    translation:
      'Cukuplah Allah bagiku, tidak ada sesembahan selain Dia. Hanya kepada-Nya aku bertawakal dan Dialah Rabb pemilik ‘Arsy yang agung.',
  },

  // ================= DZIKIR BA'DA SHOLAT =================
  {
    id: 'sholat-istighfar',
    category: 'sholat',
    title: 'Istighfar Setelah Salam',
    targetCount: 3,
    source: 'HR. Muslim',
    arabic: 'أَسْتَغْفِرُ اللّٰهَ الْعَظِيْمَ',
    latin: "Astaghfirullāhal-'aẓīm.",
    translation: 'Aku memohon ampun kepada Allah Yang Maha Agung.',
  },
  {
    id: 'sholat-salam',
    category: 'sholat',
    title: 'Doa Keselamatan (Antas-Salam)',
    targetCount: 1,
    source: 'HR. Muslim',
    arabic:
      'اَللّٰهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ',
    latin: 'Allāhumma antas-salām wa minkas-salām, tabārakta yā żal-jalāli wal-ikrām.',
    translation:
      'Ya Allah, Engkaulah sumber keselamatan dan dari-Mu datang keselamatan. Mahaberkah Engkau wahai Pemilik keagungan dan kemuliaan.',
  },
  {
    id: 'sholat-tahlil',
    category: 'sholat',
    title: 'Kalimat Tauhid',
    targetCount: 1,
    source: 'HR. Al-Bukhari & Muslim',
    arabic:
      'لَا إِلٰهَ إِلَّا اللّٰهُ وَحْدَهُ لَا شَرِيْكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلٰى كُلِّ شَيْءٍ قَدِيْرٌ، اَللّٰهُمَّ لَا مَانِعَ لِمَا أَعْطَيْتَ وَلَا مُعْطِيَ لِمَا مَنَعْتَ وَلَا يَنْفَعُ ذَا الْجَدِّ مِنْكَ الْجَدُّ',
    latin:
      "Lā ilāha illallāhu waḥdahū lā syarīka lah, lahul-mulku wa lahul-ḥamdu wa huwa 'alā kulli syai'in qadīr. Allāhumma lā māni'a limā a'ṭaita wa lā mu'ṭiya limā mana'ta wa lā yanfa'u żal-jaddi minkal-jadd.",
    translation:
      'Tiada sesembahan yang berhak disembah selain Allah semata. Ya Allah, tidak ada yang dapat menghalangi apa yang Engkau berikan dan tidak ada yang dapat memberi apa yang Engkau tahan.',
  },
  {
    id: 'sholat-tasbih-33',
    category: 'sholat',
    title: 'Tasbih — Subhanallah',
    targetCount: 33,
    source: 'HR. Muslim',
    arabic: 'سُبْحَانَ اللّٰهِ',
    latin: 'Subḥānallāh.',
    translation: 'Mahasuci Allah.',
  },
  {
    id: 'sholat-tahmid-33',
    category: 'sholat',
    title: 'Tahmid — Alhamdulillah',
    targetCount: 33,
    source: 'HR. Muslim',
    arabic: 'اَلْحَمْدُ لِلّٰهِ',
    latin: 'Alḥamdulillāh.',
    translation: 'Segala puji bagi Allah.',
  },
  {
    id: 'sholat-takbir-33',
    category: 'sholat',
    title: 'Takbir — Allahu Akbar',
    targetCount: 33,
    source: 'HR. Muslim',
    arabic: 'اَللّٰهُ أَكْبَرُ',
    latin: 'Allāhu akbar.',
    translation: 'Allah Mahabesar.',
  },
  {
    id: 'sholat-doa-ibadah',
    category: 'sholat',
    title: 'Doa Dzikir, Syukur & Khusyuk',
    targetCount: 1,
    source: 'HR. Abu Dawud & An-Nasa’i',
    arabic: 'اَللّٰهُمَّ أَعِنِّيْ عَلٰى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ',
    latin: "Allāhumma a'innī 'alā żikrika wa syukrika wa ḥusni 'ibādatik.",
    translation:
      'Ya Allah, tolonglah aku untuk senantiasa mengingat-Mu, bersyukur kepada-Mu, dan beribadah dengan baik kepada-Mu.',
  },

  // ================= DOA HARIAN =================
  {
    id: 'doa-masuk-masjid',
    category: 'harian',
    title: 'Doa Masuk Masjid',
    targetCount: 1,
    source: 'HR. Muslim',
    arabic: 'اَللّٰهُمَّ افْتَحْ لِيْ أَبْوَابَ رَحْمَتِكَ',
    latin: 'Allāhummaftaḥ lī abwāba raḥmatik.',
    translation: 'Ya Allah, bukakanlah untukku pintu-pintu rahmat-Mu.',
  },
  {
    id: 'doa-keluar-masjid',
    category: 'harian',
    title: 'Doa Keluar Masjid',
    targetCount: 1,
    source: 'HR. Muslim',
    arabic: 'اَللّٰهُمَّ إِنِّيْ أَسْأَلُكَ مِنْ فَضْلِكَ',
    latin: "Allāhumma innī as'aluka min faḍlik.",
    translation: 'Ya Allah, sesungguhnya aku memohon karunia-Mu.',
  },
  {
    id: 'doa-keluar-rumah',
    category: 'harian',
    title: 'Doa Keluar Rumah',
    targetCount: 1,
    source: 'HR. Abu Dawud & At-Tirmidzi',
    arabic: 'بِسْمِ اللّٰهِ تَوَكَّلْتُ عَلَى اللّٰهِ، وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللّٰهِ',
    latin: 'Bismillāhi tawakkaltu ‘alallāh, wa lā ḥaula wa lā quwwata illā billāh.',
    translation:
      'Dengan nama Allah, aku bertawakal kepada Allah; tiada daya dan kekuatan kecuali dengan pertolongan Allah.',
  },
  {
    id: 'doa-naik-kendaraan',
    category: 'harian',
    title: 'Doa Naik Kendaraan / Safar',
    targetCount: 1,
    source: 'QS. Az-Zukhruf: 13-14 · HR. Muslim',
    arabic:
      'سُبْحَانَ الَّذِيْ سَخَّرَ لَنَا هٰذَا وَمَا كُنَّا لَهٗ مُقْرِنِيْنَ ۝ وَإِنَّا إِلٰى رَبِّنَا لَمُنْقَلِبُوْنَ',
    latin:
      'Subḥānallażī sakhkhara lanā hāżā wa mā kunnā lahū muqrinīn, wa innā ilā rabbinā lamunqalibūn.',
    translation:
      'Mahasuci Allah yang telah menundukkan kendaraan ini bagi kami, padahal kami sebelumnya tidak mampu menguasainya, dan sesungguhnya kami akan kembali kepada Rabb kami.',
  },
  {
    id: 'doa-sebelum-makan',
    category: 'harian',
    title: 'Doa Sebelum & Sesudah Makan',
    targetCount: 1,
    source: 'HR. Al-Bukhari & Abu Dawud',
    arabic:
      'بِسْمِ اللّٰهِ ۝ اَلْحَمْدُ لِلّٰهِ الَّذِيْ أَطْعَمَنِيْ هٰذَا وَرَزَقَنِيْهِ مِنْ غَيْرِ حَوْلٍ مِنِّيْ وَلَا قُوَّةٍ',
    latin:
      'Bismillāh (sebelum makan) · Alḥamdulillāhillażī aṭ‘amanī hāżā wa razaqanīhi min gairi ḥaulin minnī wa lā quwwah (sesudah makan).',
    translation:
      'Dengan menyebut nama Allah. Segala puji bagi Allah yang telah memberiku makanan ini dan menganugerahkannya kepadaku tanpa daya dan kekuatan dariku.',
  },
  {
    id: 'doa-orang-tua',
    category: 'harian',
    title: 'Doa untuk Kedua Orang Tua',
    targetCount: 1,
    source: 'QS. Al-Isra’: 24',
    arabic: 'رَبِّ اغْفِرْ لِيْ وَلِوَالِدَيَّ وَارْحَمْهُمَا كَمَا رَبَّيَانِيْ صَغِيْرًا',
    latin: 'Rabbighfir lī wa liwālidayya warḥamhumā kamā rabbayānī ṣaghīrā.',
    translation:
      'Ya Rabbku, ampunilah aku dan kedua orang tuaku, serta sayangilah keduanya sebagaimana mereka telah mendidikku sewaktu kecil.',
  },
  {
    id: 'doa-sapu-jagat',
    category: 'harian',
    title: 'Doa Kebaikan Dunia & Akhirat',
    targetCount: 1,
    source: 'QS. Al-Baqarah: 201',
    arabic:
      'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ',
    latin: 'Rabbanā ātinā fid-dunyā ḥasanatan wa fil-ākhirati ḥasanatan wa qinā ‘ażāban-nār.',
    translation:
      'Ya Rabb kami, berilah kami kebaikan di dunia dan kebaikan di akhirat, serta lindungilah kami dari azab neraka.',
  },
  {
    id: 'doa-sebelum-tidur',
    category: 'harian',
    title: 'Doa Sebelum Tidur',
    targetCount: 1,
    source: 'HR. Al-Bukhari',
    arabic: 'بِاسْمِكَ اللّٰهُمَّ أَمُوْتُ وَأَحْيَا',
    latin: 'Bismikallāhumma amūtu wa aḥyā.',
    translation: 'Dengan nama-Mu ya Allah, aku mati (tidur) dan aku hidup (bangun kembali).',
  },
  {
    id: 'doa-bangun-tidur',
    category: 'harian',
    title: 'Doa Bangun Tidur',
    targetCount: 1,
    source: 'HR. Al-Bukhari',
    arabic:
      'اَلْحَمْدُ لِلّٰهِ الَّذِيْ أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُوْرُ',
    latin: 'Alḥamdulillāhillażī aḥyānā ba‘da mā amātanā wa ilaihin-nusyūr.',
    translation:
      'Segala puji bagi Allah yang telah menghidupkan kami setelah mematikan (menidurkan) kami, dan hanya kepada-Nya kami dibangkitkan.',
  },
];

export const TASBIH_PRESETS = [
  { label: 'Subhanallah', arabic: 'سُبْحَانَ اللّٰهِ', target: 33 },
  { label: 'Alhamdulillah', arabic: 'اَلْحَمْدُ لِلّٰهِ', target: 33 },
  { label: 'Allahu Akbar', arabic: 'اَللّٰهُ أَكْبَرُ', target: 33 },
  { label: 'Astaghfirullah', arabic: 'أَسْتَغْفِرُ اللّٰهَ', target: 100 },
  { label: 'Lailahaillallah', arabic: 'لَا إِلٰهَ إِلَّا اللّٰهُ', target: 100 },
];
