# Yaşayan Akvaryum

Kendi sunucunda gece gündüz yaşayan, sakin ve gerçekçi bir akvaryum oyunu.

Balıklar yer, büyür, ürer ve yaşlanır. Su kimyası gerçek değerlerle hesaplanır: amonyak, nitrit, nitrat ve pH. Sen sayfayı kapatsan da akvaryum sunucuda yaşamaya devam eder. Geri döndüğünde "sen yokken" neler olduğunu kısa kartlarla görürsün.

- Bakım: yem vermek, su değiştirmek, cam silmek, filtre temizlemek, bitki budamak.
- 13 tür balık ve karides, tür uyumu, kalabalık ve hastalık.
- Renk genetiği. Nadir renkler anne babadan yavrulara geçer. Yıldızı yüksek akvaryumlara efsanevi balıklar gelir.
- Koleksiyon albümü, başarımlar, inci ekonomisi, dekor ve tek tek çoğalan bitkiler.
- Balıklara isim verebilir, aile ağacına bakabilir, elle besleyebilir ve fotoğraf çekebilirsin.
- Telefonda dokunmayla rahatça oynanır. Gece ve gündüz akvaryumun kendi saatine göre değişir.

| Gündüz | Gece |
|---|---|
| ![Gündüz](belgeler/ekran/gunduz.png) | ![Gece](belgeler/ekran/gece.png) |

| Koleksiyon albümü | Telefon |
|---|---|
| ![Albüm](belgeler/ekran/album.png) | <img src="belgeler/ekran/telefon.png" alt="Telefon" width="260"> |

## Gereksinimler

- Linux sunucu, **x86_64 (amd64)** ya da **arm64** (Raspberry Pi 4/5, Ampere ve benzerleri).
- Docker Engine ve Docker Compose v2 (`docker compose` komutu).
- `bash`. Kurulum sırasında internet gerekir: Docker taban imajını ve `ws` paketini indirir.
- Yaklaşık 300 MB disk (Docker imajı yaklaşık 250 MB) ve 128 MB boş bellek. Container en fazla 512 MB bellek kullanır.
- Oynamak için güncel bir tarayıcı. WebGL varsa onu kullanır, yoksa daha sade çizer.

## Kurulum (tek komut)

[Releases](../../releases) sayfasındaki kurulum dosyasını indirip çalıştır:

```bash
curl -fsSLO https://github.com/deno0746/yasayan-akvaryum/releases/download/v1.0.0/akvaryum-kurulum-1.0.0.sh && bash akvaryum-kurulum-1.0.0.sh
```

Kurulum oyunun hangi adreste açılacağını sorar, örneğin `https://akvaryum.example.com`. Boş bırakırsan oyun yalnızca sunucunun kendisinden açılır. Kurulum bitince üç satır yazar: kuruldu mu, sürüm ve adres.

- Dosya tek başına yeterlidir: bütün uygulama dosyaları içine gömülüdür.
- Varsayılan kurulum klasörü `~/akvaryum`. Başka bir klasör için yolunu ver: `bash akvaryum-kurulum-1.0.0.sh /srv/akvaryum`.
- Oyun `127.0.0.1:8790` adresinde açılır. 8790 doluysa kurulum 8791, 8792… diye boş bir port bulur ve onu yazar.
- Ayrıntılı kayıt kurulum klasöründeki `kurulum.log` dosyasındadır.
- İndirdiğin dosyayı doğrulamak istersen, release'teki `SHA256SUMS` dosyasını da indirip çalıştır: `sha256sum -c SHA256SUMS`.

## ⚠️ Güvenlik: önüne bir giriş koy

**Oyunun kendi giriş sistemi yoktur.** Oyuna ulaşabilen herkes onu oynayabilir: balık alıp satabilir, ayarları değiştirebilir.

- Kurulum portu yalnızca `127.0.0.1`'e açar, yani oyun doğrudan internete açılmaz.
- İnternetten oynamak istiyorsan önüne mutlaka bir giriş koy. Örneğin:
  - **Cloudflare Tunnel + Cloudflare Access**: Google ya da e-posta ile giriş, yalnızca izin verdiğin adresler.
  - Ya da giriş isteyen bir ters vekil sunucu (reverse proxy): Authelia, oauth2-proxy ve benzerleri.
