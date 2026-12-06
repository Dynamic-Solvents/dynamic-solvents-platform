// Semantic SSR tests substitute class names; this is not a browser or visual renderer.
export async function load(url,context,nextLoad){
 if(url.endsWith(".css"))return {format:"module",source:"export default new Proxy({},{get:(_target,key)=>String(key)});",shortCircuit:true};
 return nextLoad(url,context);
}
