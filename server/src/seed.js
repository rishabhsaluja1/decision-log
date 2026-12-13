import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import { Decision, nextNumber } from './models/Decision.js';

const mk = async (d) => Decision.create({ number: await nextNumber(), author: 'Asha', ...d });
const opts = (...t) => t.map((title) => ({ title, pros: [], cons: [] }));

await connectDB(process.env.MONGO_URI);
await Decision.deleteMany({});
await mongoose.connection.collection('counters').deleteMany({});

const a = await mk({ title: 'Use REST for the public API', context: 'We need an API for external partners and mobile clients.', options: opts('REST', 'GraphQL', 'gRPC'), outcome: 'Adopt REST with OpenAPI docs.', status: 'accepted', decidedAt: new Date(), tags: ['api'] });
const b = await mk({ title: 'Move public API to GraphQL', context: 'Mobile clients over-fetch data and need flexible queries.', options: opts('Stay on REST', 'GraphQL gateway'), outcome: 'Introduce a GraphQL gateway over existing services.', status: 'accepted', decidedAt: new Date(), tags: ['api', 'mobile'], supersedes: a._id });
await Decision.findByIdAndUpdate(a._id, { status: 'superseded', supersededBy: b._id });
await mk({ title: 'Use MongoDB for primary storage', context: 'Our data is document-shaped and the schema evolves quickly.', options: opts('MongoDB', 'PostgreSQL'), outcome: 'MongoDB with Mongoose.', status: 'accepted', decidedAt: new Date(), tags: ['database'] });
await mk({ title: 'Adopt a monorepo', context: 'Client and server share types and are released together.', options: opts('Monorepo', 'Polyrepo', 'Git submodules'), tags: ['tooling'] });
await mk({ title: 'Self-host CI runners', context: 'Hosted runners are slow and expensive for our build sizes.', options: opts('Self-hosted', 'Hosted'), status: 'rejected', decidedAt: new Date(), tags: ['tooling', 'cost'] });

console.log('Seeded 5 decisions');
await mongoose.disconnect();
