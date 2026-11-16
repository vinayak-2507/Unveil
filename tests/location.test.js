const {test}=require('node:test');const assert=require('node:assert/strict');
const {distanceMeters,nearest}=require('../assets/js/distance');
test('Distances and nearest results use valid coordinates, including zero',()=>{
 assert.equal(distanceMeters({latitude:0,longitude:0},{latitude:0,longitude:0}),0);
 assert.ok(Math.abs(distanceMeters({latitude:0,longitude:0},{latitude:0,longitude:1})-111195)<2);
 assert.equal(distanceMeters({latitude:0,longitude:0},{latitude:null,longitude:0}),null);
 const result=nearest({latitude:0,longitude:0},[{title:'Farther',latitude:0,longitude:2},{title:'Closer',latitude:0,longitude:1},{title:'Missing',latitude:null,longitude:null}]);assert.equal(result.item.title,'Closer');
 assert.equal(nearest({latitude:0,longitude:0},[]),null);
});
test('Location watching starts only on click and clears after denial or navigation',()=>{
 const vm=require('node:vm'),fs=require('node:fs');let watches=0,cleared=0,failure;const handlers={};const button={textContent:'',setAttribute(){},addEventListener(name,fn){handlers[name]=fn;}};const status={textContent:''},note={hidden:true};
 const windowHandlers={};const context={window:{isSecureContext:true,Unveil:{explore:{map:{},items:[]}},addEventListener(name,fn){windowHandlers[name]=fn;}},navigator:{geolocation:{watchPosition(success,error){watches++;failure=error;return 42;},clearWatch(id){assert.equal(id,42);cleared++;}}},document:{addEventListener(name,fn){fn();},getElementById(id){return id==='locate-user'?button:id==='location-status'?status:note;},querySelectorAll(){return [];}}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../assets/js/explore-location'),'utf8'),context);
 assert.equal(watches,0);handlers.click();assert.equal(watches,1);failure({code:1});assert.match(status.textContent,/denied/);assert.equal(cleared,1);
 handlers.click();windowHandlers.pagehide();assert.equal(cleared,2);
});
