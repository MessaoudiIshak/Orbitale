# BilletsApi

All URIs are relative to *http://localhost:3000*

| Method | HTTP request | Description |
|------------- | ------------- | -------------|
| [**getTicket**](BilletsApi.md#getticket) | **GET** /v1/tickets/{ticketId} | Lire un billet |
| [**listOrderTickets**](BilletsApi.md#listordertickets) | **GET** /v1/orders/{orderId}/tickets | Lister les billets d\&#39;une commande |
| [**updateTicket**](BilletsApi.md#updateticket) | **PATCH** /v1/tickets/{ticketId} | Composter ou annuler un billet |



## getTicket

> Ticket getTicket(ticketId)

Lire un billet

### Example

```ts
import {
  Configuration,
  BilletsApi,
} from '';
import type { GetTicketRequest } from '';

async function example() {
  console.log("🚀 Testing  SDK...");
  const api = new BilletsApi();

  const body = {
    // string | Identifiant du billet
    ticketId: 38400000-8cf0-11bd-b23e-10b96e4ef00d,
  } satisfies GetTicketRequest;

  try {
    const data = await api.getTicket(body);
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
| **ticketId** | `string` | Identifiant du billet | [Defaults to `undefined`] |

### Return type

[**Ticket**](Ticket.md)

### Authorization

No authorization required

### HTTP request headers

- **Content-Type**: Not defined
- **Accept**: `application/json`, `application/problem+json`


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
| **200** | Le billet demandé |  -  |
| **400** | Requête mal formée (JSON illisible, paramètre de chemin ou de requête invalide) |  -  |
| **404** | Ressource introuvable |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


## listOrderTickets

> TicketList listOrderTickets(orderId)

Lister les billets d\&#39;une commande

### Example

```ts
import {
  Configuration,
  BilletsApi,
} from '';
import type { ListOrderTicketsRequest } from '';

async function example() {
  console.log("🚀 Testing  SDK...");
  const api = new BilletsApi();

  const body = {
    // string | Identifiant de la commande
    orderId: 38400000-8cf0-11bd-b23e-10b96e4ef00d,
  } satisfies ListOrderTicketsRequest;

  try {
    const data = await api.listOrderTickets(body);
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
| **orderId** | `string` | Identifiant de la commande | [Defaults to `undefined`] |

### Return type

[**TicketList**](TicketList.md)

### Authorization

No authorization required

### HTTP request headers

- **Content-Type**: Not defined
- **Accept**: `application/json`, `application/problem+json`


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
| **200** | Les billets de la commande |  -  |
| **400** | Requête mal formée (JSON illisible, paramètre de chemin ou de requête invalide) |  -  |
| **404** | Ressource introuvable |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


## updateTicket

> Ticket updateTicket(ticketId, ticketPatch)

Composter ou annuler un billet

Contrôle à l\&#39;entrée : &#x60;status: used&#x60; composte le billet (le serveur renseigne &#x60;usedAt&#x60;). &#x60;status: cancelled&#x60; l\&#39;annule. Erreur 409 si le billet est déjà utilisé ou annulé. 

### Example

```ts
import {
  Configuration,
  BilletsApi,
} from '';
import type { UpdateTicketRequest } from '';

async function example() {
  console.log("🚀 Testing  SDK...");
  const api = new BilletsApi();

  const body = {
    // string | Identifiant du billet
    ticketId: 38400000-8cf0-11bd-b23e-10b96e4ef00d,
    // TicketPatch
    ticketPatch: {"status":"used"},
  } satisfies UpdateTicketRequest;

  try {
    const data = await api.updateTicket(body);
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
| **ticketId** | `string` | Identifiant du billet | [Defaults to `undefined`] |
| **ticketPatch** | [TicketPatch](TicketPatch.md) |  | |

### Return type

[**Ticket**](Ticket.md)

### Authorization

No authorization required

### HTTP request headers

- **Content-Type**: `application/json`
- **Accept**: `application/json`, `application/problem+json`


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
| **200** | Le billet modifié |  -  |
| **400** | Requête mal formée (JSON illisible, paramètre de chemin ou de requête invalide) |  -  |
| **404** | Ressource introuvable |  -  |
| **409** | L\&#39;opération entre en conflit avec l\&#39;état de la ressource (événement complet, déjà annulé, billet déjà utilisé...) |  -  |
| **422** | Le corps ne respecte pas le contrat |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)

