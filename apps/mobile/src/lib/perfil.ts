import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { supabase } from './supabase';
import { conCache, guardar, leer } from './almacen';
import { fallo } from './datos';
import { aHex } from '@/utils/adjuntos';
import { aBase64 } from '@/utils/perfil';

/** Perfil de la persona en la empresa (public.mi_perfil, ADR 067). */
export interface PerfilApp {
  nombre: string;
  apellido: string;
  telefono: string | null;
  empresa: string;
  rol: string;
  desde: string;
  vigente: boolean;
  credencial: string;
  especialidades: string[];
  locales: string[];
  foto: string | null;
}

async function pedirPerfil(empresaId: string): Promise<PerfilApp> {
  const { data, error } = await supabase.rpc('mi_perfil', { p_empresa: empresaId });
  if (error) fallo(error);
  if (!data) fallo(null);
  return data as PerfilApp;
}

/** Con señal lo pide; sin señal muestra lo último (la credencial tiene que verse igual). */
export const miPerfil = (empresaId: string) => conCache(`perfil.${empresaId}`, () => pedirPerfil(empresaId));

/** La foto se guarda en el celular (como data URI) para mostrar la credencial sin señal. */
export async function fotoPerfil(ruta: string): Promise<string | null> {
  const guardada = leer<string>(`foto.${ruta}`);
  if (guardada) return guardada.datos;
  const { data, error } = await supabase.storage.from('fotos-perfil').download(ruta);
  if (error || !data) return null;
  const bytes = new Uint8Array(await data.arrayBuffer());
  const uri = `data:image/jpeg;base64,${aBase64(bytes)}`;
  guardar(`foto.${ruta}`, uri);
  return uri;
}

const LADO = 600;

/** Recorta la foto cuadrada (600 × 600, JPEG), la sube y la registra como la vigente. */
export async function cambiarFotoPerfil(empresaId: string, usuarioId: string, uri: string, ancho: number, alto: number): Promise<string> {
  const lado = Math.min(ancho, alto);
  const imagen = await ImageManipulator.manipulate(uri)
    .crop({ originX: Math.floor((ancho - lado) / 2), originY: Math.floor((alto - lado) / 2), width: lado, height: lado })
    .resize({ width: LADO, height: LADO })
    .renderAsync();
  const r = await imagen.saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
  const bytes = new Uint8Array(await new File(r.uri).arrayBuffer());
  const sha256 = aHex(await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, bytes));
  const ruta = `${empresaId}/${usuarioId}/${Crypto.randomUUID()}.jpg`;
  const subida = await supabase.storage.from('fotos-perfil').upload(ruta, bytes, { contentType: 'image/jpeg', upsert: false });
  if (subida.error) throw new Error(subida.error.message);
  const { error } = await supabase.rpc('guardar_foto_perfil', { p_empresa: empresaId, p_ruta: ruta, p_sha256: sha256 });
  if (error) fallo(error);
  guardar(`foto.${ruta}`, `data:image/jpeg;base64,${aBase64(bytes)}`);
  return ruta;
}
