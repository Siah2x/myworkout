import fs from 'node:fs';
export function parse(file){
  const b=fs.readFileSync(file), dv=new DataView(b.buffer,b.byteOffset,b.length);
  const u32=o=>dv.getUint32(o,true),i32=o=>dv.getInt32(o,true),u16=o=>dv.getUint16(o,true);
  const fld=(t,i)=>{const vt=t-i32(t),sz=u16(vt);const s=4+2*i;if(s>=sz)return 0;const o=u16(vt+s);return o?t+o:0};
  const ind=o=>o+u32(o);
  const vec=(t,i)=>{const o=fld(t,i);if(!o)return null;const v=ind(o);return{n:u32(v),at:v+4}};
  const vt=(t,i)=>{const v=vec(t,i);return v?Array.from({length:v.n},(_,k)=>ind(v.at+4*k)):[]};
  const vi=(t,i)=>{const v=vec(t,i);return v?Array.from({length:v.n},(_,k)=>i32(v.at+4*k)):[]};
  const str=(t,i)=>{const v=vec(t,i);return v?b.toString('utf8',v.at,v.at+v.n):''};
  const i8=(t,i,d=0)=>{const o=fld(t,i);return o?dv.getInt8(o):d}, I=(t,i,d=0)=>{const o=fld(t,i);return o?i32(o):d};
  const m=ind(0);
  const codes=vt(m,1).map(c=>Math.max(i8(c,0),I(c,3)));
  const bufs=vt(m,4).map(x=>{const v=vec(x,0);return v?b.subarray(v.at,v.at+v.n):null});
  const g=vt(m,2)[0];
  const tensors=vt(g,0).map(t=>({shape:vi(t,0),type:i8(t,1),buf:bufs[I(t,2)],name:str(t,3)}));
  const ops=vt(g,3).map(o=>{const oo=fld(o,4);return{code:codes[I(o,0)],in:vi(o,1),out:vi(o,2),opt:oo?ind(oo):0}});
  return{tensors,ops,inputs:vi(g,1),outputs:vi(g,2),i8,I,desc:str(m,3)};
}
