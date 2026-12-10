Une API REST développée avec AdonisJS, dédiée à la génération de recettes et de leurs visuels par intelligence artificielle. Elle s’appuie sur LangChain pour interagir avec des modèles d’IA et sur LangGraph pour orchestrer les traitements nécessaires à la déduplication des recettes ainsi qu’à la génération simultanée de plusieurs recettes et de leurs visuels. Elle permet également d’alimenter d’autres applications grâce à une bibliothèque de recettes préalablement générées, utilisable sans clé API OpenRouter.

### Fonctionnalités principales

- Génération de lots de recettes et de leurs visuels par IA.
- Orchestration et parallélisation des traitements avec LangGraph, Node.js.
- Déduplication des recettes à partir des données de l’application cliente.
- Bibliothèque de recettes fournie pour alimenter et tester d’autres applications sans clé OpenRouter.
- Génération et renouvellement de la bibliothèque via une commande CLI.

### Architecture du service

```mermaid
%%{init: {"flowchart": {"curve": "basis", "nodeSpacing": 35, "rankSpacing": 45, "wrappingWidth": 300}}}%%
flowchart LR
    API["API REST<br/>AdonisJS · NodeJs"]
    Generate["Génération IA <br> Orchestration et traitements concurrents <br> LangGraph · LangChain · OpenRouter"]
    Read["Lecture aléatoire<br/>Sans IA"]
    Response["Réponse JSON<br/>Recettes et images"]
    BookDB[("Bibliothèque SQLite")]
    AppDB[("Base applicative")]
    Seed["Seed bibliothèque<br/>CLI"]

    API ==>|"generate"| Generate
    API ==>|"read"| Read
    Generate ==> Response
    Read ==> Response

    Generate -.->|"Déduplication des recettes utilisateur"| AppDB
    Read -.->|"Lecture"| BookDB
    Seed -.->|"Appel"| Generate
    Generate -.->|"Déduplication des recettes bibliothèque"| BookDB
    Seed -.->|"Recrée et remplit"| BookDB

    classDef boundary fill:#dbeafe,stroke:#2563eb,color:#172554,stroke-width:2px
    classDef processing fill:#f0fdf4,stroke:#16a34a,color:#14532d
    classDef infrastructure fill:#f1f5f9,stroke:#64748b,color:#334155
    class Request,Response,AppDB boundary
    class API,Generate,Read,BookDB,Seed infrastructure
```

### Performances et optimisations

_Mesures indicatives, variables selon les modèles et les conditions d'exécution._

<table>
  <thead>
    <tr>
      <th scope="col">Génération parallèle</th>
      <th scope="col">1 recette et son image</th>
      <th scope="col">20 recettes et leurs visuels</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Temps total traitement</td>
      <td>Environ <strong>14 secondes</strong> (13957ms)</td>
      <td>Environ <strong>21 secondes</strong> (20566ms)</td>
    </tr>
    <tr>
        <td>Coût total textes</td>
        <td>0,0004 $</td>
      <td>0.009 $</td>
    </tr>
    <tr>
        <td>Coût total visuels</td>
        <td>0,004 $</td>
      <td>0.071 $</td>
    </tr>

  </tbody>
</table>

---

## Installation et utilisation

### Prérequis

- Node.js 24 ou supérieur.
- pnpm 10.28.1, la version déclarée dans `package.json`.
- `openssl` pour générer le jeton d’authentification.
- `curl` pour exécuter l’exemple de requête.

### Installation et démarrage

Le projet est configuré par défaut pour utiliser une bibliothèque de recettes déjà alimentée, permettant de tester l'API sans clé OpenRouter.

```bash
pnpm install
cp .env.example .env
node ace generate:key
```

Générez un jeton d'authentification :

```bash
openssl rand -hex 32
```

Renseignez sa valeur dans `SERVICE_TOKEN` dans le fichier `.env`, puis démarrez le serveur :

```bash
pnpm dev
```

Conservez ce jeton confidentiel et ne le versionnez pas.

### Première requête

```bash
curl -X POST http://127.0.0.1:3333/recipes/generate \
  -H 'Authorization: Bearer VOTRE_SERVICE_TOKEN' \
  -H 'Content-Type: application/json' \
  -d '{"prompt":"Je cherche un repas léger et savoureux."}'
```

Remplacez `VOTRE_SERVICE_TOKEN` par le jeton renseigné dans votre fichier `.env`.

L'API retourne un lot de recettes et leurs visuels, sélectionnés aléatoirement dans la bibliothèque fournie.

---

## Configuration des modes de découverte

| Mode                             | Fonctionnement                                 | Clé OpenRouter |
| -------------------------------- | ---------------------------------------------- | -------------- |
| `RECIPE_DISCOVERY_MODE=read`     | Simulation à partir de recettes existantes     | Non requise    |
| `RECIPE_DISCOVERY_MODE=generate` | Génération IA et déduplication par utilisateur | Requise        |

