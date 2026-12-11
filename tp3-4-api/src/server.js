import { config } from './config.js';
import { openDb } from './db/index.js';
import { createApp } from './app.js';
import { rejectMalformedRequest } from './errors.js';

const db = await openDb(config.databaseUrl);
const server = createApp(db).listen(config.port, () => {
  console.log(`Orbitale API sur http://localhost:${config.port} (base : ${db.kind})`);
});
server.on('clientError', rejectMalformedRequest);
