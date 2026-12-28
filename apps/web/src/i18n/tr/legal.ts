/** Privacy policy and imprint (phase 138). Turkish texts, assembled in ../tr.ts. */
import type { Messages } from '../de.ts';

export const legal: Messages['legal'] = {
  privacyLink: 'Gizlilik',
  imprintLink: 'Künye',
  licensesLink: 'Lisanslar',
  versionLabel: (version: string) => `Sürüm ${version}`,
  updated: '24 Aralık 2026 itibarıyla',
  backToStart: 'Başlangıca dön',
  backToGame: 'Oyuna dön',
  loading: 'Bilgiler yükleniyor …',
  missing: 'İşletmeci bilgileri bu sunucuda henüz ayarlanmadı.',
  emailLabel: 'E-posta',
  privacy: {
    title: 'Gizlilik politikası',
    intro:
      'Quadrant Reign özel, ticari olmayan bir hobi projesidir. Reklam, izleme, analiz hizmeti ve çerez yoktur. Kişisel veriler yalnızca oyunun ihtiyaç duyduğu ölçüde işlenir. Bu sayfa bunların hangi veriler olduğunu, ne amaçla ve ne kadar süreyle işlendiğini açıklar.',
    controllerTitle: 'Veri sorumlusu',
    controllerIntro: 'Veri işlemeden sorumlu kişi (GDPR m. 4(7)):',
    sections: [
      {
        title: 'Barındırma ve şifreleme',
        paragraphs: [
          'Web sitesi ve oyun sunucusu, Hetzner Online GmbH, Industriestr. 25, 91710 Gunzenhausen, Almanya’ya ait bir sunucuda, AB içindeki bir veri merkezinde çalışır. Hetzner verileri GDPR m. 28 uyarınca veri işleyen sıfatıyla işler; bir veri işleme sözleşmesi mevcuttur.',
          'Tüm bağlantılar TLS ile şifrelenir (HTTPS ve WSS).',
        ],
      },
      {
        title: 'Web sitesinin ziyareti',
        paragraphs: [
          'Siteyi ziyaret ettiğinde tarayıcın, sayfanın iletilebilmesi için teknik olarak gerekli verileri, özellikle IP adresini iletir. Web sunucusu bunun için erişim kaydı tutmaz. Hukuki dayanak GDPR m. 6(1)(f)’dir (sitenin iletilmesine yönelik meşru menfaat).',
          'github.io üzerindeki eski adres yalnızca oyunun taşındığına dair bir bildirim gösterir. Bu adres GitHub Inc. (ABD) tarafından işletilir; GitHub erişim sırasında IP adreslerini kendi gizlilik bildirimine göre işler (docs.github.com/site-policy/privacy-policies). ABD’ye aktarım AB-ABD Veri Gizliliği Çerçevesi’ne dayanır. Bildirim, tarayıcında saklanan oyun verilerini bağlantının içinde yeni adrese taşır; bağlantının bu kısmı hiçbir zaman bir sunucuya gönderilmez.',
        ],
      },
      {
        title: 'Tarayıcında depolama',
        paragraphs: [
          'Oyun, çalışması için gerekenleri tarayıcı depolamasında (localStorage) tutar: tek oyunculu oyunun, çevrim içi girişin, dil ve görünüm gibi ayarlar ve okundu işaretleri (ör. okunan mesajlar ve raporlar). Bu veriler cihazında kalır; tek oyunculu mod tamamen tarayıcıda çalışır. Dayanak TDDDG § 25(2) no. 2’dir, çünkü depolama, talep ettiğin oyun için kesinlikle gereklidir. Bunları istediğin zaman tarayıcı ayarlarından silebilirsin.',
        ],
      },
      {
        title: 'Çevrim içi oyun ve hesap',
        paragraphs: [
          'Çevrim içi oyun için bir hesap oluşturursun. Sunucu kullanıcı adını, şifreni yalnızca geri döndürülemez bir özet (hash) olarak ve cihazlarının girişlerini de yalnızca özet olarak saklar; bir giriş 30 gün sonra sona erer. E-posta adresi toplanmaz. Kullanıcı adı olarak tercihen gerçek adını kullanma.',
          'Oyun; imparatorluğunu adı, arması, ırkı ve tüm oyun eylemleriyle birlikte içerir. Diğer oyuncular imparatorluk adını, armanı ve sonuçlarını görür, örneğin sıralamada. Hukuki dayanak GDPR m. 6(1)(b)’dir (kullanmak istediğin oyunun sağlanması).',
          'Bir sezonun oyun durumu sezon bitene kadar saklanır. Sonrasında son sıralama (imparatorluk adı, ırk, arma, puanlar) ve oyun durumunun bir arşivi, sezonun kamuya açık sonucu olarak kalıcı biçimde saklanır (GDPR m. 6(1)(f)).',
          'Sunucu, hesabınla birlikte başarımlarını da saklar: hangi kademelere ne zaman ve hangi dünyada ulaştığını, en iyi değerlerini ve sezon sonlarındaki sıralarını. Bunlar hesabını silene kadar saklanır (GDPR m. 6(1)(b)).',
        ],
      },
      {
        title: 'Anlık bildirimler (push)',
        paragraphs: [
          'Ayarlarda anlık bildirimleri açarsan, tarayıcın üreticisinin push hizmetinde bir abonelik oluşturur (örn. Android’de Chrome ve Edge için Google Firebase Cloud Messaging, Firefox için Mozilla, Safari için Apple, Windows’ta Edge için Microsoft). Sunucu bu aboneliğin adresini anahtarlarıyla, hesabınla, cihazdaki oturumunla ve seçtiğin olay türleriyle (metinleri dahil) birlikte saklar. Hukuki dayanak GVKT (GDPR) md. 6/1-a’dır (açarak verdiğin onay).',
          'Seçtiğin bir olay sen bağlı değilken gerçekleşirse, sunucu şifreli bir mesajı push hizmetine gönderir; hizmet onu cihazına iletir. Push hizmeti abonelik adresini, zamanı ve boyutu görür, içeriği görmez. Bazı sağlayıcılar ABD’dedir; aktarım AB-ABD Veri Gizliliği Çerçevesi’ne dayanır.',
          'Push’u kapattığında, hesabını sildiğinde veya push hizmeti aboneliği geçersiz bildirdiğinde abonelik silinir; ayrıca oturumun sona erdiğinde de (çıkış, şifre değişikliği, 30 gün kullanılmama) geçerliliğini yitirir. Onayını istediğin zaman oyunun veya tarayıcının ayarlarından geri alabilirsin.',
        ],
      },
      {
        title: 'Sohbet, şikâyetler ve savaş raporları',
        paragraphs: [
          'Sohbet mesajları ilgili kanaldaki alıcılar tarafından görülebilir. 90 gün sonra, bir sezon bittikten sonra da silinir. Bir mesajı şikâyet edersen oyun ekibi şikâyeti bağlamıyla birlikte görür; şikâyetler yapıldıktan 90 gün sonra silinir.',
          'Savaş ve casusluk raporları ile oyun ekibi için bu olayların kaydı, sezon sürerken 90 gün sonra silinir. Bir sezon bittiğinde raporlar silinir; kayıt, imparatorluk adlarıyla birlikte sezon arşivinin parçası olarak saklanır (GDPR m. 6(1)(f)).',
        ],
      },
      {
        title: 'Geri bildirim',
        paragraphs: [
          'Geri bildirim gönderirsen sunucu metnini ve teknik bilgileri (sürüm, dil, açık görünüm, ekran genişliği), çevrim içi oyunda ayrıca kullanıcı adını ve imparatorluğunu saklar. Bu, oyunu geliştirmeye hizmet eder (GDPR m. 6(1)(f)). Hesabını silersen geri bildirim seninle hiçbir bağlantısı olmadan saklanır.',
        ],
      },
      {
        title: 'Güvenlik ve sunucu kaydı',
        paragraphs: [
          'Kötüye kullanıma (çok fazla bağlantı, giriş denemesi veya mesaj) karşı korunmak için sunucu IP adresini kısa süreliğine bellekte işler. Kayıt, şifre değişikliği, hesap silme ve reddedilen girişlerde IP adresini ve kullanıcı adını kaydına yazar. Şüpheli istekleri de (geçersiz mesajlar, izin verilmeyen veya olağandışı sıklıkta reddedilen oyun eylemleri) türüne ve sayısına göre özetleyerek, kullanıcı adın ve imparatorluğunla ya da giriş yapmadıysan IP adresinle birlikte oraya yazar; içeriklerini saklamaz. Kayıt 14 gün sonra silinir. Hukuki dayanak GDPR m. 6(1)(f)’dir (oyunun güvenliği).',
          'Sunucu oyun verilerini her saat yedekler. Yedekler iki gün sonra silinir; o zamana kadar zaten silinmiş verileri hâlâ içerebilirler. Nadiren yapılan bir yedek geri yüklemesinden önce mevcut durum da yedeklenir ve en geç 14 gün sonra silinir. Ayrıca yedeklerin şifrelenmiş bir kopyası her gün işletmecinin bir bilgisayarına kaydedilir ve 14 gün sonra silinir.',
        ],
      },
      {
        title: 'Hesabını silme ve verilerini dışa aktarma',
        paragraphs: [
          '“Hesap” sekmesinde verilerini istediğin zaman indirebilir ve hesabını silebilirsin. Silmede tüm dünyalardaki imparatorluklarını yeni bir adla YZ devralır, önceki sezonlardakiler dahil sohbet mesajların kaldırılır, geri bildirimler ve arşivlenmiş sıralamalar hesabınla bağlantısını kaybeder. Geçmiş sezonların son sıralamalarındaki imparatorluk adları oyun sonucu olarak kalır. Diğer dünyalarda bu birkaç saniye sonra gerçekleşir; o sırada çalışmayan bir dünya bunu bir sonraki başlangıcında yapar. Bunun için sunucu, silinen hesabın dahili numarasını ve oluşturulma ile silinme zamanlarını saklar, ancak ad saklamaz.',
        ],
      },
      {
        title: 'Alıcılar',
        paragraphs: [
          'Veriler satılmaz ve üçüncü kişilere aktarılmaz. Tek alıcı, veri işleyen sıfatıyla barındırma sağlayıcısıdır. Otomatik karar verme ve profil oluşturma yoktur.',
          'Anlık bildirimleri açtıysan, tarayıcının push hizmeti de şifreli mesajları alır (bkz. “Anlık bildirimler”).',
        ],
      },
      {
        title: 'Hakların',
        paragraphs: [
          'Erişim (GDPR m. 15), düzeltme (m. 16), silme (m. 17), işlemenin kısıtlanması (m. 18), veri taşınabilirliği (m. 20) ve meşru menfaate dayanan işlemeye itiraz (m. 21) hakların vardır. Lütfen yukarıdaki adrese başvur.',
          'Ayrıca bir veri koruma denetim makamına, özellikle yaşadığın AB üye devletinde, şikâyette bulunabilirsin.',
        ],
      },
    ],
  },
  imprint: {
    title: 'Künye',
    lead: 'DDG § 5 uyarınca bilgiler (Alman Dijital Hizmetler Kanunu)',
    note: 'Quadrant Reign özel, ticari olmayan bir hobi projesidir.',
  },
  licenses: {
    title: 'Lisanslar',
    intro: 'Oyun bu açık kaynaklı kütüphaneleri kullanır. Telif hakkı bildirimleri ve lisans metinleri İngilizce asıllarıyla aşağıdadır.',
  },
};