Le changement de mode nécessite un redémarrage du serveur.

### Découverte sans IA — `read`

Retourne des recettes aléatoires issues de la bibliothèque fournie, sans clé OpenRouter ni connexion à la base de l'application cliente.

```dotenv
RECIPE_GENERATION_MODE=read
RECIPE_BOOK_SQLITE_DB=tmp/recipe_book.sqlite
```

#### Renouveler la bibliothèque de recettes

Pour générer de nouvelles recettes et leurs visuels, gardez `RECIPE_GENERATION_MODE=read` et renseignez votre clé OpenRouter :

```dotenv
OPENROUTER_API_KEY=...
```

Puis lancez :

```bash
node ace recipes:seed-book
```

**Attention : cette commande supprime et reconstruit intégralement la bibliothèque existante.** Arrêtez les processus qui l'utilisent avant l'opération, puis redémarrez-les.

La bibliothèque doit rester distincte de la base de données de l'application cliente.

### Découverte par IA — `generate`

Génère des recettes et leurs visuels à partir d'une demande utilisateur. La base de l'application cliente est consultée pour dédupliquer les noms des recettes par utilisateur.

La table `recipes` doit contenir les colonnes `name` et `user_id`. L'API n'enregistre pas les recettes générées : leur persistance reste à la charge de l'application cliente.

#### Environnement de développement — SQLite

```dotenv
RECIPE_GENERATION_MODE=generate
OPENROUTER_API_KEY=...
SQLITE_DB=../Mealo/database/database.sqlite
```

#### Environnements de production et de test — PostgreSQL

```dotenv
RECIPE_GENERATION_MODE=generate
OPENROUTER_API_KEY=...

DB_HOST=127.0.0.1
DB_PORT=5432
DB_DATABASE=laravel
DB_USERNAME=mealo_recipe_reader
DB_PASSWORD=...
DB_SSL=true
DB_SSL_REJECT_UNAUTHORIZED=true
```

Utilisez un compte PostgreSQL en lecture seule. N'exécutez aucune migration sur la base de l'application cliente.

---

## Référence API

Toutes les routes internes nécessitent une authentification :

```http
Authorization: Bearer <SERVICE_TOKEN>
```

### `POST /recipes/generate`

Retourne un lot de recettes selon le mode configuré.

| Paramètre  | `generate`                             | `read`                   |
| ---------- | -------------------------------------- | ------------------------ |
| `prompt`   | Obligatoire                            | Obligatoire, mais ignoré |
| `owner_id` | Entier strictement positif obligatoire | Non requis               |

En mode `read`, le paramètre `prompt` reste obligatoire pour conserver un contrat HTTP commun, mais n'influence pas les résultats.

En mode `generate`, le backend appelant doit transmettre l'identifiant de l'utilisateur authentifié dans `owner_id`. Le package officiel `@adonisjs/limiter` limite chaque utilisateur à trois requêtes par minute ; au-delà, l'API répond `429` avec l'en-tête `Retry-After`. Les compteurs sont conservés en mémoire par instance et réinitialisés au redémarrage. Le mode `read` n'est pas limité par utilisateur.

En mode `generate`, `RECIPE_GENERATION_MAX_CONCURRENT` limite le nombre de générations simultanées par processus (10 par défaut). Si toutes les places sont occupées, l'API répond `503` ; cette requête a déjà consommé son quota par utilisateur. Chaque processus possède son propre compteur. Ce réglage est distinct de `RECIPE_GENERATION_MAX_CONCURRENCY`, qui limite le parallélisme à l'intérieur d'une génération. Le mode `read` n'est pas concerné.

Une limite de dépenses doit être configurée sur la clé OpenRouter. Avant chaque génération, l'API vérifie que le budget restant de cette clé est strictement supérieur à 1 $. Si ce n'est pas le cas, si aucune limite n'est définie ou si la vérification échoue, elle répond `503`. Cette vérification ne réserve pas les crédits pour les générations simultanées.

#### Requête avec génération IA

```bash
curl -X POST http://127.0.0.1:3333/recipes/generate \
  -H 'Authorization: Bearer VOTRE_SERVICE_TOKEN' \
  -H 'Content-Type: application/json' \
  -d '{
    "owner_id": 1,
    "prompt": "Je cherche un repas léger et savoureux."
  }'
```

#### Requête sans génération IA

```bash
curl -X POST http://127.0.0.1:3333/recipes/generate \
  -H 'Authorization: Bearer VOTRE_SERVICE_TOKEN' \
  -H 'Content-Type: application/json' \
  -d '{
    "prompt": "Je cherche un repas léger et savoureux."
  }'
```
