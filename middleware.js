// Espace commerciaux Riheza : rien n'est servi sans session valide.
// Vercel exécute ce fichier sur ses serveurs AVANT chaque requête (pages, images, données).
//
// Variables d'environnement (Vercel > Settings > Environment Variables), jamais dans le code :
//   SECRET  : longue phrase aléatoire qui signe les sessions (générée par l'outil de gestion).
//   COMPTES : {"CODE": {"n": "Nom", "s": "sel hex", "h": "empreinte PBKDF2 hex", "a": 1 si administrateur}, ...}
//             produite par l'outil de gestion des commerciaux. Le mot de passe lui-même n'est stocké nulle part.
//             Depuis le 29/11/2026, les commerciaux se gèrent aussi en ligne (page Gestion > Mes commerciaux) :
//             ces comptes-là sont dans la base, avec la même empreinte PBKDF2.
//   KV_REST_API_URL + KV_REST_API_TOKEN (ou UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN) :
//             la base de données des commandes, ajoutées automatiquement par Vercel (onglet Storage, Upstash Redis).

export const config = { matcher: '/:path*' };

const DUREE = 30 * 24 * 3600;           // session : 30 jours
const ITERATIONS = 100000;               // PBKDF2-SHA256, identique à l'outil de gestion
const LIBRES = ['/connexion', '/connexion.html', '/connexion.js', '/style-commerciaux.css', '/logo-riheza.png', '/favicon.png', '/robots.txt',
  // application installable : le téléphone lit ces fichiers sans cookie (rien de privé dedans)
  '/manifest.json', '/sw.js', '/hors-ligne', '/hors-ligne.html', '/icone-192.png', '/icone-512.png', '/apple-touch-icon.png'];
const ADMIN = ['/gestion', '/gestion.html', '/gestion.js'];
const STATUTS = ['attente', 'livree', 'annulee', 'payee'];
const enc = new TextEncoder();

