import {
  AlertCircle, Bell, BellRing, CalendarDays, CheckCheck, CheckCircle2, ClipboardCheck, FileClock, Hammer, Inbox, MapPin, MapPinOff,
  MessageSquare, Package, PartyPopper, PenLine, ShoppingCart, Siren, Truck, Undo2, UserCheck, Users, Wrench, Ban, LogOut, Clock3,
  PackageSearch, type LucideIcon,
} from 'lucide-react';
import { dibujoDeAviso, esAvisoUrgente, type ColorAviso, type DibujoAviso, type GrupoLista } from '@gior/shared';
import { Boton, clasesBoton, cx, textos } from '@gior/ui';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { agruparAvisos, hace, partirCuerpo, textoAccion, unirRepetidos, type AvisoEnLista } from '@/lib/avisos-lista';
import { Submenu } from '@/componentes/indicadores/Submenu';
import { leerTodos } from './acciones';

/** Lucide para cada dibujo del catálogo compartido (@gior/shared, ADR 182). */
const ICONO: Record<DibujoAviso, LucideIcon> = {
  urgente: Siren, trabajo: Wrench, firma: PenLine, paquete: Package, calendario: CalendarDays, grupo: Users, listo: CheckCircle2,
  cancelado: Ban, devuelto: Undo2, reloj: Clock3, vehiculo: Truck, revisar: ClipboardCheck, mensaje: MessageSquare, herramienta: Hammer,
  aviso: Bell, llegada: MapPin, salida: LogOut, sin_senal: MapPinOff, pedido: Inbox, compras: ShoppingCart, documento: FileClock,
  stock: PackageSearch, tecnico: UserCheck,
};
const CIRCULO: Record<ColorAviso, string> = {
  rojo: 'bg-peligro text-fondo', azul: 'bg-info text-fondo', verde: 'bg-exito text-fondo', ambar: 'bg-alerta text-fondo', gris: 'bg-neutro text-fondo',
};
const PUNTO: Record<ColorAviso, string> = { rojo: 'bg-peligro', azul: 'bg-info', verde: 'bg-exito', ambar: 'bg-alerta', gris: 'bg-neutro' };

/**
 * Lista de avisos de la persona, en el panel (`/admin`) o en el portal del encargado (`/local`, ADR 125), en tarjetas
 * (ADR 182): círculo de color con dibujo por tipo, qué pasó arriba, dónde y cuándo abajo, agrupadas por día y con el
 * botón de lo que hay que hacer. En el panel van separados (ADR 158): "Para hacer" y "Para enterarte".
 */
