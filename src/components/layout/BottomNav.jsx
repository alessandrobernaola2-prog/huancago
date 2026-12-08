import React from 'react';
import { NavLink } from 'react-router-dom';
import { Home, GitFork, Wallet, Menu } from 'lucide-react';

export default function BottomNav({ rol = 'conductor', onOpenDrawer }) {
  const baseRuta = rol === 'conductor' ? '/conductor' : '/pasajero';

  const navItems = [
    { nombre: 'Inicio', ruta: `${baseRuta}/inicio`, icono: Home },
    { nombre: 'Rutas', ruta: `${baseRuta}/rutas`, icono: GitFork },
    { nombre: 'Billetera', ruta: `${baseRuta}/billetera`, icono: Wallet },
  ];

  return (
    <div className="fixed bottom-4 left-0 right-0 px-5 max-w-md mx-auto z-40">
      <nav className="bg-white/95 backdrop-blur-md border border-gray-100 shadow-lg rounded-3xl px-3 py-2 flex items-center justify-around">
        {navItems.map((item) => {
          const IconComponent = item.icono;
          return (
            <NavLink
              key={item.nombre}
              to={item.ruta}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center py-1 px-4 rounded-2xl transition-all ${
                  isActive
                    ? 'bg-gray-100 text-gray-900 font-bold'
                    : 'text-gray-400 hover:text-gray-600 font-medium'
                }`
              }
            >
              <IconComponent size={20} strokeWidth={2.2} />
              <span className="text-[11px] mt-1">{item.nombre}</span>
            </NavLink>
          );
        })}

        {/* Botón Menú que abre el Drawer Lateral (Captura 2) */}
        <button
          onClick={onOpenDrawer}
          className="flex flex-col items-center justify-center py-1 px-4 rounded-2xl text-gray-400 hover:text-gray-600 font-medium"
        >
          <Menu size={20} strokeWidth={2.2} />
          <span className="text-[11px] mt-1">Menú</span>
        </button>
      </nav>
    </div>
  );
}