// Prix, commission et nom de chaque produit (slug : [prix, commission, nom]).
// Rempli par construire-commerciaux.ps1 : le serveur recalcule lui-même chaque commande, rien n'est cru sur parole.
const TARIFS = {"sac-explorer-one":[23000,2300,"Grand sac à dos professionnel Explorer One 17\""],"sac-rolltop-elegance":[16000,1900,"Sac à dos imperméable Rolltop Elegance 15,6\""],"sac-metro-secure":[25000,2500,"Sac à dos professionnel Metro Secure 15,6\""],"sac-ozuko":[33000,2500,"Grand sac à dos Ozuko Tactique Business 17\""],"refrigerateur-neon-142":[147000,9000,"Réfrigérateur Neon 142 litres"],"refrigerateur-nexgen-310":[285000,12000,"Réfrigérateur Nexgen 310 L No Frost avec distributeur d'eau"],"machine-laver-roch-12kg":[249000,10000,"Machine à laver Roch 12 kg Inverter"],"machine-laver-renz-7kg-rz-wm7knm":[175000,9000,"Machine à laver automatique Renz 7 kg Inverter RZ-WM7KNM"],"machine-laver-renz-8kg-rz-wm8knm":[189000,9000,"Machine à laver automatique Renz 8 kg Inverter RZ-WM8KNM"],"machine-laver-hisense-6kg-wf1i6022bk":[185000,9000,"Machine à laver automatique Hisense 6 kg Inverter"],"machine-laver-hisense-8kg-wf1i8042bk":[235000,10000,"Machine à laver automatique Hisense 8 kg Inverter"],"machine-laver-hisense-10-5kg-wf3s1043bb":[285000,12000,"Machine à laver automatique Hisense 10,5 kg"],"machine-laver-sharp-7kg":[230000,10000,"Machine à laver automatique Sharp 7 kg Inverter"],"machine-laver-sharp-8kg":[245000,10000,"Machine à laver automatique Sharp 8 kg Inverter"],"machine-laver-sharp-9kg":[260000,12000,"Machine à laver automatique Sharp 9 kg Inverter"],"machine-laver-sharp-10kg":[275000,12000,"Machine à laver automatique Sharp 10 kg Inverter"],"machine-laver-sharp-jtech-7kg":[250000,10000,"Machine à laver automatique Sharp J-Tech Inverter 7 kg"],"machine-laver-sharp-jtech-8-5kg":[265000,12000,"Machine à laver automatique Sharp J-Tech Inverter 8,5 kg"],"machine-laver-sharp-jtech-10-5kg":[320000,15000,"Machine à laver automatique Sharp J-Tech Inverter 10,5 kg"],"machine-laver-sharp-jtech-12-5kg":[385000,15000,"Machine à laver automatique Sharp J-Tech Inverter 12,5 kg"],"chauffe-eau-anlabeier":[39900,3000,"Chauffe-eau instantané de douche Anlabeier"],"bouilloire-yaki":[6500,700,"Bouilloire électrique Yaki 2,5 L"],"regulateur-akai":[30000,2500,"Régulateur de tension Akai 2000 VA"],"regulateur-akai-2":[70000,6000,"Régulateur de tension Akai 5000 VA"],"climatiseur-nexgen-1-5cv":[150000,9000,"Climatiseur split Nexgen 1,5 CV, R410"],"climatiseur-nexgen-2cv":[215000,10000,"Climatiseur split Nexgen 2 CV, R410"],"climatiseur-nexgen-3cv":[320000,15000,"Climatiseur split Nexgen 3 CV, R410"],"groupe-electrogene-haomax-10kva-automatique":[1200000,50000,"Groupe électrogène diesel Haomax 10 kVA avec inverseur automatique"],"groupe-electrogene-haomax-10kva":[1100000,50000,"Groupe électrogène diesel Haomax 10 kVA sans inverseur"],"groupe-electrogene-perkins-15kva":[4250000,15000,"Groupe électrogène diesel Perkins 15 kVA avec inverseur"],"groupe-electrogene-baobab-6-5kva":[285000,12000,"Groupe électrogène à essence Baobab Honda 6,5 kVA"],"samsung-s23-ultra":[330000,15000,"Samsung Galaxy S23 Ultra 512 Go / 12 Go"],"power-bank-zealot":[15000,1500,"Power bank Zealot Y2200 20 000 mAh"],"power-bank-hepu-hp-a39":[20000,2000,"Power bank Hepu HP-A39 30 000 mAh, charge rapide 65 W, câble intégré"],"power-bank-hepu-hp-255":[20000,2000,"Power bank Hepu HP-255 50 000 mAh, charge rapide 22,5 W"],"transmetteur-fm-bluetooth-voiture":[9000,1000,"Transmetteur FM Bluetooth pour voiture avec chargeur USB 3.0"],"routeur-cudy-lt400":[39000,3000,"Routeur Wi-Fi 4G LTE Cudy LT400"],"routeur-tplink-wr940n":[19000,1900,"Routeur Wi-Fi TP-Link TL-WR940N"],"adaptateur-4en1-typec":[8500,1000,"Adaptateur multifonction 4 en 1 Type-C"],"adaptateur-4en1-usb":[10000,1000,"Adaptateur multifonction 4 en 1 USB-B/C"],"adaptateur-8en1-typec-hdmi-rj45":[10000,1000,"Adaptateur multifonction 8 en 1 Type-C, HDMI 4K et RJ45"],"adaptateur-8en1-usb-typec":[7000,1000,"Adaptateur multifonction 8 en 1, prise USB et Type-C"],"adaptateur-11en1-typec-hdmi-vga-rj45":[15000,1500,"Adaptateur multifonction 11 en 1 Type-C, HDMI 4K, VGA et RJ45"],"disque-dur-transcend-storejet-25m3c-1to":[50000,5000,"Disque dur externe Transcend StoreJet 25M3C 1 To, USB 3.1"],"twist-shape":[75000,6500,"Machine de musculation fitness Twist & Shape"],"mini-trampoline":[45000,3500,"Mini trampoline fitness pliable 40 pouces"],"ballon-gym-75cm":[8900,1000,"Ballon de gym 75 cm avec pompe"],"jouet-dj-mixer":[18000,1900,"Jouet DJ Mixer pour enfants"],"jeu-space-cat-balance":[10000,1000,"Jeu de mathématiques d'équilibre Space Cat Balance"],"jouet-tir-arc-musical":[12500,1500,"Jouet tir à l'arc musical pliant, 3 flèches + cible sur pied"],"blocs-construction-electrique-275":[15000,1500,"Blocs de construction électrique, 275 pièces avec visseuse"],"jouet-drone-telecommande":[19000,1900,"Jouet drone télécommandé, batterie rechargeable"],"jouet-piano-61-touches-micro":[14000,1500,"Jouet piano musical 61 touches avec micro pour enfants"],"batterie-musicale-enfants-5-tambours":[28000,2500,"Batterie musicale avec 5 tambours pour enfants"],"voiture-cascade-telecommandee":[15000,1500,"Jouet voiture cascade musicale télécommandée, batterie rechargeable"],"cuisiniere-hisense-4-foyers":[165000,9000,"Cuisinière à gaz Hisense 4 foyers avec four"],"cuisiniere-hisense-5-foyers":[295000,12000,"Cuisinière à gaz Hisense 5 foyers four-rôtisserie"],"cuisiniere-nexgen-5-foyers-90x60":[235000,10000,"Cuisinière à gaz Nexgen 5 foyers avec four, 90 x 60 cm"],"refrigerateur-vitrine-hisense-620":[655000,15000,"Réfrigérateur vitrine Hisense 620 litres"],"refrigerateur-vitrine-hisense-282":[270000,12000,"Réfrigérateur vitrine Hisense 282 litres"],"micro-ondes-hisense-20l":[57000,5000,"Four à micro-ondes Hisense 20 litres"],"refrigerateur-hisense-123":[120000,7000,"Réfrigérateur Hisense 123 litres"],"refrigerateur-hisense-205-distributeur":[159000,9000,"Réfrigérateur Hisense 205 L avec distributeur d'eau"],"refrigerateur-nexgen-263":[225000,10000,"Réfrigérateur Nexgen 263 litres"],"congelateur-nexgen-185":[225000,10000,"Congélateur debout Nexgen 185 litres"],"congelateur-nexgen-247":[270000,12000,"Congélateur debout Nexgen 247 litres"],"congelateur-neon-100":[99000,6500,"Congélateur Neon 100 litres"],"congelateur-neon-145":[129000,7000,"Congélateur Neon 145 litres"],"congelateur-neon-200":[140000,9000,"Congélateur Neon 200 litres"],"congelateur-neon-290":[189000,9000,"Congélateur Neon 290 litres"],"congelateur-neon-316":[210000,10000,"Congélateur Neon 316 litres"],"congelateur-neon-475":[295000,12000,"Congélateur Neon 475 litres"],"congelateur-neon-585":[329000,15000,"Congélateur Neon 585 litres"],"congelateur-neon-675":[399000,15000,"Congélateur Neon 675 litres"],"congelateur-neon-725":[455000,15000,"Congélateur Neon 725 litres"],"refrigerateur-neon-311":[265000,12000,"Réfrigérateur Neon 311 litres"],"refrigerateur-hisense-268-distributeur":[245000,10000,"Réfrigérateur Hisense 268 L avec distributeur d'eau"],"refrigerateur-hisense-176-distributeur":[134000,9000,"Réfrigérateur Hisense 176 L avec distributeur d'eau"],"refrigerateur-renz-171":[143000,9000,"Réfrigérateur Renz 171 litres"],"refrigerateur-renz-276-distributeur":[150000,9000,"Réfrigérateur Renz 276 L avec distributeur d'eau"],"refrigerateur-renz-350":[220000,10000,"Réfrigérateur combiné Renz 350 litres, congélateur en bas"],"support-electromenager-4-roues":[10000,1000,"Support roulant pour gros électroménager, 4 roues pivotantes"],"support-electromenager-4-roues-4-pieds":[11500,1500,"Support roulant pour gros électroménager, 4 roues + 4 pieds"],"support-electromenager-4-roues-8-pieds":[13000,1500,"Support roulant pour gros électroménager, 4 roues + 8 pieds"],"cuisiniere-table-roch-3-foyers":[15000,1500,"Cuisinière à gaz de table Roch 3 foyers"],"cuisiniere-table-elcon-3-foyers":[15000,1500,"Cuisinière à gaz de table Elcon 3 foyers"],"cuisiniere-table-roch-vitree":[20000,2000,"Cuisinière à gaz de table Roch vitrée 3 foyers"],"cuisiniere-neon-ck404":[145000,9000,"Cuisinière à gaz Neon NE-CK404 avec four, 60 x 60 cm"],"cuisiniere-neon-cr423":[105000,7000,"Cuisinière à gaz Neon NE-CR423 avec four, 50 x 50 cm"],"mini-chaine-hisense-ha700":[169000,9000,"Mini chaîne Hi-Fi Hisense HA700, 810 W"],"tv-hisense-75-qled":[660000,25000,"Smart TV Hisense 75 pouces QLED 4K"],"tv-hisense-65-smart":[425000,15000,"Smart TV Hisense 65 pouces 4K Ultra HD"],"tv-hisense-55-smart":[280000,12000,"Smart TV Hisense 55 pouces 4K Ultra HD"],"tv-hisense-43-smart":[175000,9000,"Smart TV Hisense 43 pouces Full HD"],"tv-hisense-43-led":[155000,9000,"TV Hisense 43 pouces LED Full HD"],"tv-hisense-32-smart":[145000,9000,"Smart TV Hisense 32 pouces HD"],"tv-hisense-32-led":[97000,6500,"TV Hisense 32 pouces LED HD"],"tv-tcl-qled-75":[665000,25000,"Google TV TCL QLED 75 pouces"],"tv-tcl-uhd-75":[610000,25000,"Google TV TCL UHD 75 pouces"],"tv-tcl-qled-65":[435000,15000,"Google TV TCL QLED 65 pouces"],"tv-tcl-uhd-55":[280000,12000,"Google TV TCL UHD 55 pouces"],"tv-sharp-75":[595000,25000,"Android TV Sharp 75 pouces 4K Ultra HD"],"tv-sharp-65":[399000,15000,"Android TV Sharp 65 pouces 4K Ultra HD"],"tv-sharp-55":[265000,12000,"Android TV Sharp 55 pouces 4K Ultra HD"],"tv-sharp-50":[229000,10000,"Android TV Sharp 50 pouces 4K Ultra HD"],"tv-sharp-43":[150000,9000,"Android TV Sharp 43 pouces 4K Ultra HD"],"tv-sharp-32":[90000,6500,"Android TV Sharp 32 pouces Full HD"],"tv-smart-technology-32":[80000,6500,"Smart TV Smart Technology 32 pouces Full HD"],"tv-smart-technology-43":[140000,9000,"Google TV Smart Technology 43 pouces"],"tv-smart-technology-50":[190000,9000,"Google TV Smart Technology 50 pouces"],"tv-smart-technology-58":[265000,12000,"Google TV Smart Technology 58 pouces 4K Ultra HD"],"barre-de-son-hisense-hs1800":[65000,6000,"Barre de son Hisense HS1800, 140 W"],"barre-de-son-hisense-hs3100":[109000,7000,"Barre de son Hisense HS3100, 480 W"],"woofer-idealpro-sw-307":[25000,2500,"Woofer multimédia IdealPro SW-307"],"woofer-idealpro-sw-305":[25000,2500,"Woofer multimédia IdealPro SW-305"],"woofer-idealpro-sp-15pro":[67000,6000,"Woofer nomade rechargeable IdealPro SP-15PRO"],"woofer-idealpro-sp-2400":[160000,9000,"Woofer nomade rechargeable IdealPro SP-2400"],"woofer-idealpro-sp-12pro":[47000,3500,"Woofer nomade rechargeable IdealPro SP-12PRO"],"woofer-idealpro-sp-1240":[59900,5000,"Woofer nomade rechargeable IdealPro SP-1240"],"woofer-idealpro-sp-1040":[54900,5000,"Woofer nomade rechargeable IdealPro SP-1040"],"mini-woofer-idealpro-sp-008d":[37000,3000,"Mini woofer rechargeable IdealPro SP-008D"],"barre-de-son-idealpro-sd-1900":[65000,6000,"Barre de son avec caisson IdealPro SD-1900, 190 W"],"barre-de-son-idealpro-sd-1850":[59900,5000,"Barre de son avec caisson IdealPro SD-1850, 160 W"],"barre-de-son-idealpro-sd-1000":[39000,3000,"Barre de son avec caisson IdealPro SD-1000, 90 W"],"woofer-idealpro-sw-306":[25000,2500,"Woofer multimédia IdealPro SW-306"],"woofer-djack-ak-6030":[25000,2500,"Woofer multimédia Djack AK-6030"],"woofer-jiepak-jp-1211":[40000,3000,"Woofer nomade rechargeable Jiepak JP-1211"],"enceinte-zealot-ze51":[175000,9000,"Enceinte Bluetooth Partybox Zealot ZE51 300 W, 2 micros et trépied"],"enceinte-zealot-s86":[45000,3500,"Enceinte Bluetooth portable Zealot S86 60 W"],"woofer-jiepak-jp-ks15":[215000,10000,"Woofer karaoké rechargeable Jiepak JP-KS15"],"woofer-amani-am-1262":[129000,7000,"Woofer karaoké rechargeable Amani AM-1262"],"woofer-amani-am-1292":[129000,7000,"Woofer karaoké rechargeable Amani AM-1292"],"videoprojecteur-epson-eb-e12":[335000,15000,"Vidéoprojecteur Epson EB-E12"],"woofer-jiepak-jp-815":[109000,7000,"Woofer karaoké rechargeable Jiepak JP-815"],"woofer-panmic-pa-6030":[25000,2500,"Woofer multimédia Panmic PA-6030"],"woofer-globalstar-gs-301":[25000,2500,"Woofer multimédia Globalstar GS-301"],"woofer-cy-a63-bleu":[25000,2500,"Woofer multimédia CY-A63, éclairage bleu"],"woofer-cy-a63":[25000,2500,"Woofer multimédia C&Y CY-A63"],"woofer-cy-a261":[39000,3000,"Woofer multimédia C&Y CY-A261"],"woofer-cy-a631":[39000,3000,"Woofer multimédia C&Y CY-A631"],"woofer-jiepak-jp-a45":[24000,2400,"Woofer multimédia Jiepak JP-A45"],"booster-demarrage-compresseur":[36000,3000,"Booster de démarrage automobile avec compresseur intégré"],"casque-bose-quietcomfort-ultra":[12000,1500,"Casque Bose QuietComfort Ultra"],"casque-gaming-onikuma-gt808":[22000,2200,"Casque gaming Onikuma GT808"],"trepied-plokama-pk-9999":[19900,2000,"Trépied professionnel Plokama PK-9999, 2,1 m"],"casque-cat-stn-28":[6500,700,"Casque CAT STN-28 Bluetooth à oreilles de chat"],"ecouteurs-sony-buds-air11":[10000,1000,"Écouteurs Bluetooth Sony Buds Air11"],"ecouteurs-jbl-buds-air11":[10000,1000,"Écouteurs Bluetooth JBL Buds Air11"],"ecouteurs-samsung-clip-on-2":[10000,1000,"Écouteurs Bluetooth Samsung Clip-On 2"],"micro-cravate-k31-pro":[12000,1500,"Micro-cravate sans fil K31 Pro"],"micro-plokama-wm60":[23000,2300,"Plokama WM-60 : micro-cravate + micro à main"],"camera-securite-v380":[28000,2500,"Caméra de sécurité PTZ 4MP V380MAX-BQ3"],"repeteur-comfast-wr758ac":[25000,2500,"Répéteur Wi-Fi Comfast CF-WR758AC"],"repeteur-cudy-re3000":[42000,3500,"Répéteur Wi-Fi Cudy RE3000, 3 Gbps"],"repeteur-cudy-re2000":[20000,2000,"Répéteur Wi-Fi Cudy RE2000, 1200 Mbps"],"kit-routeurs-nc-link-ap211m":[42000,3500,"Kit de 2 routeurs Wi-Fi extérieur NC-Link NC-AP211M"],"clavier-souris-sans-fil":[15000,1500,"Clavier + souris sans fil 2,4 GHz"],"pointeur-laser-baseus":[18000,1900,"Pointeur laser rechargeable Baseus Orange Dot"],"souris-sans-fil-ergonomique":[6500,700,"Souris sans fil 2,4 GHz, modèle ergonomique"],"souris-sans-fil-compacte":[5000,700,"Souris sans fil 2,4 GHz, modèle compact"],"chargeur-sendem-og81-240w":[6500,700,"Chargeur Turbo GaN Sendem OG81 Type-C 240 W"],"chargeur-iphone-yoo-face-35w":[5000,700,"Chargeur iPhone Yoo Face PD 35 W USB-C vers Lightning"],"chargeur-xiaomi-120w":[9900,1000,"Chargeur Turbo GaN Xiaomi HyperCharge 120 W"],"chargeur-ordinateur-65w":[9500,1000,"Chargeur d'ordinateur Type-C 65 W"],"chargeur-ordinateur-90w":[12000,1500,"Chargeur d'ordinateur Type-C 90 W"],"cable-borofone-bx110-usb-a":[1500,700,"Câble charge rapide Borofone BX110, USB-A vers Type-C"],"cable-borofone-bx110-usb-c":[2000,700,"Câble charge rapide Borofone BX110, Type-C vers Type-C 60 W"],"cable-xiaomi-120w":[3000,700,"Câble Xiaomi HyperCharge Turbo 120 W, USB-A vers Type-C"],"cable-iphone-ango-power":[2500,700,"Câble de charge iPhone Ango Power Lightning 6A"],"rallonge-6-prises-usb":[7000,1000,"Rallonge électrique 6 prises + 3 ports USB"],"rallonge-ldnio-sc10610c":[16000,1900,"Rallonge parasurtenseur LDNIO SC-10610C"],"rallonge-pdu-8000w":[12000,1500,"Rallonge PDU industrielle 8000 W, 3 prises"],"support-tv-mobile-26-65":[15000,1500,"Support TV mural mobile 26\" à 65\""],"support-tv-pivotant-14-43":[9000,1000,"Support TV mural pivotant 14\" à 43\""],"support-ordinateur-ventilateur":[12000,1500,"Support d'ordinateur rotatif avec ventilateur"],"support-tv-pied-32-75":[45000,3500,"Support TV sur pied 32\" à 75\""],"support-tv-mural-fixe-40-80":[9000,1000,"Support TV mural fixe 40\" à 80\""],"support-tv-mural-inclinable-32-70":[9000,1000,"Support TV mural inclinable 32\" à 70\""],"tablette-educative-zonify-zs804":[40000,3000,"Tablette éducative enfant Zonify ZS804, 8 pouces"],"tablette-educative-zonify-zk709":[35000,2500,"Tablette éducative enfant Zonify ZK709, 7 pouces, 2 SIM"],"tablette-educative-zonify-zw711":[29000,2500,"Tablette éducative enfant Zonify ZW711, 7 pouces, Wi-Fi"],"tablette-educative-discover-fire-9":[35000,2500,"Tablette éducative enfant Discover Fire 9, 7 pouces"],"tablette-umiio-17-pro-max":[65000,6000,"Tablette éducative Umiio 17 Pro Max 10,1 pouces avec clavier et pochette"],"tablette-oscal-pad-200":[185000,9000,"Tablette professionnelle Oscal Pad 200 13,4 pouces, 256 Go, avec clavier et souris"],"aspirateur-souffleur-3en1":[22500,2250,"Aspirateur souffleur 3 en 1 sans fil"],"lampe-torche-rechargeable":[10000,1000,"Lampe torche de poche rechargeable et zoomable"],"lampe-torche-plastique-1200mah":[5000,700,"Lampe torche de poche rechargeable et zoomable, 1200 mAh"],"lampe-torche-metal-2000mah":[7000,1000,"Lampe torche de poche rechargeable et zoomable en métal, 2000 mAh"],"lampadaire-solaire-300w":[32000,2500,"Lampadaire solaire 300 W avec panneau intégré"],"lampadaire-solaire-200w":[26000,2500,"Lampadaire solaire 200 W avec panneau intégré"],"kit-deplacement-meubles":[7000,1000,"Kit de déplacement de meubles, levier + 4 roues d'angle"],"bande-led-5m":[6000,700,"Bande lumineuse LED décorative RGB 5 mètres"],"bande-led-10m":[10000,1000,"Bande lumineuse LED décorative RGB 10 mètres"],"bande-led-15m":[14000,1500,"Bande lumineuse LED décorative RGB 15 mètres"],"bande-led-20m":[19000,1900,"Bande lumineuse LED décorative RGB 20 mètres"],"guirlande-led-50m":[10000,1000,"Guirlande LED décorative multicolore 50 mètres"],"guirlande-led-10m":[7500,1000,"Guirlande LED décorative multicolore 10 mètres"],"echelle-telescopique-3-8m":[65000,6000,"Échelle télescopique pliable 3,8 mètres"],"portefeuille-baellerry":[6500,700,"Portefeuille de poche pour hommes Baellerry"],"sac-bandouliere-impermeable":[8000,1000,"Sac bandoulière multifonctionnel imperméable"],"pochette-prestige-business":[7000,1000,"Sac pochette imperméable Prestige Business"],"portefeuille-humerpaul-premium":[12000,1500,"Portefeuille Humerpaul RFID cuir véritable, Premium"],"portefeuille-humerpaul-prestige":[12000,1500,"Portefeuille Humerpaul RFID cuir véritable, Prestige"],"sac-livraison-isotherme":[19900,2000,"Sac à dos isotherme de livraison professionnelle"],"sac-ozuko-voyageur-x-pro":[35000,2500,"Grand sac à dos Ozuko Voyageur X-Pro 17\""],"sac-ozuko-business-pro":[32000,2500,"Grand sac à dos antivol Ozuko Business Pro 15,6\""],"sac-voyage-ozuko":[27000,2500,"Sac de voyage antivol Ozuko Travel Bag"],"sac-urban-rolltop":[14000,1500,"Sac à dos imperméable Urban Rolltop 15,6\""],"sac-urban-backpack":[14000,1500,"Sac à dos imperméable Urban Backpack 15,6\""],"sac-metro-reflex":[17000,1900,"Sac à dos extensible Metro Reflex 15,6\""],"sac-zen-17":[19000,1900,"Sac à dos extensible Zen 17\""],"sac-partenaire-prestige":[16900,1900,"Sac à dos extensible Partenaire Prestige 15,6\""],"sac-chic-aventureux":[18500,1900,"Sac à dos extensible Chic Aventureux 15,6\""],"sac-office-class-14":[14000,1500,"Sac à main d'ordinateur Office Class 14\""],"halteres-15kg":[40000,3000,"Kit d'haltères de musculation 15 kg, ajustables"],"halteres-30kg":[55000,5000,"Kit d'haltères de musculation 30 kg, ajustables"],"halteres-50kg":[84000,6500,"Kit d'haltères de musculation 50 kg, ajustables"],"halteres-2x5kg":[19000,1900,"Kit de 2 haltères 2 x 5 kg"],"roue-abdominale":[14000,1500,"Roue abdominale avec rebond automatique"],"barre-power-twister":[8500,1000,"Barre à ressort Power Twister 30-50 kg"],"mini-stepper":[28000,2500,"Mini stepper avec cordes de résistance"],"tapis-de-gym":[10000,1000,"Tapis de gym antidérapant"],"mini-velo-reeducation":[45000,3500,"Mini vélo de relaxation, rééducateur électrique"],"plaque-vibrante":[48000,3500,"Plaque vibrante pour entraînement du corps et drainage lymphatique"],"balance-electronique-40kg":[20000,2000,"Balance électronique 40 kg rechargeable"],"balance-mecanique-30kg":[13000,1500,"Balance mécanique 30 kg à plateau amovible"],"balance-electronique-300kg":[45000,3500,"Balance électronique 300 kg rechargeable"],"pese-bagage-electronique-50kg":[7000,1000,"Mini pèse-bagage électronique 50 kg"],"pese-bagage-ruban-mesure-50kg":[9500,1000,"Pèse-bagage électronique 50 kg avec ruban de mesure"],"table-tv-table-basse":[115000,7000,"Table TV + table basse, bois laminé et plateau vitré"],"armoire-bambou-porte-chaussures":[48000,3500,"Armoire porte-chaussures en bambou, 2 battants"],"armoire-chaussures-plastique-18-paires":[16000,1900,"Armoire pour chaussures en plastique, 18 paires"],"armoire-chaussures-plastique-36-paires":[22500,2250,"Armoire pour chaussures en plastique, 36 paires"],"etagere-porte-vetements":[25000,2500,"Étagère porte-vêtements"],"presentoir-etagere-3-paniers":[26500,2500,"Présentoir étagère, 3 paniers + 2 plateaux"],"egouttoir-range-vaisselle-3-niveaux":[18000,1900,"Égouttoir à vaisselle en métal, 3 niveaux"],"presentoir-etagere-5-niveaux":[29000,2500,"Présentoir étagère, 5 niveaux de rangement"],"barbecue-charbon-demontable":[39000,3000,"Barbecue au charbon démontable en inox"],"extracteur-jus-winning-star-st1000":[40000,3000,"Extracteur de jus électrique Winning Star ST-1000"],"ventilateur-solaire-rechargeable-16":[30000,2500,"Ventilateur solaire et rechargeable 16 pouces"],"ventilateur-rechargeable-binatone-18":[60000,5000,"Ventilateur rechargeable sur pied Binatone 18 pouces"],"ustensiles-cuisine-6-pieces":[8000,1000,"Ensemble d'ustensiles de cuisine, 6 pièces avec support"],"ballon-gym-75cm-base-support":[10900,1000,"Ballon de gym 75 cm avec base support et pompe"],"plateforme-fitness-aerobic":[24000,2400,"Plateforme de fitness aérobic réglable"],"twister-fitness-360":[24000,2400,"Twister fitness 360° avec corde de résistance"],"pochette-homme-elegance":[11500,1500,"Pochette homme Élégance imperméable"],"sacoche-gorchis-business":[14500,1500,"Sacoche Gorchis Business multi-poches zippée"],"sacoche-gorchis-executive":[15000,1500,"Sacoche Gorchis Executive multi-poches zippée"]}; // remplacé à la construction

