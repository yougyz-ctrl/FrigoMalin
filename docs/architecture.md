# FrigoMalin : architecture (C4 niveaux 1 et 2)

> Sources : [PRODUCT.md](../PRODUCT.md) et [docs/mvp.md](mvp.md). Le code de `src/` n'existe pas encore et `docs/adr/` est vide : ces diagrammes décrivent l'architecture **cible** du MVP, pas l'existant. Chaque élément qui n'est pas fixé par ces deux documents figure dans les hypothèses.

## Contraintes reprises dans les diagrammes

- **100 % client, aucun backend** (mvp.md, « Cadre technique retenu » et W1) : aucun serveur FrigoMalin n'apparaît.
- **Local-first et privé** (PRODUCT.md §6, mvp.md M5) : les données restent dans IndexedDB. Le seul appel à un tiers est un `GET` Open Food Facts qui ne contient que le code-barres.
- **Hors ligne et installable** (mvp.md M5) : un service worker et un manifeste. Si le scan ou le réseau échoue, l'utilisateur arrive sur le formulaire manuel (mvp.md M1).
- **Couches `domain` · `data` · `ui`** (mvp.md, « Architecture `src/` ») : les dépendances vont dans un seul sens, `ui → data → domain` et `ui → domain`.
- **Adaptateurs injectables** (mvp.md, « Choix de testabilité ») : la date du jour, le scanner et le client Open Food Facts.

## 1. Diagramme de contexte (C4 niveau 1)

Ce diagramme montre FrigoMalin comme un système unique utilisé par ses trois personas, et les trois systèmes externes avec lesquels il échange : Open Food Facts, GitHub Pages, et le navigateur avec la caméra du téléphone. Il n'y a aucun serveur FrigoMalin.

```mermaid
C4Context
    title FrigoMalin - Diagramme de contexte - C4 niveau 1

    Person(camille, "Camille, 34 ans", "Persona principale : veut savoir en un coup d'oeil quoi consommer en premier")
    Person(karim, "Karim, 42 ans", "Veut connaître son stock par emplacement et suivre les produits entamés")
    Person(lea, "Léa, 22 ans", "Veut ne plus jeter un produit encore bon ; forfait mobile limité, souvent hors ligne")

    System(frigomalin, "FrigoMalin", "PWA installable, 100 % côté client : inventaire, statuts DLC et DDM, priorités, bilan à 30 jours. Données stockées sur le téléphone.")

    System_Ext(navigateur, "Navigateur et caméra du téléphone", "Exécute la PWA, fournit IndexedDB, le service worker et l'accès à la caméra")
    System_Ext(off, "Open Food Facts", "Base ouverte de produits alimentaires, API publique accessible en CORS")
    System_Ext(ghpages, "GitHub Pages", "Hébergement statique des fichiers de l'application")

    Rel(camille, frigomalin, "Scanne ses courses, consulte les priorités")
    Rel(karim, frigomalin, "Filtre par emplacement, consomme en partie")
    Rel(lea, frigomalin, "Consulte hors ligne, consulte son bilan")

    Rel(frigomalin, navigateur, "S'exécute dans, stocke ses données dans, lit la caméra via")
    Rel(frigomalin, off, "GET d'un produit : code-barres seul", "HTTPS")
    Rel(ghpages, frigomalin, "Sert les fichiers statiques : HTML, JS, CSS, manifeste, service worker", "HTTPS")

    UpdateLayoutConfig($c4ShapeInRow="3", $c4BoundaryInRow="1")
```

### Hypothèses (niveau 1)

- **H1.** Le navigateur et la caméra sont représentés comme un système externe, comme le demande le cadre de l'équipe. Strictement, c'est l'environnement d'exécution de FrigoMalin. On les montre parce que deux échecs dépendent de lui : le refus de la caméra et l'effacement des données (PRODUCT.md §7).
- **H2.** Les trois personas utilisent le même système avec les mêmes droits, sans compte (PRODUCT.md §3). Chez Karim, une seule personne tient l'inventaire du foyer (mvp.md W2).
- **H3.** GitHub Pages n'intervient qu'au chargement et à la mise à jour de l'application. Une fois l'application en cache, l'usage courant ne le sollicite plus.

## 2. Diagramme de conteneurs (C4 niveau 2)

Ce diagramme montre ce qui tourne dans le navigateur du téléphone : la PWA React découpée en couches `ui`, `domain` et `data`, les adaptateurs injectables, le service worker et la base IndexedDB. Il montre aussi les flux vers l'extérieur, en précisant ce qui transite : le code-barres seul vers Open Food Facts, les fichiers statiques depuis GitHub Pages.

