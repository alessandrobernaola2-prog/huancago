import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import RutaProtegida from './components/auth/RutaProtegida';
import LogoHuancaGo from './components/ui/LogoHuancaGo';

const Onboarding = lazy(() => import('./pages/auth/Onboarding'));
const LoginOTP = lazy(() => import('./pages/auth/LoginOTP'));
const RegistroPerfil = lazy(() => import('./pages/auth/RegistroPerfil'));
const ActualizarPassword = lazy(() => import('./pages/auth/ActualizarPassword'));

const HomePasajero = lazy(() => import('./pages/passenger/HomePasajero'));
const DetalleViaje = lazy(() => import('./pages/passenger/DetalleViaje'));
const MisViajesPasajero = lazy(() => import('./pages/passenger/MisViajesPasajero'));
const PerfilPasajero = lazy(() => import('./pages/passenger/PerfilPasajero'));
const ResultadoPagoMP = lazy(() => import('./pages/passenger/ResultadoPagoMP'));

const HomeConductor = lazy(() => import('./pages/driver/HomeConductor'));
const PublicarRuta = lazy(() => import('./pages/driver/PublicarRuta'));
const RutasConductor = lazy(() => import('./pages/driver/RutasConductor'));
const EnRutaConductor = lazy(() => import('./pages/driver/EnRutaConductor'));
const MiVehiculo = lazy(() => import('./pages/driver/MiVehiculo'));
const PerfilConductor = lazy(() => import('./pages/driver/PerfilConductor'));
const Verificacion = lazy(() => import('./pages/driver/Verificacion'));
const Billetera = lazy(() => import('./pages/driver/Billetera'));

const PanelAdmin = lazy(() => import('./pages/admin/PanelAdmin'));

function PantallaCarga() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center max-w-md mx-auto gap-4">
      <LogoHuancaGo variant="full" size="md" />
      <div className="w-7 h-7 rounded-full border-2 border-brand-light border-t-brand-green animate-spin" />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<PantallaCarga />}>
          <Routes>
            {/* Acceso, Registro y Gestión de Contraseña */}
            <Route path="/" element={<Onboarding />} />
            <Route path="/login" element={<LoginOTP />} />
            <Route path="/registro" element={<RegistroPerfil />} />
            <Route path="/actualizar-password" element={<ActualizarPassword />} />

            {/* Retornos Oficiales de Mercado Pago Checkout Pro */}
            <Route
              path="/pago/exito"
              element={
                <RutaProtegida rolRequerido="pasajero">
                  <ResultadoPagoMP />
                </RutaProtegida>
              }
            />
            <Route
              path="/pago/pendiente"
              element={
                <RutaProtegida rolRequerido="pasajero">
                  <ResultadoPagoMP />
                </RutaProtegida>
              }
            />
            <Route
              path="/pago/error"
              element={
                <RutaProtegida rolRequerido="pasajero">
                  <ResultadoPagoMP />
                </RutaProtegida>
              }
            />

            {/* Flujo Pasajero Universitario */}
            <Route
              path="/pasajero/inicio"
              element={
                <RutaProtegida rolRequerido="pasajero">
                  <HomePasajero />
                </RutaProtegida>
              }
            />
            <Route
              path="/pasajero/viaje-activo"
              element={
                <RutaProtegida rolRequerido="pasajero">
                  <DetalleViaje />
                </RutaProtegida>
              }
            />
            <Route
              path="/pasajero/rutas"
              element={
                <RutaProtegida rolRequerido="pasajero">
                  <MisViajesPasajero />
                </RutaProtegida>
              }
            />
            <Route
              path="/pasajero/billetera"
              element={
                <RutaProtegida rolRequerido="pasajero">
                  <MisViajesPasajero />
                </RutaProtegida>
              }
            />
            <Route
              path="/pasajero/perfil"
              element={
                <RutaProtegida rolRequerido="pasajero">
                  <PerfilPasajero />
                </RutaProtegida>
              }
            />

            {/* Flujo Conductor con Bloqueo de Seguridad por Expediente */}
            <Route
              path="/conductor/inicio"
              element={
                <RutaProtegida rolRequerido="conductor">
                  <HomeConductor />
                </RutaProtegida>
              }
            />
            <Route
              path="/conductor/nueva-ruta"
              element={
                <RutaProtegida
                  rolRequerido="conductor"
                  requiereExpedienteVerificado={true}
                >
                  <PublicarRuta />
                </RutaProtegida>
              }
            />
            <Route
              path="/conductor/rutas"
              element={
                <RutaProtegida rolRequerido="conductor">
                  <RutasConductor />
                </RutaProtegida>
              }
            />
            <Route
              path="/conductor/en-ruta/:viajeId"
              element={
                <RutaProtegida rolRequerido="conductor">
                  <EnRutaConductor />
                </RutaProtegida>
              }
            />
            <Route
              path="/conductor/vehiculo"
              element={
                <RutaProtegida rolRequerido="conductor">
                  <MiVehiculo />
                </RutaProtegida>
              }
            />
            <Route
              path="/conductor/billetera"
              element={
                <RutaProtegida rolRequerido="conductor">
                  <Billetera />
                </RutaProtegida>
              }
            />
            <Route
              path="/conductor/perfil"
              element={
                <RutaProtegida rolRequerido="conductor">
                  <PerfilConductor />
                </RutaProtegida>
              }
            />
            <Route
              path="/conductor/verificacion"
              element={
                <RutaProtegida rolRequerido="conductor" requierePerfilCompleto={false}>
                  <Verificacion />
                </RutaProtegida>
              }
            />

            {/* Consola Administrativa */}
            <Route
              path="/admin"
              element={
                <RutaProtegida requierePerfilCompleto={false}>
                  <PanelAdmin />
                </RutaProtegida>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
}
