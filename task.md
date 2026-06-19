# SunuXchange — Build progress

Backend: FULLY DONE. Frontend pages + routes + PWA + seed: DONE.

## Pages — ALL DONE
- [x] dashboard, kyc, ads (+AdCard), ad-detail, ad-new, my-ads
- [x] transactions, transaction-detail, wallet
- [x] messages (conversations + chat, polling, attachments, block/report)
- [x] disputes (list + new + detail, evidence upload)
- [x] notifications (read/read-all, deep links)
- [x] admin (stats, kyc, users, ads, transactions, disputes, audit)

## Wiring — DONE
- [x] app.tsx — all /app/* routes via ProtectedRoute, /admin via ProtectedRoute admin
- [x] PWA — manifest.webmanifest, icons (192/512/maskable + apple-touch), sw.js, register in main.tsx, meta tags
- [x] Card component extended with onClick

## Verify — DONE
- [x] bun run build passes (tsc + vite, no errors)
- [x] seed data loaded (4 demo accounts + ads + tx + conversation + pending KYC)
- [x] route smoke test all 200, PWA assets serve

## Demo accounts (password: Password123!)
- admin@sunuxchange.com — ADMIN
- aminata@demo.com — vérifié, annonces
- mamadou@demo.com — vérifié, annonces
- fatou@demo.com — KYC en attente