```mermaid
C4Container
    title FrigoMalin - Diagramme de conteneurs - C4 niveau 2

    Person(utilisateur, "Camille, Karim ou Léa", "Utilise FrigoMalin sur son téléphone, écran de 360 px minimum")

    System_Ext(camera, "Caméra du téléphone", "API média du navigateur, autorisation demandée à l'utilisateur")
    System_Ext(off, "Open Food Facts", "API publique de produits, CORS")
    System_Ext(ghpages, "GitHub Pages", "Hébergement statique")

    System_Boundary(navigateur, "Navigateur du téléphone") {
        Container_Boundary(pwa, "PWA FrigoMalin - React, TypeScript, Vite") {
            Container(ui, "Couche ui", "Composants React, écrans", "Accueil trié, inventaire par emplacement, formulaires d'ajout et de modification, bilan. Injecte la date du jour dans le domaine. Statut jamais signalé par la seule couleur.")
            Container(scan, "Adaptateur de scan", "Interface TypeScript", "Détecte un code-barres depuis la caméra. Remplacé par un adaptateur simulé dans Playwright.")
            Container(domain, "Couche domain", "TypeScript pur", "Statuts : Périmé, À consommer vite, DDM dépassée, OK, Sans date. Tri, consommation partielle, bilan à 30 jours. Sans React, sans Dexie, sans fetch, date reçue en paramètre.")
            Container(data, "Couche data", "TypeScript, Dexie", "Dépôts des aliments et des mouvements consommé ou jeté. Client Open Food Facts injectable.")
        }
        Container(sw, "Service worker", "Service worker et manifeste web", "Met en cache les fichiers de l'application pour l'affichage hors ligne et l'installation sur l'écran d'accueil")
        ContainerDb(idb, "IndexedDB", "Base locale du navigateur", "Aliments, mouvements, cache des produits scannés en Should S2. Ne quitte jamais le téléphone.")
    }

    Rel(utilisateur, ui, "Scanne, ajoute, consomme, jette, consulte")
    Rel(ui, scan, "Démarre un scan, reçoit un code-barres ou un échec")
    Rel(scan, camera, "Lit le flux vidéo")
    Rel(ui, domain, "Calcule statuts, tri et bilan avec la date du jour injectée")
    Rel(ui, data, "Lit et écrit les aliments, recherche un produit")
    Rel(data, domain, "Utilise les types et règles métier")
    Rel(data, idb, "Persiste et lit", "Dexie")
    Rel(data, off, "GET produit : code-barres seul, aucune donnée personnelle", "HTTPS, CORS")
    Rel(sw, ghpages, "Télécharge et met à jour les fichiers statiques", "HTTPS")
    Rel(ui, sw, "Est servie depuis le cache hors ligne")

    UpdateLayoutConfig($c4ShapeInRow="3", $c4BoundaryInRow="1")
```

### Vue détaillée de la PWA FrigoMalin

Le même niveau 2, avec le contenu de chaque couche de la PWA. Les noms des modules sont proposés : le code de `src/` n'existe pas encore.

```mermaid
flowchart TB
    utilisateur["Camille, Karim ou Léa<br/>Téléphone, 360 px minimum"]

    subgraph navigateur["Navigateur du téléphone"]
        subgraph pwa["PWA FrigoMalin : React, TypeScript, Vite, servie sous /frigomalin/"]
            ui["<b>src/ui : écrans React</b><br/>• Accueil : aliments triés par urgence<br/>• Inventaire : filtre frigo, congélateur, placard<br/>• Ajout : scan, puis repli manuel<br/>• Fiche aliment : consommer, jeter, modifier, supprimer<br/>• Bilan 30 jours : consommés à temps, jetés<br/>• Transverses : badge statut texte + icône,<br/>états vide et erreur, bandeau hors ligne"]
            adapters["<b>Adaptateurs injectables</b><br/>• Horloge : date du jour<br/>• Scanner code-barres :<br/>simulé dans Playwright"]
            data["<b>src/data : Dexie et Open Food Facts</b><br/>• Dépôt des aliments<br/>• Dépôt des mouvements : consommé ou jeté, daté<br/>• Client Open Food Facts : GET code-barres seul, sans clé<br/>• Cache des produits scannés, Should S2"]
            domain["<b>src/domain : TypeScript pur</b><br/>• Types : Aliment, Emplacement, DLC ou DDM, Statut, Mouvement<br/>• Calcul du statut : Périmé, À consommer vite,<br/>DDM dépassée, OK, Sans date<br/>• Tri par urgence<br/>• Consommation partielle : quantité jamais négative<br/>• Calcul du bilan 30 jours"]
        end
        sw["<b>Service worker et manifeste</b><br/>Cache des fichiers, hors ligne, installation"]
        idb[("<b>IndexedDB</b><br/>Tables aliments, mouvements, produits")]
    end

    camera["Caméra du téléphone"]
    off["Open Food Facts<br/>API publique, CORS"]
    ghpages["GitHub Pages<br/>Fichiers statiques, aucun secret"]

    utilisateur -->|"Utilise"| ui
    ui -->|"Date du jour, scan"| adapters
    adapters -->|"Lit le flux vidéo"| camera
    ui -->|"Statuts, tri, bilan"| domain
    ui -->|"Lit et écrit"| data
    data -->|"Applique les règles"| domain
    data -->|"Dexie"| idb
    data -->|"HTTPS GET code-barres"| off
    sw -->|"Télécharge les fichiers"| ghpages
    sw -.->|"Sert l'application hors ligne"| ui

    classDef personne fill:#08427b,color:#ffffff,stroke:#052e56
    classDef uiNode fill:#1168bd,color:#ffffff,stroke:#0b4884,text-align:left
    classDef domainNode fill:#6a3fa0,color:#ffffff,stroke:#4b2c72,text-align:left
    classDef dataNode fill:#1e7a4f,color:#ffffff,stroke:#145537,text-align:left
    classDef adapterNode fill:#9a5b00,color:#ffffff,stroke:#6b3f00,text-align:left
    classDef infra fill:#438dd5,color:#ffffff,stroke:#2e6295
    classDef externe fill:#6b6b6b,color:#ffffff,stroke:#4d4d4d
    class utilisateur personne
    class ui uiNode
    class domain domainNode
    class data dataNode
    class adapters adapterNode
    class sw,idb infra
    class camera,off,ghpages externe
```

