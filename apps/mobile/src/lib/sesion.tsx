import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { olvidarDispositivoPush } from './avisos';
import { borrarTodo } from './almacen';
import { borrarFotosVehiculo } from './documentos';
import { aceptarTerminos as registrarAceptacion, aceptoTerminos, misEmpresas, type EmpresaApp } from './datos';

const CLAVE_EMPRESA = 'gior.empresa';

interface EstadoSesion {
  cargando: boolean;
  sesion: Session | null;
  empresas: EmpresaApp[];
  empresa: EmpresaApp | null;
  terminosOk: boolean;
  error: string | null;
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
    misEmpresas()
      .then((lista) => {
        if (!vigente) return;
        setEmpresas(lista);
        const guardada = localStorage.getItem(CLAVE_EMPRESA);
        setEmpresa(lista.find((e) => e.id === guardada) ?? (lista.length === 1 ? lista[0] : null));
      })
      .catch((e: Error) => vigente && setError(e.message))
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
    aceptoTerminos(empresa.id, usuarioId)
      .then((ok) => vigente && setTerminosOk(ok))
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
    setTerminosOk(true);
  }, [empresa]);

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
