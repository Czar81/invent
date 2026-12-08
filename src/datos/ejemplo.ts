import { randomUUID } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import { hoyLocal, sumarDias } from '@/dominio/fechas';
import type { TipoUbicacion } from '@/dominio/tipos';

import { crearAdjunto } from './adjuntosRepo';
import { guardarObjeto } from './objetosRepo';
import { crearUbicacion } from './ubicacionesRepo';

/** Datos de ejemplo para explorar la app. Las fechas son relativas a hoy para cubrir los tres estados de garantía. */
export async function cargarEjemplo(db: SQLiteDatabase): Promise<void> {
  const hoy = hoyLocal();
  const lugar = async (nombre: string, tipo: TipoUbicacion, padre_id: string | null = null) => {
    const id = randomUUID();
    await crearUbicacion(db, { id, nombre, tipo, padre_id });
    return id;
  };
  const objeto = async (nombre: string, categoria: string, ubicacion_id: string | null, garantia: number | null, compra: number | null, precio: number | null, notas: string | null = null) => {
    const id = randomUUID();
    await guardarObjeto(db, {
      id, nombre, categoria, ubicacion_id, notas, foto_ruta: null, foto_bytes: 0, precio_centavos: precio === null ? null : precio * 100,
      garantia_vence: garantia === null ? null : sumarDias(hoy, garantia), fecha_compra: compra === null ? null : sumarDias(hoy, compra),
    });
    return id;
  };

  const cocina = await lugar('Cocina', 'cuarto');
  const alacena = await lugar('Alacena', 'mueble', cocina);
  const caja = await lugar('Caja de electrodomésticos', 'caja', alacena);
  await lugar('Bajo el fregadero', 'mueble', cocina);
  const sala = await lugar('Sala', 'cuarto');
  const muebleTv = await lugar('Mueble de TV', 'mueble', sala);
  const cables = await lugar('Cajón de cables', 'caja', muebleTv);
  const garage = await lugar('Garage', 'cuarto');
  const estante = await lugar('Estantería metálica', 'mueble', garage);
  const herramientas = await lugar('Caja de herramientas', 'caja', estante);
  const recamara = await lugar('Recámara principal', 'cuarto');
  const closet = await lugar('Clóset', 'mueble', recamara);
  const lavado = await lugar('Cuarto de lavado', 'cuarto');

  const lavadora = await objeto('Lavadora Bosch Serie 6', 'Electrodomésticos', lavado, 12, -353, 12490, 'Programa Eco 40-60 para ropa de diario.');
  await objeto('Licuadora Oster 1200 W', 'Electrodomésticos', caja, -41, -406, 1299);
  await objeto('Televisor LG OLED 55"', 'Electrónica', sala, 420, -310, 28990, 'Control remoto y soporte de pared en el cajón de cables.');
  const taladro = await objeto('Taladro inalámbrico DeWalt', 'Herramientas', herramientas, 25, -340, 2850);
  await objeto('Router Wi-Fi 6 TP-Link', 'Electrónica', muebleTv, 700, -30, 1890);
  await objeto('Aspiradora robot Roborock', 'Electrodomésticos', closet, 190, -175, 7490);
  await objeto('Bicicleta de montaña Trek', 'Deportes', garage, null, -900, 9800, 'Presión de llantas: 30 psi.');
  await objeto('Cafetera de goteo Hamilton Beach', 'Electrodomésticos', alacena, 300, -65, 1150);
  await objeto('Cables HDMI y cargadores', 'Electrónica', cables, null, null, null);
  await objeto('Silla de escritorio Herman Miller', 'Muebles', recamara, 95, -270, 6900);

  const enlace = (objeto_id: string, titulo: string, url: string) =>
    crearAdjunto(db, { id: randomUUID(), objeto_id, tipo: 'enlace', categoria: 'enlace', titulo, ruta_archivo: null, url, mime: null, tamano_bytes: null });
  await enlace(lavadora, 'Soporte técnico Bosch', 'https://www.bosch-home.com/mx');
  await enlace(taladro, 'Sitio de DeWalt', 'https://www.dewalt.com.mx');
}
