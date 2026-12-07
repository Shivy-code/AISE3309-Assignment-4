import 'dotenv/config';
import mysql from 'mysql2/promise';
import {createApp} from './app.js';
for(const name of ['DB_HOST','DB_USER','DB_NAME'])if(!process.env[name])throw new Error(`Set ${name} in .env (copy .env.example first).`);
const pool=mysql.createPool({host:process.env.DB_HOST,port:Number(process.env.DB_PORT||3306),user:process.env.DB_USER,password:process.env.DB_PASSWORD||'',database:process.env.DB_NAME,waitForConnections:true,connectionLimit:5,dateStrings:true,charset:'utf8mb4'});
const port=Number(process.env.PORT||3000);
const server=createApp(pool).listen(port,'127.0.0.1',()=>console.log(`AeroMaintain: http://localhost:${port}`));
pool.query('SELECT 1').then(()=>console.log('Connected to MySQL.')).catch(err=>console.error('MySQL connection failed:',err.code,'Check .env and that MySQL is running.'));
process.on('SIGINT',()=>server.close(async()=>{await pool.end();process.exit(0);}));