Lecture : les flèches suivent le sens des dépendances, `ui → data → domain` et `ui → domain`. Aucune flèche ne part de `domain` : il ne fait ni appel réseau ni accès à IndexedDB.

### Hypothèses (niveau 2)

- **H4.** **Emplacement de l'adaptateur de scan.** mvp.md impose un adaptateur remplaçable mais ne le range dans aucune couche : `data` y est décrite comme « Dexie, client Open Food Facts ». On le suppose appelé par `ui`, parce que la caméra est une interaction d'écran, et défini par une interface que Playwright peut remplacer. **Tranché par l'ADR-0007** : API `BarcodeDetector` native seule, sans bibliothèque, adaptateur dans `src/ui/scanner.ts` ; sans prise en charge (iOS, Firefox), formulaire manuel avec saisie du code.
- **H5.** **Injection de la date.** La date du jour est lue une seule fois à la frontière, dans `ui` ou dans un petit adaptateur d'horloge, puis passée en paramètre au `domain` (mvp.md, « Choix de testabilité »). Le diagramme rattache cette injection à `ui`.
- **H6.** **Service worker.** Ni sa génération (par exemple `vite-plugin-pwa`) ni sa stratégie de cache ne sont décidées. On suppose qu'il met en cache uniquement les fichiers de l'application, et pas les réponses d'Open Food Facts. Le cache des produits déjà scannés (Should S2) vivrait alors dans IndexedDB, géré par `data`.
- **H7.** **Contenu de l'appel Open Food Facts.** On suppose un `GET` sur l'API produit, avec le code-barres dans l'URL et sans aucun en-tête ni paramètre lié à l'utilisateur. C'est le critère M5 : « la seule requête vers un tiers est un `GET` Open Food Facts contenant uniquement le code-barres ». Que l'échec soit un produit inconnu, une erreur réseau ou un délai dépassé, `ui` ouvre le formulaire manuel avec le code conservé (mvp.md M1).
- **H8.** **Données stockées.** IndexedDB contient au moins les aliments et les mouvements datés « consommé » ou « jeté ». Les mouvements sont nécessaires au bilan à 30 jours (mvp.md M3 et M4). Le schéma Dexie précis n'est pas encore défini.
- **H7 bis (ADR-0006).** Au scan, le client Open Food Facts télécharge aussi l'image de face (`image_front_small_url`, `images.openfoodfacts.org`), sans `Referer` ni cookie ; elle est réduite et stockée dans la table Dexie `photos` (`version(2)`), puis affichée en `blob:`.
- **H9.** **Aucune autre requête réseau.** Pas de police servie par un CDN, pas d'analytics, pas de SDK tiers. Toutes les ressources sont incluses dans le build et servies par GitHub Pages.

## 3. Points à valider avec l'équipe

