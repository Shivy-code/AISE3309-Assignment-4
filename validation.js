export function bad(message) { return Object.assign(new Error(message), {status:400}); }
export function text(value, name, max, required=false) {
  if (value === undefined || value === null) value='';
  if (typeof value !== 'string') throw bad(`${name} must be text.`);
  const v=value.trim();
  if ((required && !v) || [...v].length>max) throw bad(`${name} is required and/or exceeds ${max} characters.`);
  return v;
}
export function date(value, name, required=false) {
  const v=text(value,name,10,required);
  if (!v) return '';
  const parsed=new Date(v+'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || v<'1000-01-01' || !Number.isFinite(+parsed) || parsed.toISOString().slice(0,10)!==v) throw bad(`${name} must be a valid date.`);
  return v;
}
export function report(body, create=false) {
  const r={};
  if (create) {
    r.ref=text(body.ref,'Report reference',50,true);
    r.make=text(body.make,'Aircraft make',50,true);
    r.serial=text(body.serial,'Aircraft serial number',50,true);
  }
  r.jasc=text(body.jasc,'JASC code',20,true);
  r.date=date(body.date,'Difficulty date',true);
  r.discrepancy=text(body.discrepancy,'Discrepancy',65535,true);
  if (Buffer.byteLength(r.discrepancy,'utf8')>65535) throw bad('Discrepancy exceeds the database byte limit.');
  return r;
}
export function filters(q) {
  const f={};
  for (const [k,max] of Object.entries({ref:50,make:50,serial:50,operator:10,jasc:20,keyword:150})) f[k]=text(q[k],k,max);
  f.from=date(q.from,'From date'); f.to=date(q.to,'To date');
  if(f.from && f.to && f.from>f.to) throw bad('From date must not follow To date.');
  return f;
}
