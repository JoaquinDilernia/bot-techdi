// Carga o cambia la clave de la cuenta TechDI que entra a todos los paneles.
// Uso (en una terminal normal, la clave no se muestra ni queda guardada):
//   cd BOT-TECHDI/server
//   node scripts/staff-clave.mjs admin@techdi.com.ar
// Para desactivarla: node scripts/staff-clave.mjs admin@techdi.com.ar --desactivar
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import readline from 'readline';
dotenv.config({ path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.env') });
const { initFirebase, getDb } = await import('../src/services/firebase.service.js');
initFirebase();
const { hashClave, normEmail, STAFF_COLLECTION } = await import('../src/services/staff.service.js');

const email = normEmail(process.argv[2]);
if (!/@techdi\.com\.ar$/.test(email)) {
  console.error('Uso: node scripts/staff-clave.mjs nombre@techdi.com.ar [--desactivar]');
  process.exit(1);
}
const ref = getDb().collection(STAFF_COLLECTION).doc(email);

if (process.argv.includes('--desactivar')) {
  await ref.set({ activo: false, actualizado: new Date() }, { merge: true });
  console.log(`Cuenta ${email} desactivada: ya no entra a ningún panel.`);
  process.exit(0);
}

function preguntarOculto(texto) {
  return new Promise((ok) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => { if (s.includes(texto)) rl.output.write(s); else rl.output.write('*'); };
    rl.question(texto, (r) => { rl.close(); process.stdout.write('\n'); ok(r); });
  });
}

const clave = await preguntarOculto('Clave nueva: ');
const otra = await preguntarOculto('Repetila: ');
if (clave !== otra) { console.error('No coinciden. No se cambió nada.'); process.exit(1); }
if (clave.length < 10) { console.error('Usá al menos 10 caracteres: esta clave abre todos los paneles.'); process.exit(1); }

await ref.set({ email, name: 'TechDI', claveHash: hashClave(clave), activo: true, actualizado: new Date() }, { merge: true });
console.log(`Listo: ${email} entra a todos los paneles con esa clave.`);
process.exit(0);
