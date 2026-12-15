# InvoiceShield — tes manual di HP

Ini demo/simulasi. Tidak perlu wallet, tidak ada dana, dan tombol simulasi tidak mengirim transaksi.

## Langkah tap

1. Buka file `invoiceshield-manual-test.html` di browser HP.
2. Kartu pertama **Pacific Retail Group** harus tampil **ACCEPT**, skor **97.41/100**, invoice **$18,400**, advance **96%**, fee **60 bps**, lock **30d**.
3. Tap **Why this verdict? (factor breakdown)**. Faktor risiko terbuka; contoh On-time payment rate **29.1/30**.
4. Tap **Simulate escrow terms**. Hasil JSON harus memuat `"amount": "17664.0000000"`, `"verdict": "ACCEPT"`, dan catatan `Simulation only — unsigned, not submitted.`
5. Scroll ke **Meridian Apparel Co**: **HAIRCUT**, skor **71.53**, advance **79%**, fee **160 bps**, lock **82d**. Tap **Simulate escrow terms**; amount **33180.0000000**.
6. Scroll ke **HarbourBuild Ltd**: **CONVERT**, skor **52.14**, advance **50%**, upfront **30%**, **3 tranches**. Tap **Simulate escrow terms**; amount **13750.0000000**.
7. Scroll ke **QuickFlip Trading**: **REJECT**, skor **24.43**, hard gate duplicate invoice hash. Tombol harus abu-abu bertuliskan **Escrow blocked — REJECT** dan tidak bisa ditap.
8. Kirim screenshot jika ada angka/tampilan yang berbeda, tombol tidak merespons, atau teks terpotong.

## Verifikasi yang sudah dilakukan

- `npm test`: 8/8 lulus.
- Demo terminal menghasilkan empat verdict sesuai urutan di atas.
- Standalone HTML dirender pada viewport 390×844; screenshot home, ACCEPT factor breakdown, HAIRCUT simulation, CONVERT simulation, dan REJECT hard gate diperiksa visual.
- Video walkthrough 20 detik dibuat dari screenshot tersebut.
