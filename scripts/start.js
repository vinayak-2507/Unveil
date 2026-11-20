require('dotenv').config({quiet:true});
const fs=require('node:fs/promises');const path=require('node:path');
(async()=>{
 let local;
 if (!process.env.MONGO_URI) {
   const root=path.join(__dirname,'..','.local');
   const dbPath=process.env.UNVEIL_MONGO_PATH || path.join(root,'mongodb');
   await fs.mkdir(dbPath,{recursive:true});
   console.log('Starting local MongoDB. The first run downloads the official MongoDB binary; later starts reuse it.');
   const {MongoMemoryServer}=require('mongodb-memory-server-core');
   local=await MongoMemoryServer.create({binary:{downloadDir:path.join(root,'bin')},instance:{ip:'127.0.0.1',port:Number(process.env.MONGO_PORT)||27017,dbPath,storageEngine:'wiredTiger'}});
   process.env.MONGO_URI=local.getUri('unveil');
 }
 const {server,initialize}=require('../server');
 await initialize();
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(Number(process.env.PORT)||3000,'127.0.0.1',()=>{server.removeListener('error',reject);resolve();});});
 console.log('Unveil + Express + MongoDB: http://localhost:'+server.address().port);
 let closing=false;
 const stop=async()=>{if(closing)return;closing=true;await new Promise(resolve=>server.close(resolve));await require('../lib/gems').close();await local?.stop({doCleanup:false});process.exit(0);};
 process.on('SIGINT',stop);process.on('SIGTERM',stop);
})().catch(error=>{console.error('Startup failed:',error.status?error.message:error.code==='EADDRINUSE'?'The website port is already in use. Stop the earlier preview before starting again.':error.name+'. Check the MongoDB setup and connection.');process.exit(1);});
