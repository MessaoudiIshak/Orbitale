
# Event

Représentation d\'un événement renvoyée par l\'API (lecture)

## Properties

Name | Type
------------ | -------------
`id` | string
`title` | string
`description` | string
`venue` | string
`startsAt` | Date
`capacity` | number
`remaining` | number
`price` | number
`currency` | string
`status` | string
`createdAt` | Date
`updatedAt` | Date

## Example

```typescript
import type { Event } from ''

// TODO: Update the object below with actual values
const example = {
  "id": null,
  "title": null,
  "description": null,
  "venue": null,
  "startsAt": null,
  "capacity": null,
  "remaining": null,
  "price": null,
  "currency": null,
  "status": null,
  "createdAt": null,
  "updatedAt": null,
} satisfies Event

console.log(example)

// Convert the instance to a JSON string
const exampleJSON: string = JSON.stringify(example)
console.log(exampleJSON)

// Parse the JSON string back to an object
const exampleParsed = JSON.parse(exampleJSON) as Event
console.log(exampleParsed)
```

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


