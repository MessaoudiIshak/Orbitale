# CommandesApi

All URIs are relative to *http://localhost:3000*

| Method | HTTP request | Description |
|------------- | ------------- | -------------|
| [**createOrder**](CommandesApi.md#createorder) | **POST** /v1/orders | Passer une commande |
| [**getOrder**](CommandesApi.md#getorder) | **GET** /v1/orders/{orderId} | Lire une commande |



## createOrder

> Order createOrder(orderCreate)

Passer une commande

Réserve &#x60;quantity&#x60; billets pour un événement publié et émet les billets. Erreurs métier : - 404 si l\&#39;événement n\&#39;existe pas ; - 409 si l\&#39;événement est complet (places restantes insuffisantes), annulé ou non publié ; - 422 si le corps ne respecte pas &#x60;OrderCreate&#x60;. 

### Example

```ts
import {
  Configuration,
  CommandesApi,
} from '';
import type { CreateOrderRequest } from '';

async function example() {
  console.log("🚀 Testing  SDK...");
  const api = new CommandesApi();

  const body = {
    // OrderCreate
    orderCreate: {"eventId":"6f1c2b8e-4f3a-4e8b-9a51-2d7c0f9e1a23","quantity":2,"buyerEmail":"camille@example.com"},
  } satisfies CreateOrderRequest;

  try {
    const data = await api.createOrder(body);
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
| **orderCreate** | [OrderCreate](OrderCreate.md) |  | |

### Return type

[**Order**](Order.md)

### Authorization

No authorization required

### HTTP request headers

- **Content-Type**: `application/json`
- **Accept**: `application/json`, `application/problem+json`


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
| **201** | Commande créée, billets émis |  * Location -  <br>  |
| **400** | Requête mal formée (JSON illisible, paramètre de chemin ou de requête invalide) |  -  |
| **404** | Ressource introuvable |  -  |
| **409** | L\&#39;opération entre en conflit avec l\&#39;état de la ressource (événement complet, déjà annulé, billet déjà utilisé...) |  -  |
| **422** | Le corps ne respecte pas le contrat |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


## getOrder

> Order getOrder(orderId)

Lire une commande

### Example

```ts
import {
  Configuration,
  CommandesApi,
} from '';
import type { GetOrderRequest } from '';

async function example() {
  console.log("🚀 Testing  SDK...");
  const api = new CommandesApi();

  const body = {
    // string | Identifiant de la commande
    orderId: 38400000-8cf0-11bd-b23e-10b96e4ef00d,
  } satisfies GetOrderRequest;

  try {
    const data = await api.getOrder(body);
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

[**Order**](Order.md)

### Authorization

No authorization required

### HTTP request headers

- **Content-Type**: Not defined
- **Accept**: `application/json`, `application/problem+json`


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
| **200** | La commande demandée, avec ses billets |  -  |
| **400** | Requête mal formée (JSON illisible, paramètre de chemin ou de requête invalide) |  -  |
| **404** | Ressource introuvable |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)

