const { MongoClient } = require('mongodb');
let client, connecting;
async function collection() {
  if (!connecting) {
    connecting = (async () => {
      client = new MongoClient(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/unveil', { serverSelectionTimeoutMS: 5000 });
      await client.connect();
      const gems = client.db(process.env.MONGO_DB || 'unveil').collection('gems');
      await gems.createIndex({ id: 1 }, { unique: true });
      await gems.createIndex({ authorId: 1, createdAt: -1 });
      return gems;
    })().catch(async () => { await client?.close().catch(() => {}); connecting = null; throw Object.assign(new Error('MongoDB is unavailable. Start the site with npm start and try again.'), { status: 503 }); });
  }
  return connecting;
}
const clean = row => { if (!row) return null; const { _id, ...gem } = row; return gem; };
module.exports = {
  async list() { return (await (await collection()).find().sort({createdAt:-1}).toArray()).map(clean); },
  async find(id) { return clean(await (await collection()).findOne({id})); },
  async insert(gem) { await (await collection()).insertOne({...gem}); return gem; },
  async update(id, authorId, fields) { return clean(await (await collection()).findOneAndUpdate({id,authorId}, {$set:fields}, {returnDocument:'after'})); },
  async remove(id, authorId) { return (await (await collection()).deleteOne({id,authorId})).deletedCount === 1; },
  async import(rows) {
    const gems=await collection();const markers=client.db(process.env.MONGO_DB || 'unveil').collection('legacy_gem_imports');
    for(const row of rows) {
      if(await markers.findOne({_id:row.id}))continue;
      await gems.updateOne({id:row.id},{$setOnInsert:row},{upsert:true});
      await markers.updateOne({_id:row.id},{$setOnInsert:{importedAt:new Date()}},{upsert:true});
    }
  },
  async close() { await client?.close(); client=null;connecting=null; }
};