// Les comptes = ceux de la variable COMPTES (installation) + ceux gérés en ligne depuis la page Gestion
// (base : hash « comptes » = code -> {n,s,h,a}, ensemble « comptes:retires » = codes retirés).
// Gardés 60 s en mémoire pour ne pas interroger la base à chaque image ; vidés dès qu'on les modifie.
let cacheComptes = null, cacheDate = 0;
function comptesEnv() { try { return JSON.parse(process.env.COMPTES || '{}'); } catch (e) { return {}; } }
async function comptes() {
  if (cacheComptes && Date.now() - cacheDate < 60000) return cacheComptes;
  const tous = comptesEnv();
  try {
    const [h, retires] = await redis([['HGETALL', 'comptes'], ['SMEMBERS', 'comptes:retires']]);
    for (let i = 0; h && i < h.length; i += 2) { try { tous[h[i]] = JSON.parse(h[i + 1]); } catch (e) {} }
    for (const c of retires || []) delete tous[c];
  } catch (e) { if (cacheComptes) return cacheComptes; return tous; } // base indisponible : les comptes d'installation suffisent
  cacheComptes = tous; cacheDate = Date.now();
  return tous;
}
const estAdminCompte = (c) => !!c && (c.a === 1 || c.a === true);
function hex(buf) { return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join(''); }
function b64url(buf) { let s = ''; for (const b of new Uint8Array(buf)) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function egal(a, b) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
function hexEnOctets(h) { const o = new Uint8Array(h.length / 2); for (let i = 0; i < o.length; i++) o[i] = parseInt(h.substr(i * 2, 2), 16); return o; }

async function empreinte(motDePasse, selHex) {
  const cle = await crypto.subtle.importKey('raw', enc.encode(motDePasse), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: hexEnOctets(selHex), iterations: ITERATIONS }, cle, 256));
}
async function signer(texte) {
  const secret = process.env.SECRET || '';
  if (secret.length < 32) throw new Error('SECRET manquant ou trop court');
  const cle = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(await crypto.subtle.sign('HMAC', cle, enc.encode(texte)));
}
function cookies(req) {
  const out = {};
  for (const part of (req.headers.get('cookie') || '').split(';')) { const i = part.indexOf('='); if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim(); }
  return out;
}
// Session = CODE.EXPIRATION.SIGNATURE ; la signature inclut le début de l'empreinte du mot de passe :
// changer le mot de passe d'un commercial (ou le retirer de COMPTES) coupe aussitôt ses sessions.
async function sessionValide(req) {
  const v = cookies(req).rz_session; if (!v) return null;
  const [code, exp, sig] = v.split('.'); if (!code || !exp || !sig) return null;
  if (!/^[A-Z0-9-]{2,20}$/.test(code) || +exp < Date.now() / 1000) return null;
  const compte = (await comptes())[code]; if (!compte) return null;
  const attendu = await signer(code + '.' + exp + '.' + compte.h.slice(0, 16));
  return egal(sig, attendu) ? code : null;
}
function rediriger(url, entetes = {}) { return new Response(null, { status: 303, headers: { Location: url, 'Cache-Control': 'no-store', ...entetes } }); }
function cookie(nom, valeur, age, httpOnly) { return `${nom}=${valeur}; Path=/; Max-Age=${age}; Secure; SameSite=Lax${httpOnly ? '; HttpOnly' : ''}`; }

