import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { olvidarDispositivoPush } from './avisos';
import { borrarTodo, conCache, guardar, leer } from './almacen';
import { borrarFotosVehiculo } from './documentos';
import { esSinConexion } from '@/utils/errores';
import { aceptarTerminos as registrarAceptacion, aceptoTerminos, misEmpresas, type EmpresaApp } from './datos';

const CLAVE_EMPRESA = 'gior.empresa';

interface EstadoSesion {
  cargando: boolean;
  sesion: Session | null;
  empresas: EmpresaApp[];
  empresa: EmpresaApp | null;
  terminosOk: boolean;
  error: string | null;
  /** El error es por falta de señal (y no hay nada guardado para entrar). */
  sinSenal: boolean;
  elegirEmpresa: (e: EmpresaApp | null) => void;
  aceptarTerminos: () => Promise<void>;
  salir: () => Promise<void>;
  recargar: () => void;
}

const Contexto = createContext<EstadoSesion | null>(null);

/** Sesión del técnico: usuario, empresa elegida y aceptación de los términos vigentes. */
export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<Session | null>(null);
  const [iniciando, setIniciando] = useState(true);
  const [cargandoDatos, setCargandoDatos] = useState(false);
  const [empresas, setEmpresas] = useState<EmpresaApp[]>([]);
  const [empresa, setEmpresa] = useState<EmpresaApp | null>(null);
  const [terminosOk, setTerminosOk] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sinSenal, setSinSenal] = useState(false);
  const [vuelta, setVuelta] = useState(0);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSesion(data.session);
      setIniciando(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_evento, s) => setSesion(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const usuarioId = sesion?.user.id ?? null;

  // Empresas del usuario: si hay una sola (o la elegida antes sigue disponible) se usa directamente.
  useEffect(() => {
    if (!usuarioId) {
      setEmpresas([]);
      setEmpresa(null);
      setTerminosOk(false);
      return;
    }
    let vigente = true;
    setCargandoDatos(true);
    setError(null);
    setSinSenal(false);
    // Sin señal se entra con lo último guardado (ADR 180): la app abre igual y se trabaja con lo del celular.
    // Lo guardado se usa enseguida, sin esperar a que la red falle.
    const previas = leer<EmpresaApp[]>(`empresas.${usuarioId}`)?.datos;
    if (previas) {
      const guardada = localStorage.getItem(CLAVE_EMPRESA);
      setEmpresas(previas);
      setEmpresa(previas.find((e) => e.id === guardada) ?? (previas.length === 1 ? previas[0] : null));
    }
    conCache(`empresas.${usuarioId}`, misEmpresas)
      .then(({ datos: lista }) => {
        if (!vigente) return;
        setEmpresas(lista);
        const guardada = localStorage.getItem(CLAVE_EMPRESA);
        const nueva = lista.find((e) => e.id === guardada) ?? (lista.length === 1 ? lista[0] : null);
        // Si es la misma que ya estaba (la guardada), no se cambia: así no se vuelve a cargar todo.
        setEmpresa((antes) => (antes && nueva && antes.id === nueva.id && antes.nombre === nueva.nombre ? antes : nueva));
      })
      .catch((e: Error) => {
        if (!vigente) return;
        setError(e.message);
        setSinSenal(esSinConexion(e));
      })
      .finally(() => vigente && setCargandoDatos(false));
    return () => {
      vigente = false;
    };
  }, [usuarioId, vuelta]);

  useEffect(() => {
    if (!usuarioId || !empresa) {
      setTerminosOk(false);
      return;
    }
    let vigente = true;
    setCargandoDatos(true);
    // La aceptación también queda guardada: sin señal no vuelve a pedir los términos (ADR 180).
    if (leer<boolean>(`terminos.${empresa.id}.${usuarioId}`)?.datos) setTerminosOk(true);
    conCache(`terminos.${empresa.id}.${usuarioId}`, () => aceptoTerminos(empresa.id, usuarioId))
      .then(({ datos: ok }) => vigente && setTerminosOk(ok))
      .catch((e: Error) => vigente && setError(e.message))
      .finally(() => vigente && setCargandoDatos(false));
    return () => {
      vigente = false;
    };
  }, [usuarioId, empresa, vuelta]);

  const elegirEmpresa = useCallback((e: EmpresaApp | null) => {
    if (e) localStorage.setItem(CLAVE_EMPRESA, e.id);
    else localStorage.removeItem(CLAVE_EMPRESA);
    setEmpresa(e);
  }, []);

  const aceptarTerminos = useCallback(async () => {
    if (!empresa) return;
    await registrarAceptacion(empresa.id);
    if (usuarioId) guardar(`terminos.${empresa.id}.${usuarioId}`, true);
    setTerminosOk(true);
  }, [empresa, usuarioId]);

  const salir = useCallback(async () => {
    await olvidarDispositivoPush();
    await supabase.auth.signOut();
    borrarFotosVehiculo();
    borrarTodo(); // Lo guardado para trabajar sin señal no queda para el próximo (la cola sí: se manda al volver a entrar).
  }, []);

  const valor: EstadoSesion = {
    cargando: iniciando || cargandoDatos,
    sesion,
    empresas,
    empresa,
    terminosOk,
    error,
    sinSenal,
    elegirEmpresa,
    aceptarTerminos,
    salir,
    recargar: () => setVuelta((v) => v + 1),
  };
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSesion(): EstadoSesion {
  const v = useContext(Contexto);
  if (!v) throw new Error('useSesion fuera de ProveedorSesion');
  return v;
}