1. ~~**Adaptateur de scan (H4)**~~ : refermé par l'ADR-0007. Question d'origine : dans quelle couche le ranger (`ui` ou un dossier `adapters` dédié), et avec quelle technologie de détection ? À trancher dans un ADR, avec le poids du bundle, la compatibilité iOS et Android et la testabilité comme critères.
2. **Stratégie du service worker (H6)** : outil de génération, stratégie de cache des fichiers, et affichage du bandeau « nouvelle version disponible » (Should S5). À trancher dans un ADR.
3. **Cache des produits scannés (S2)** : le stocker dans IndexedDB plutôt que dans le cache du service worker, pour que `data` le maîtrise et que Vitest puisse le tester avec `fake-indexeddb` ?
4. **Horloge (H5)** : un adaptateur d'horloge explicite, ou un simple `new Date()` dans `ui` passé au domaine ?
5. **Requête Open Food Facts (H7)** : endpoint exact, champs demandés pour limiter les données téléchargées (forfait de Léa), et délai maximal avant de basculer sur le formulaire manuel.
6. **Sens du « scan »** : code-barres seul, sans lecture de la date (mvp.md §4, PRODUCT.md §7). Encore à confirmer avec le formateur ; si c'est confirmé, l'OCR reste exclu (W6).
7. **Perte de données** : faut-il intégrer au MVP `navigator.storage.persist()` (Should S4), et plus tard l'export JSON (Could C1), sachant qu'aucune sauvegarde distante n'est possible (W1) ?

## 4. Version de secours

Les deux mêmes diagrammes en `flowchart`, au cas où l'aperçu Markdown ne prend pas en charge la syntaxe C4, encore expérimentale dans Mermaid.

### 4.1 Contexte (niveau 1)

```mermaid
flowchart TB
    camille["Camille, 34 ans<br/>Persona principale"]
    karim["Karim, 42 ans<br/>Stock par emplacement"]
    lea["Léa, 22 ans<br/>Forfait limité, hors ligne"]

    frigomalin["FrigoMalin<br/>PWA 100 % côté client<br/>Données sur le téléphone"]

    navigateur["Navigateur et caméra du téléphone<br/>Système externe"]
    off["Open Food Facts<br/>Système externe, API publique CORS"]
    ghpages["GitHub Pages<br/>Système externe, hébergement statique"]

    camille -->|"Scanne, consulte les priorités"| frigomalin
    karim -->|"Filtre par emplacement, consomme en partie"| frigomalin
    lea -->|"Consulte hors ligne, voit son bilan"| frigomalin

    frigomalin -->|"S'exécute dans, stocke dans, lit la caméra via"| navigateur
    frigomalin -->|"HTTPS GET : code-barres seul"| off
    ghpages -->|"HTTPS : fichiers statiques, manifeste, service worker"| frigomalin

    classDef personne fill:#08427b,color:#ffffff,stroke:#052e56
    classDef systeme fill:#1168bd,color:#ffffff,stroke:#0b4884
    classDef externe fill:#6b6b6b,color:#ffffff,stroke:#4d4d4d
    class camille,karim,lea personne
    class frigomalin systeme
    class navigateur,off,ghpages externe
```

### 4.2 Conteneurs (niveau 2)

```mermaid
flowchart TB
    utilisateur["Camille, Karim ou Léa<br/>Téléphone, 360 px minimum"]

    subgraph navigateur["Navigateur du téléphone"]
        subgraph pwa["PWA FrigoMalin : React, TypeScript, Vite"]
            ui["Couche ui<br/>Composants React, écrans<br/>Injecte la date du jour"]
            scan["Adaptateur de scan<br/>Interface remplaçable<br/>Simulé dans Playwright"]
            domain["Couche domain<br/>TypeScript pur<br/>Statuts, tri, consommation partielle, bilan 30 jours"]
            data["Couche data<br/>Dexie, client Open Food Facts injectable"]
        end
        sw["Service worker et manifeste<br/>Cache des fichiers, hors ligne, installation"]
        idb[("IndexedDB<br/>Aliments, mouvements, cache produits S2")]
    end

    camera["Caméra du téléphone<br/>Système externe"]
    off["Open Food Facts<br/>Système externe, API CORS"]
    ghpages["GitHub Pages<br/>Système externe, hébergement statique"]

    utilisateur -->|"Scanne, ajoute, consomme, jette, consulte"| ui
    ui -->|"Démarre un scan, reçoit un code ou un échec"| scan
    scan -->|"Lit le flux vidéo"| camera
    ui -->|"Statuts, tri, bilan avec date injectée"| domain
    ui -->|"Lit et écrit les aliments, recherche un produit"| data
    data -->|"Types et règles métier"| domain
    data -->|"Dexie : persiste et lit"| idb
    data -->|"HTTPS GET : code-barres seul, aucune donnée personnelle"| off
    sw -->|"HTTPS : télécharge et met à jour les fichiers"| ghpages
    sw -.->|"Sert l'application hors ligne"| ui

    classDef personne fill:#08427b,color:#ffffff,stroke:#052e56
    classDef conteneur fill:#438dd5,color:#ffffff,stroke:#2e6295
    classDef base fill:#438dd5,color:#ffffff,stroke:#2e6295
    classDef externe fill:#6b6b6b,color:#ffffff,stroke:#4d4d4d
    class utilisateur personne
    class ui,scan,domain,data,sw conteneur
    class idb base
    class camera,off,ghpages externe
```
