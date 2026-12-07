import express from 'express';
import {fileURLToPath} from 'node:url';
import {bad,text,report,filters} from './validation.js';

// All user values are bound parameters. Only fixed SQL fragments are assembled.
function where(f) {
  const clauses=[], params=[];
  for (const [key,col] of Object.entries({ref:'mr.ReportReference',make:'a.Make',serial:'a.SerialNo',operator:'a.OperatorDesignator',jasc:'mr.JASCCode'})) {
    if(f[key]) {clauses.push(`${col} = ?`);params.push(f[key]);}
  }
  if(f.from){clauses.push('mr.DifficultyDate >= ?');params.push(f.from);}
  if(f.to){clauses.push('mr.DifficultyDate <= ?');params.push(f.to);}
  if(f.keyword){clauses.push('LOCATE(?, mr.Discrepancy) > 0');params.push(f.keyword);}
  return {sql:clauses.length?' WHERE '+clauses.join(' AND '):'',params};
}
const join=' FROM maintenance_report mr JOIN aircraft a ON a.Make=mr.Make AND a.SerialNo=mr.SerialNo';
export function createApp(pool) {
 const app=express();
 app.disable('x-powered-by');
 // Local demonstration app: block cross-origin browser writes.
 app.use((req,res,next)=>{
   const origin=req.get('origin');
   if(['POST','PUT','DELETE'].includes(req.method) && origin && origin!==`${req.protocol}://${req.get('host')}`) return res.status(403).json({error:'Cross-origin changes are not permitted.'});
   next();
 });
 app.use(express.json({limit:'100kb'}));
 const route=fn=>(req,res,next)=>Promise.resolve(fn(req,res)).catch(next);
 app.get('/api/health',route(async(req,res)=>{await pool.query('SELECT 1');res.json({connected:true});}));
 app.get('/api/lookups',route(async(req,res)=>{
   const [makes,ops,jasc]=await Promise.all([
     pool.query('SELECT DISTINCT Make FROM aircraft ORDER BY Make'),
     pool.query('SELECT OperatorDesignator FROM operator ORDER BY OperatorDesignator'),
     pool.query('SELECT JASCCode FROM jasc_classification ORDER BY JASCCode')]);
   res.json({makes:makes[0],operators:ops[0],jasc:jasc[0]});
 }));
 app.get('/api/aircraft',route(async(req,res)=>{
   const make=text(req.query.make,'Make',50,true);
   const [rows]=await pool.execute('SELECT Make,SerialNo,Model,RegistryNNumber FROM aircraft WHERE Make=? ORDER BY SerialNo',[make]);
   res.json(rows);
 }));
 app.get('/api/reports',route(async(req,res)=>{
   const w=where(filters(req.query));
   const raw=req.query.page??'1';
   if(typeof raw!=='string'||!/^\d+$/.test(raw)||Number(raw)<1||Number(raw)>100000)throw bad('Invalid page.');
   const page=Number(raw),size=20,offset=(page-1)*size;
   const [count]=await pool.execute('SELECT COUNT(*) AS total'+join+w.sql,w.params);
   const [rows]=await pool.execute('SELECT mr.ReportReference,mr.Make,mr.SerialNo,a.Model,a.OperatorDesignator,mr.JASCCode,mr.DifficultyDate,mr.Discrepancy'+join+w.sql+' ORDER BY mr.DifficultyDate DESC,mr.ReportReference LIMIT 20 OFFSET '+offset,w.params);
   res.json({rows,total:count[0].total,page,size});
 }));
 app.get('/api/stats',route(async(req,res)=>{
   const w=where(filters(req.query));
   const group=req.query.group??'operator';
   if(!['operator','jasc'].includes(group))throw bad('Choose operator or jasc grouping.');
   const col=group==='operator'?'a.OperatorDesignator':'mr.JASCCode';
   const [rows]=await pool.execute(`SELECT ${col} AS Category,COUNT(*) AS ReportCount,COUNT(DISTINCT a.Make,a.SerialNo) AS AircraftCount`+join+w.sql+` GROUP BY ${col} ORDER BY ReportCount DESC,Category`,w.params);
   res.json(rows);
 }));
 app.get('/api/report',route(async(req,res)=>{
   const ref=text(req.query.ref,'Report reference',50,true);
   const [rows]=await pool.execute('SELECT mr.*,a.Model,a.OperatorDesignator'+join+' WHERE mr.ReportReference=?',[ref]);
   if(!rows.length)return res.status(404).json({error:'Report not found.'});
   const [parts]=await pool.execute('SELECT PartMaker,PartNumber FROM report_component WHERE ReportReference=? ORDER BY PartMaker,PartNumber',[ref]);
   res.json({...rows[0],components:parts});
 }));
 app.post('/api/reports',route(async(req,res)=>{
   const r=report(req.body,true);
   await pool.execute('INSERT INTO maintenance_report (ReportReference,Make,SerialNo,JASCCode,DifficultyDate,Discrepancy) VALUES (?,?,?,?,?,?)',[r.ref,r.make,r.serial,r.jasc,r.date,r.discrepancy]);
   res.status(201).json({message:'Report saved.',ref:r.ref});
 }));
 // Keep aircraft/reference immutable: existing component associations remain valid.
 app.put('/api/report',route(async(req,res)=>{
   const ref=text(req.body.ref,'Report reference',50,true),r=report(req.body);
   const [result]=await pool.execute('UPDATE maintenance_report SET JASCCode=?,DifficultyDate=?,Discrepancy=? WHERE ReportReference=?',[r.jasc,r.date,r.discrepancy,ref]);
   if(!result.affectedRows)return res.status(404).json({error:'Report not found.'});
   res.json({message:'Report updated.',ref});
 }));
 app.delete('/api/report',route(async(req,res)=>{
   const ref=text(req.body.ref,'Report reference',50,true);
   if(req.body.confirm!==ref)throw bad('Type the exact report reference to confirm deletion.');
   // The database cascades deletion to report_component; aircraft/parts remain.
   const [result]=await pool.execute('DELETE FROM maintenance_report WHERE ReportReference=?',[ref]);
   if(!result.affectedRows)return res.status(404).json({error:'Report not found.'});
   res.json({message:'Report and its report-component links deleted.',ref});
 }));
 app.use('/api',(req,res)=>res.status(404).json({error:'Unknown API route.'}));
 app.use(express.static(fileURLToPath(new URL('./public/',import.meta.url))));
 app.use((err,req,res,next)=>{
   let status=err.status||500,message=err.message;
   if(err.code==='ER_DUP_ENTRY'){status=409;message='That report reference already exists. Use a unique reference.';}
   else if(err.code==='ER_NO_REFERENCED_ROW_2'){status=400;message='Select an existing aircraft and JASC classification.';}
   else if(status>=500){console.error('Database/server error:',err.code||err.name);message='Database unavailable or query failed. Check the server terminal and local configuration.';}
   res.status(status).json({error:message});
 });
 return app;
}