// ---------- Base de données des commandes (Upstash Redis, API REST) ----------
// c:REF = la commande (JSON) · z:CODE = les commandes d'un commercial · z:tous = toutes · nv:CODE = changements pas encore vus
async function redis(commandes) {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const jeton = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !jeton) throw new Error('base absente');
  const r = await fetch(url.replace(/\/+$/, '') + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + jeton, 'Content-Type': 'application/json' }, body: JSON.stringify(commandes) });
  if (!r.ok) throw new Error('base ' + r.status);
  return (await r.json()).map((x) => { if (x.error) throw new Error(x.error); return x.result; });
}
async function lireCommandes(refs) {
  if (!refs || !refs.length) return [];
  const [vals] = await redis([['MGET', ...refs.map((r) => 'c:' + r)]]);
  return vals.filter(Boolean).map((v) => { try { return JSON.parse(v); } catch (e) { return null; } }).filter(Boolean);
}
function json(donnees, status = 200) {
  return new Response(JSON.stringify(donnees), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex' } });
}
async function corps(req) {
  const t = await req.text();
  if (t.length > 20000) throw new Error('trop long');
  return JSON.parse(t || '{}');
}
const texte = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);

async function api(req, chemin, code) {
  const compte = (await comptes())[code] || {};
  const estAdmin = estAdminCompte(compte);
  if (req.method === 'POST') {
    // Contre les envois depuis un autre site : la requête doit venir de l'espace lui-même
    const origine = req.headers.get('origin');
    if (origine && origine !== new URL(req.url).origin) return json({ erreur: 'Origine refusée' }, 403);
  }

  if (chemin === '/api/moi') return json({ code, nom: compte.n || code, admin: estAdmin });

  // Le commercial envoie une commande : le serveur recalcule prix et commissions à partir des tarifs
  if (chemin === '/api/commandes' && req.method === 'POST') {
    const b = await corps(req);
    const ref = texte(b.ref, 40);
    if (!new RegExp('^' + code + '-\\d{6}-\\d{4}-\\d{2}$').test(ref)) return json({ erreur: 'Référence invalide' }, 400);
    const cl = b.client || {};
    const client = { nom: texte(cl.nom, 60), tel: texte(cl.tel, 20), quartier: texte(cl.quartier, 80), remarque: texte(cl.remarque, 300) };
    if (!client.nom || !client.quartier || client.tel.replace(/\D/g, '').length < 8) return json({ erreur: 'Client incomplet' }, 400);
    if (!Array.isArray(b.lignes) || !b.lignes.length || b.lignes.length > 50) return json({ erreur: 'Commande vide' }, 400);
    const lignes = [];
    for (const l of b.lignes) {
      const t = TARIFS[String(l.slug || '')]; const q = Math.floor(+l.qte);
      if (!t) return json({ erreur: 'Produit inconnu : rechargez la page' }, 400);
      if (!(q >= 1 && q <= 99)) return json({ erreur: 'Quantité invalide' }, 400);
      lignes.push({ s: String(l.slug), n: t[2], p: t[0], q, c: t[1] });
    }
    const cmd = {
      ref, code, vn: compte.n || code, t: Date.now(), client, lignes,
      total: lignes.reduce((s, l) => s + l.p * l.q, 0), com: lignes.reduce((s, l) => s + l.c * l.q, 0),
      ac: lignes.some((l) => !l.c), st: 'attente'
    };
    const [cree] = await redis([['SET', 'c:' + ref, JSON.stringify(cmd), 'NX']]);
    if (cree !== 'OK') { // déjà reçue (nouvel essai après une coupure) : on renvoie celle qui existe
      const [deja] = await lireCommandes([ref]);
      return deja && deja.code === code ? json({ ok: true, commande: deja }) : json({ erreur: 'Référence déjà prise' }, 409);
    }
    await redis([['ZADD', 'z:' + code, String(cmd.t), ref], ['ZADD', 'z:tous', String(cmd.t), ref]]);
    return json({ ok: true, commande: cmd });
  }

  // Le commercial consulte ses commandes et les changements pas encore vus
  if (chemin === '/api/commandes' && req.method === 'GET') {
    const [refs, nv] = await redis([['ZREVRANGE', 'z:' + code, '0', '499'], ['SMEMBERS', 'nv:' + code]]);
    return json({ commandes: await lireCommandes(refs), nouveaux: nv || [] });
  }
  if (chemin === '/api/vu' && req.method === 'POST') {
    const b = await corps(req);
    const refs = (Array.isArray(b.refs) ? b.refs : []).map((r) => texte(r, 40)).filter(Boolean).slice(0, 200);
    if (refs.length) await redis([['SREM', 'nv:' + code, ...refs]]);
    return json({ ok: true });
  }
  // Le commercial peut annuler sa commande tant qu'elle n'est pas livrée
  if (chemin === '/api/annuler' && req.method === 'POST') {
    const b = await corps(req);
    const [cmd] = await lireCommandes([texte(b.ref, 40)]);
    if (!cmd || cmd.code !== code) return json({ erreur: 'Commande introuvable' }, 404);
    if (cmd.st !== 'attente') return json({ erreur: 'Cette commande a déjà été traitée par Riheza' }, 409);
    cmd.st = 'annulee'; cmd.da = Date.now(); cmd.parVendeur = true;
    await redis([['SET', 'c:' + cmd.ref, JSON.stringify(cmd)]]);
    return json({ ok: true, commande: cmd });
  }

  // ---------- Réservé au propriétaire (compte marqué administrateur) ----------
  if (chemin.startsWith('/api/admin/')) {
    if (!estAdmin) return json({ erreur: 'Réservé à l\'administrateur' }, 403);
    if (chemin === '/api/admin/commandes' && req.method === 'GET') {
      const [refs] = await redis([['ZREVRANGE', 'z:tous', '0', '799']]);
      const c = await comptes();
      const vendeurs = Object.keys(c).sort().map((k) => ({ code: k, nom: c[k].n || k }));
      return json({ commandes: await lireCommandes(refs), vendeurs });
    }
    // --- Mes commerciaux : liste, ajout ou nouveau mot de passe, retrait. Seules des empreintes sont enregistrées.
    if (chemin === '/api/admin/comptes' && req.method === 'GET') {
      const c = await comptes();
      return json({ comptes: Object.keys(c).sort().map((k) => ({ code: k, nom: c[k].n || k, admin: estAdminCompte(c[k]) })), moi: code });
    }
    if (chemin === '/api/admin/comptes' && req.method === 'POST') {
      const b = await corps(req);
      const cible = texte(b.code, 20).toUpperCase(), nom = texte(b.nom, 40), mdp = String(b.mdp || '');
      if (!/^[A-Z0-9-]{2,20}$/.test(cible)) return json({ erreur: 'Code vendeur : 2 à 20 caractères, lettres sans accent, chiffres ou tiret' }, 400);
      if (!nom) return json({ erreur: 'Indiquez le nom du commercial' }, 400);
      if (mdp.length < 10 || mdp.length > 100) return json({ erreur: 'Mot de passe : 10 caractères minimum' }, 400);
      const existant = (await comptes())[cible];
      if (b.nouveau && existant) return json({ erreur: 'Ce code vendeur existe déjà : choisissez-en un autre' }, 409);
      const sel = hex(crypto.getRandomValues(new Uint8Array(16)));
      const fiche = { n: nom, s: sel, h: await empreinte(mdp, sel) };
      if (estAdminCompte(existant)) fiche.a = 1; // un administrateur le reste
      await redis([['HSET', 'comptes', cible, JSON.stringify(fiche)], ['SREM', 'comptes:retires', cible]]);
      cacheComptes = null;
      return json({ ok: true, code: cible, nom, cree: !existant });
    }
    if (chemin === '/api/admin/comptes/retirer' && req.method === 'POST') {
      const b = await corps(req); const cible = texte(b.code, 20).toUpperCase();
      const c = await comptes();
      if (!c[cible]) return json({ erreur: 'Commercial introuvable' }, 404);
      if (cible === code) return json({ erreur: 'Vous ne pouvez pas retirer votre propre compte' }, 400);
      if (estAdminCompte(c[cible])) return json({ erreur: 'Un compte administrateur ne peut pas être retiré ici' }, 400);
      await redis([['HDEL', 'comptes', cible], ['SADD', 'comptes:retires', cible]]);
      cacheComptes = null;
      return json({ ok: true });
    }
    if (chemin === '/api/admin/statut' && req.method === 'POST') {
      const b = await corps(req);
      const [cmd] = await lireCommandes([texte(b.ref, 40)]);
      if (!cmd) return json({ erreur: 'Commande introuvable' }, 404);
      const avant = cmd.st;
      if (b.statut != null) {
        if (!STATUTS.includes(b.statut)) return json({ erreur: 'Statut invalide' }, 400);
        const maintenant = Date.now();
        cmd.st = b.statut;
        if (b.statut === 'attente') { delete cmd.dl; delete cmd.dp; delete cmd.da; delete cmd.parVendeur; }
        if (b.statut === 'livree') { cmd.dl = cmd.dl || maintenant; delete cmd.dp; delete cmd.da; }
        if (b.statut === 'payee') { cmd.dl = cmd.dl || maintenant; cmd.dp = maintenant; delete cmd.da; }
        if (b.statut === 'annulee') { cmd.da = maintenant; delete cmd.dl; delete cmd.dp; delete cmd.parVendeur; }
      }
      if (b.commission != null) {
        const m = Math.round(+b.commission);
        if (!(m >= 0 && m <= 100000000)) return json({ erreur: 'Commission invalide' }, 400);
        cmd.com = m; cmd.ac = false;
      }
      const ops = [['SET', 'c:' + cmd.ref, JSON.stringify(cmd)]];
      if (cmd.st !== avant || b.commission != null) ops.push(['SADD', 'nv:' + cmd.code, cmd.ref]); // le commercial sera prévenu
      await redis(ops);
      return json({ ok: true, commande: cmd });
    }
    // Paiement groupé : toutes les commandes livrées d'un commercial passent en « commission payée »
    if (chemin === '/api/admin/payer' && req.method === 'POST') {
      const b = await corps(req);
      const cible = texte(b.code, 20);
      const [refs] = await redis([['ZREVRANGE', 'z:' + cible, '0', '-1']]);
      const aPayer = (await lireCommandes(refs)).filter((c) => c.st === 'livree');
      if (!aPayer.length) return json({ ok: true, nombre: 0, montant: 0 });
      const maintenant = Date.now();
      const ops = [];
      for (const c of aPayer) { c.st = 'payee'; c.dp = maintenant; ops.push(['SET', 'c:' + c.ref, JSON.stringify(c)]); }
      ops.push(['SADD', 'nv:' + cible, ...aPayer.map((c) => c.ref)]);
      await redis(ops);
      return json({ ok: true, nombre: aPayer.length, montant: aPayer.reduce((s, c) => s + c.com, 0) });
    }
  }
  return json({ erreur: 'Inconnu' }, 404);
}

