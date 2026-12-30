import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { horaLatina } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { descartar, reintentar, useCola } from '@/lib/cola';
import { useSesion } from '@/lib/sesion';
import { espacio } from '@/theme';
import type { ItemCola } from '@/utils/cola';
import { textoAccion } from '@/utils/ordenes';

const hora = (iso: string) => horaLatina(iso);

function queEra(i: ItemCola) {
  if (i.tipo === 'estado') return `${i.codigo} · ${textoAccion(i.estado, i.estadoAnterior)}`;
  if (i.tipo === 'visita') return `${i.marca === 'llegada' ? textos.botones.llegue : textos.botones.meFui} · ${i.localNombre}`;
  return i.nombre;
}

/** Avisos de trabajo sin señal (ADR 062): lo guardado que se ve, lo que falta mandar y lo que la base no aceptó. */
export function EstadoCola({ usuarioId, guardadoEn }: { usuarioId: string; guardadoEn: string | null }) {
  const { pendientes, rechazadas } = useCola(usuarioId);
  const { empresa } = useSesion();
  // Descartar borra lo hecho: pide un segundo toque.
  const [porDescartar, setPorDescartar] = useState<string | null>(null);
  if (!guardadoEn && pendientes.length === 0 && rechazadas.length === 0) return null;
  return (
    <View style={estilos.caja}>
      {guardadoEn ? <Aviso tono="info">{`${textos.mensajes.viendoGuardado} (${hora(guardadoEn)}).`}</Aviso> : null}
      {pendientes.length ? <Aviso tono="alerta">{`${textos.mensajes.cambiosSinEnviar} ${pendientes.length}`}</Aviso> : null}
      {rechazadas.map((i) => (
        <View key={i.id} style={estilos.caja}>
          <Aviso tono="peligro">{`${textos.mensajes.noSeEnvio}: ${queEra(i)} (${hora(i.hora)}). ${i.rechazo ?? ''}`}</Aviso>
          <Boton onPress={() => reintentar(empresa?.id ?? null, usuarioId, i.id)}>{textos.botones.volverAMandar}</Boton>
          <Boton
            variante={porDescartar === i.id ? 'peligro' : 'secundario'}
            onPress={() => (porDescartar === i.id ? descartar(usuarioId, i.id) : setPorDescartar(i.id))}
          >
            {porDescartar === i.id ? textos.botones.siDescartar : textos.botones.descartar}
          </Boton>
        </View>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({ caja: { gap: espacio.m } });