- Portu güvenlik duvarında ya da `0.0.0.0` üzerinden dışarı açma.
- `IZINLI_ADRES`, tarayıcıda açtığın adresle birebir aynı olmalı. Sunucu, oyunun canlı bağlantısını (WebSocket) yalnızca bu adresten açılan sayfalara verir.

### Cloudflare ile örnek

1. **Tunnel → Public Hostname** ekle: `akvaryum.example.com`.
   - cloudflared sunucunun kendisinde çalışıyorsa servis `http://127.0.0.1:8790` olur.
   - cloudflared bir Docker container'ındaysa kurulumu `TUNEL_AGI=<ağ-adı> bash akvaryum-kurulum-1.0.0.sh` ile çalıştır. Servis o zaman `http://akvaryum:8080` olur.
2. **Access → Applications → Self-hosted:** aynı adres için bir uygulama aç. Policy olarak yalnızca kendi e-posta adresine izin ver.

## Güncelleme

Yeni sürümün kurulum dosyasını aynı şekilde çalıştır:

```bash
bash akvaryum-kurulum-X.Y.Z.sh            # ya da: bash akvaryum-kurulum-X.Y.Z.sh /srv/akvaryum
```

- Önce yeni imaj derlenir. Sonra eski oyun durdurulur; durmadan önce son durumu kaydeder.
- Ardından `data/` klasörü `yedek/` klasörüne yedeklenir ve yeni sürüm başlatılır.
- `.env` dosyası ve port değiştirilmez.
- Container içindeki sürüm beklenenden farklıysa kurulum imajı önbelleksiz olarak yeniden derler.

## Yedekleme ve geri yükleme

- **Oyunun kendi yedekleri:** oyun her gün `data/yedek/` klasörüne bir yedek alır ve son 14 günü tutar.
- **Kurulumun yedekleri:** her güncellemeden önce `yedek/veri-TARİH.tar.gz` dosyası oluşur. Son 10 yedek tutulur.
- **Elle yedek almak için:**

  ```bash
  cd ~/akvaryum && docker compose stop && tar czf ~/akvaryum-yedek.tar.gz data && docker compose start
  ```

- **Geri yüklemek için:**
  1. `docker compose stop` ile oyunu durdur.
  2. `data/akvaryum.json` dosyasını yedekteki bir dosyayla değiştir.
  3. `docker compose start` ile oyunu yeniden başlat.

Oyun açılırken ana kayıt bozuksa en yeni yedeği kendisi dener.

## Kaldırma

```bash
cd ~/akvaryum && docker compose down && docker image rm akvaryum:1.0.0
cd ~ && rm -rf ~/akvaryum          # dikkat: oyun kaydı da silinir, istersen önce yedek al
```

`data/` klasörü container'daki kullanıcıya (uid 1000) aittir. Senin kullanıcı numaran farklıysa son komut için `sudo` gerekebilir.

## Ayarlar (`.env`)

Ayarlar kurulum klasöründeki `.env` dosyasındadır. Örnek için [`.env.ornek`](.env.ornek) dosyasına bak. Kurulum var olan `.env` dosyasını ezmez, yalnızca eksik satırları ekler. Bir ayarı değiştirdikten sonra kurulum klasöründe `docker compose up -d` çalıştır.

| Ayar | Varsayılan | Açıklama |
|---|---|---|
| `IZINLI_ADRES` | (sorulur) | Oyunun açılacağı tam adres, örneğin `https://akvaryum.example.com`. Birden fazla adres varsa virgülle ayır. Boşsa yalnızca `localhost` bağlanabilir. |
| `AKVARYUM_PORT` | `8790` | Sunucuda dinlenecek port; yalnızca `127.0.0.1`'e açılır. Container içinde oyun her zaman `8080`'de çalışır. |
| `TUNEL_AGI` | (yok) | cloudflared ya da ters vekil sunucu bir Docker ağındaysa o ağın adı. Container o ağa da bağlanır. |

Oyun içi ayarlar sayfadaki **Ayarlar** panelindedir: yeni tür aralığı, otomatik yemlik, otomatik su değişimi, ısıtıcı, kimya ve hastalık.

