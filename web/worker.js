// Minimal WASI shim: stdin from string, stdout/stderr collected.
function runNec(module, deckText) {
  const enc = new TextEncoder(), dec = new TextDecoder();
  const input = enc.encode(deckText); let inPos = 0;
  const out = [], err = [];
  let mem;
  const view = () => new DataView(mem.buffer);
  class Exit { constructor(c){this.code=c;} }
  const wasi = {
    args_sizes_get(argc, bufsz){ const v=view(); v.setUint32(argc,1,true); v.setUint32(bufsz,6,true); return 0; },
    args_get(argv, buf){ const v=view(); v.setUint32(argv,buf,true); new Uint8Array(mem.buffer).set(enc.encode('nec2c\0'),buf); return 0; },
    clock_time_get(id, prec, tp){ view().setBigUint64(tp, BigInt(Math.round(performance.now()*1e6)), true); return 0; },
    fd_fdstat_get(fd, p){ const v=view(); v.setUint8(p, fd<=2?2:0); v.setUint16(p+2,0,true); v.setBigUint64(p+8,0xffffffffn,true); v.setBigUint64(p+16,0xffffffffn,true); return fd<=2?0:8; },
    fd_read(fd, iovs, n, nread){ const v=view(); let tot=0; if(fd===0){ for(let i=0;i<n;i++){ const p=v.getUint32(iovs+i*8,true), l=v.getUint32(iovs+i*8+4,true); const c=Math.min(l,input.length-inPos); new Uint8Array(mem.buffer).set(input.subarray(inPos,inPos+c),p); inPos+=c; tot+=c; if(c<l)break; } } v.setUint32(nread,tot,true); return 0; },
    fd_write(fd, iovs, n, nw){ const v=view(); let tot=0; for(let i=0;i<n;i++){ const p=v.getUint32(iovs+i*8,true), l=v.getUint32(iovs+i*8+4,true); const b=new Uint8Array(mem.buffer,p,l).slice(); (fd===1?out:err).push(b); tot+=l; } v.setUint32(nw,tot,true); return 0; },
    fd_seek(){ return 70; }, fd_close(){ return 0; },
    proc_exit(c){ throw new Exit(c); },
  };
  const imp = { wasi_snapshot_preview1: new Proxy(wasi, { get:(t,k)=> t[k] || (()=>52) }) };
  const inst = new WebAssembly.Instance(module, imp);
  mem = inst.exports.memory;
  let code = 0;
  try { inst.exports._start(); } catch (e) { if (e instanceof Exit) code = e.code; else throw e; }
  const join = a => { let n=0; a.forEach(x=>n+=x.length); const r=new Uint8Array(n); let o=0; a.forEach(x=>{r.set(x,o);o+=x.length;}); return dec.decode(r); };
  return { code, out: join(out), err: join(err) };
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  let mod = null;
  self.onmessage = async (e) => {
    const d = e.data;
    if (d.wasm) { mod = await WebAssembly.compile(d.wasm); self.postMessage({ ready: true }); return; }
    const t = performance.now();
    try { const r = runNec(mod, d.deck); r.ms = performance.now() - t; r.id = d.id; self.postMessage(r); }
    catch (err) { self.postMessage({ id: d.id, code: -99, out: '', err: String(err), ms: 0 }); }
  };
}
