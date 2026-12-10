
# Problem

Erreur au format RFC 9457

## Properties

Name | Type
------------ | -------------
`type` | string
`title` | string
`status` | number
`detail` | string
`instance` | string

## Example

```typescript
import type { Problem } from ''

// TODO: Update the object below with actual values
const example = {
  "type": https://api.orbitale.test/problems/not-found,
  "title": Ressource introuvable,
  "status": 404,
  "detail": Événement introuvable,
  "instance": /v1/events/6f1c2b8e-4f3a-4e8b-9a51-2d7c0f9e1a23,
} satisfies Problem

console.log(example)

// Convert the instance to a JSON string
const exampleJSON: string = JSON.stringify(example)
console.log(exampleJSON)

// Parse the JSON string back to an object
const exampleParsed = JSON.parse(exampleJSON) as Problem
console.log(exampleParsed)
```

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


