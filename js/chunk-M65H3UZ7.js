function t(r){let e=navigator.serviceWorker;!e||location.protocol==="file:"||e.ready.then(({active:o})=>o?.postMessage({type:"remember",path:r})).catch(()=>{})}export{t as a};
