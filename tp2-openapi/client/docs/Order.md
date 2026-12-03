
# Order

Une commande et les billets qu\'elle a produits

## Properties

Name | Type
------------ | -------------
`id` | string
`eventId` | string
`quantity` | number
`buyerEmail` | string
`total` | number
`currency` | string
`status` | string
`tickets` | [Array&lt;Ticket&gt;](Ticket.md)
`createdAt` | Date

## Example

```typescript
import type { Order } from ''

// TODO: Update the object below with actual values
const example = {
  "id": null,
  "eventId": null,
  "quantity": null,
  "buyerEmail": null,
  "total": null,
  "currency": null,
  "status": null,
  "tickets": null,
  "createdAt": null,
} satisfies Order

console.log(example)

// Convert the instance to a JSON string
const exampleJSON: string = JSON.stringify(example)
console.log(exampleJSON)

// Parse the JSON string back to an object
const exampleParsed = JSON.parse(exampleJSON) as Order
console.log(exampleParsed)
```

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


