import type { EbookTone, HumorLevel } from '../types/ebook';

export interface NicheTemplate {
  id: string;
  title: string;
  niche: string;
  targetAudience: string;
  tone: EbookTone;
  humorLevel: HumorLevel;
  targetChapters: number;
  rawMaterial: string;
}

export const NICHE_TEMPLATES: NicheTemplate[] = [
  {
    id: 'freelance-pricing',
    title: 'Dari Harga Teman ke Klien Berbayar Layak',
    niche: 'Bisnis & Freelancing',
    targetAudience: 'Freelancer kreatif, desainer, dan web developer pemula yang sering kesulitan menentukan harga proyek',
    tone: 'santai',
    humorLevel: 'ringan',
    targetChapters: 5,
    rawMaterial: `- Pengalaman 5 tahun jadi freelancer desain & web dari proyek Rp150 ribu sampai kontrak retainer puluhan juta.
- Kesalahan awal: selalu ngasih "harga teman", takut kehilangan klien, revisi tanpa batas sampai begadang.
- Titik balik: saat klien kecil justru paling rewel sementara klien berbayar layak menghargai waktu dan proses.
- Framework sederhana yang dipakai: bagi scope jelas, paket 3 opsi harga (Dasar, Rekomendasi, Lengkap), termin DP 50%, dan batas revisi tertulis.
- Skill komunikasi: cara menolak permintaan tambahan dengan sopan tanpa bikin canggung (pakai kalimat "bisa, masuk paket tambahan ya").
- Pelajaran penting: pembeli tidak cuma bayar file akhir, mereka bayar rasa tenang dan kepastian selesai tepat waktu.`,
  },
  {
    id: 'keuangan-gaji',
    title: 'Gaji Numpang Lewat Jadi Punya Dana Tenang',
    niche: 'Keuangan Pribadi',
    targetAudience: 'Karyawan usia 22-35 tahun yang gajinya selalu habis sebelum tanggal 20',
    tone: 'santai',
    humorLevel: 'ringan',
    targetChapters: 6,
    rawMaterial: `- Dulu setiap tanggal gajian merasa kaya semalam, tanggal 15 mulai rajin cek promo mie instan dan ongkir gratis.
- Pengalaman gagal pakai aplikasi pencatat keuangan ribet: bertahan cuma 4 hari lalu lupa.
- Sistem "3 Rekening + 1 Aturan" yang akhirnya konsisten: rekening operasional, rekening tabungan tenang (tanpa kartu ATM), dan rekening jajan bebas tanpa rasa bersalah.
- Cara menghadapi godaan cicilan kecil yang kalau dikumpul bikin napas sesak.
- Cerita nyata menabung dana darurat pertama kali dari nominal kecil Rp25 ribu/hari sampai tembus 3 bulan pengeluaran.
- Kunci utamanya bukan pelit ekstrem, tapi memindahkan tabungan di detik pertama gaji masuk.`,
  },
  {
    id: 'produktivitas-fokus',
    title: 'Kerja Tenang Tanpa Terjebak Daftar Tugas Panjang',
    niche: 'Produktivitas & Karier',
    targetAudience: 'Pekerja remote, kreator konten, dan pemilik usaha kecil yang kewalahan dengan banyak peran',
    tone: 'praktis',
    humorLevel: 'minimal',
    targetChapters: 5,
    rawMaterial: `- Pernah bikin to-do list 24 baris tiap pagi, sore hari cuma selesai 3, sisanya dipindah ke besok sambil merasa gagal.
- Ternyata masalahnya bukan kurang disiplin, tapi semua tugas dianggap "darurat" padahal hanya 2-3 yang benar-benar menggerakkan hasil.
- Metode yang berhasil: aturan 1-2-3 harian (1 tugas utama berat, 2 tugas penting, 3 tugas ringan), blok kerja 45 menit tanpa notifikasi.
- Kebiasaan menutup hari dengan evaluasi 5 menit supaya kepala tidak terus memikirkan kerjaan sebelum tidur.
- Cara menghemat energi dengan template kerja berulang untuk email, brief, dan laporan mingguan.`,
  },
  {
    id: 'ngajar-skill',
    title: 'Membungkus Pengalaman Kerja Jadi Kelas & Produk Digital',
    niche: 'Edukasi & Produk Digital',
    targetAudience: 'Praktisi berpengalaman yang ingin mulai berbagi ilmu dalam bentuk panduan, ebook, atau workshop',
    tone: 'mentor',
    humorLevel: 'ringan',
    targetChapters: 6,
    rawMaterial: `- Banyak orang pintar menunda berbagi karena merasa belum "master" atau kalah dari figur terkenal.
- Pengalaman pertama menulis panduan tipis 30 halaman dari catatan kerja harian justru laku keras karena bahasanya membumi dan langsung bisa dipraktikkan.
- Langkah membangun produk dari masalah kecil yang paling sering ditanyakan rekan kerja atau klien.
- Struktur pembelajaran sederhana: cerita masalah → analogi mudah → langkah konkret → contoh template/latihan.
- Cara memvalidasi minat sebelum menulis panjang supaya waktu tidak terbuang sia-sia.
- Menjaga kualitas pembaca dengan bahasa jujur, menghindari janji cepat kaya atau klaim berlebihan.`,
  },
];

export const MASTER_PROMPT_GUIDELINES = [
  {
    title: 'Alur 7 Tahap Terkendali',
    description: 'Bahan utama → Ringkasan & Tema → 5 Judul Ber-Hook → Outline 5–7 Bab × 3 Sub-bab → Penulisan per Bab → Bonus Pendukung → Cover & Mockup tanpa makhluk bernyawa.',
  },
  {
    title: 'Formula Judul Ber-Hook',
    description: 'Setiap judul maksimal 12 kata dan menggabungkan Kontras + Manfaat Spesifik + Rasa Penasaran (open loop) dengan sudut berbeda.',
  },
  {
    title: 'Storytelling Dulu, Konsep Menyusul',
    description: 'Setiap bab dibuka dengan adegan nyata atau ilustrasi lokal sehari-hari (warung, antrean, deadline, dompet), baru masuk ke penjelasan konsep.',
  },
  {
    title: 'Humor Tipis & Bahasa Jujur',
    description: 'Sisipkan 1–2 kalimat humor ringan tanpa menyindir pihak tertentu. Hindari jargon berat dan klaim bombastis.',
  },
  {
    title: 'Cerita Pribadi Tanpa Mengarang',
    description: 'Di tahap Outline, setiap sub-bab menyediakan kolom catatan cerita asli agar naskah benar-benar bersuara seperti penulisnya.',
  },
  {
    title: 'Visual Cover Benda Mati Minimalis',
    description: 'Dilarang menampilkan manusia, hewan, atau karakter. Fokus tipografi kuat, kontras tinggi, objek benda mati, ekspor PNG 2480×3508 px.',
  },
];
