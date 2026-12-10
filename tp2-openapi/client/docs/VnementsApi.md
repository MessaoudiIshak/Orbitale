# VnementsApi

All URIs are relative to *http://localhost:3000*

| Method | HTTP request | Description |
|------------- | ------------- | -------------|
| [**createEvent**](VnementsApi.md#createevent) | **POST** /v1/events | Créer un événement |
| [**deleteEvent**](VnementsApi.md#deleteevent) | **DELETE** /v1/events/{eventId} | Supprimer un événement |
| [**getEvent**](VnementsApi.md#getevent) | **GET** /v1/events/{eventId} | Lire un événement |
| [**listEvents**](VnementsApi.md#listevents) | **GET** /v1/events | Lister les événements |
| [**updateEvent**](VnementsApi.md#updateevent) | **PATCH** /v1/events/{eventId} | Modifier partiellement un événement |



## createEvent

> Event createEvent(eventCreate)

Créer un événement

### Example

```ts
import {
  Configuration,
  VnementsApi,
} from '';
import type { CreateEventRequest } from '';

async function example() {
  console.log("🚀 Testing  SDK...");
  const api = new VnementsApi();

  const body = {
    // EventCreate
    eventCreate: {"title":"Nuit électro","venue":"Le Zénith, Paris","startsAt":"2027-03-19T20:00:00.000Z","capacity":6000,"price":3900,"status":"published"},
  } satisfies CreateEventRequest;

  try {
    const data = await api.createEvent(body);
    console.log(data);
  } catch (error) {
    console.error(error);
  }
}

// Run the test
example().catch(console.error);
```

### Parameters


| Name | Type | Description  | Notes |
|------------- | ------------- | ------------- | -------------|
| **eventCreate** | [EventCreate](EventCreate.md) |  | |

### Return type

[**Event**](Event.md)

### Authorization

No authorization required

### HTTP request headers

- **Content-Type**: `application/json`
- **Accept**: `application/json`, `application/problem+json`


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
| **201** | Événement créé |  * Location -  <br>  |
| **400** | Requête mal formée (JSON illisible, paramètre de chemin ou de requête invalide) |  -  |
| **422** | Le corps ne respecte pas le contrat |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


## deleteEvent

> deleteEvent(eventId)

Supprimer un événement

Supprime un événement pour lequel aucun billet n\&#39;a été vendu. S\&#39;il existe des commandes, la suppression est refusée (409) : il faut l\&#39;annuler avec un PATCH &#x60;status: cancelled&#x60;. 

### Example

```ts
import {
  Configuration,
  VnementsApi,
} from '';
import type { DeleteEventRequest } from '';

async function example() {
  console.log("🚀 Testing  SDK...");
  const api = new VnementsApi();

  const body = {
    // string | Identifiant de l\'événement
    eventId: 38400000-8cf0-11bd-b23e-10b96e4ef00d,
  } satisfies DeleteEventRequest;

  try {
    const data = await api.deleteEvent(body);
    console.log(data);
  } catch (error) {
    console.error(error);
  }
}

// Run the test
example().catch(console.error);
```

### Parameters


| Name | Type | Description  | Notes |
|------------- | ------------- | ------------- | -------------|
| **eventId** | `string` | Identifiant de l\&#39;événement | [Defaults to `undefined`] |

### Return type

`void` (Empty response body)

### Authorization

No authorization required

### HTTP request headers

- **Content-Type**: Not defined
- **Accept**: `application/problem+json`


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
| **204** | Événement supprimé (pas de contenu) |  -  |
| **400** | Requête mal formée (JSON illisible, paramètre de chemin ou de requête invalide) |  -  |
| **404** | Ressource introuvable |  -  |
| **409** | L\&#39;opération entre en conflit avec l\&#39;état de la ressource (événement complet, déjà annulé, billet déjà utilisé...) |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


## getEvent

> Event getEvent(eventId)

Lire un événement

### Example

```ts
import {
  Configuration,
  VnementsApi,
} from '';
import type { GetEventRequest } from '';

async function example() {
  console.log("🚀 Testing  SDK...");
  const api = new VnementsApi();

  const body = {
    // string | Identifiant de l\'événement
    eventId: 38400000-8cf0-11bd-b23e-10b96e4ef00d,
  } satisfies GetEventRequest;

  try {
    const data = await api.getEvent(body);
    console.log(data);
  } catch (error) {
    console.error(error);
  }
}

// Run the test
example().catch(console.error);
```

### Parameters


| Name | Type | Description  | Notes |
|------------- | ------------- | ------------- | -------------|
| **eventId** | `string` | Identifiant de l\&#39;événement | [Defaults to `undefined`] |

### Return type

[**Event**](Event.md)

### Authorization

No authorization required

### HTTP request headers

- **Content-Type**: Not defined
- **Accept**: `application/json`, `application/problem+json`


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
| **200** | L\&#39;événement demandé |  -  |
| **400** | Requête mal formée (JSON illisible, paramètre de chemin ou de requête invalide) |  -  |
| **404** | Ressource introuvable |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


## listEvents

> EventList listEvents(status, limit, offset)

Lister les événements

### Example

```ts
import {
  Configuration,
  VnementsApi,
} from '';
import type { ListEventsRequest } from '';

async function example() {
  console.log("🚀 Testing  SDK...");
  const api = new VnementsApi();

  const body = {
    // 'draft' | 'published' | 'cancelled' | Ne renvoyer que les événements dans ce statut (optional)
    status: status_example,
    // number | Nombre maximal d\'éléments renvoyés (optional)
    limit: 56,
    // number | Nombre d\'éléments à sauter (pagination) (optional)
    offset: 56,
  } satisfies ListEventsRequest;

  try {
    const data = await api.listEvents(body);
    console.log(data);
  } catch (error) {
    console.error(error);
  }
}

// Run the test
example().catch(console.error);
```

### Parameters


| Name | Type | Description  | Notes |
|------------- | ------------- | ------------- | -------------|
| **status** | `draft`, `published`, `cancelled` | Ne renvoyer que les événements dans ce statut | [Optional] [Defaults to `undefined`] [Enum: draft, published, cancelled] |
| **limit** | `number` | Nombre maximal d\&#39;éléments renvoyés | [Optional] [Defaults to `20`] |
| **offset** | `number` | Nombre d\&#39;éléments à sauter (pagination) | [Optional] [Defaults to `0`] |

### Return type

[**EventList**](EventList.md)

### Authorization

No authorization required

### HTTP request headers

- **Content-Type**: Not defined
- **Accept**: `application/json`, `application/problem+json`


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
| **200** | La liste des événements |  -  |
| **400** | Requête mal formée (JSON illisible, paramètre de chemin ou de requête invalide) |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


## updateEvent

> Event updateEvent(eventId, eventPatch)

Modifier partiellement un événement

Seuls les champs envoyés sont modifiés. Passer &#x60;status&#x60; à &#x60;cancelled&#x60; annule l\&#39;événement. Erreur 409 si l\&#39;événement est déjà annulé ou si la nouvelle capacité est inférieure au nombre de billets déjà vendus. 

### Example

```ts
import {
  Configuration,
  VnementsApi,
} from '';
import type { UpdateEventRequest } from '';

async function example() {
  console.log("🚀 Testing  SDK...");
  const api = new VnementsApi();

  const body = {
    // string | Identifiant de l\'événement
    eventId: 38400000-8cf0-11bd-b23e-10b96e4ef00d,
    // EventPatch
    eventPatch: {"price":4500,"venue":"Accor Arena, Paris"},
  } satisfies UpdateEventRequest;

  try {
    const data = await api.updateEvent(body);
    console.log(data);
  } catch (error) {
    console.error(error);
  }
}

// Run the test
example().catch(console.error);
```

### Parameters


| Name | Type | Description  | Notes |
|------------- | ------------- | ------------- | -------------|
| **eventId** | `string` | Identifiant de l\&#39;événement | [Defaults to `undefined`] |
| **eventPatch** | [EventPatch](EventPatch.md) |  | |

### Return type

[**Event**](Event.md)

### Authorization

No authorization required

### HTTP request headers

- **Content-Type**: `application/json`
- **Accept**: `application/json`, `application/problem+json`


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
| **200** | L\&#39;événement modifié |  -  |
| **400** | Requête mal formée (JSON illisible, paramètre de chemin ou de requête invalide) |  -  |
| **404** | Ressource introuvable |  -  |
| **409** | L\&#39;opération entre en conflit avec l\&#39;état de la ressource (événement complet, déjà annulé, billet déjà utilisé...) |  -  |
| **422** | Le corps ne respecte pas le contrat |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)