export default async function middleware(req) {
  const url = new URL(req.url);
  const chemin = url.pathname.replace(/\/+$/, '') || '/';

  // Connexion : vérifie le code et le mot de passe, puis ouvre une session de 30 jours
  if (chemin === '/connexion' && req.method === 'POST') {
    let code = '', mdp = '';
    try { const f = await req.formData(); code = String(f.get('code') || '').trim().toUpperCase(); mdp = String(f.get('mdp') || ''); } catch (e) {}
    const compte = (await comptes())[code];
    let ok = false;
    if (compte && mdp && /^[A-Z0-9-]{2,20}$/.test(code)) ok = egal(await empreinte(mdp, compte.s), compte.h);
    if (!ok) { await new Promise((r) => setTimeout(r, 1200)); return rediriger('/connexion?erreur=1'); } // ralentit les essais au hasard
    const exp = Math.floor(Date.now() / 1000) + DUREE;
    const sig = await signer(code + '.' + exp + '.' + compte.h.slice(0, 16));
    const admin = estAdminCompte(compte);
    const h = new Headers({ Location: admin ? '/gestion' : '/', 'Cache-Control': 'no-store' });
    h.append('Set-Cookie', cookie('rz_session', `${code}.${exp}.${sig}`, DUREE, true));
    h.append('Set-Cookie', cookie('rz_vendeur', code, DUREE, false));
    h.append('Set-Cookie', cookie('rz_nom', encodeURIComponent(compte.n || code), DUREE, false));
    h.append('Set-Cookie', cookie('rz_admin', admin ? '1' : '', admin ? DUREE : 0, false)); // affichage seulement : le serveur revérifie
    return new Response(null, { status: 303, headers: h });
  }
  if (chemin === '/deconnexion') {
    const h = new Headers({ Location: '/connexion', 'Cache-Control': 'no-store' });
    for (const n of ['rz_session', 'rz_vendeur', 'rz_nom', 'rz_admin']) h.append('Set-Cookie', cookie(n, '', 0, n === 'rz_session'));
    return new Response(null, { status: 303, headers: h });
  }
  if (LIBRES.includes(chemin)) return; // page de connexion et ce qu'elle affiche

  let code = null;
  try { code = await sessionValide(req); } catch (e) { return new Response('Espace commerciaux non configuré.', { status: 503 }); }
  if (code) {
    if (chemin.startsWith('/api/')) {
      try { return await api(req, chemin, code); }
      catch (e) { return json({ erreur: String(e && e.message).startsWith('base') ? 'Base de données indisponible' : 'Requête invalide' }, String(e && e.message).startsWith('base') ? 503 : 400); }
    }
    if (ADMIN.includes(chemin)) {
      if (!estAdminCompte((await comptes())[code])) return req.method === 'GET' && (req.headers.get('accept') || '').includes('text/html') ? rediriger('/') : new Response('Réservé à l\'administrateur.', { status: 403 });
    }
    return; // session valide : la page demandée est servie normalement
  }
  if (chemin.startsWith('/api/')) return json({ erreur: 'Connexion requise' }, 401);
  const accept = req.headers.get('accept') || '';
  if (req.method === 'GET' && accept.includes('text/html')) return rediriger('/connexion');
  return new Response('Connexion requise.', { status: 401, headers: { 'Cache-Control': 'no-store' } });
}