export async function ListaAvisos({ base, abajo, grupo }: { base: '/admin' | '/local'; abajo?: React.ReactNode; grupo?: GrupoLista }) {
  const { empresa } = await contexto();
  const repo = await repositorio();
  const [crudos, otros] = empresa
    ? await Promise.all([repo.notificaciones(empresa.id, grupo), grupo ? repo.notificaciones(empresa.id, grupo === 'hacer' ? 'saber' : 'hacer') : Promise.resolve([])])
    : [[], []];
  const avisos = unirRepetidos(crudos);
  const cuantos = (lista: typeof crudos) => {
    const n = unirRepetidos(lista).filter((a) => !a.leida).length;
    return n > 0 ? ` (${n})` : '';
  };
  const [hacer, saber] = grupo === 'saber' ? [otros, crudos] : [crudos, otros];
  const sinLeer = avisos.some((a) => !a.leida);
  const ahora = Date.now();
  const secciones = agruparAvisos(avisos, ahora);
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado
        titulo={textos.titulos.avisos}
        acciones={
          <>
            {sinLeer ? (
              <form action={leerTodos}>
                {grupo ? <input type="hidden" name="grupo" value={grupo} /> : null}
                <Boton type="submit" variante="secundario" icono={<CheckCheck className="size-5" />}>
                  {textos.botones.marcarLeidos}
                </Boton>
              </form>
            ) : null}
            <BotonEnlace href={`${base}/avisos/configurar`} variante="secundario" icono={<BellRing className="size-5" />}>
              {textos.titulos.misAvisos}
            </BotonEnlace>
          </>
        }
      />
      {grupo ? (
        <Submenu
          etiqueta={textos.titulos.avisos}
          items={[
            { href: `${base}/avisos`, texto: `${textos.etiquetas.paraHacer}${cuantos(hacer)}`, activo: grupo === 'hacer' },
            { href: `${base}/avisos?ver=saber`, texto: `${textos.etiquetas.paraSaber}${cuantos(saber)}`, activo: grupo === 'saber' },
          ]}
        />
      ) : null}
      {avisos.length === 0 ? (
        <section aria-label={textos.titulos.avisos} className="hoja flex flex-col items-center gap-3 px-5 py-10 text-center">
          <span aria-hidden="true" className="inline-flex size-16 items-center justify-center rounded-full bg-exito-suave text-exito">
            <PartyPopper className="size-8" />
          </span>
          <h2 className="text-xl font-semibold">{textos.avisos.alDia}</h2>
          <p className="max-w-prose">{grupo === 'hacer' ? textos.avisos.alDiaHacer : grupo === 'saber' ? textos.avisos.alDiaSaber : textos.avisos.alDiaLocal}</p>
        </section>
      ) : (
        <div className="flex flex-col gap-6">
          {secciones.map((s, i) => (
            <section key={s.titulo} aria-labelledby={`avisos-${i}`} className="flex flex-col gap-3">
              <h2 id={`avisos-${i}`} className={cx('text-lg font-semibold', s.titulo === textos.estados.urgente ? 'text-peligro' : 'text-texto')}>
                {s.titulo}
              </h2>
              <ul className="flex flex-col gap-3">
                {s.avisos.map((a) => (
                  <TarjetaAviso key={a.id} a={a} base={base} ahora={ahora} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
      {abajo}
    </div>
  );
}

/** Una tarjeta: sin leer resalta (blanca, sombra, punto de color); leída se apaga; lo urgente sin leer va en rojo. */
function TarjetaAviso({ a, base, ahora }: { a: AvisoEnLista; base: '/admin' | '/local'; ahora: number }) {
  const nuevo = !a.leida;
  const urgente = nuevo && esAvisoUrgente(a.tipo);
  const d = dibujoDeAviso(a.tipo, a.titulo);
  const Icono = ICONO[d.dibujo];
  const { detalle, codigo } = partirCuerpo(a.cuerpo, ahora);
  const accion = textoAccion(a, base);
  const ir = `${base}/avisos/ir/${encodeURIComponent(a.id)}`;
  return (
    <li
      className={cx(
        'flex flex-wrap items-start gap-x-4 gap-y-3 rounded-lg border p-4',
        urgente ? 'border-peligro bg-peligro text-fondo shadow-md' : nuevo ? 'border-borde bg-fondo shadow-md' : 'border-transparent bg-superficie-2',
      )}
      data-prueba={`aviso-${a.id}`}
    >
      <span
        aria-hidden="true"
        className={cx('inline-flex size-11 shrink-0 items-center justify-center rounded-full', urgente ? 'bg-fondo text-peligro' : CIRCULO[d.color], !nuevo && 'opacity-60')}
      >
        <Icono className="size-6" />
      </span>
      <div className="flex min-w-0 flex-1 basis-56 flex-col gap-1">
        <div className="flex items-start gap-3">
          <a
            href={ir}
            className={cx(
              'inline-flex min-h-11 min-w-0 flex-1 items-center text-lg leading-snug [overflow-wrap:anywhere] hover:underline sm:min-h-0',
              nuevo ? 'font-bold' : 'font-medium text-texto-2',
            )}
          >
            {a.titulo}
          </a>
          {nuevo ? <span className="sr-only">{textos.avisos.sinLeer}</span> : null}
          <span className={cx('numeros shrink-0 pt-1 text-sm', urgente ? 'text-fondo' : 'text-texto-2')}>{hace(a.creadoEn, ahora)}</span>
          {nuevo ? <span aria-hidden="true" className={cx('mt-2.5 size-2.5 shrink-0 rounded-full', urgente ? 'bg-fondo' : PUNTO[d.color])} /> : null}
        </div>
        {detalle ? <p className={cx('[overflow-wrap:anywhere]', urgente ? 'text-fondo' : nuevo ? 'text-texto' : 'text-texto-2')}>{detalle}</p> : null}
        {codigo ? <p className={cx('numeros text-xs', urgente ? 'text-fondo' : 'text-texto-2')}>{codigo}</p> : null}
      </div>
      {accion ? (
        <a
          href={ir}
          aria-label={`${accion}: ${a.titulo}`}
          className={cx(
            clasesBoton({ variante: urgente || !nuevo ? 'secundario' : 'principal', tamano: 'compacto' }),
            'self-center',
            urgente && 'border-fondo bg-fondo text-peligro hover:bg-fondo',
          )}
        >
          {urgente ? <AlertCircle aria-hidden="true" className="size-4" /> : null}
          {accion}
        </a>
      ) : null}
    </li>
  );
}
