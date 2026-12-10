# Plan : budget OpenRouter et limite de requêtes par utilisateur

## Objectif

En mode `generate`, limiter `POST /recipes/generate` à trois requêtes par minute par utilisateur et vérifier avant toute génération que la clé OpenRouter possède une limite de dépenses et un budget restant strictement supérieur à 1 $.

## Modifications

- Garder `owner_id` obligatoire en mode `generate` et facultatif en mode `read`. En mode `generate`, le backend appelant doit le renseigner depuis l'identité authentifiée de l'utilisateur.
- En mode `generate`, après authentification et validation de `owner_id`, appliquer une fenêtre fixe de trois requêtes par minute pour cet utilisateur. La quatrième reçoit une réponse `429` avec l'en-tête `Retry-After`. Le mode `read` n'est pas soumis au quota par utilisateur.
- Ajouter un middleware à la route qui, en mode `generate`, utilise un service pour appeler `GET /api/v1/key` avec `OPENROUTER_API_KEY`. Il autorise la requête uniquement si `limit` est définie et si `limit_remaining > 1`.
- Répondre `503` si la limite n'est pas définie, si le budget restant est inférieur ou égal à 1 $, ou si la vérification échoue. En mode `read`, le middleware laisse passer la requête sans contacter OpenRouter.
- Documenter le nouveau contrat de `owner_id`, le quota et la nécessité de configurer une limite sur la clé OpenRouter.

## Tests

- Vérifier le quota, son renouvellement après une minute et son indépendance entre utilisateurs.
- Vérifier l'authentification et le rejet d'un `owner_id` absent ou invalide en mode `generate`, ainsi que l'acceptation d'un `owner_id` absent en mode `read`.
- Simuler les réponses OpenRouter : budget supérieur à 1 $, égal à 1 $, inférieur à 1 $, limite absente, erreur et délai dépassé. Vérifier qu'aucune génération n'est lancée lorsque le contrôle échoue.
- Vérifier que le mode `read` ne contacte pas OpenRouter et n'est pas soumis au quota par utilisateur. Les tests ne font aucun appel réel au service externe.

## Hypothèses

- Aucune limite globale de requêtes n'est ajoutée. Les compteurs par utilisateur sont conservés en mémoire et sont propres à chaque instance du serveur.
- Le contrôle vérifie le budget avant la génération : il ne réserve pas les crédits et ne garantit pas qu'ils suffiront à terminer des générations simultanées.
