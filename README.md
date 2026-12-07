[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/gibalers-rgb/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/gibalers-rgb/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Senja Cup

Game sepak bola 2D top-down yang original: **Senja FC** (amber) melawan **Ombak FC** (teal), 5 lawan 5 termasuk kiper, satu pertandingan penuh 90 menit yang terkompresi jadi sekitar 3 menit waktu nyata. Menang atau kalah ditentukan di lapangan — ada operan, tekel, sprint pakai stamina, tembakan melengkung yang naik, kiper yang diving, penonton yang bersorak saat gol, jeda half-time, dan layar full-time.

Semua nama, art, dan suara dibuat sendiri untuk game ini. Tidak ada library eksternal, tidak ada aset unduhan, tidak ada request jaringan sama sekali — game ini murni file statis plus sintesis suara WebAudio.

## Cara main

Kamu mengontrol pemain Senja FC yang paling dekat dengan bola (lingkaran putih + panah di atasnya). Kontrol otomatis pindah saat bola berpindah tangan.

| Input | Aksi |
| --- | --- |
| WASD / panah | Bergerak |
| Shift | Sprint (pakai stamina; stamina habis = lari melambat, terisi lagi saat jalan) |
| Space (ketuk) | Operan ke rekan setim terbaik ke arah hadap |
| Space (tahan lalu lepas) | Tembak ke gawang — makin lama ditahan, makin keras dan makin naik |
| Tab | Ganti pemain yang dikontrol |
| Klik mouse | Ganti ke pemain Senja FC terdekat titik klik |
| P | Jeda |
| R | Ulang pertandingan |
| Enter | Kickoff / main lagi setelah full-time |

Aturan mainnya: gol hanya sah kalau bola melewati garis gawang di antara tiang dan cukup rendah; tiang gawang memantulkan bola; kiper menepis tembakan keras dengan diving; lawan yang menempel cukup lama akan merebut bola lewat tekel.

## Cara jalanin

```sh
node serve.ts
```

Lalu buka http://localhost:8080 di desktop Chrome. Tidak perlu build, tidak perlu install apa pun — Node 22 sudah cukup.

## Struktur source

Satu file, satu tugas — semuanya di bawah `game/src/`:

- `config.js` — ukuran pitch, warna tim, durasi pertandingan, tuning fisika
- `world.js` — state pertandingan: tim, pemain, bola, skor, jam, fase
- `input.js` — keyboard dan mouse
- `ai.js` — pergerakan rekan setim, pressing dan tekel lawan, kiper
- `physics.js` — gerak bola, gesekan, pantulan tiang, operan, tembakan, gol
- `render.js` — gambar lapangan, gawang, pemain, bola, penonton, scoreboard
- `audio.js` — peluit, tendangan, dan sorakan dari sintesis WebAudio
- `shots.js` — pose deterministik untuk screenshot (`?shot=start|play|goal|end`)
- `main.js` — loop game dan state machine menu → kickoff → play → half-time → full-time

## Screenshot

Empat screenshot di `screenshots/` diambil dari kode game ini sendiri di headless Chrome, masing-masing lewat pose `?shot=` di atas: kickoff, aksi menyerang, selebrasi gol, dan layar full-time.
