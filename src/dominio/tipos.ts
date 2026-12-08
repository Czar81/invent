export type TipoUbicacion = 'cuarto' | 'mueble' | 'caja' | 'otro';

export interface Ubicacion {
  id: string;
  nombre: string;
  tipo: TipoUbicacion;
  padre_id: string | null;
}

export interface Objeto {
  id: string;
  nombre: string;
  categoria: string | null;
  ubicacion_id: string | null;
  /** 'YYYY-MM-DD', fecha local sin hora */
  fecha_compra: string | null;
  precio_centavos: number | null;
  /** 'YYYY-MM-DD' */
  garantia_vence: string | null;
  /** Ruta relativa a la carpeta de documentos de la app */
  foto_ruta: string | null;
  foto_bytes: number;
  notas: string | null;
  creado_en: string;
}

export type TipoAdjunto = 'archivo' | 'enlace';
export type CategoriaAdjunto = 'manual' | 'garantia' | 'factura' | 'enlace' | 'otro';

export interface Adjunto {
  id: string;
  objeto_id: string;
  tipo: TipoAdjunto;
  categoria: CategoriaAdjunto;
  titulo: string;
  /** Ruta relativa a la carpeta de documentos de la app */
  ruta_archivo: string | null;
  url: string | null;
  mime: string | null;
  tamano_bytes: number | null;
  agregado_en: string;
}
