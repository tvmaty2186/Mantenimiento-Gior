import { FileSpreadsheet } from 'lucide-react';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { BotonEnlace } from './BotonEnlace';

/** "Exportar a Excel" del listado (ADR 024); solo aparece con reportes.exportar. */
export function BotonExportar({ que, permisos }: { que: string; permisos: Parameters<typeof puede>[0] }) {
  if (!puede(permisos, 'reportes.exportar')) return null;
  return (
    <BotonEnlace href={`/admin/exportar/${que}`} variante="secundario" icono={<FileSpreadsheet className="size-5" />} descarga>
      {textos.botones.exportarExcel}
    </BotonEnlace>
  );
}
