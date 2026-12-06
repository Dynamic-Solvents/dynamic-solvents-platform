import { clearDevice } from './store.mjs';
/** Mark all tabs before clearing; keep the marker on network failure for reconnect recovery. */
export async function clearForLogout({storage=localStorage,clear=clearDevice}={}) {
 storage.setItem('ds-driver-logout','1');
 await clear();
}
export async function finishLogout({request=fetch,storage=localStorage}={}){
 const driver=await request('/api/driver/session',{method:'DELETE',credentials:'same-origin'});
 if(!driver.ok)throw new Error('Local data is cleared. Reconnect to finish signing out.');
 const account=await request('/api/auth/logout',{method:'POST',credentials:'same-origin',headers:{Accept:'application/json'}});
 if(!account.ok)throw new Error('Local data is cleared. Reconnect to finish signing out.');
 storage.removeItem('ds-driver-logout');
}
