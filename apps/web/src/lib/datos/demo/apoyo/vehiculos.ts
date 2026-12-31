import 'server-only';
import { estado } from '../estado';

export const tieneVehiculoDemo = (vehiculoId: string) => estado().entregasVehiculo.find((x) => x.vehiculoId === vehiculoId && x.estado === 'vigente');
