'use client';

import { columnaAcciones } from '@/componentes/crear/AccionesFila';
import { usePuede } from '@/componentes/crear/PermisosCliente';
import Link from '@/componentes/Enlace';
import { useCallback, useMemo } from 'react';
import { Insignia, TablaDatos, textos, type Columna, type PreferenciasTabla } from '@gior/ui';
import type { UsuarioEmpresa } from '@/lib/datos/tipos';
import { fechaHora } from '@/lib/fechas';
import { guardarPreferencia } from '../acciones';

type Fila = UsuarioEmpresa & { localesTexto: string };

function estado(u: UsuarioEmpresa) {
  if (!u.activo) return { tono: 'neutro' as const, texto: textos.estados.inactivo };
  if (!u.ultimoIngreso) return { tono: 'alerta' as const, texto: textos.estados.sinEntrar };
  return { tono: 'exito' as const, texto: textos.estados.activo };
}

export function TablaUsuarios({
  usuarios,
  preferencias,
  clavePreferencias,
}: {
  usuarios: Fila[];
  preferencias: PreferenciasTabla | undefined;
  clavePreferencias: string;
}) {
  const puedeEditar = usePuede('usuarios.desactivar');
  const columnas = useMemo<Columna<Fila>[]>(
    () => [
      {
        id: 'nombre',
        titulo: textos.etiquetas.nombre,
        fija: true,
        valor: (u) => `${u.nombre} ${u.apellido}`.trim() || u.email,
        celda: (u) => (
          <Link href={`/admin/usuarios/${encodeURIComponent(u.membresiaId)}`} className="font-semibold text-marca underline underline-offset-4">
            {`${u.nombre} ${u.apellido}`.trim() || u.email}
          </Link>
        ),
        anchoMin: 180,
      },
      { id: 'email', titulo: textos.etiquetas.email, valor: (u) => u.email, anchoMin: 200 },
      { id: 'rol', titulo: textos.etiquetas.rol, valor: (u) => u.rolNombre },
      { id: 'locales', titulo: textos.etiquetas.localesACargo, valor: (u) => u.localesTexto },
      {
        id: 'estado',
        titulo: textos.etiquetas.estado,
        tipo: 'estado',
        valor: (u) => estado(u).texto,
        celda: (u) => {
          const e = estado(u);
          return <Insignia tono={e.tono}>{e.texto}</Insignia>;
        },
        anchoContenido: 150,
      },
      {
        id: 'ultimoIngreso',
        titulo: textos.etiquetas.ultimoIngreso,
        tipo: 'fecha',
        valor: (u) => u.ultimoIngreso,
        celda: (u) => <span className="numeros">{u.ultimoIngreso ? fechaHora(u.ultimoIngreso) : ''}</span>,
      },
      ...(puedeEditar ? [columnaAcciones<Fila>('persona', (u) => ({ id: u.usuarioId, nombre: `${u.nombre} ${u.apellido}`.trim(), editar: `/admin/usuarios/${encodeURIComponent(u.membresiaId)}`, activo: u.activo }))] : []),
    ],
    [puedeEditar],
  );
  const guardar = useCallback((p: PreferenciasTabla) => void guardarPreferencia(clavePreferencias, p), [clavePreferencias]);
  return (
    <TablaDatos
      etiqueta={textos.titulos.usuarios}
      columnas={columnas}
      filas={usuarios}
      idFila={(u) => u.membresiaId}
      preferencias={preferencias}
      alCambiarPreferencias={guardar}
    />
  );
}
