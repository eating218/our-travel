export type RouteInputs = {walk:string; transit:string; taxi:string; transitFare:string; taxiFare:string; capacity:string};
export const emptyRoute:RouteInputs={walk:'',transit:'',taxi:'',transitFare:'',taxiFare:'',capacity:'4'};
export function numberOrNull(s:string){return s.trim()!=='' && Number.isFinite(Number(s)) && Number(s)>=0 ? Number(s):null;}
export function groupRoutes(input:RouteInputs, people:number, gap:number|null){
 const walk=numberOrNull(input.walk), transit=numberOrNull(input.transit), taxi=numberOrNull(input.taxi), tf=numberOrNull(input.transitFare), cf=numberOrNull(input.taxiFare);
 const cars=Math.ceil(people/Math.max(1,Number(input.capacity)||4));
 const options=[{mode:'步行',time:walk,cost:0,buffer:5},{mode:'電車／巴士',time:transit,cost:tf===null?null:tf*people,buffer:10},{mode:`計程車（${cars} 輛）`,time:taxi,cost:cf===null?null:cf*cars,buffer:10}];
 const known=options.filter(o=>o.time!==null);
 const fits=known.filter(o=>gap===null||o.time!+o.buffer<=gap);
 const pool=fits.length?fits:known;
 const preferred=walk!==null&&walk<=20&&pool.includes(options[0])?options[0]:pool.filter(o=>o!==options[0]).sort((a,b)=> (a.cost===null||b.cost===null?0:a.cost-b.cost)||a.time!-b.time!)[0]??pool[0];
 return {options,preferred:walk===null?undefined:preferred,cars};
}
