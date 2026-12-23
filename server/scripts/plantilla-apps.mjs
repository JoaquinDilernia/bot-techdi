// Crea en Meta la plantilla de bienvenida de las apps de Tiendanube. Se puede repetir: si ya existe, solo muestra su estado.
import 'dotenv/config';
import { initFirebase } from '../src/services/firebase.service.js';
import { createTemplate, getAllTemplates, syncTemplateStatuses } from '../src/services/template.service.js';
import { PLANTILLA } from '../src/services/appsBienvenida.logic.js';

initFirebase();
const buscar = async () => (await getAllTemplates()).find(t => t.name === PLANTILLA.name);
if (await buscar()) await syncTemplateStatuses();
else await createTemplate(PLANTILLA);
const t = await buscar();
console.log(t.name, '→', t.metaStatus, t.category, t.metaSubmitError ?? '');
process.exit(0);
