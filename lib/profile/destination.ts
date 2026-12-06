import { safeWorkspaceReturnPath } from '../account-security/policy';
type Kind='staff'|'client'|'driver';
const staffOnly:Record<string,readonly string[]>={
 '/operations/overview':['administrator'], '/operations/people':['administrator'], '/operations/administration':['administrator'],
 '/operations/careers':['administrator'], '/assignments/manage':['administrator'], '/operations/approvals':['director'],
 '/operations/director':['administrator','director'], '/operations/enquiries/triage':['administrator','director'],
};
export function roleHome(kind:Kind,role:string):string{
 if(kind==='client')return '/client';if(kind==='driver')return '/assignments';
 return role==='administrator'?'/operations/overview':role==='director'?'/operations/director':'/operations';
}
/** Destination convenience only: each resource still authorises current membership and scope. */
export function workspaceDestination(kind:Kind,role:string,requested:unknown):string{
 const home=roleHome(kind,role);
 if(typeof requested!=='string'||!requested||safeWorkspaceReturnPath(requested)!==requested)return home;
 const url=new URL(requested,'https://workspace.invalid'), path=url.pathname;
 if(path==='/settings'){
  const next=url.searchParams.get('next');
  if(next&&workspaceDestination(kind,role,next)!==next)url.searchParams.delete('next');
  return url.pathname+url.search;
 }
 if(path===`/notifications/${kind}`)return requested;
 if(kind==='client')return path==='/client'||path.startsWith('/client/')?requested:home;
 if(kind==='driver')return path==='/assignments'||path==='/assignments/submissions'||path==='/driver'?requested:home;
 if(!['administrator','director','coordinator'].includes(role))return home;
 const restriction=staffOnly[path];if(restriction)return restriction.includes(role)?requested:home;
 return path==='/operations'||path.startsWith('/operations/')?requested:home;
}
