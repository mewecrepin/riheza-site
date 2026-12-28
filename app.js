// Espace commerciaux Riheza : affiches, commande (panier + client) envoyée sur WhatsApp et enregistrée en ligne,
// suivi des commissions (validées par Riheza) avec notifications, filtres.
(function () {
  'use strict';
  var SITE = 'https://www.rihezastore.com', NUMERO = '22892680477';
  var lireCookie = function (n) { var m = document.cookie.match(new RegExp('(?:^|; )' + n + '=([^;]*)')); return m ? decodeURIComponent(m[1]) : ''; };
  var code = (lireCookie('rz_vendeur') || '').toUpperCase(), nom = lireCookie('rz_nom') || code;
  if (!/^[A-Z0-9-]{2,20}$/.test(code)) { location.href = '/connexion'; return; }
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  $$('[data-code]').forEach(function (e) { e.textContent = code; });
  $$('[data-nom-vendeur]').forEach(function (e) { e.textContent = nom; });

  var fcfa = function (n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' FCFA'; };
  var lienPerso = function (url) { return url + (url.indexOf('?') < 0 ? '?' : '&') + 'v=' + encodeURIComponent(code); };
  $$('[data-page]').forEach(function (a) { a.href = lienPerso(a.getAttribute('href')); });
  var lire = function (cle, defaut) { try { var v = JSON.parse(localStorage.getItem(cle)); return v == null ? defaut : v; } catch (e) { return defaut; } };
  var ecrire = function (cle, v) { try { localStorage.setItem(cle, JSON.stringify(v)); } catch (e) {} };
  var CLE_PANIER = 'rz-panier-' + code;
  var toast = function (t) { var el = document.createElement('div'); el.className = 'toast'; el.textContent = t; document.body.appendChild(el); setTimeout(function () { el.remove(); }, 2400); };
  var copier = function (texte) {
    var secours = function () { var z = document.createElement('textarea'); z.value = texte; z.style.position = 'fixed'; z.style.opacity = '0'; document.body.appendChild(z); z.select(); try { document.execCommand('copy'); toast('Lien copié'); } catch (e) { prompt('Copiez :', texte); } z.remove(); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texte).then(function () { toast('Lien copié'); }, secours); else secours();
  };
  var ouvrir = function (url) { window.open(url, '_blank', 'noopener'); };
  var infos = function (f) { var d = f.dataset; return { slug: d.slug, nom: d.nom, prix: +d.prix, avant: +d.avant, com: +d.commission || 0, affiche: d.affiche }; };
  var prixTexte = function (p) { return fcfa(p.prix) + (p.avant > p.prix ? ' au lieu de ' + fcfa(p.avant) : ''); };

  // --- Panneaux (Ma commande, Mes commandes)
  var voile = $('[data-voile]');
  var ouvrirPanneau = function (id) { $$('.panneau').forEach(function (p) { p.hidden = p.id !== id; }); voile.hidden = false; document.body.classList.add('bloque'); if (id === 'commandes') { afficherHistorique(); chargerCommandes(); } };
  var fermer = function () { $$('.panneau').forEach(function (p) { p.hidden = true; }); voile.hidden = true; document.body.classList.remove('bloque'); };
  $$('[data-ouvrir]').forEach(function (b) { b.addEventListener('click', function () { ouvrirPanneau(b.dataset.ouvrir); }); });
  $$('[data-fermer]').forEach(function (b) { b.addEventListener('click', fermer); });
  voile.addEventListener('click', fermer);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') fermer(); });

  // --- Panier
  var panier = lire(CLE_PANIER, []);
  var sauver = function () { ecrire(CLE_PANIER, panier); afficherPanier(); };
  var afficherPanier = function () {
    var n = panier.reduce(function (s, l) { return s + l.qte; }, 0);
    $$('[data-nb-panier]').forEach(function (e) { e.textContent = n; e.classList.toggle('plein', n > 0); });
    $('[data-panier-vide]').hidden = panier.length > 0;
    $('[data-totaux]').hidden = $('[data-form]').hidden = panier.length === 0;
    $('[data-lignes]').innerHTML = panier.map(function (l, i) {
      return '<li class="ligne"><div class="ligne-nom">' + l.nom.replace(/</g, '&lt;') + '<small>' + fcfa(l.prix) + (l.com ? ' · commission ' + fcfa(l.com) : '') + '</small></div>' +
        '<div class="qte"><button type="button" data-moins="' + i + '" aria-label="Moins">−</button><span>' + l.qte + '</span><button type="button" data-plus="' + i + '" aria-label="Plus">+</button></div></li>';
    }).join('');
    var total = panier.reduce(function (s, l) { return s + l.prix * l.qte; }, 0);
    var com = panier.reduce(function (s, l) { return s + l.com * l.qte; }, 0);
    var incomplet = panier.some(function (l) { return !l.com; });
    $('[data-total]').textContent = fcfa(total);
    $('[data-total-com]').textContent = (com ? fcfa(com) : '') + (incomplet ? (com ? ' + ' : '') + 'à confirmer' : '');
  };
  $('[data-lignes]').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.plus) panier[+b.dataset.plus].qte++;
    if (b.dataset.moins) { var i = +b.dataset.moins; if (--panier[i].qte <= 0) panier.splice(i, 1); }
    sauver();
  });
  $('[data-vider]').addEventListener('click', function () { if (confirm('Vider la commande en cours ?')) { panier = []; sauver(); } });

  // --- Actions des fiches (Nouveautés + liste)
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-action]'); if (!b) return;
    var f = b.closest('.fiche'); if (!f) return;
    var p = infos(f), url = lienPerso(SITE + '/' + p.slug);
    var texte = p.nom + '\nPrix : ' + prixTexte(p) + '\n🚚 Livré en moins de 2 h partout à Lomé, paiement à la livraison.';
    if (b.dataset.action === 'ajouter') {
      var l = panier.filter(function (x) { return x.slug === p.slug; })[0];
      if (l) l.qte++; else panier.push({ slug: p.slug, nom: p.nom, prix: p.prix, com: p.com, qte: 1 });
      sauver(); toast('Ajouté à la commande ✓');
    }
    if (b.dataset.action === 'copier') copier(url);
    if (b.dataset.action === 'partager') ouvrir('https://wa.me/?text=' + encodeURIComponent(texte + '\n👉 ' + url));
    if (b.dataset.action === 'partager-affiche') {
      var nomFichier = 'Riheza-' + p.slug + '.jpg';
      fetch(p.affiche, { credentials: 'same-origin' }).then(function (r) { return r.blob(); }).then(function (blob) {
        var fichier = new File([blob], nomFichier, { type: 'image/jpeg' });
        if (navigator.canShare && navigator.canShare({ files: [fichier] })) return navigator.share({ files: [fichier], text: texte });
        var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nomFichier; document.body.appendChild(a); a.click(); a.remove();
        toast('Affiche téléchargée : envoyez-la depuis votre galerie');
      }).catch(function (err) { if (!err || err.name !== 'AbortError') toast('Partage impossible : utilisez « Télécharger »'); });
    }
  });

  // --- Envoi de la commande
  $('[data-form]').addEventListener('submit', function (e) {
    e.preventDefault();
    var fd = new FormData(e.target), c = {};
    ['nom', 'tel', 'quartier', 'remarque'].forEach(function (k) { c[k] = String(fd.get(k) || '').trim(); });
    var err = $('[data-form-erreur]');
    var chiffres = c.tel.replace(/\D/g, '');
    if (!c.nom || !c.quartier || chiffres.length < 8) { err.textContent = 'Indiquez le nom du client, un téléphone valide (8 chiffres minimum) et le quartier.'; err.hidden = false; return; }
    err.hidden = true;
    var d = new Date(), deux = function (n) { return (n < 10 ? '0' : '') + n; };
    var ref = code + '-' + deux(d.getUTCDate()) + deux(d.getUTCMonth() + 1) + String(d.getUTCFullYear()).slice(2) + '-' + deux(d.getUTCHours()) + deux(d.getUTCMinutes()) + '-' + (10 + Math.floor(Math.random() * 90));
    var total = panier.reduce(function (s, l) { return s + l.prix * l.qte; }, 0);
    var com = panier.reduce(function (s, l) { return s + l.com * l.qte; }, 0);
    var incomplet = panier.some(function (l) { return !l.com; });
    var lignes = panier.map(function (l) { return '• ' + l.qte + ' × ' + l.nom + ' : ' + fcfa(l.prix * l.qte); }).join('\n');
    var msg = '🧾 COMMANDE COMMERCIAL\nRéf. : ' + ref + '\nCommercial : ' + nom + ' (' + code + ')\n\n' + lignes +
      '\n\nTotal client : ' + fcfa(total) + '\nCommission prévue : ' + (com ? fcfa(com) : '') + (incomplet ? (com ? ' + ' : '') + 'à confirmer' : '') +
      '\n\n👤 Client : ' + c.nom + '\n📞 Téléphone : ' + c.tel + '\n📍 Quartier / adresse : ' + c.quartier + (c.remarque ? '\n📝 Remarque : ' + c.remarque : '') +
      '\n\nCode vendeur : ' + code;
    ouvrir('https://wa.me/' + NUMERO + '?text=' + encodeURIComponent(msg)); // d'abord WhatsApp (le téléphone l'exige pendant le toucher)
    // Puis enregistrement en ligne ; sans réseau, la commande attend sur le téléphone et repart à la prochaine ouverture
    var envoi = { ref: ref, client: c, lignes: panier.map(function (l) { return { slug: l.slug, qte: l.qte }; }), _local: { t: d.getTime(), total: total, com: com, lignes: panier.map(function (l) { return { n: l.nom, q: l.qte, p: l.prix }; }) } };
    var file = lire(CLE_FILE, []); file.push(envoi); ecrire(CLE_FILE, file);
    panier = []; sauver(); e.target.reset(); fermer();
    toast('Commande ' + ref + ' : envoyez le message dans WhatsApp');
    viderFile().then(chargerCommandes);
  });

  // --- Mes commissions : commandes enregistrées en ligne, validées par Riheza
  var CLE_FILE = 'rz-a-envoyer-' + code, commandes = [], nouveaux = [], dejaAnnonces = {};
  var NOMS = { attente: 'En attente de livraison', livree: 'Livrée · commission gagnée', payee: 'Commission payée', annulee: 'Annulée', local: 'Pas encore enregistrée (connexion)' };
  var esc = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var dateTexte = function (t) { return new Date(t).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
  var appel = function (chemin, donnees) {
    return fetch(chemin, donnees ? { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(donnees) } : { credentials: 'same-origin' })
      .then(function (r) {
        if (r.status === 401) { location.href = '/connexion'; throw new Error('Connexion requise'); }
        return r.json().then(function (j) { if (!r.ok) { var er = new Error(j.erreur || 'Erreur ' + r.status); er.status = r.status; throw er; } return j; });
      });
  };
  var viderFile = function () {
    var file = lire(CLE_FILE, []);
    return file.reduce(function (p, envoi) {
      return p.then(function () {
        return appel('/api/commandes', { ref: envoi.ref, client: envoi.client, lignes: envoi.lignes }).then(function () { retirer(envoi.ref); }, function (err) {
          if (err.status === 400 || err.status === 409) { retirer(envoi.ref); toast('Commande ' + envoi.ref + ' non enregistrée : ' + err.message + '. Prévenez Riheza.'); }
        });
      });
    }, Promise.resolve());
  };
  var retirer = function (ref) { ecrire(CLE_FILE, lire(CLE_FILE, []).filter(function (x) { return x.ref !== ref; })); };

  // Débuts de période (heure de Lomé = heure universelle ; la semaine commence le lundi)
  var periodes = function () {
    var d = new Date(), a = d.getUTCFullYear(), m = d.getUTCMonth(), j = d.getUTCDate();
    return { semaine: Date.UTC(a, m, j - (d.getUTCDay() + 6) % 7), mois: Date.UTC(a, m, 1), annee: Date.UTC(a, 0, 1) };
  };
  var message = function (c) {
    if (c.st === 'livree') return '✅ Commande ' + c.ref + ' (' + c.client.nom + ') livrée : +' + fcfa(c.com) + ' de commission.';
    if (c.st === 'payee') return '💰 Commission de la commande ' + c.ref + ' payée : ' + fcfa(c.com) + '.';
    if (c.st === 'annulee') return '❌ Commande ' + c.ref + ' (' + c.client.nom + ') annulée.';
    return 'ℹ️ Commande ' + c.ref + ' mise à jour : commission ' + fcfa(c.com) + '.';
  };
  var chargerCommandes = function () {
    return appel('/api/commandes').then(function (j) {
      commandes = j.commandes || []; nouveaux = j.nouveaux || [];
      $('[data-hist-erreur]').hidden = true;
      afficherHistorique(); afficherNotifs();
    }).catch(function (err) {
      var e = $('[data-hist-erreur]'); e.textContent = 'Suivi indisponible pour le moment (' + err.message + '). Vos commandes ne sont pas perdues.'; e.hidden = false;
      afficherHistorique();
    });
  };
  var afficherNotifs = function () {
    var liste = nouveaux.map(function (ref) { return commandes.filter(function (c) { return c.ref === ref; })[0]; }).filter(Boolean);
    $$('[data-nb-notifs]').forEach(function (e) { e.textContent = liste.length; e.hidden = !liste.length; });
    $('[data-notifs]').hidden = !liste.length;
    $('[data-notifs-liste]').innerHTML = liste.map(function (c) { return '<li class="notif-' + c.st + '">' + esc(message(c)) + '</li>'; }).join('');
    document.title = (liste.length ? '(' + liste.length + ') ' : '') + 'Espace commerciaux | Riheza';
    liste.forEach(function (c) { if (!dejaAnnonces[c.ref + c.st]) { dejaAnnonces[c.ref + c.st] = 1; if (liste.length === 1) toast(message(c)); } });
  };
  $('[data-notifs-vu]').addEventListener('click', function () {
    var refs = nouveaux.slice(); nouveaux = []; afficherNotifs();
    if (refs.length) appel('/api/vu', { refs: refs }).catch(function () {});
  });
  var afficherHistorique = function () {
    var p = periodes(), gagne = function (c) { return c.st === 'livree' || c.st === 'payee'; };
    var total = function (test) { return commandes.filter(test).reduce(function (s, c) { return s + (c.com || 0); }, 0); };
    ['semaine', 'mois', 'annee'].forEach(function (k) { $('[data-gain="' + k + '"]').textContent = fcfa(total(function (c) { return gagne(c) && c.dl >= p[k]; })); });
    $('[data-solde="attente"]').textContent = fcfa(total(function (c) { return c.st === 'attente'; }));
    $('[data-solde="reste"]').textContent = fcfa(total(function (c) { return c.st === 'livree'; }));
    $('[data-solde="paye"]').textContent = fcfa(total(function (c) { return c.st === 'payee'; }));
    var locales = lire(CLE_FILE, []).filter(function (x) { return !commandes.some(function (c) { return c.ref === x.ref; }); }).map(function (x) {
      return { ref: x.ref, t: x._local.t, st: 'local', client: x.client, total: x._local.total, com: x._local.com, lignes: x._local.lignes };
    });
    var tout = locales.concat(commandes);
    $('[data-hist-vide]').hidden = tout.length > 0;
    $('[data-historique]').innerHTML = tout.map(function (h) {
      var dates = 'Envoyée le ' + dateTexte(h.t) + (h.dl ? '<br>Livrée le ' + dateTexte(h.dl) : '') + (h.dp ? '<br>Payée le ' + dateTexte(h.dp) : '');
      return '<li class="hist-' + h.st + '"><div class="hist-haut"><strong>' + esc(h.ref) + '</strong><span class="statut st-' + h.st + '">' + NOMS[h.st] + '</span></div>' +
        '<div class="hist-client">' + esc(h.client.nom) + ' · ' + esc(h.client.quartier) + '</div>' +
        '<div class="hist-lignes">' + h.lignes.map(function (l) { return l.q + ' × ' + esc(l.n); }).join('<br>') + '</div>' +
        '<div class="hist-dates">' + dates + '</div>' +
        '<div class="hist-bas"><span>Total : ' + fcfa(h.total) + '</span><span class="hist-com">Commission : ' + (h.ac && !h.com ? 'à confirmer' : fcfa(h.com) + (h.ac ? ' + à confirmer' : '')) + '</span></div>' +
        (h.st === 'attente' ? '<button class="btn btn-lien" type="button" data-annuler="' + esc(h.ref) + '">Le client a annulé ? Annuler cette commande</button>' : '') + '</li>';
    }).join('');
  };
  $('[data-historique]').addEventListener('click', function (e) {
    var b = e.target.closest('[data-annuler]'); if (!b) return;
    if (!confirm('Annuler la commande ' + b.dataset.annuler + ' ? Riheza sera informé dans la gestion des commandes.')) return;
    appel('/api/annuler', { ref: b.dataset.annuler }).then(function () { toast('Commande annulée'); return chargerCommandes(); }, function (err) { toast(err.message); });
  });
  // --- Application installable (écran d'accueil du téléphone)
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(function () {});
  (function () {
    var bloc = $('[data-installer]'), btn = $('[data-installer-btn]'), aide = $('[data-installer-aide]'), invite = null;
    var installee = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone;
    var refusee = +lire('rz-installer-plus-tard', 0) > Date.now();
    if (installee || refusee) return;
    var ua = navigator.userAgent, iphone = /iphone|ipad|ipod/i.test(ua), android = /android/i.test(ua);
    window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); invite = e; btn.hidden = false; bloc.hidden = false; });
    window.addEventListener('appinstalled', function () { bloc.hidden = true; toast('Application installée ✓'); });
    btn.addEventListener('click', function () {
      if (!invite) return;
      invite.prompt(); invite.userChoice.then(function () { invite = null; btn.hidden = true; bloc.hidden = true; });
    });
    $('[data-installer-fermer]').addEventListener('click', function () { bloc.hidden = true; ecrire('rz-installer-plus-tard', Date.now() + 14 * 864e5); });
    if (iphone) { aide.textContent = 'Sur iPhone : dans Safari, touchez le bouton Partager ⬆️, puis « Sur l\'écran d\'accueil ».'; bloc.hidden = false; }
    else if (android) setTimeout(function () { if (!invite) { aide.textContent = 'Dans Chrome, touchez le menu ⋮ en haut à droite, puis « Installer l\'application » (ou « Ajouter à l\'écran d\'accueil »).'; bloc.hidden = false; } }, 4000);
  })();

  if (lireCookie('rz_admin') === '1') $$('[data-lien-admin]').forEach(function (a) { a.hidden = false; });

  // --- Liens personnels
  $$('[data-lien]').forEach(function (bloc) {
    var url = lienPerso(SITE + bloc.getAttribute('data-lien'));
    $('code', bloc).textContent = url;
    $('[data-copier]', bloc).addEventListener('click', function () { copier(url); });
    $('[data-envoyer]', bloc).addEventListener('click', function () { ouvrir('https://wa.me/?text=' + encodeURIComponent(bloc.getAttribute('data-message') + '\n👉 ' + url)); });
  });

  // --- Filtres de la liste complète : rayon, recherche, tri
  var liste = $('[data-liste]'), fiches = $$('.fiche', liste), compteur = $('[data-compteur]'), aucun = $('.aucun');
  var champ = $('#recherche'), tri = $('#tri'), rayon = '';
  var plat = function (s) { return (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };
  fiches.forEach(function (f, i) { f._ordre = i; f._texte = plat(f.dataset.nom + ' ' + f.dataset.rayon + ' ' + (f.dataset.marque || '')); });
  var appliquer = function () {
    var mots = plat(champ.value).replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean), n = 0;
    fiches.slice().sort(function (a, b) {
      if (tri.value === 'commission') return (+b.dataset.commission || -1) - (+a.dataset.commission || -1) || a._ordre - b._ordre;
      if (tri.value === 'prix') return +a.dataset.prix - +b.dataset.prix;
      return a._ordre - b._ordre;
    }).forEach(function (f) {
      var ok = (!rayon || f.dataset.cat === rayon) && mots.every(function (m) { return f._texte.indexOf(m) >= 0; });
      f.hidden = !ok; if (ok) n++; liste.appendChild(f);
    });
    compteur.textContent = n + (n > 1 ? ' produits' : ' produit');
    aucun.hidden = n > 0;
  };
  $$('.puce').forEach(function (p) { p.addEventListener('click', function () { rayon = p.dataset.cat; $$('.puce').forEach(function (x) { x.setAttribute('aria-pressed', String(x === p)); }); appliquer(); }); });
  champ.addEventListener('input', appliquer); tri.addEventListener('change', appliquer);
  // Boutons « Rechercher » (en-tête et accueil) : amènent au champ de recherche et ouvrent le clavier
  $$('[data-aller-recherche]').forEach(function (b) { b.addEventListener('click', function () {
    var haut = $('.filtres').getBoundingClientRect().top + window.pageYOffset - $('.entete').offsetHeight;
    window.scrollTo({ top: Math.max(0, haut - 4), behavior: 'smooth' });
    champ.focus({ preventScroll: true });
  }); });
  appliquer(); afficherPanier();
  viderFile().then(chargerCommandes);
  setInterval(function () { if (!document.hidden) viderFile().then(chargerCommandes); }, 180000); // nouvelles de Riheza toutes les 3 minutes
  document.addEventListener('visibilitychange', function () { if (!document.hidden) viderFile().then(chargerCommandes); });
})();
