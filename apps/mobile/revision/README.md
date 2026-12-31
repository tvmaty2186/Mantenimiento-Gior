# Revisión de la app tarea por tarea (ADR 198)

Hace cada tarea del técnico como la haría él (iniciar, completar, firmar, pausar, pedir, cargar el informe, confirmar
una entrega) y saca una captura por paso, a 390 px. Usa la app compilada para web y un Supabase de mentira en
memoria: **no toca producción**.

```bash
cd apps/mobile
EXPO_PUBLIC_SUPABASE_URL=https://falso.supabase.test EXPO_PUBLIC_SUPABASE_ANON_KEY=clave-falsa-de-la-revision-0000 \
  npx expo export --platform web --output-dir /tmp/rev-app
node revision/recorridos.cjs /tmp/rev-app /tmp/rev-capturas        # todos
node revision/recorridos.cjs /tmp/rev-app /tmp/rev-capturas pausar # uno solo
```

- Las capturas salen como `<recorrido>-NN-<paso>.png`. Hay que **mirarlas todas**: la herramienta no juzga el diseño.
- "rpc sin simular" quiere decir que la app llamó a una función que `simulador.cjs` no conoce: agregala ahí.
- "FALLÓ" deja la captura del momento (`-fallo.png`) y sigue con el próximo recorrido.
- Tarea nueva en la app: sumá su recorrido en `recorridos.cjs`.
