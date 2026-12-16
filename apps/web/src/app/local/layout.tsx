import type { Metadata } from 'next';
import { ShellPortal } from '@/componentes/portal/ShellPortal';

export const metadata: Metadata = { title: { template: '%s · Mi local', default: 'Mi local' }, manifest: '/manifest.webmanifest' };

/** Portal del encargado (ADR 068 y 110): anda igual de bien en el celular y en la compu. */
export default function LayoutLocal({ children }: { children: React.ReactNode }) {
  return <ShellPortal>{children}</ShellPortal>;
}
