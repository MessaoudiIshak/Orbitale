
# EventCreate

Ce que le client envoie pour créer un événement (sans id, remaining ni dates techniques)

## Properties

Name | Type
------------ | -------------
`title` | string
`description` | string
`venue` | string
`startsAt` | Date
`capacity` | number
`price` | number
`currency` | string
`status` | string

## Example

```typescript
import type { EventCreate } from ''

// TODO: Update the object below with actual values
const example = {
  "title": null,
  "description": null,
  "venue": null,
  "startsAt": null,
  "capacity": null,
  "price": null,
  "currency": null,
  "status": null,
} satisfies EventCreate

console.log(example)

// Convert the instance to a JSON string
const exampleJSON: string = JSON.stringify(example)
console.log(exampleJSON)

// Parse the JSON string back to an object
const exampleParsed = JSON.parse(exampleJSON) as EventCreate
console.log(exampleParsed)
```

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


