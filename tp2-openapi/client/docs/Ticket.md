
# Ticket

Un billet nominatif émis par une commande

## Properties

Name | Type
------------ | -------------
`id` | string
`orderId` | string
`eventId` | string
`code` | string
`status` | string
`usedAt` | Date

## Example

```typescript
import type { Ticket } from ''

// TODO: Update the object below with actual values
const example = {
  "id": null,
  "orderId": null,
  "eventId": null,
  "code": ORB-3F9A1C7B2E4D,
  "status": null,
  "usedAt": null,
} satisfies Ticket

console.log(example)

// Convert the instance to a JSON string
const exampleJSON: string = JSON.stringify(example)
console.log(exampleJSON)

// Parse the JSON string back to an object
const exampleParsed = JSON.parse(exampleJSON) as Ticket
console.log(exampleParsed)
```

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