## Nasıl çalışır

- **Sunucu:** tek bir Node.js süreci (`app/sunucu.js`). Simülasyon 5 dakikalık adımlarla ilerler. Sunucu kapalı kaldıysa açılınca kaçırdığı süreyi hesaplar (en fazla 60 gün). Durum `/data/akvaryum.json` dosyasına güvenli biçimde kaydedilir.
- **Yetki:** inci, yıldız, balıklar ve açılan türler yalnızca sunucuda hesaplanır. Tarayıcı yalnızca "şunu yapmak istiyorum" der. Sunucu her isteği izin listesine ve değer aralıklarına göre denetler.
- **Container:** root olmayan kullanıcıyla ve salt okunur dosya sistemiyle çalışır; yetkileri kaldırılmıştır. Bellek ve süreç sayısı sınırlıdır.

## Geliştirme

```bash
cd app && npm ci && node sunucu.js        # http://localhost:8080
```

- **Testler:**

  ```bash
  node test/islem-testi.js       # sunucu işlemleri ve güvenlik sınırları (kendi geçici sunucusunu açar)
  node test/efsane-testi.js      # renk genetiği ve efsanevi balıklar
  node test/bitki-testi.js       # bitkilerin çoğalması
  node test/olay-testi.js        # olay sınıflandırması
  node test/bozuk-girdi-testi.js # bozuk ve tür karışık istekler
  node test/yil.js bakimsiz 14 1 # bir yıllık hızlandırılmış simülasyon
  ```

- **Kurulum dosyasını üretmek için:** `bash kurulum/paketle.sh`. Dosya `dagitim/akvaryum-kurulum-<sürüm>.sh` olarak oluşur.

## Lisans

Bu projenin kodu MIT lisanslıdır; ayrıntı için [LICENSE](LICENSE) dosyasına bak. Kullanılan açık kaynak kütüphaneler [ÜÇÜNCÜ_TARAF_LİSANSLAR.md](ÜÇÜNCÜ_TARAF_LİSANSLAR.md) dosyasında listelenir.

---

## English

**Yaşayan Akvaryum** ("Living Aquarium") is a calm, realistic aquarium game that runs 24/7 on your own server.

- Fish eat, grow, breed and age. Water chemistry (ammonia, nitrite, nitrate, pH) is simulated with real values.
- The tank keeps living while the page is closed. When you come back, cards show what happened while you were away.
- Color genetics, rare and legendary fish, a collection album, propagating plants, naming and family trees, and a photo mode.
- The interface is in Turkish.

**Requirements:**
- A Linux server (x86_64/amd64 or arm64).
- Docker Engine with Compose v2.
- bash.
- Internet access during installation.

**Install:** download `akvaryum-kurulum-1.0.0.sh` from [Releases](../../releases) and run `bash akvaryum-kurulum-1.0.0.sh`.
- The installer asks for the public URL (`IZINLI_ADRES`, e.g. `https://akvaryum.example.com`). It installs to `~/akvaryum` and serves the game on `127.0.0.1:8790`.
- If 8790 is busy, it picks the next free port.
- To update, run the newer installer the same way. It backs up `data/` first and keeps your `.env` and port.

**Security:** the game has **no login of its own**. The port is bound to `127.0.0.1` only. If you expose it to the internet, put an authentication layer in front of it, such as Cloudflare Tunnel + Cloudflare Access or a reverse proxy with authentication. `IZINLI_ADRES` must match the URL you open in the browser exactly.

**Settings (`.env`):**
- `IZINLI_ADRES`: allowed page origin(s).
- `AKVARYUM_PORT`: host port, default `8790`, loopback only.
- `TUNEL_AGI`: optional Docker network to join, e.g. the cloudflared network. In that case the service URL is `http://akvaryum:8080`.

**Backups:**
- The game keeps 14 daily backups in `data/yedek/`.
- The installer saves `yedek/veri-DATE.tar.gz` before each update.

**Uninstall:** `docker compose down` in the install folder, then remove the image `akvaryum:1.0.0` and the folder.

**License:** MIT. Third-party notices are in `ÜÇÜNCÜ_TARAF_LİSANSLAR.md`.
